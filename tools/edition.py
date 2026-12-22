"""Curated edition, using source-page anchors. Imported by build.py."""

import re


def expand(source, span, sections, cases, docs, spans, add, comm, save):
    source("act15", "India Code · Negotiable Instruments Act", [28, 29, 30, 31])
    source("am15", "Central Ordinances · 2015", [38, 39])
    source("base", "Supreme Court · Basalingappa", [1, 27, 28, 36])
    source("deswal", "Supreme Court · Deswal", [1, 17, 22])
    source("place", "Supreme Court · Sendhur Agro", [1, 27, 85, 87])

    def a(n, start, end=None):
        return span("act15", n, start, end)

    def text(i):
        p = spans[i]
        return docs[p["doc"]]["pages"][p["page"]][p["start"] : p["end"]]

    def snapshot(k, title, body, proof):
        day = "2018-09-01"
        add("NI " + k, title, body, proof, [[day, "Reference snapshot", 1]], day)

    note = a(28, "3. Ins. by Act 66", "IndiaCode")
    for num, title, start, end in [
        ("138", "Dishonour of cheque", "138. Dishonour", "139. Presumption"),
        ("139", "Presumption in favour of holder", "139. Presumption", "140. Defence"),
        ("140", "Defence in prosecution", "140. Defence", "141. Offences"),
    ]:
        snapshot(num, title, [a(28, start, end)], [note])
    snapshot(
        "141",
        "Offences by companies",
        [
            a(28, "141. Offences", "1. The words"),
            a(29, "corporation owned", "142. Cognizance"),
        ],
        [note],
    )
    snapshot(
        "143",
        "Summary trials",
        [a(30, "143. Power", "2[143A.")],
        [a(30, "1. Ins. by Act 55", "2. Ins. by Act")],
    )
    snapshot("147", "Compoundable offences", [a(31, "147. Offences", "1 [148.")], [])
    dates = a(29, "1. Section 142 numbered", "IndiaCode")
    ordinance = span("am15", 38, "1. (1) This Ordinance", "jftLV")
    day = span("am15", 38, "New Delhi, the 15th June")
    instruction = span("am15", 39, "3. In the principal Act", "“(2)")
    history = span("place", 27, "amendments were made", "The newly inserted")
    proof = [dates, ordinance, day, instruction, history]
    old = [
        a(29, "142. Cognizance", "1[(1)]"),
        a(29, "Notwithstanding anything contained in the Code", "3[(2)"),
    ]
    new = [a(29, "142. Cognizance", "4[142A.")]
    add(
        "NI 142",
        "Cognizance of offences",
        new,
        proof,
        [["2015-06-14", "Reconstructed", 1], ["2015-06-15", "Reconstructed", 1]],
        "2015-06-15",
    )
    sections["NI 142"]["prior"] = old
    add(
        "NI 142A",
        "Transfer of pending cases",
        [
            a(29, "142A. Validation", "1. Section 142 numbered"),
            a(30, "whether those cheques", "1[143."),
        ],
        [
            dates,
            ordinance,
            day,
            span("am15", 39, "4. In the principal Act", "‘‘142A."),
            history,
        ],
        [["2015-06-14", "Before insertion", 0], ["2015-06-15", "Reconstructed", 1]],
        "2015-06-15",
    )
    for key, consolidated, foot in [
        (
            "NI 143A",
            [
                a(
                    30,
                    "(1) Notwithstanding anything contained in the Code of Criminal Procedure, 1973,",
                    "1. Ins. by Act 55",
                ),
                a(31, "(5) The interim", "] 144."),
            ],
            a(30, "2. Ins. by Act 20", "IndiaCode"),
        ),
        (
            "NI 148",
            [a(31, "148. Power", "] 1. Ins.")],
            a(31, "1. Ins. by Act 20", "IndiaCode"),
        ),
    ]:
        row = sections[key]
        row["evidence"] += consolidated + [foot]
        x = " ".join(map(text, row["body"]))
        y = " ".join(map(text, consolidated))
        left = x[x.index("(") :]
        right = y[y.index("(") :]
        row["audit"] = {
            "byteExact": left == right,
            "spaceInsensitive": "".join(left.split()) == "".join(right.split()),
            "comparison": consolidated,
        }
    for num, title, start, end in [
        ("301", "Death of another person", "301. Culpable", "302. Punishment"),
        ("304", "Culpable homicide", "304. Punishment", "2[304A."),
        ("304A", "Death by negligence", "304A. Causing", "3[304B."),
    ]:
        add(
            "IPC " + num,
            title,
            [span("ipc", 71, start, end)],
            [comm, save],
            [["2024-07-01", "Repealed · see savings", 0]],
            "2024-07-01",
        )
    for num, title, start, end in [
        ("100", "Culpable homicide", "100. Whoever causes death", "Murder. 101."),
        (
            "102",
            "Death of another person",
            "102. If a person",
            "Punishment for murder. (Change)",
        ),
        (
            "105",
            "Culpable homicide",
            "105. Whoever commits culpable",
            "Causing death by negligence. (Change)",
        ),
    ]:
        add(
            "BNS " + num,
            title,
            [span("bns", 0, start, end)],
            [comm, save],
            [["2024-07-01", "Reference snapshot", 1]],
            "2024-07-01",
        )
    for n, m in [("301", "102"), ("302", "103"), ("304", "105"), ("304A", "106")]:
        sections["IPC " + n]["candidate"] = "BNS " + m

    def card(doc, key, date, parties, last, decision, order, passage, more):
        def q(page, anchors):
            return span(doc, page, *anchors)

        fields = {
            "Court": span(
                doc,
                1,
                "IN THE SUPREME COURT",
                " (CRIMINAL" if doc == "place" else " CRIMINAL",
            ),
            "Parties": q(1, parties),
            "Decision": q(last, decision),
            "Order": q(last, order),
        }
        fields.update(
            {label: q(page, anchors) for label, (page, *anchors) in more.items()}
        )
        cases.append(
            dict(
                id=doc,
                date=date,
                links={key: "Interpretation"},
                fields=fields,
                passages=[[key, "Analysis", q(passage[0], passage[1:])]],
            )
        )

    card(
        "base",
        "NI 139",
        "2019-04-09",
        ("BASALINGAPPA", "J U D"),
        36,
        ("April 09, 2019", "."),
        ("30. In result", "...."),
        (28, "(ii) The presumption", "(iii) To rebut"),
        {"Bench": (36, "(ASHOK BHUSHAN", "New Delhi")},
    )
    card(
        "deswal",
        "NI 148",
        "2019-05-29",
        ("Surinder Singh Deswal", "J U D"),
        22,
        ("MAY 29", "."),
        ("The instant appeals", "…"),
        (17, "Therefore, considering", "If such a purposive"),
        {"Bench and date": (22, "[M.R. SHAH]")},
    )
    card(
        "place",
        "NI 142",
        "2025-03-06",
        ("M/s Shri", "WITH T.P."),
        87,
        ("March 6th", "."),
        ("67. In the result", "68. Pending"),
        (85, "62. A conjoint", "63. The strong"),
        {
            "Bench": (87, "(J. B.", "New Delhi"),
            "Citation": (1, "2025 INSC", "REPORTABLE"),
        },
    )
    cases[0]["date"] = "2019-07-30"
    cases[1]["date"] = "2024-03-15"
    cases[1]["fields"]["Precedent discussed"] = span(
        "rakesh", 14, "In the case of Surinder", "After considering"
    )
    for c in cases[:2]:
        c["cites"] = {
            "deswal": c["fields"][
                "Precedent compared" if c["id"] == "raja" else "Precedent discussed"
            ]
        }
    for k, row in sections.items():
        row["labels"] = [
            {
                "am15": "Ordinance",
                "place": "Legislative history",
                "act15": "India Code",
                "amend": "Amendment",
                "bn": "Notification",
                "bns": "Savings",
                "raja": "Court record",
            }[spans[i]["doc"]]
            for i in row["evidence"]
        ]
