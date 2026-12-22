"""An optional model may select existing court passages. Reject all free text."""

import json


def select(raw, allowed):
    if len(raw) > 4096:
        raise ValueError("Oversize")

    def unique(pairs):
        if len(dict(pairs)) != len(pairs):
            raise ValueError("Duplicate key")
        return dict(pairs)

    obj = json.loads(raw, object_pairs_hook=unique)
    if (
        type(obj) != dict
        or set(obj) != {"span_ids", "label"}
        or obj["label"] not in ("related", "abstain")
    ):
        raise ValueError("Schema")
    ids = obj["span_ids"]
    if (
        type(ids) != list
        or len(ids) > 5
        or any(type(x) != str or x not in allowed for x in ids)
    ):
        raise ValueError("Unknown span")
    if (obj["label"] == "abstain") != (len(ids) == 0):
        raise ValueError("Invalid abstention")
    return ids
