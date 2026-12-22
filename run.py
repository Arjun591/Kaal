"""Local read-only desk. No dependencies beyond Python 3.10+."""

import catalog, hashlib
from exports import NAMES, original, bundle
import datetime, json, mimetypes, re, time, threading, webbrowser, sys
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parent / "web"
DATA = json.loads((ROOT / "data.json").read_text(encoding="utf8"))
FILES = {
    "/": "index.html",
    **{
        "/" + x: x
        for x in (
            "index.html",
            "book.css",
            "engine.js",
            "desk.js",
            "edition.js",
            "discovery.js",
            "atlas.css",
            "release.css",
            "release.js",
            "document.mjs",
            "pack.js",
            "workspace.js",
            "workspace.css",
            "data.json",
        )
    },
}
FILES.update({"/pages/" + x: "pages/" + x for x in DATA["pageHashes"]})
FILES.update(
    {
        "/assets/" + p.name: "assets/" + p.name
        for p in (ROOT / "assets").iterdir()
        if p.suffix in (".svg", ".woff2", ".jpg")
    }
)
FILES.update(
    {
        "/ml/" + f.name: "ml/" + f.name
        for f in (ROOT / "ml").iterdir()
        if f.name
        in {
            "mini.onnx",
            "index.json",
            "vocab.txt",
            "ort.wasm.min.js",
            "ort-wasm-simd-threaded.mjs",
            "ort-wasm-simd-threaded.wasm",
        }
    }
)
FILES.update(
    {
        "/vendor/" + name: "vendor/" + name
        for name in ("pdf.min.mjs", "pdf.worker.min.mjs", "zip.mjs", "sax.mjs")
    }
)
for subdir in ("index", "ocr"):
    for file in (ROOT / subdir).iterdir():
        if file.is_file() and file.suffix in (".js", ".json", ".gz"):
            FILES["/" + subdir + "/" + file.name] = subdir + "/" + file.name
for file in (
    "folio.css",
    "folio.js",
    "next.js",
    "next.css",
    "upload.js",
    "studio.js",
    "studio.css",
    "books.js",
    "atlas10.js",
    "atlas10.css",
    "lab.js",
    "ml/rank.onnx",
):
    FILES["/" + file] = file
audit_slot = threading.Lock()
hits = deque()
lock = threading.Lock()


def lookup(key, date):
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", date):
        raise ValueError()
    datetime.date.fromisoformat(date)
    row = catalog.section(key)
    if row != DATA["sections"][key]:
        raise ValueError("Catalogue and record differ")
    events = [e for e in row["events"] if e[0] <= date <= row["until"]]
    status, count = events[-1][1:] if events else ("Outside coverage", 0)
    ids = row["body"][: 1 if status.startswith("Partly") else None] if count else []

    if events and len(events) == 1 and row.get("prior"):
        ids = row["prior"]

    def record(i):
        s = DATA["spans"][i]
        d = DATA["docs"][s["doc"]]
        return dict(
            id=i,
            **s,
            **{k: v for k, v in d.items() if k != "pages"},
            text=d["pages"][str(s["page"])][s["start"] : s["end"]],
        )

    return dict(
        section=key,
        date=date,
        status=status,
        live_verified=False,
        cutoff=row["until"],
        text=[record(i) for i in ids],
        basis=[record(i) for i in row["evidence"]],
        archive_comparison=(
            "extracts differ"
            if row.get("audit") and not row["audit"]["byteExact"]
            else "not independently verified"
        ),
        comparison_sources=[
            record(i) for i in row.get("audit", {}).get("comparison", [])
        ],
    )


