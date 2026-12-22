"use strict";
const $ = (id) => document.getElementById(id),
  make = (tag, t = "", cls = "") => {
    const e = document.createElement(tag);
    e.textContent = t;
    e.className = cls;
    return e;
  };
function button(t, fn) {
  const b = make("button", t);
  b.onclick = fn;
  return b;
}
function link(t, url) {
  const a = make("a", t);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
const names = {
  NI: "Negotiable Instruments Act, 1881",
  IPC: "Indian Penal Code, 1860",
  BNS: "Bharatiya Nyaya Sanhita, 2023",
};
let data,
  key = "NI 143A",
  mode = "read",
  used = new Set(),
  db;
function quote(id) {
  const p = data.spans[id],
    t = data.docs[p.doc].pages[p.page];
  if (!(p.start >= 0 && p.start < p.end && p.end <= t.length))
    throw Error("Invalid source span");
  return t.slice(p.start, p.end);
}
function evidence(id, title) {
  used.add(id);
  const p = data.spans[id],
    d = data.docs[p.doc],
    e = make("details");
  e.dataset.id = id;
  e.append(
    make("summary", title + " · " + (p.page ? "p. " + p.page : "HTML")),
    make("p", quote(id)),
    make(
      "code",
      id + " · [start, end)\n" + d.fetched + " · SHA-256 " + d.sha256,
    ),
    link(d.title, d.url),
  );
  if (p.page)
    e.append(
      " · ",
      link("Page copy", "pages/" + p.doc + "-" + p.page + ".pdf"),
    );
  if (p.page) e.append(button("Inspect page", () => inspect(id)));
  return e;
}
function permalink() {
  return "#" + new URLSearchParams({ section: key, on: $("date").value });
}
function choose(k, date) {
  halt();
  $("narrow").value = "";
  window.scrollTo(0, 0);
  key = k;
  const row = data.sections[k];
  $("date").value = date || row.events.at(-1)[0];
  $("second").hidden = true;
  $("dialog").close();
  render();
}
function render() {
  leave21();
  $("annotate").hidden = true;
  requestNumber++;
  $("explorer").hidden = true;
  $("graph").setAttribute("aria-pressed", "false");
  $("pack").disabled = false;
  document.body.className = mode;
  $("home").hidden = true;
  $("homeBtn").setAttribute("aria-pressed", "false");
  document.querySelector("main").hidden = false;
  $("size").hidden = mode === "lint";
  $("focus").hidden = mode !== "read";
  $("focus").textContent = document.documentElement.classList.contains(
    "focused",
  )
    ? "Exit focus"
    : "Focus";
  $("compare").setAttribute("aria-pressed", !$("second").hidden);
  if (!$("date").value) {
    $("msg").textContent = "Enter a valid date to load a snapshot.";
    $("pack").disabled = true;
    return;
  }
  used.clear();
  $("msg").textContent = "";
  const row = data.sections[key],
    date = $("date").value,
    now = lookup(row, date),
    t = $("text"),
    n = $("notes");
  history.replaceState(null, "", permalink());
  for (const x of ["read", "research", "lint"])
    $(x).setAttribute("aria-pressed", x === mode);
  $("contents").parentElement.hidden = mode === "lint";
  document.querySelector("main").classList.toggle("checking", mode === "lint");
  $("reader").hidden = mode === "lint";
  $("lab").hidden = mode !== "research";
  $("checker").hidden = $("review").hidden = mode !== "lint";
  $("deskName").textContent =
    mode === "research" ? "02 / Case research" : "02 / Statute reader";
  $("railName").textContent = mode === "lint" ? "03 / Limits" : "03 / Evidence";
  $("railTitle").textContent =
    mode === "lint" ? "What gets checked" : "Source pages";
  $("actions").hidden = mode === "lint";
  $("compare").hidden = mode === "lint";
  $("save").hidden = mode === "lint";
  $("contents").replaceChildren();
  for (const a of Object.keys(names)) {
    $("contents").append(make("p", names[a], "quiet"));
    for (const [k, v] of Object.entries(data.sections))
      if (k.startsWith(a + " ")) {
        const b = button("", () => choose(k));
        b.dataset.search = (names[a] + " " + k + " " + v.title).toLowerCase();
        b.append(make("span", "§ " + k.split(" ")[1]), make("span", v.title));
        b.setAttribute("aria-pressed", k === key);
        $("contents").append(b);
      }
  }
  narrow();
  $("heading").replaceChildren(
    make("div", names[key.split(" ")[0]], "eyebrow"),
    make("h1", row.title),
    make("span", "§ " + key.split(" ")[1], "folio"),
  );
  t.replaceChildren(
    make("span", now.status, "badge"),
    make(
      "small",
      "As of " +
        pretty(date) +
        " · Unverified · Sample ends " +
        pretty(row.until),
      "quiet",
    ),
  );
  $("sourceView").replaceChildren();
  if (mode !== "lint") preview(row);
  n.replaceChildren(
    make(
      "p",
      "Selected sources only. No continuous amendment audit. Source text uses collapsed whitespace. Inspect original pages for extraction errors.",
    ),
  );
  if (mode === "lint") {
    n.replaceChildren(
      make(
        "p",
        "Checks explicit references to the three indexed Acts. Up to 100 matches. A missing flag does not establish validity.",
      ),
    );
    scan();
    return;
  }
  if (row.audit)
    n.append(
      make(
        "p",
        "The archived extracts differ from the comparison text. This may reflect formatting or extraction. Commencement notification missing. Check both originals.",
      ),
    );
  if (!row.evidence.length)
    n.append(
      make(
        "p",
        "Only a reference extract is available. No independent commencement record is attached.",
      ),
    );

  enhancements(row, now, n);
  if (!now.ids.length) {
    const notice = make("section", "", "notice"),
      status = now.status;
    const outside = status === "Outside coverage",
      repealed = status.startsWith("Repealed");
    let title, explanation;
    if (outside) {
      title = "This date is outside the archive";
      explanation =
        "Kaal cannot confirm the wording or status on this date. The archive for " +
        key +
        " covers " +
        pretty(row.events[0][0]) +
        (row.until !== row.events[0][0]
          ? " to " + pretty(row.until)
          : " only") +
        ".";
    } else if (repealed) {
      title = "Why the former wording is hidden";
      explanation =
        "The archive records a repeal on this date. A savings clause can preserve the effect of earlier law for certain matters. Kaal cannot tell whether that applies to yours.";
    } else if (status.startsWith("Enacted")) {
      title = "Passed, but not yet in effect";
      explanation =
        "The amendment had been enacted by this date. The archive records a later start for this section, so its wording is shown separately below.";
    } else {
      title = "This section had not been added yet";
      explanation =
        "The selected date comes before the recorded addition of this section. You can inspect the later wording below.";
    }
    notice.append(make("h2", title), make("p", explanation));
    const target = row.events.at(-1)[0];
    if (!repealed)
      notice.append(
        button("Open " + pretty(target) + " →", () => choose(key, target)),
      );
    else
      notice.append(
        evidence(row.evidence[1], "Read the savings clause"),
        evidence(row.evidence[0], "See the commencement notification"),
      );
    if (!outside) {
      const details = make("details");
      details.append(
        make(
          "summary",
          repealed
            ? "Earlier wording · reference only"
            : "Later wording · not in force on this date",
        ),
      );
      for (const id of row.body) details.append(evidence(id, "Source wording"));
      notice.append(details);
      if (!repealed)
        notice.append(
          evidence(row.milestones.at(-1)[2], "Source for the start date"),
        );
    }
    t.append(notice);
  }
  const previous =
    !$("second").hidden && $("other").value
      ? lookup(row, $("other").value)
      : null;
  if (previous) {
    t.append(
      make("p", "Compared with " + $("other").value + " · " + previous.status),
    );
    if ([previous, now].some((x) => x.status === "Outside coverage"))
      t.append(make("p", "Comparison unavailable outside coverage."));
    else if (previous.ids.join() === now.ids.join())
      t.append(make("p", "Same stored spans."));
    else
      for (const id of previous.ids.filter((x) => !now.ids.includes(x)))
        t.append(make("del", quote(id), "law"));
  }
  for (const id of now.ids) {
    const par = make("p", "", "law");
    const added =
      previous &&
      previous.status !== "Outside coverage" &&
      !previous.ids.includes(id);
    const body = make(added ? "ins" : "span");
    for (const [i, part] of quote(id)
      .split(/ (?=\([2-9ab]\) [A-Za-z])/)
      .entries()) {
      if (i) body.append(make("span", " ", "break"));
      body.append(part);
    }
    body.dataset.anchor = id;
    par.append(body);
    const marker = button("→", () => {
      const e = [...n.querySelectorAll("details")].find(
        (x) => x.dataset.id === id,
      );
      if (data.spans[id].page) {
        inspect(id);
        return;
      }
      e.open = true;
      e.scrollIntoView({ block: "center" });
      e.querySelector("summary").focus({ preventScroll: true });
    });
    marker.className = "marker";
    marker.setAttribute("aria-label", "View source excerpt");
    par.append(marker);
    t.append(par);
  }
  row.evidence.forEach((id, i) => n.append(evidence(id, row.labels[i])));
  row.body.forEach((id) => n.append(evidence(id, "Source text")));
  (row.prior || []).forEach((id) => n.append(evidence(id, "Earlier fragment")));
  deskRefresh();
  if (mode === "research") search();
}
let requestNumber = 0;
async function search() {
  for (const i of $("dates").querySelectorAll("input")) i.onchange();
  const box = $("results");
  const prompts = {
    "NI 143A": ["mandatory", "prospective"],
    "NI 148": ["deposit", "exceptional circumstances"],
    "NI 139": ["presumption"],
    "NI 142": ["territorial jurisdiction"],
    "NI 141": ["liability"],
    "NI 147": ["consent"],
    "NI 138": ["inquiry"],
    "NI 143": ["summary trial"],
  };
  $("prompts").replaceChildren(
    ...(prompts[key] || []).map((q) =>
      button(q, (e) => {
        e.preventDefault();
        $("question").value = q;
        $("query").requestSubmit();
      }),
    ),
  );
  box.replaceChildren();
  const rows = data.cases.flatMap((c) =>
    c.passages.filter((p) => p[0] === key).map((p) => [...p, c]),
  );
  const id = ++requestNumber,
    q = $("question").value.trim(),
    method = $("method").value;
  const seen = new Set();
  let hits;
  $("pack").disabled = true;
  $("searchState").textContent =
    method !== "keyword" && q ? "Looking for relevant passages…" : "Searching…";
  try {
    hits = await checked26(rows, q, method);
    if (id !== requestNumber) return;
    $("searchState").textContent =
      rows.length +
      " curated passages · " +
      new Set(hits.map((h) => h.row[3].id)).size +
      " matching decisions";
  } catch (error) {
    if (id !== requestNumber) return;
    hits = await checked26(rows, q, "keyword");
    $("searchState").textContent =
      "Local model unavailable. Showing keyword matches.";
    console.error(error);
  }
  if (!hits.length)
    $("searchState").textContent =
      "Insufficient evidence in the selected passages for this provision. Check the section and search wording.";
  if (id !== requestNumber) return;
  $("pack").disabled = false;
  for (const {
    row: [, role, id, c],
    sim,
    partial,
    heading,
    lexical,
    score,
    neural,
  } of hits) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    const f = c.fields;
    const entry = make("section", "", "decision");
    box.append(entry);
    entry.append(
      make(
        "div",
        "Decision " + String(seen.size).padStart(2, "0") + " / " + role,
        "kicker",
      ),
      make("h2", quote(f.Parties)),
      make("small", quote(f.Decision) + " · " + role + " · " + c.links[key]),
      make(
        "small",
        partial
          ? "Partial wording match. Check the full context."
          : heading
            ? "Some search words match the section title only."
            : "Check the original speaker and context.",
      ),
      make("blockquote", quote(id)),
      evidence(id, "Matched passage"),
    );
    const decision = c.date;
    const snapshot = lookup(data.sections[key], decision);
    entry.append(
      make(
        "p",
        "Decision date snapshot · " +
          snapshot.status +
          " / Interpreted version and change flag unverified.",
        "quiet",
      ),
    );
    const card = make("details");
    card.append(make("summary", "Case card · manually selected excerpts"));
    for (const [k, v] of Object.entries(f)) card.append(evidence(v, k));
    card.append(
      make(
        "p",
        "Confidence uncalibrated. Omitted fields unverified. Only the linked passage was ranked.",
      ),
    );
    decisionTools(entry, c, id, q, sim, score, role);

    entry.append(
      card,
      button("Judgment X-Ray", () =>
        split(c.id, data.spans[id].page, quote(id)),
      ),
      button("Read full PDF", () => viewer(c.id, data.spans[id].page)),
      button("Inspect matched page →", () => inspect(id)),
    );
  }
  paintNotes();
  if (scrollTarget?.id === requestNumber) {
    const target = scrollTarget;
    scrollTarget = null;
    requestAnimationFrame(() => {
      if (requestNumber === target.id) window.scrollTo(0, target.y);
    });
  }
  if (!rows.length) {
    box.append(
      make(
        "p",
        "No court passages have been indexed for " +
          key +
          ". Try a section with indexed decisions.",
      ),
      button("Open NI 143A →", () => {
        $("question").value = "";
        choose("NI 143A");
      }),
    );
  } else if (!seen.size)
    box.append(
      make(
        "p",
        "No matching court passage in this sample. Clear the question to see all indexed passages for this section.",
      ),
    );
}
function scan() {
  if (!$("date").value) return;
  const refs = references($("clause").value),
    flags = $("flags");
  flags.replaceChildren();
  const value = $("clause").value,
    marked = $("marked");
  marked.replaceChildren();
  $("length").textContent = value.length + " characters";
  $("count").textContent = refs.length + " found";
  let cursor = 0;
  if (refs.length)
    marked.append(make("div", "Select a reference to review", "kicker"));
  if (!refs.length)
    flags.append(make("p", "No supported citation pattern detected."));
  for (const ref of refs) {
    const out = make("section", "", "finding");
    if (pageStarts.length)
      out.append(
        make(
          "small",
          "PDF page " + (pageStarts.findLastIndex((s) => s <= ref.start) + 1),
          "kicker",
        ),
      );
    out.tabIndex = -1;
    flags.append(out);
    const hit = button(value.slice(ref.start, ref.end), () => {
      out.focus();
      out.scrollIntoView({
        block: "center",
        behavior: motionOn ? "smooth" : "instant",
      });
    });
    marked.append(value.slice(cursor, ref.start), hit);
    cursor = ref.end;
    const row = data.sections[ref.key],
      k = ref.key;
    out.append(
      make("h2", k + ref.sub),
      make("small", "Input characters [" + ref.start + ", " + ref.end + ")"),
    );
    if (!row) {
      out.append(make("p", "Unknown reference. Ask a lawyer."));
      continue;
    }
    const date = $("date").value,
      st = lookup(row, date);
    out.append(
      make(
        "p",
        date +
          " · " +
          st.status +
          " · Ask a lawyer before relying on this reference.",
      ),
    );
    if (row.candidate && date >= "2024-07-01") {
      out.append(
        make(
          "p",
          "Compare " +
            row.candidate +
            " by wording. No automatic substitution. Review savings.",
        ),
        evidence(data.sections[row.candidate].body[0], "Candidate"),
      );
    }
    if (k === "BNS 106" && ref.sub === "(2)")
      out.append(
        make(
          "p",
          "Excluded from the displayed commencement notification. Later status unknown.",
        ),
      );
    if (!row.evidence.length)
      row.body.forEach((id) =>
        out.append(evidence(id, "Reference extract only")),
      );
    row.evidence.forEach((id, i) =>
      out.append(evidence(id, row.labels[i] || "Basis")),
    );
  }
  if (refs.length) marked.append(value.slice(cursor));
}
function show(...nodes) {
  if (
    nodes.length === 1 &&
    nodes[0]?.matches?.(".archiveDesk:not(.documentView), .files")
  )
    return page21(nodes[0]);
  $("modal").replaceChildren(...nodes);
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
}
function jump() {
  quick25();
}
function download(name, blob) {
  const a = make("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function bookmarks() {
  const req = db.transaction("marks").objectStore("marks").getAll();
  req.onsuccess = () =>
    $("saved").replaceChildren(
      ...req.result.map(({ k, d }) =>
        button(k + " · " + d, () => {
          mode = "read";
          choose(k, d);
        }),
      ),
    );
}
async function start() {
  data = await (await fetch("data.json")).json();
  for (const id in data.spans) quote(id);
  data.sections = Object.fromEntries(
    Object.entries(data.sections).sort(([a], [b]) =>
      a.split(" ")[0] === b.split(" ")[0]
        ? a.localeCompare(b, "en", { numeric: true })
        : Object.keys(names).indexOf(a.split(" ")[0]) -
          Object.keys(names).indexOf(b.split(" ")[0]),
    ),
  );
  const params = new URLSearchParams(location.hash.slice(1)),
    k = params.get("section"),
    d = params.get("on");
  let invalidLink = false;
  if (params.has("section") || params.has("on")) {
    try {
      if (
        !Object.hasOwn(data.sections, k) ||
        params.getAll("section").length !== 1 ||
        params.getAll("on").length > 1
      )
        throw Error();
      if (params.has("on")) lookup(data.sections[k], d);
    } catch {
      invalidLink = true;
    }
  }
  $("date").value = data.sections[key].events.at(-1)[0];
  if (!invalidLink && Object.hasOwn(data.sections, k)) {
    key = k;
    $("date").value = d;
    if (!$("date").value) $("date").value = data.sections[k].until;
  }
  for (const x of ["read", "lint", "research"])
    $(x).onclick = () => {
      halt();
      document.documentElement.classList.remove("focused");
      mode = x;
      window.scrollTo(0, 0);
      if (x === "lint") {
        $("second").hidden = true;
        $("date").value = "2024-07-01";
      } else if ($("checker").hidden === false) {
        $("date").value = data.sections[key].events.at(-1)[0];
      }
      render();
    };
  for (const id of ["date", "other"])
    $(id).onchange = () => {
      if (!$(id).value) {
        requestNumber++;
        used.clear();
        $("notes").replaceChildren();
        $("sourceView").replaceChildren();
        $("heading").replaceChildren();
        $("msg").textContent =
          "Enter a complete date. The previous view has been cleared.";
        $("text").replaceChildren();
        $("diff").replaceChildren();
        $("results").replaceChildren();
        $("pack").disabled = true;
        return;
      }
      if ($("date").value) render();
    };
  $("compare").onclick = () => {
    $("second").hidden = !$("second").hidden;
    const r = data.sections[key];
    if (!$("second").hidden)
      $("other").value =
        key.startsWith("NI 14") && r.audit ? "2018-08-31" : r.events[0][0];
    render();
  };
  let pause;
  $("method").onchange = render;
  $("question").oninput = () => {
    requestNumber++;
    clearTimeout(pause);
    $("pack").disabled = true;
    pause = setTimeout(() => {
      if (document.body.className === "research") render();
    }, 320);
  };
  $("query").onsubmit = (e) => {
    clearTimeout(pause);
    e.preventDefault();
    render();
  };
  for (const name of ["Event", "Filing", "Decision"]) {
    const label = make("label", name + " "),
      i = make("input"),
      o = make("small");
    i.type = "date";
    i.onchange = () =>
      (o.textContent = i.value
        ? " " + lookup(data.sections[key], i.value).status
        : "");
    label.append(i, o);
    $("dates").append(label);
  }
  $("sample").onclick = () => {
    $("file").value = "";
    $("clause").value = $("clause").defaultValue;
    scan();
  };
  let scale = 0;
  $("size").onclick = () => {
    scale = (scale + 1) % 3;
    document.documentElement.dataset.scale = String(scale);
    $("size").textContent = ["Aa", "Aa +", "Aa ++"][scale];
  };
  $("scan").onclick = scan;
  $("erase").onclick = () => {
    $("file").value = "";
    $("clause").value = "";
    $("clause").oninput();
  };
  $("clause").oninput = () => {
    $("flags").replaceChildren(
      make("p", "Check references to refresh this list."),
    );
    $("marked").replaceChildren();
    $("count").textContent = "Pending";
    $("length").textContent = $("clause").value.length + " characters";
  };
  setupRelease();
  $("jump").onclick = jump;
  document.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      jump();
    }
  };
  $("copy").onclick = async () => {
    const citation =
      names[key.split(" ")[0]] +
      " § " +
      key.split(" ")[1] +
      " · " +
      $("date").value +
      " · " +
      lookup(data.sections[key], $("date").value).status +
      " · unverified · " +
      location.href;
    try {
      await navigator.clipboard.writeText(citation);
      $("msg").textContent = "Citation copied.";
    } catch {
      $("msg").textContent = citation;
    }
  };
  $("print").onclick = originals;
  $("pack").onclick = pack;
  $("log").onclick = () =>
    show(
      make("h2", "Corrections log"),
      make("p", "Initial local edition. No published corrections recorded."),
    );
  $("error").onclick = () => {
    const t = make("textarea");
    t.placeholder = "Describe the discrepancy without client information.";
    show(
      make("h2", "Local error report"),
      t,
      button("Save report", () =>
        download("correction.txt", new Blob([permalink() + "\n" + t.value])),
      ),
    );
  };
  $("browseCases").onclick = citationExplorer;
  const req = indexedDB.open("kaal", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("marks");
  req.onsuccess = () => {
    db = req.result;
    bookmarks();
  };
  for (const x of ["save", "clear"])
    $(x).onclick = () => {
      if (!db) {
        $("msg").textContent = "Browser storage unavailable";
        return;
      }
      const store = db.transaction("marks", "readwrite").objectStore("marks");
      if (x === "save") store.put({ k: key, d: $("date").value }, permalink());
      else store.clear();
      bookmarks();
    };
  setupDesk();
  setupHome();
  initStudio();
  setupEdition();
  if (!invalidLink && Object.hasOwn(data.sections, k)) render();
  else home();
  setup21();
  if (invalidLink) {
    mode21("Legislation");
    $("examples21").textContent =
      "Invalid section or date in this link. No snapshot opened. Enter a section and a valid date.";
    $("finder21").scrollIntoView({ block: "center" });
  }
}
function pretty(d) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
function home() {
  leave21();
  resume21();
  requestNumber++;
  $("explorer").hidden = true;
  $("graph").setAttribute("aria-pressed", "false");
  halt();
  document.documentElement.classList.remove("focused");
  document.body.className = "landing";
  $("home").hidden = false;
  document.querySelector("main").hidden = true;
  history.replaceState(null, "", location.pathname);
  for (const id of ["read", "research", "lint", "homeBtn"])
    $(id).setAttribute("aria-pressed", id === "homeBtn");
  window.scrollTo(0, 0);
}
function setupHome() {
  $("homeBtn").onclick = home;
  $("narrow").oninput = narrow;
  $("tryResearch").onclick = () => {
    mode = "research";
    choose("NI 143A");
  };
  $("tryLint").onclick = () => $("lint").click();
  for (const [k, row] of Object.entries(data.sections)) {
    const o = make("option", k + " · " + row.title);
    o.value = k;
    $("pick").append(o);
  }
  $("pick").value = "NI 143A";
  $("pick").onchange = () => {
    const r = data.sections[$("pick").value];
    $("when").value = r.events.at(-1)[0];
    $("hint").textContent =
      "Sample coverage   /   " +
      pretty(r.events[0][0]) +
      (r.until === r.events[0][0] ? " only" : " – " + pretty(r.until));
  };
  $("pick").onchange();
  $("open").onsubmit = (e) => {
    e.preventDefault();
    mode = "read";
    choose($("pick").value, $("when").value);
  };
  for (const [id, name] of Object.entries(names)) {
    const keys = Object.keys(data.sections).filter((k) =>
      k.startsWith(id + " "),
    );
    const el = make("div", "", "volume");
    el.append(
      make("span", name.split(", ")[1]),
      make("strong", name.split(",")[0]),
    );
    const links = make("div");
    for (const k of keys)
      links.append(
        button("§ " + k.split(" ")[1], () => {
          mode = "read";
          choose(k);
        }),
      );
    el.append(links);
    $("collection").append(el);
  }
}
function narrow() {
  const q = $("narrow").value.toLowerCase().trim();
  for (const b of $("contents").querySelectorAll("button"))
    b.hidden = !b.dataset.search.includes(q);
  for (const p of $("contents").querySelectorAll("p")) {
    let el = p.nextElementSibling;
    p.hidden = true;
    while (el?.tagName === "BUTTON") {
      if (!el.hidden) p.hidden = false;
      el = el.nextElementSibling;
    }
  }
}
function preview(row) {
  const pages = [
    ...new Set(
      [...row.body, ...row.evidence]
        .map((i) => data.spans[i])
        .filter((p) => p.page)
        .map((p) => p.doc + "-" + p.page),
    ),
  ];
  let at = 0;
  function draw() {
    const name = pages[at],
      [doc, num] = name.split("-");
    const image = () => {
      const img = make("img");
      img.src = "assets/" + name + ".jpg";
      img.alt = data.docs[doc].title + " page " + num;
      return img;
    };
    const open = button("", () => {
      const a = make("a", "Download original PDF ↓", "solid");
      a.href = "/original/" + doc;
      a.download = "";
      show(make("h2", data.docs[doc].title + " · p. " + num), a, image());
    });
    open.className = "leaf";
    open.append(image());
    const line = make("div", "", "pager");
    line.append(
      button("←", () => {
        at = (at + pages.length - 1) % pages.length;
        draw();
      }),
      make(
        "span",
        "Page " + num + "   /   " + (at + 1) + " of " + pages.length,
      ),
      button("→", () => {
        at = (at + 1) % pages.length;
        draw();
      }),
    );
    line.querySelectorAll("button").forEach((b, i) => {
      b.setAttribute("aria-label", i ? "Next source" : "Previous source");
      b.hidden = pages.length === 1;
    });
    $("sourceView").replaceChildren(
      open,
      line,
      button("Original documents ↓", originals),
    );
  }
  if (pages.length) draw();
}
start().catch(
  (e) =>
    (document.querySelector(".strip").textContent =
      "Load failed. " + e.message + " — Keep START.bat open and refresh."),
);
