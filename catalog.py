"""Build the read-only catalogue from local, reviewed snapshots and separate candidate PDFs."""

from pathlib import Path
import sqlite3, json, hashlib, re, os
from contextlib import closing

BASE = Path(__file__).resolve().parent
DB = BASE / "catalog.sqlite3"


def read(p):
    return json.loads(p.read_text(encoding="utf8"))


def connect():
    conn = sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True)
    conn.execute("PRAGMA query_only=ON")
    return conn


def build():
    data = read(BASE / "web/data.json")
    tmp = DB.with_suffix(".new")
    tmp.unlink(missing_ok=True)
    with closing(sqlite3.connect(tmp)) as db:
        db.executescript("""
        CREATE TABLE sections(key TEXT PRIMARY KEY,record TEXT);
        CREATE TABLE events(section TEXT,day TEXT,kind TEXT,source TEXT,PRIMARY KEY(section,day));
        CREATE TABLE edges(origin TEXT,target TEXT,kind TEXT,span TEXT);
        CREATE INDEX inbound ON edges(target);
        CREATE INDEX outbound ON edges(origin);
        CREATE TABLE candidates(id TEXT PRIMARY KEY,sha256 TEXT UNIQUE,url TEXT,fetched TEXT,pages INTEGER);
        CREATE TABLE mentions(id TEXT,section TEXT,page INTEGER,start INTEGER,end INTEGER,excerpt TEXT);
        CREATE INDEX bysection ON mentions(section,id);
        CREATE VIRTUAL TABLE passages USING fts5(source UNINDEXED,section UNINDEXED,sid UNINDEXED,body);
        CREATE TABLE reports(key TEXT PRIMARY KEY,payload TEXT);
        """)
        for key, row in data["sections"].items():
            db.execute("INSERT INTO sections VALUES(?,?)", (key, json.dumps(row)))
            for date, kind, sid in row["milestones"]:
                db.execute("INSERT INTO events VALUES(?,?,?,?)", (key, date, kind, sid))
            if "candidate" in row:
                db.execute(
                    "INSERT INTO edges VALUES(?,?,?,?)",
                    (key, row["candidate"], "comparison only", row["body"][0]),
                )
        for case in data["cases"]:
            for key, role, sid in case["passages"]:
                p = data["spans"][sid]
                quote = data["docs"][p["doc"]]["pages"][str(p["page"])][
                    p["start"] : p["end"]
                ]
                db.execute(
                    "INSERT INTO passages VALUES(?,?,?,?)",
                    (case["id"], key, sid, quote),
                )
                db.execute(
                    "INSERT INTO edges VALUES(?,?,?,?)", (case["id"], key, role, sid)
                )
            for target, sid in case.get("cites", {}).items():
                db.execute(
                    "INSERT INTO edges VALUES(?,?,?,?)",
                    (case["id"], target, "cites", sid),
                )
        seen = {d["sha256"] for d in data["docs"].values()}
        for f in sorted((BASE / "review").glob("q*.json")):
            d = read(f)
            if d["sha256"] in seen:
                continue
            digest = hashlib.sha256(f.with_suffix(".pdf").read_bytes()).hexdigest()
            if (
                digest != d["sha256"]
                or not re.fullmatch("q[0-9]{3}", f.stem)
                or not d["url"].startswith("https://api.sci.gov.in/supremecourt/")
            ):
                raise ValueError(f.name)
            seen.add(digest)
            db.execute(
                "INSERT INTO candidates VALUES(?,?,?,?,?)",
                (f.stem, digest, d["url"], d["fetched"], len(d["pages"])),
            )
            added = set()
            for m in d["candidates"]:
                key = "NI " + m["candidate"].upper()
                if key in added or key not in data["sections"]:
                    continue
                added.add(key)
                page = m["page"]
                text = d["pages"][page - 1]
                a = max(0, m["start"] - 90)
                b = min(len(text), m["end"] + 120)
                db.execute(
                    "INSERT INTO mentions VALUES(?,?,?,?,?,?)",
                    (f.stem, key, page, a, b, text[a:b]),
                )
        retrieval = read(BASE / "docs/rerank.json")
        cv = read(BASE / "experiment/crossval.json")
        report = dict(
            queue=db.execute("SELECT COUNT(*) FROM candidates").fetchone()[0],
            total=len(retrieval["rows"]),
            scores=retrieval["scores"],
            roles=dict(
                f1=cv["report"]["macro avg"]["f1-score"],
                count=len(cv["examples"]),
                docs=len({x["doc"] for x in cv["examples"]}),
            ),
        )
        db.execute("INSERT INTO reports VALUES(?,?)", ("metrics", json.dumps(report)))
        db.commit()
        print(report)
    os.replace(tmp, DB)


def section(key):
    with closing(connect()) as db:
        r = db.execute("SELECT record FROM sections WHERE key=?", (key,)).fetchone()
        if not r:
            raise KeyError(key)
        return json.loads(r[0])


def get_report(name):
    with closing(connect()) as db:
        if name == "metrics":
            return json.loads(
                db.execute(
                    "SELECT payload FROM reports WHERE key=?", (name,)
                ).fetchone()[0]
            )
        db.row_factory = sqlite3.Row
        return [
            dict(r)
            for r in db.execute(
                "SELECT * FROM candidates JOIN mentions USING(id) ORDER BY id,section"
            )
        ]


def original_candidate(doc):
    if not re.fullmatch(r"q[0-9]{3}", doc):
        raise ValueError()
    with closing(connect()) as db:
        row = db.execute("SELECT sha256 FROM candidates WHERE id=?", (doc,)).fetchone()
    if not row:
        raise ValueError()
    raw = (BASE / "review" / (doc + ".pdf")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != row[0]:
        raise ValueError()
    return raw


if __name__ == "__main__":
    import sys

    if len(sys.argv) == 1:
        build()
    else:
        words = re.findall("[a-z0-9]+", " ".join(sys.argv[1:]).lower())[:30]
        if not words:
            raise SystemExit("Supply search terms")
        with closing(connect()) as conn:
            for hit in conn.execute(
                "SELECT source,section,sid,body FROM passages WHERE passages MATCH ? ORDER BY rank LIMIT 10",
                (" OR ".join('"' + w + '"' for w in words),),
            ):
                print(*hit)