class Desk(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, body=b"", mime="text/plain", filename=None):
        self.send_response(status)
        if filename:
            self.send_header(
                "Content-Disposition", 'attachment; filename="' + filename + '"'
            )
        policy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; worker-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
        if self.path == "/document.mjs":
            policy = "default-src 'none'; script-src 'self'; connect-src 'none'; worker-src 'none'; object-src 'none'"
        for h, v in {
            "Content-Type": mime,
            "Content-Length": str(len(body)),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
            "Cross-Origin-Resource-Policy": "same-origin",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": policy,
        }.items():
            self.send_header(h, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            return self.reply(403)
        with lock:
            now = time.monotonic()
            while hits and hits[0] < now - 10:
                hits.popleft()
            limited = len(hits) >= 180
            if not limited:
                hits.append(now)
        if limited:
            return self.reply(429)
        if len(self.path) > 512:
            return self.reply(414)
        try:
            u = urlsplit(self.path)
            if u.path == "/api/integrity":
                if not audit_slot.acquire(blocking=False):
                    return self.reply(429)
                try:
                    payload = (ROOT.parent / "release.json").read_bytes()
                    for filename, sha in json.loads(json.loads(payload)["manifest"]):
                        path = (ROOT.parent / filename).resolve()
                        if (
                            not path.is_relative_to(ROOT.parent)
                            or hashlib.sha256(path.read_bytes()).hexdigest() != sha
                        ):
                            return self.reply(409)
                    return self.reply(200, payload, "application/json")
                finally:
                    audit_slot.release()
            if u.path in ("/api/metrics", "/api/queue"):
                return self.reply(
                    200,
                    json.dumps(catalog.get_report(u.path.split("/")[-1])).encode(),
                    "application/json",
                )
            if u.path.startswith("/candidate/"):
                doc = u.path[len("/candidate/") :]
                return self.reply(
                    200,
                    catalog.original_candidate(doc),
                    "application/pdf",
                    doc + ".pdf",
                )
            if u.path == "/api/section":
                q = parse_qs(u.query, strict_parsing=True, max_num_fields=2)
                body = lookup(q["key"][0], q["date"][0])
                return self.reply(200, json.dumps(body).encode(), "application/json")
            if u.path.startswith("/original/"):
                doc = u.path.split("/")[-1]
                if doc not in NAMES or doc == "bns":
                    return self.reply(404)
                return self.reply(
                    200, original(DATA, doc), "application/pdf", NAMES[doc] + ".pdf"
                )
            if u.path == "/evidence.zip":
                q = parse_qs(u.query, strict_parsing=True, max_num_fields=4)
                key = q["key"][0]
                current = lookup(key, q["on"][0])
                previous = lookup(key, q["compare"][0]) if "compare" in q else None
                row = DATA["sections"][key]
                selected = set(row["body"] + row["evidence"] + row.get("prior", []))
                for c in DATA["cases"]:
                    if (
                        c["id"] in q.get("cases", [""])[0].split(",")
                        and key in c["links"]
                    ):
                        selected.update(c["fields"].values())
                        selected.update(i for k, role, i in c["passages"] if k == key)
                body = bundle(DATA, ROOT, current, previous, selected)
                return self.reply(
                    200,
                    body,
                    "application/zip",
                    "Kaal-" + key.replace(" ", "-") + "-" + current["date"] + ".zip",
                )
            if u.path not in FILES:
                return self.reply(404)
            path = ROOT / FILES[u.path]
            return self.reply(
                200,
                path.read_bytes(),
                {
                    ".gz": "application/octet-stream",
                    ".js": "text/javascript",
                    ".mjs": "text/javascript",
                    ".wasm": "application/wasm",
                    ".onnx": "application/octet-stream",
                    ".txt": "text/plain",
                    ".svg": "image/svg+xml",
                    ".woff2": "font/woff2",
                    ".jpg": "image/jpeg",
                    ".css": "text/css",
                    ".html": "text/html; charset=utf-8",
                    ".json": "application/json",
                    ".pdf": "application/pdf",
                }[path.suffix],
            )
        except (ValueError, KeyError, OSError):
            self.reply(
                400,
                b"Request or file check failed. Extract the full project again and keep the server open.",
            )


if __name__ == "__main__":
    from guard import check_archive

    try:
        check_archive(DATA)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise SystemExit(
            "Archive check failed. Re-extract the complete release. " + str(exc)
        )
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765), Desk)
    except OSError:
        server = ThreadingHTTPServer(("127.0.0.1", 0), Desk)
    url = f"http://127.0.0.1:{server.server_port}/"
    print("Kaal local desk", url, "  Ctrl+C to stop", flush=True)
    if "--no-browser" not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
