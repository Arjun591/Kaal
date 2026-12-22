"""One optional, manual, read-only check. No redirects, model access or publication."""

import argparse, datetime, urllib.request, urllib.robotparser, urllib.parse, time, json
from review import ROOT, digest, append_event

HOSTS = {
    "www.stationeryprinting.tn.gov.in",
    "cdnbbsr.s3waas.gov.in",
    "crpf.mha.gov.in",
    "www.ncrb.mha.gov.in",
    "api.sci.gov.in",
}
AGENT = "KaalResearch/0.1"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def get(url, limit):
    if (ROOT / "STOP").exists():
        raise ValueError("Stop switch active")
    req = urllib.request.Request(url, headers={"User-Agent": AGENT}, method="GET")
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=12) as response:
        if response.status != 200:
            raise ValueError("Unexpected response")
        b = response.read(limit + 1)
        if len(b) > limit:
            raise ValueError("Over budget")
        return b


def check(doc):
    d = json.loads((ROOT / "web/data.json").read_text(encoding="utf8"))["docs"][doc]
    u = urllib.parse.urlsplit(d["url"])
    if u.scheme != "https" or u.netloc not in HOSTS:
        raise ValueError("Domain denied")
    marker = ROOT / ".lastcheck"
    if marker.exists() and time.time() - marker.stat().st_mtime < 3600:
        raise ValueError("Hourly budget exhausted")
    marker.touch()
    rules = urllib.robotparser.RobotFileParser()
    rules.parse(
        get("https://" + u.netloc + "/robots.txt", 262144).decode("utf8").splitlines()
    )
    if not rules.can_fetch(AGENT, d["url"]):
        raise ValueError("Robots denied")
    rate = rules.request_rate(AGENT)
    delay = max(5, rules.crawl_delay(AGENT) or 0, rate.seconds if rate else 0)
    if delay > 60:
        raise ValueError("Manual check required")
    time.sleep(delay)
    raw = get(d["url"], 16 * 1024 * 1024)
    if doc != "bns" and not raw.startswith(b"%PDF-"):
        raise ValueError("Expected PDF")
    h = digest(raw)
    record = dict(
        doc=doc,
        url=d["url"],
        at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        observed=h,
        expected=d["sha256"],
        result="bytes match" if d["sha256"] == h else "human review required",
    )
    record["state"] = "observation only"
    print(json.dumps(dict(record=record, head=append_event(record))))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("doc")
    parser.add_argument("--terms-reviewed", action="store_true", required=True)
    try:
        check(parser.parse_args().doc)
    except Exception as e:
        raise SystemExit("Unverified. " + str(e))
