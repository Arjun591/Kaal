"""Release consistency checks. A local match is not evidence of current law."""

import datetime
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit
from exports import original, verified

BASE = Path(__file__).resolve().parent


def validate_records(data):
    for key, doc in data["docs"].items():
        url = urlsplit(doc["url"])
        if (
            url.scheme != "https"
            or not url.hostname
            or not datetime.datetime.fromisoformat(doc["fetched"]).tzinfo
        ):
            raise ValueError("Incomplete source receipt " + key)
    for sid, span in data["spans"].items():
        page = data["docs"][span["doc"]]["pages"][str(span["page"])]
        if sid != ".".join(
            str(span[k]) for k in ("doc", "page", "start", "end")
        ) or not 0 <= span["start"] < span["end"] <= len(page):
            raise ValueError("Invalid excerpt " + sid)
    for key, row in data["sections"].items():
        days = [datetime.date.fromisoformat(e[0]) for e in row["events"]]
        if (
            not days
            or days != sorted(set(days))
            or days[-1] > datetime.date.fromisoformat(row["until"])
        ):
            raise ValueError("Invalid timeline " + key)
        ids = (
            row["body"]
            + row["evidence"]
            + row.get("prior", [])
            + [e[2] for e in row["milestones"]]
        )
        if (
            not row["evidence"]
            and not (
                row["body"] and all(e[1] == "Reference snapshot" for e in row["events"])
            )
        ) or not all(i in data["spans"] for i in ids):
            raise ValueError("Missing source " + key)
    for case in data["cases"]:
        for key, role, sid in case["passages"]:
            if (
                key not in data["sections"]
                or role not in {"Holding", "Analysis"}
                or data["spans"][sid]["doc"] != case["id"]
            ):
                raise ValueError("Invalid court passage " + sid)
        for sid in [*case["fields"].values(), *case.get("cites", {}).values()]:
            if data["spans"][sid]["doc"] != case["id"]:
                raise ValueError("Wrong source " + sid)


def check_archive(data):
    manifest = dict(
        json.loads(json.loads((BASE / "release.json").read_text())["manifest"])
    )
    for name in (
        "web/data.json",
        "catalog.sqlite3",
        "web/index/judgments.json",
        "web/index/provisions.json",
        "web/index/directory.json",
        "web/index/volumes.json",
    ):
        verified(BASE / name, manifest[name])
    validate_records(data)
    for key in data["docs"]:
        original(data, key)
    for name, digest in data["pageHashes"].items():
        verified(BASE / "web/pages" / name, digest)
