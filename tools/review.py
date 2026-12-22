"""Offline review queue. It cannot publish or fetch anything."""

from pathlib import Path
import datetime as dt, hashlib, json, sys

ROOT = Path(__file__).resolve().parents[1]
LOG = ROOT / "review.jsonl"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=True).encode()


def check():
    tail = "0" * 64
    for line in LOG.read_bytes().splitlines() if LOG.exists() else ():
        record = json.loads(line)
        if record["previous"] != tail:
            raise ValueError("Broken chain")
        tail = digest(encoded(record["entry"]) + tail.encode())
        if tail != record["hash"]:
            raise ValueError("Edited event")
    return tail


def propose(doc, path):
    source = json.loads((ROOT / "web/data.json").read_text(encoding="utf8"))["docs"][
        doc
    ]
    if path.stat().st_size > 16 * 1024 * 1024:
        raise ValueError("Maximum 16 MiB")
    candidate = digest(path.read_bytes())
    return dict(
        source=source["url"],
        doc=doc,
        expected=source["sha256"],
        observed=candidate,
        state=(
            "unchanged bytes"
            if candidate == source["sha256"]
            else "quarantine for review"
        ),
        at=dt.datetime.now(dt.timezone.utc).isoformat(),
        live_verified=False,
    )


def append_event(entry):
    tail = check()
    item = dict(previous=tail, entry=entry, hash=digest(encoded(entry) + tail.encode()))
    with LOG.open("ab") as f:
        f.write(encoded(item) + b"\n")
    return check()


if __name__ == "__main__":
    tail = check()
    if len(sys.argv) == 3:
        e = propose(sys.argv[1], Path(sys.argv[2]))
        item = dict(previous=tail, entry=e, hash=digest(encoded(e) + tail.encode()))
        with LOG.open("ab") as f:
            f.write(encoded(item) + b"\n")
        print(e)
    print("Chain head:", check())
