"use strict";
const menus21 = {
  Research: [
    ["Ask Kaal", "Find court passages for a question"],
    ["Judgment X-Ray", "Read a PDF alongside its evidence"],
    ["Research", "Search a specific provision"],
    ["Compare judgments", "Inspect wording side by side"],
  ],
  Library: [
    ["Reader", "Look up a section by date"],
    ["Library", "Browse Acts and court records"],
    ["Time Machine", "Compare two dates"],
    ["Citations", "Trace case and section links"],
  ],
  Workspace: [
    ["Recent documents", "Return to judgments opened in this tab"],
    ["Workspace · My matters", "Organise saved passages"],
    ["Bookmarks", "Return to dated provisions"],
    ["Watchlist", "Check for local changes"],
    ["Private notebook", "Create or unlock an encrypted copy"],
  ],
  Tools: [
    ["Lint · OCR", "Check a policy for statutory references"],
    ["Citation Doctor", "Check a citation or passage"],

    ["Trust Centre", "Privacy and integrity checks"],
    ["Help Centre", "Search the user guide"],
  ],
};
const action21 = (name) => () => {
  closeMenu();
  $("dialog").close();
  if (name === "Bookmarks") return saved21();
  features()[name]();
};
function closeMenu() {
  $("mega").hidden = true;
  $("menu21").classList.remove("expanded");
  $("drawer").setAttribute("aria-expanded", "false");
  for (const b of $("menu21").children)
    b.setAttribute("aria-expanded", "false");
}
function leave21() {
  closeMenu();
  $("work").hidden = true;
  $("page").replaceChildren();
  document.documentElement.classList.remove("inWork");
}
function page21(panel) {
  closeMenu();
  $("dialog").close();
  halt();
  document.documentElement.classList.remove("focused");
  document.documentElement.classList.add("inWork");
  $("work").hidden = false;
  $("page").replaceChildren(panel);
  const title = panel.querySelector("h2")?.textContent || "Library";
  $("bread").replaceChildren(
    button("Home", home),
    make("span", " / "),
    make("strong", title.length > 55 ? "Judgment X-Ray" : title),
    button("Help", help21),
  );
  $("page").tabIndex = -1;
  $("page").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function help21() {
  const p = studio(
    "Help Centre",
    "Search a task or open the relevant tool. Quick Find opens features. Search for a law under Legislation on Home.",
  );
  const box = make("input"),
    list = make("div");
  box.placeholder = "Search help";
  box.type = "search";
  box.setAttribute("aria-label", "Search help");
  const tips = [
    [
      "Ask Kaal",
      "Ask a question about selected provisions. Read the surrounding page to check the speaker and wording.",
    ],
    [
      "Judgment X-Ray",
      "Search by filename, heading or exact phrase. Open a public PDF to ask questions about it. Use the page controls or select a passage to inspect context. Source links may open a large download.",
    ],
    [
      "Upload judgment",
      "Choose one public PDF up to 4 MiB and 60 pages. English OCR attempts up to six low-text pages. Close the workspace to discard the session. Never use client files.",
    ],
    [
      "Reader",
      "Select an Act and section and enter a date. The timeline snaps to recorded events. Check the margin for commencement, gaps and savings. Original documents downloads the archived PDF.",
    ],
    [
      "Time Machine",
      "Compare recorded versions across dates. Outside coverage means the archive cannot answer.",
    ],
    [
      "Citation Doctor",
      "Match a citation against catalogue fields, or a passage against 52 local texts. Missing matches are inconclusive.",
    ],
    [
      "Workspace · My matters",
      "Save a selection or court passage. Ordinary notes persist unencrypted. An encrypted copy keeps the original in place.",
    ],
    [
      "Private notebook",
      "Unlock a .kaal export with its passphrase. Download changes before closing or five minutes of inactivity.",
    ],
    [
      "Lint · OCR",
      "Check public TXT, DOCX or PDF samples for references. Review OCR and the source wording. Masking only affects the copied text.",
    ],
    [
      "Trust Centre",
      "Check signed file fingerprints. This cannot independently authenticate legal status.",
    ],
    [
      "Data Studio",
      "View coverage and the unreviewed queue. Discovery records stay separate from Research.",
    ],
  ];
  box.oninput = () => {
    list.replaceChildren();
    for (const [label, text] of tips)
      if (
        (label + " " + text).toLowerCase().includes(box.value.toLowerCase())
      ) {
        const r = make("section", "", "helpRow");
        r.append(button(label + " →", action21(label)), make("p", text));
        list.append(r);
      }
    if (!list.children.length)
      list.textContent = "No matching task. Try PDF, date or citation.";
  };
  p.append(box, list);
  box.oninput();
  box.focus();
}
function saved21() {
  const p = studio(
    "Bookmarks",
    "Choose Bookmark in the Reader to save a provision and date.",
  );
  const saved = [...$("saved").children];
  p.append(
    flow(
      ...saved.map((b) => button(b.textContent, () => b.click())),
      button("Open reader", action21("Reader")),
    ),
  );
}
function resume21() {
  const box = $("resume21");
  if (!box) return;
  const buttons = [];
  if (files.length > 1 || files.some((f) => f.clips.length))
    buttons.push(button("My matters", openFiles));
  if ($("saved").childElementCount) buttons.push(button("Bookmarks", saved21));
  if (getWatch().length) buttons.push(button("Watchlist", watchList));
  for (const t of docTabs.slice(0, 3))
    buttons.push(button(t.title.slice(0, 33), () => split(t.source)));
  box.hidden = !buttons.length;
  box.replaceChildren(make("strong", "Continue research"), ...buttons);
}
function uploadHome() {
  home();
  mode21("Upload");
  $("file21").focus();
}
let kind21 = "Ask Kaal";
function mode21(k) {
  kind21 = k;
  const f = $("query21"),
    q = f.querySelector("input");
  q.value = "";
  for (const b of $("modes21").children)
    b.setAttribute("aria-pressed", b.textContent === k);
  const examples = {
    "Ask Kaal": [
      "Is interim compensation mandatory?",
      "territorial jurisdiction",
    ],
    Legislation: ["NI 143A on 2018-09-01", "IPC 302 on 2024-07-01"],
    Judgments: ["2024 INSC 199", "Raja"],
    Upload: [],
  }[k];
  f.hidden = k === "Upload";
  $("drop21").hidden = k !== "Upload";
  document.querySelector(".finder").hidden = k !== "Legislation";
  q.placeholder = examples[0] || "";
  $("examples21").replaceChildren(
    ...examples.map((t) =>
      button(t, () => {
        q.value = t;
        f.requestSubmit();
      }),
    ),
  );
  if (k === "Upload")
    $("examples21").textContent =
      "Public PDFs only · 4 MiB · 60 pages · local processing";
  if (!f.hidden && document.activeElement?.parentElement === $("modes21"))
    q.focus();
}
function parse21(q) {
  const refs = references(q);
  const ref = refs[0]?.key;
  const warn = (t) => {
    $("examples21").textContent = t;
  };
  if (
    refs.length > 1 ||
    (ref &&
      /(?:and|,|&)\s*(?:section\s*)?\d+[a-z]?\b/i.test(
        q.replace(/\d{4}-\d{2}-\d{2}/g, ""),
      ))
  )
    return warn("Choose one provision at a time. No results were selected.");
  if (refs[0]?.sub)
    return warn(
      "This lookup covers whole sections only. Search the parent section and check the subsection in the original.",
    );

  const d = q.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  const natural = q.match(
    /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/i,
  );
  const date =
    d ||
    (natural &&
      [
        natural[3],
        String(
          1 +
            "jan feb mar apr may jun jul aug sep oct nov dec"
              .split(" ")
              .indexOf(natural[2].slice(0, 3).toLowerCase()),
        ).padStart(2, "0"),
        natural[1].padStart(2, "0"),
      ].join("-"));
  if (ref) {
    const days =
      q.match(/\b(?:\d{4}-\d\d-\d\d|\d{1,2}\s+[a-z]+\s+\d{4})\b/gi) || [];
    if (days.length > 1)
      return warn("Choose one date. Use Time Machine to compare dates.");
    if (
      !date &&
      /\b(?:on|as of|before|after|today|currently|now|latest|current|\d{4})\b|\d[./-]\d/i.test(
        q.slice(refs[0].end) + " " + q.slice(0, refs[0].start),
      )
    )
      return warn(
        "Supply a single date as YYYY-MM-DD. Current law is not verified.",
      );
    if (date && /\b(before|after|between|since|until|from)\b/i.test(q))
      return warn("Specify an exact date. Use Time Machine to compare dates.");
    if (date && !data.sections[ref])
      return warn("No dated text is available for that provision.");
  }
  if (ref && date && data.sections[ref]) {
    try {
      lookup(data.sections[ref], date);
    } catch {
      $("examples21").textContent = "Enter a valid date in YYYY-MM-DD format.";
      return;
    }
    mode = "read";
    return choose(ref, date);
  }
  if (/\b\d{4}\s+INSC\s+\d+\b/i.test(q)) return archiveDesk(q, "Verify");
  if (
    kind21 === "Legislation" ||
    /^(NI|IPC|BNS)\s*(section|§)?\s*\d+[A-Z]?$/i.test(q)
  ) {
    if (ref && data.sections[ref] && !date && !/\d{4}/.test(q)) {
      mode = "read";
      return choose(ref);
    }
    return archiveDesk(ref || q, "Acts");
  }
  if (kind21 === "Judgments" || /\s(vs?\.|versus)\s/i.test(q))
    return archiveDesk(q, "Directory");
  ask(q, true);
}
function setup21() {
  const dust = make("div", "", "dust25");
  dust.setAttribute("aria-hidden", "true");
  for (let n = 0; n < 19; n++) {
    const point = make("i");
    point.style.left = ((n * 37) % 100) + "%";
    point.style.top = ((n * 53) % 98) + "%";
    point.style.animationDelay = -n * 0.74 + "s";
    dust.append(point);
  }
  document.querySelector(".cover").append(dust);
  const header = document.querySelector("header"),
    menu = $("menu21"),
    mega = $("mega");
  document.querySelector(".brand").onclick = (e) => {
    e.preventDefault();
    home();
  };
  $("drawer").onclick = () => {
    if (menu.classList.contains("expanded")) closeMenu();
    else {
      menu.classList.add("expanded");
      $("drawer").setAttribute("aria-expanded", "true");
    }
  };
  let hover;
  for (const [group, items] of Object.entries(menus21)) {
    const open = () => {
      for (const x of menu.children)
        x.setAttribute("aria-expanded", x === trigger);
      const title = make("div", "", "menuIntro");
      title.append(
        make("small", "KAAL   /   INDIA"),
        make("h2", group),
        button("Upload a judgment ↗", () => {
          closeMenu();
          uploadHome();
        }),
      );
      const links = make("div", "", "menuLinks");
      items.forEach(([label, sub], i) => {
        const b = button("", action21(label));
        b.append(
          make("span", "0" + (i + 1)),
          make("strong", label),
          make("small", sub),
        );
        links.append(b);
      });
      mega.replaceChildren(title, links);
      mega.hidden = false;
    };
    const trigger = button(group + "  ⌄", () => {
      clearTimeout(hover);
      if (
        trigger.ariaExpanded === "true" &&
        matchMedia("(max-width:760px)").matches
      ) {
        mega.hidden = true;
        trigger.ariaExpanded = "false";
      } else open();
    });
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "mega");
    menu.append(trigger);
    trigger.onpointerenter = (e) => {
      if (e.pointerType === "mouse" && innerWidth > 760) {
        clearTimeout(hover);
        hover = setTimeout(open, 190);
      }
    };
    trigger.onpointerleave = () => clearTimeout(hover);
    trigger.onkeydown = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        open();
        mega.querySelector(".menuLinks button").focus();
      }
    };
    const col = make("div");
    col.append(
      make("strong", group),
      ...items.map(([k]) => button(k, action21(k))),
    );
    $("links21").append(col);
  }
  header.onpointerleave = () => {
    if (innerWidth > 760 && !mega.contains(document.activeElement)) closeMenu();
  };
  document.addEventListener("pointerdown", (e) => {
    if (!header.contains(e.target)) closeMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("dialog").open) {
      if (!mega.hidden || menu.classList.contains("expanded")) closeMenu();
      else if (!$("work").hidden) home();
    }
  });
  document.addEventListener("focusin", (e) => {
    if (!header.contains(e.target)) closeMenu();
  });
  window.addEventListener(
    "scroll",
    () => {
      header.classList.toggle("compact", scrollY > 110);
      $("progress21").value =
        scrollY /
        Math.max(1, document.documentElement.scrollHeight - innerHeight);
    },
    { passive: true },
  );
  for (const k of ["Ask Kaal", "Legislation", "Judgments", "Upload"])
    $("modes21").append(button(k, () => mode21(k)));
  mode21("Ask Kaal");
  $("query21").onsubmit = (e) => {
    e.preventDefault();
    const q = e.target.querySelector("input").value.trim();
    if (q) parse21(q);
  };
  $("help21").onclick = help21;
  function load(files) {
    if (
      files.length !== 1 ||
      !files[0].name.toLowerCase().endsWith(".pdf") ||
      files[0].size > 4194304
    ) {
      mode21("Upload");
      $("examples21").textContent = "Select one public PDF up to 4 MiB.";
      return;
    }
    split(files[0]);
  }
  $("file21").onchange = (e) => {
    load(e.target.files);
    e.target.value = "";
  };
  $("home").ondragover = (e) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      $("home").classList.add("dragging");
    }
  };
  $("home").ondragleave = (e) => {
    if (!$("home").contains(e.relatedTarget))
      $("home").classList.remove("dragging");
  };
  $("home").ondrop = (e) => {
    e.preventDefault();
    $("home").classList.remove("dragging");
    load(e.dataTransfer.files);
  };
  new MutationObserver(resume21).observe($("saved"), { childList: true });
  resume21();
  highlights21();
  const obs = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      obs.disconnect();
      stats21();
    },
    { rootMargin: "300px" },
  );
  obs.observe($("counts21"));
}
async function stats21() {
  try {
    const [v, h, d, j] = await Promise.all(
      ["volumes", "provisions", "directory", "judgments"].map(loadIndex),
    );
    for (const [label, n, go] of [
      ["Catalogue rows", d.records.length, () => archiveDesk("", "Directory")],
      ["Archive texts", v.length, () => judges()],
      ["Page entries", v.reduce((s, r) => s + r.pages, 0), inventory],
      ["Court PDFs", Object.keys(j).length, () => archiveDesk("", "Judgments")],
      [
        "Section headings",
        Object.keys(h).length,
        () => archiveDesk("", "Acts"),
      ],
    ]) {
      const b = button("", go),
        value = make("strong", n.toLocaleString("en-IN"));
      b.append(value, make("span", label));
      $("counts21").append(b);
      if (motionOn)
        value.animate(
          [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 450 },
        );
    }
  } catch {
    $("counts21").textContent = "Inventory unavailable.";
  }
}
function highlights21() {
  const box = $("features21"),
    c = data.cases[0],
    s = c.passages[0][2],
    q = "Is interim compensation mandatory?";
  const chapter = (label, title, desc, cta, fn) => {
    const r = make("section", "", "chapter"),
      copy = make("div"),
      demo = make("div", "", "demo");
    copy.append(
      make("small", label),
      make("h2", title),
      make("p", desc),
      button(cta + " →", fn),
    );
    r.append(copy, demo);
    box.append(r);
    return demo;
  };
  const a = chapter(
    "I   /   ASK KAAL",
    "Follow the evidence.",
    "Search selected passages from nine decisions. Check it against the original page.",
    "Ask a question",
    () => ask(),
  );
  a.append(
    button(q, () => ask(q, true)),
    make("small", "SAMPLE PASSAGE   /   " + c.passages[0][0]),
    localEvidence(s, recordName(c.id)),
    button("Search selected passages →", () => ask(q, true)),
  );
  const x = chapter(
    "II   /   JUDGMENT X-RAY",
    "Read in context.",
    "Move from a case field to its original page, or drop a public PDF anywhere on this page.",
    "Upload PDF",
    uploadHome,
  );
  const preview = make("blockquote"),
    bar = flow();
  let sid;
  function select(k) {
    sid = c.fields[k];
    preview.textContent = quote(sid);
    for (const b of bar.children)
      b.setAttribute("aria-pressed", k === b.textContent);
  }
  for (const k of ["Parties", "Bench", "Order"]) {
    const b = button(k, () => select(k));
    b.onfocus = b.onpointerenter = () => select(k);
    bar.append(b);
  }
  select("Parties");
  x.append(
    bar,
    preview,
    button("Open source page →", () =>
      split(c.id, data.spans[sid].page, quote(sid)),
    ),
  );
  const t = chapter(
    "III   /   LAW THROUGH TIME",
    "Trace a change.",
    "Move between documented events. Inspect the evidence behind a date.",
    "Compare dates",
    time2,
  );
  const events = Object.entries(data.sections)
    .flatMap(([k, r]) => r.milestones.map((m) => [...m, k]))
    .sort(([a], [b]) => a.localeCompare(b));
  const days = [...new Set(events.map((x) => x[0]))],
    r = make("input"),
    details = make("div");
  r.type = "range";
  r.min = 0;
  r.max = days.length - 1;
  r.value = 0;
  r.setAttribute("aria-label", "Historical event");
  r.oninput = () => {
    const d = days[+r.value];
    r.setAttribute("aria-valuetext", pretty(d));
    details.replaceChildren(make("h3", pretty(d)));
    for (const [, label, id, k] of events.filter((x) => x[0] === d)) {
      details.append(
        localEvidence(id, k + " · " + label),
        button("Read " + k + " →", () => {
          mode = "read";
          choose(k, d);
        }),
      );
    }
  };
  r.oninput();
  t.append(r, details);
}
