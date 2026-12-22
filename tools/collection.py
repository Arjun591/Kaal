"""Additional official reports, editorial span anchors and dated navigation events."""


def extend(source, span, sections, cases, docs, spans):
    source("trial", "Supreme Court · Expeditious Trial", [1, 9, 24, 27])
    source("director", "Supreme Court · S.P. Mani", [1, 44, 45, 48])
    source("settle", "Supreme Court · A.S. Pharma", [1, 10, 12, 13])
    source("jamboo", "Supreme Court · Bhandari", [1, 2, 3, 4, 5])

    def case(doc, date, name, decision, order, bench, passages):
        def pick(t):
            return span(doc, *t)

        fields = dict(
            Parties=pick(name),
            Court=pick((1, "IN THE SUPREME COURT", " CRIMINAL")),
            Decision=pick(decision),
            Order=pick(order),
            Bench=pick(bench),
        )
        cases.append(
            dict(
                id=doc,
                date=date,
                fields=fields,
                links={"NI " + k: "Interpretation" for k, role, *_ in passages},
                passages=[["NI " + k, role, pick(args)] for k, role, *args in passages],
            )
        )

    case(
        "trial",
        "2021-04-16",
        (1, "In Re:", "O R D E R"),
        (27, "April 16", " 27 |"),
        (27, "25. List", "26. We"),
        (27, "[ S. A.", "New Delhi"),
        [
            (
                "143",
                "Analysis",
                9,
                "Further, the second proviso",
                "The object of Section",
            ),
            ("138", "Holding", 24, "1) The High Courts", "2) Inquiry"),
            ("138", "Holding", 24, "2) Inquiry", "24 |"),
        ],
    )
    case(
        "director",
        "2022-09-16",
        (1, "S.P. MANI", "J U D"),
        (48, "September 16", " 48"),
        (48, "49. In", "50. Pending"),
        (48, "(SURYA", "New Delhi"),
        [
            ("141", "Holding", 44, "a.) The primary", "b.) The complainant"),
            ("141", "Analysis", 45, "In such circumstances", "It is only"),
        ],
    )
    case(
        "settle",
        "2024-07-23",
        (1, "A.S. Pharma", "O R D E R"),
        (13, "July 23", "."),
        (13, "Hence, Complaint", "The appellant-complainant"),
        (13, "[C.T.", "New Delhi"),
        [
            ("147", "Analysis", 10, "We have no doubt", "In this context"),
            ("138", "Holding", 12, "19. The upshot", "20. However"),
        ],
    )
    case(
        "jamboo",
        "2023-09-04",
        (1, "JAMBOO BHANDARI", "WITH CRIMINAL"),
        (5, "SEPTEMBER 04", "."),
        (5, "13. The appeals", "14. Pending"),
        (5, "[ABHAY", "NEW DELHI"),
        [
            ("148", "Holding", 3, "6. What is held", "7. Therefore"),
            ("148", "Analysis", 4, "10. In these", "11. The learned"),
        ],
    )
    cases[-1]["cites"] = {"deswal": span("jamboo", 2, "5. The paragraph", "“8. Now")}
    cases[1]["cites"]["jamboo"] = span(
        "rakesh", 14, "After considering the said decision", "“6. What"
    )
    for c in cases:
        for target, anchor in c.get("cites", {}).items():
            if anchor not in c["fields"].values():
                c["fields"]["Citation to " + target] = anchor
    # Only discrete legal events go on the timeline. No demo boundary or comparison date is an event.
    for k, row in sections.items():
        ev = []
        if k in ("NI 143A", "NI 148"):
            ev = [
                ["2018-08-02", "Enacted", row["evidence"][0]],
                ["2018-09-01", "Commenced", row["evidence"][-1]],
            ]
        elif k in ("NI 142", "NI 142A"):
            ev = [["2015-06-15", "Amendment effective", row["evidence"][0]]]
        elif k.startswith("IPC"):
            ev = [["2024-07-01", "Repeal", row["evidence"][1]]]
        elif k.startswith("BNS"):
            ev = [
                [
                    "2024-07-01",
                    "Partial commencement" if k == "BNS 106" else "Commencement",
                    row["evidence"][0],
                ]
            ]
        row["milestones"] = ev

    # Compare normalized bodies separately from the existing strict byte-level check.
    def text(i):
        p = spans[i]
        return docs[p["doc"]]["pages"][p["page"]][p["start"] : p["end"]]

    for r in sections.values():
        if "audit" in r:

            def normalize(ids):
                raw = "".join(text(i) for i in ids)
                return "".join(raw[raw.index("(") :].split())

            a = normalize(r["body"])
            b = normalize(r["audit"]["comparison"])
            r["audit"]["citationOnly"] = a == b.replace("(2of1974)", "") and a != b
