"use strict";
const dbFiles = new Map();
function loadIndex(name) {
  if (!dbFiles.has(name))
    dbFiles.set(
      name,
      fetch("/index/" + name + ".json").then((r) => {
        if (!r.ok) throw Error("Missing index");
        return r.json();
      }),
    );
  return dbFiles.get(name);
}
const recordName = (id) => {
  const c = data.cases.find((x) => x.id === id);
  return c ? quote(c.fields.Parties) : data.docs[id]?.title || id;
};
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const srcPath = (id) => (/^q\d+$/.test(id) ? "/candidate/" : "/original/") + id;
function exact26(text, q) {
  if (!q || !/[a-z0-9]/i.test(q)) return -1;
  let i = 0;
  while ((i = text.indexOf(q, i)) >= 0) {
    const end = i + q.length;
    if (
      !(/[a-z0-9]/i.test(q[0]) && i > 0 && /[a-z0-9]/i.test(text[i - 1])) &&
      !(
        /[a-z0-9]/i.test(q.at(-1)) &&
        end < text.length &&
        /[a-z0-9]/i.test(text[end])
      )
    )
      return i;
    i++;
  }
  return -1;
}
function citationProof(label, text, doc, url) {
  const d = make("details");
  d.append(
    make("summary", label),
    make(
      "code",
      text +
        " · Live verification unavailable\n" +
        doc.fetched +
        "\n" +
        (doc.kind || "SHA-256") +
        " " +
        doc.sha256,
    ),
    link("Source ↗", url || doc.url),
  );
  return d;
}
let shelf = { query: "", kind: "Acts", page: 0 };
async function archiveDesk(query = shelf.query, kind = shelf.kind, offset = 0) {
  halt();
  const panel = make("section", "", "archiveDesk"),
    area = make("div", "", "catalogList"),
    tabs = make("div", "", "sourceTabs"),
    field = make("input"),
    count = make("small", "", "matchCount"),
    nav = make("div", "", "flip"),
    tools = make("div", "", "archiveTools");
  show(panel);
  const bar = make("div", "", "archiveHead"),
    title = make("div");
  title.append(
    make("div", "KAAL   /   FIELD INDEX", "kicker"),
    make("h2", "Library"),
  );
  field.type = "search";
  field.placeholder = "Section, phrase, party or citation";
  field.maxLength = 220;
  field.value = query;
  field.setAttribute("aria-label", "Search this collection");
  bar.append(title, field);
  const stats = make("div", "", "sourceSummary");
  panel.append(bar, tabs, stats, tools, count, area, nav);
  const options = {
    Acts: "Reference headings only. Open the Reader for dated coverage where available.",
    Judgments:
      "Full-text search across 52 local PDFs, including unreviewed candidates. Matches may be submissions or quoted material.",
    Directory:
      "English Supreme Court catalogue records from AWS. A title match alone cannot verify a holding or citation.",
    Archive:
      "Extracted possible IPC and NI Act mentions, up to three pages per English PDF. OCR errors and false positives possible.",
    Verify:
      "Check a citation against catalogue fields or a verbatim passage against the 52 local texts. Whitespace is collapsed. No assessment of legal meaning.",
  };
  function switchTo(k) {
    archiveDesk(field.value, k);
  }
  for (const k of Object.keys(options)) {
    const b = button(k, () => switchTo(k));
    b.setAttribute("aria-pressed", kind === k);
    tabs.append(b);
  }
  tools.append(
    button("Compare decisions", () =>
      xray(data.cases.slice(0, 2).map((c) => c.id)),
    ),
    button("Relationship explorer", () => {
      $("dialog").close();
      citationExplorer();
    }),
    button("Coverage & accuracy", coverage),
    button("Watchlist", watchList),
  );
  stats.textContent = options[kind];
  let index, verifiedDocs;
  try {
    index = await loadIndex(
      {
        Acts: "provisions",
        Directory: "directory",
        Judgments: "judgments",
        Archive: "archive",
        Verify: "directory",
      }[kind],
    );
    verifiedDocs = kind === "Verify" ? await loadIndex("judgments") : null;
  } catch {
    area.textContent = "Index unavailable. Extract the complete ZIP.";
    return;
  }
  if (!panel.isConnected) return;
  let page = offset,
    items = [],
    timeout;
  const amount = 7;
  function find() {
    const q = field.value.trim().replace(/\s+/g, " "),
      terms = clean(q).split(" ").filter(Boolean);
    const ok = (s) => {
      const t = clean(s);
      return terms.every((w) => t.includes(w));
    };
    items = [];
    if (kind === "Acts") {
      items = Object.entries(index)
        .filter(([k, r]) => ok(k + " " + names[k.split(" ")[0]] + " " + r[4]))
        .sort(
          ([a], [b]) =>
            Number(clean(b) === clean(q)) - Number(clean(a) === clean(q)),
        );
    } else if (kind === "Directory" || kind === "Verify") {
      if (kind === "Directory" || q)
        items = index.records.filter((r) =>
          kind === "Verify"
            ? r.slice(2, 5).some((x) => clean(q) && clean(x) === clean(q))
            : ok(r.slice(2, 6).join(" ")),
        );
    } else if (kind === "Archive") {
      items = index.rows.filter((r) =>
        ok(r.file + " " + r.hits.map((h) => h[3]).join(" ")),
      );
    }
    if (kind === "Judgments" || (kind === "Verify" && q)) {
      const docs = kind === "Judgments" ? index : verifiedDocs;
      for (const [id, d] of Object.entries(docs)) {
        const hits = [];
        for (let i = 0; i < d.pages.length; i++) {
          const s = d.pages[i];
          if (kind === "Verify" ? exact26(s, q) >= 0 : ok(s)) hits.push(i);
        }
        if (hits.length) items.push({ id, d, hits, q });
      }
    }
    renderList();
  }
  function renderList() {
    area.replaceChildren();
    nav.replaceChildren();
    page = Math.max(0, Math.min(page, Math.ceil(items.length / amount) - 1));
    shelf = { query: field.value, kind, page };
    count.textContent =
      items.length.toLocaleString("en-IN") + " matches · unverified";
    if (!items.length)
      area.append(
        make(
          "p",
          kind === "Verify" && !field.value
            ? "Enter a punctuation-normalized citation, case name or passage."
            : "No match in this collection. An absent result cannot establish that a citation is false.",
        ),
      );
    for (const item of items.slice(page * amount, (page + 1) * amount)) {
      const row = make("section", "", "recordRow"),
        info = make("div"),
        actions = make("div", "", "rowActions");
      row.append(info, actions);
      area.append(row);
      if (item.hits && item.d) {
        const { id, d, hits, q } = item,
          i = hits[0],
          t = d.pages[i],
          at =
            kind === "Verify"
              ? exact26(t, q)
              : Math.max(
                  0,
                  t.indexOf(q) >= 0
                    ? t.indexOf(q)
                    : t.toLowerCase().indexOf(q.toLowerCase()),
                ),
          start = Math.max(0, at - 85),
          end = Math.min(t.length, at + Math.max(245, q.length));
        info.append(
          make(
            "small",
            id +
              " / " +
              (data.docs[id] ? "Research document" : "Review candidate") +
              " · " +
              hits.length +
              " matching pages",
          ),
          make("h3", data.docs[id] ? recordName(id) : d.url.split("/").pop()),
          make("p", t.slice(start, end)),
          make(
            "small",
            "Page text match only. Check the speaker, context and citation in the PDF.",
          ),
          citationProof(
            "Page " + (i + 1) + " · source",
            id +
              " p." +
              (i + 1) +
              " [" +
              Array.from(t.slice(0, start)).length +
              "," +
              Array.from(t.slice(0, end)).length +
              ")",
            d,
          ),
        );
        actions.append(
          button("View PDF", () => viewer(id, i + 1, q)),
          button("X-Ray", () => split(id, i + 1, q)),
        );
      } else if (kind === "Acts") {
        const [k, [id, p, a, b, txt, pageHash]] = item;
        info.append(
          make("small", names[k.split(" ")[0]]),
          make("h3", k),
          make("p", txt),
          citationProof(
            "Reference source",
            id +
              " · " +
              (p ? "PDF p." + p : "HTML") +
              " [" +
              a +
              "," +
              b +
              ")" +
              (pageHash ? " · page text " + pageHash : ""),
            data.docs[id],
          ),
        );
        if (data.sections[k])
          actions.append(
            button("Dated reader", () => {
              mode = "read";
              choose(k);
            }),
          );
        if (p) actions.append(button("View page", () => viewer(id, p)));
        else actions.append(link("Publisher ↗", data.docs[id].url));
      } else if (kind === "Archive") {
        const h = item.hits[0],
          source = index.sources[item.year];
        info.append(
          make("small", item.year + " · candidate only"),
          make("h3", item.file),
          make("p", h[3]),
          citationProof(
            "Source · p. " + h[0],
            item.file +
              " · PDF SHA-256 " +
              item.sha256 +
              " · p." +
              h[0] +
              " [" +
              h[1] +
              "," +
              h[2] +
              ") · TAR bytes [" +
              item.offset +
              "," +
              (item.offset + item.size) +
              ")",
            source,
          ),
        );
        if (item.hits.length > 1) {
          const more = make("details");
          more.append(make("summary", "Other matched pages"));
          for (const [n, a, b, t] of item.hits.slice(1))
            more.append(
              make("small", "p." + n + " [" + a + "," + b + ")"),
              make("p", t),
            );
          info.append(more);
        }
      } else {
        const [y, n, title, id, cite, date, path] = item;
        info.append(
          make("small", date + " · metadata only"),
          make("h3", title),
          make("p", [id, cite].filter(Boolean).join(" · ")),
          citationProof(
            "Catalogue source",
            "SC-" +
              y +
              " · record " +
              n +
              " · title [0," +
              Array.from(title).length +
              ") · " +
              path,
            index.sources[y],
          ),
        );
        actions.append(
          button("Find local text", () =>
            archiveDesk(id || title, "Judgments"),
          ),
        );
      }
    }
    if (items.length > amount) {
      const go = (i) => {
        page += i;
        renderList();
        if ($("dialog").open) $("dialog").scrollTop = 0;
        else window.scrollTo(0, 0);
      };
      const prev = button("← Previous", () => go(-1)),
        next = button("Next →", () => go(1));
      prev.disabled = !page;
      next.disabled = (page + 1) * amount >= items.length;
      nav.append(
        prev,
        make(
          "small",
          "Page " + (page + 1) + " of " + Math.ceil(items.length / amount),
        ),
        next,
      );
    }
  }
  field.oninput = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (panel.isConnected) {
        page = 0;
        find();
      }
    }, 180);
  };
  field.onkeydown = (e) => {
    if (e.key === "Enter") {
      clearTimeout(timeout);
      page = 0;
      find();
    }
  };
  find();
  field.focus();
}
function backShelf() {
  return button("← Library", () =>
    archiveDesk(shelf.query, shelf.kind, shelf.page),
  );
}
async function xray(ids) {
  const docs = await loadIndex("judgments"),
    panel = make("div", "", "archiveDesk"),
    bar = make("div", "", "archiveTools"),
    grid = make("div", "", "caseGrid");
  const chosen = Array.from(new Set(ids)).slice(0, 3);
  if (!chosen.length) chosen.push(data.cases[0].id);
  panel.append(
    backShelf(),
    make("h2", chosen.length > 1 ? "Compare decisions" : "Judgment X-Ray"),
    make(
      "p",
      "Editorial fields have page links. Machine matches are reading aids only. Missing fields and interpreted versions remain unverified.",
    ),
    bar,
    grid,
  );
  const select = make("select");
  select.setAttribute("aria-label", "Add a decision");
  select.add(new Option("Add a decision…", ""));
  for (const id of Object.keys(docs))
    if (!chosen.includes(id))
      select.add(
        new Option(
          data.docs[id]
            ? recordName(id)
            : id + " · " + docs[id].url.split("/").pop(),
          id,
        ),
      );
  select.onchange = () => {
    if (select.value) xray([...chosen, select.value]);
  };
  if (chosen.length < 3) bar.append(select);
  if (chosen.length > 1)
    bar.append(button("Compare first two PDFs", () => parallelPDF(chosen)));
  for (const id of chosen) {
    const c = data.cases.find((x) => x.id === id),
      d = docs[id],
      col = make("div", "", "caseColumn");
    col.append(
      make(
        "small",
        id + " / " + (c ? "Selected excerpts" : "Unreviewed candidate"),
      ),
      make("h3", c ? recordName(id) : d.url.split("/").pop()),
      button("Read PDF", () => viewer(id, 1)),
    );
    if (chosen.length > 1)
      col.append(button("Remove", () => xray(chosen.filter((x) => x !== id))));
    if (c) {
      col.append(button("Trace citations", () => traceCase(id)));
      for (const name of [
        "Court",
        "Decision",
        "Bench",
        "Issue",
        "Lower court",
        "Evidence mentioned",
        "Order",
      ]) {
        const sid =
          c.fields[name] ||
          Object.entries(c.fields).find(([k]) => k.startsWith(name))?.[1];
        if (sid) col.append(localEvidence(sid, name));
        else col.append(make("small", name + " · unverified", "missingField"));
      }
      for (const [k, role, sid] of c.passages)
        col.append(localEvidence(sid, k + " · " + role));
      for (const [k, sid] of Object.entries(c.cites || {}))
        col.append(localEvidence(sid, "Cites " + k));
    }
    col.append(make("h4", "Automatic text matches"));
    for (const [label, re] of Object.entries({
      "Section mentions": /\bsections?\s+\d+[A-Z]?\b/gi,
      "Case references": /\b(?:v\.|versus|vs\.)\s+/gi,
      "Issue language": /\bwhether\b/gi,
      "Party language": /\b(submits?|argued|contended)\b/gi,
      "Evidence language": /\b(exhibit|witness|PW\s*[-.]?\s*\d+)\b/gi,
      "Order language": /\b(dismissed|allowed|set aside|disposed of)\b/gi,
    })) {
      const group = make("details");
      let hits = 0;
      group.append(make("summary", label));
      for (const [i, t] of d.pages.entries()) {
        const m = t.matchAll(re).next().value;
        if (!m) continue;
        const a = Math.max(0, m.index - 85),
          b = Math.min(t.length, m.index + 165);
        group.append(
          make("p", t.slice(a, b)),
          button(
            "p. " +
              (i + 1) +
              " · [" +
              Array.from(t.slice(0, a)).length +
              "," +
              Array.from(t.slice(0, b)).length +
              ")",
            () => viewer(id, i + 1, m[0]),
          ),
        );
        if (++hits >= 3) break;
      }
      if (hits) col.append(group);
    }
    col.append(citationProof("Document fingerprint", id, d));
    grid.append(col);
  }
  if (chosen.length > 1) {
    const linked = chosen.map((id) => data.cases.find((c) => c.id === id));
    const overlap = linked.every(Boolean)
      ? Object.keys(linked[0].links).filter((k) =>
          linked.every((c) => c.links[k]),
        )
      : [];
    for (const provision of overlap) {
      const passages = linked.map((c) =>
        c.passages.filter((p) => p[0] === provision),
      );
      if (passages.some((group) => !group.length)) continue;
      const box = make("details");
      box.append(
        make("summary", "Compare language · " + provision),
        make(
          "p",
          "Listed terms are literal word matches. Check the context before inferring a difference in legal meaning.",
        ),
      );
      for (const group of passages)
        for (const [, role, sid] of group) {
          const terms = [
            ...new Set(
              quote(sid).match(
                /\b(?:shall|may|must|mandatory|directory|not|discretionary|prospective|retrospective)\b/gi,
              ) || [],
            ),
          ];
          box.append(
            localEvidence(
              sid,
              recordName(data.spans[sid].doc) +
                " · " +
                role +
                (terms.length ? " · " + terms.join(", ") : ""),
            ),
          );
        }
      panel.insertBefore(box, grid);
    }
    bar.append(
      make(
        "small",
        overlap.length
          ? "Shared provision links · " +
              overlap.join(", ") +
              " · Compare wording, version and speaker before drawing conclusions."
          : "Shared interpretation unverified. No conflict or treatment conclusion.",
      ),
    );
  }
  show(panel);
}
function traceCase(id, trail = []) {
  const c = data.cases.find((r) => r.id === id);
  if (!c) return;
  const box = make("div", "", "archiveDesk");
  box.append(
    backShelf(),
    make("h2", "Citation trail"),
    make(
      "p",
      "Only selected links are indexed. A reference alone says nothing about treatment.",
    ),
  );
  for (const [i, k] of trail.entries())
    box.append(
      button(recordName(k) + " →", () => traceCase(k, trail.slice(0, i))),
    );
  box.append(
    make("h3", recordName(id)),
    localEvidence(c.fields.Decision, "Decision date"),
    button("Judgment X-Ray", () => xray([id])),
  );
  for (const [k, role, sid] of c.passages) {
    box.append(
      localEvidence(sid, k + " · " + role),
      button("History · " + k, () => {
        mode = "read";
        choose(k);
        historyPanel();
      }),
    );
  }
  function edge(next, sid, label) {
    const row = make("section", "", "historyStep");
    row.append(
      localEvidence(sid, label + " · " + recordName(next)),
      button("Compare", () => xray([id, next])),
    );
    if (!trail.includes(next))
      row.append(
        button("Follow link →", () => traceCase(next, [...trail, id])),
      );
    box.append(row);
  }
  for (const [k, sid] of Object.entries(c.cites || {})) edge(k, sid, "Cites");
  for (const from of data.cases)
    if (from.cites?.[id]) edge(from.id, from.cites[id], "Cited by");
  show(box);
}
let pdfLibrary,
  viewerRequest = 0;
async function viewer(id, page = 1, term = "") {
  const request = ++viewerRequest,
    view = make("section", "", "archiveDesk documentView"),
    bar = make("div", "", "archiveTools"),
    frame = make("div", "", "pageFrame"),
    canvas = make("canvas"),
    state = make("small", "Checking original PDF…"),
    side = make("aside", "", "pageSide"),
    search = make("input"),
    results = make("div", "", "pdfHits"),
    pageNo = make("input"),
    num = make("span"),
    thumbs = make("div", "", "thumbs");
  let scale = 1,
    active,
    doc,
    latest = 0;
  const title = make("h3", recordName(id));
  title.title = title.textContent;
  const download = make("a", "Original PDF ↓");
  download.href = srcPath(id);
  download.download = "";
  view.append(backShelf(), title, bar, state);
  frame.append(canvas);
  const spread = make("div", "", "spread");
  spread.append(side, frame);
  view.append(spread);
  pageNo.type = "number";
  pageNo.min = 1;
  pageNo.value = page;
  pageNo.setAttribute("aria-label", "PDF page");
  search.type = "search";
  search.placeholder = "Find within PDF";
  search.value = term;
  search.maxLength = 220;
  side.append(search, results, thumbs);
  bar.append(
    button("←", () => draw(page - 1)),
    pageNo,
    num,
    button("→", () => draw(page + 1)),
    button("−", () => {
      scale = Math.max(0.6, scale - 0.2);
      draw(page);
    }),
    button("+", () => {
      scale = Math.min(2.6, scale + 0.2);
      draw(page);
    }),
    download,
  );
  if (data.cases.some((c) => c.id === id) || /^q\d+$/.test(id))
    bar.append(button("X-Ray", () => split(id)));
  show(view);
  const alive = () =>
    request === viewerRequest && view.isConnected && $("dialog").open;
  let handle;
  const close = () => {
    active?.cancel();
    handle?.destroy();
    observer.disconnect();
    $("dialog").removeEventListener("close", close);
  };
  const observer = new MutationObserver(() => {
    if (!view.isConnected) close();
  });
  observer.observe($("modal"), { childList: true });
  $("dialog").addEventListener("close", close);
  async function draw(n) {
    if (!doc || !alive()) return;
    const ticket = ++latest;
    active?.cancel();
    page = Math.min(doc.numPages, Math.max(1, Math.floor(n) || 1));
    pageNo.value = page;
    try {
      const pdfPage = await doc.getPage(page);
      if (ticket !== latest || !alive()) return;
      const w = pdfPage.getViewport({ scale: 1 }).width;
      const viewport = pdfPage.getViewport({
        scale:
          Math.min(2600, Math.max(300, frame.clientWidth - 44) * scale) / w,
      });
      if (viewport.height > 6000) throw Error();
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      active = pdfPage.render({
        canvasContext: canvas.getContext("2d"),
        viewport,
      });
      await active.promise;
      if (!alive() || ticket !== latest) return;
      state.textContent =
        "Page " +
        page +
        " · " +
        Math.round(scale * 100) +
        "% · archived bytes match · live unverified";
      frame.scrollTop = 0;
      const text = await pdfPage.getTextContent(),
        needle = search.value.trim().toLowerCase();
      if (needle && ticket === latest) {
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "rgba(235,175,41,0.34)";
        for (const t of text.items)
          if (t.str?.toLowerCase().includes(needle)) {
            const [x, y] = viewport.convertToViewportPoint(
              t.transform[4],
              t.transform[5],
            );
            ctx.fillRect(
              x,
              y - t.height * viewport.scale,
              t.width * viewport.scale,
              t.height * viewport.scale * 1.2,
            );
          }
      }
      if (ticket === latest) drawThumbs();
    } catch (err) {
      if (err.name !== "RenderingCancelledException" && ticket === latest)
        state.textContent = "Could not render page. Use the original PDF.";
    }
  }
  async function drawThumbs() {
    const current = latest;
    thumbs.replaceChildren();
    for (
      let i = Math.max(1, page - 1);
      i <= Math.min(doc.numPages, page + 2);
      i++
    ) {
      const pdfPage = await doc.getPage(i);
      if (!alive() || current !== latest) return;
      const el = button("", () => draw(i)),
        img = make("canvas"),
        v = pdfPage.getViewport({
          scale: 90 / pdfPage.getViewport({ scale: 1 }).width,
        });
      img.width = 90;
      img.height = Math.ceil(v.height);
      el.append(img, make("small", "p. " + i));
      el.setAttribute("aria-pressed", page === i);
      thumbs.append(el);
      await pdfPage.render({ canvasContext: img.getContext("2d"), viewport: v })
        .promise;
    }
  }
  let findId = 0;
  async function find() {
    if (!doc) return;
    const query = search.value.toLowerCase().trim(),
      token = ++findId;
    results.replaceChildren();
    draw(page);
    if (!query) return;
    results.textContent = "Searching…";
    const hits = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (!alive() || token !== findId) return;
      const body = (await (await doc.getPage(i)).getTextContent()).items
        .map((t) => t.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .toLowerCase();
      if (body.includes(query)) hits.push(button("p. " + i, () => draw(i)));
    }
    if (token === findId)
      results.replaceChildren(
        make("small", hits.length + " pages · extracted text"),
        ...hits,
      );
  }
  let delay;
  search.oninput = () => {
    clearTimeout(delay);
    delay = setTimeout(find, 340);
  };
  pageNo.onchange = () => draw(Number(pageNo.value));
  try {
    const source = data.docs[id] || (await loadIndex("judgments"))[id];
    const buf = await (await fetch(srcPath(id))).arrayBuffer();
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", buf)),
    )
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    if (digest !== source.sha256) throw Error();
    pdfLibrary ??= await import("/vendor/pdf.min.mjs");
    pdfLibrary.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    if (!alive()) return;
    handle = pdfLibrary.getDocument({
      data: buf,
      isEvalSupported: false,
      useWasm: false,
      disableFontFace: true,
      verbosity: 0,
    });
    doc = await handle.promise;
    num.textContent = "/ " + doc.numPages;
    pageNo.max = doc.numPages;
    if (term) find();
    else await draw(page);
  } catch {
    state.textContent = "Source check or PDF load failed. Preview unavailable.";
  }
}
function getWatch() {
  try {
    return JSON.parse(localStorage.getItem("kaal-watch") || "[]");
  } catch {
    return [];
  }
}
async function watchList() {
  const el = make("div", "", "archiveDesk");
  el.append(
    backShelf(),
    make("h2", "Watchlist"),
    make(
      "p",
      "On-device only. Compares saved fingerprints when you open a new edition. No background network checks. An alert means review the source.",
    ),
  );
  show(el);
  const list = getWatch(),
    area = make("div");
  el.append(area);
  async function digest(k) {
    const row = data.sections[k],
      deps = [...row.body, ...row.evidence].map(
        (i) => data.docs[data.spans[i].doc].sha256,
      );
    const ids = data.cases
      .filter((c) => c.links[k])
      .map((c) => data.docs[c.id].sha256)
      .sort();
    return Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(JSON.stringify([row, deps, ids])),
        ),
      ),
    ).join(".");
  }
  function save() {
    try {
      localStorage.setItem("kaal-watch", JSON.stringify(list));
      watchList();
    } catch {
      area.textContent = "Browser storage unavailable.";
    }
  }
  if (!list.some((r) => r.key === key))
    el.insertBefore(
      button("Watch " + key, async () => {
        list.push({ key, hash: await digest(key) });
        save();
      }),
      area,
    );
  for (const r of list) {
    const row = make("section", "", "savedClip");
    row.append(
      make(
        "strong",
        r.key +
          " · " +
          (!data.sections[r.key]
            ? "Missing in this edition"
            : r.hash === (await digest(r.key))
              ? "Same local records"
              : "Records changed · inspect sources"),
      ),
      button("Remove", () => {
        list.splice(list.indexOf(r), 1);
        save();
      }),
    );
    if (data.sections[r.key])
      row.append(
        button("Open reader", () => {
          mode = "read";
          choose(r.key);
        }),
      );
    area.append(row);
  }
}
function initLibrary() {
  $("library").onclick = () => archiveDesk(shelf.query, shelf.kind, shelf.page);
  $("universal").onsubmit = (e) => {
    e.preventDefault();
    const q = e.target.querySelector("input").value;
    archiveDesk(
      q,
      /\b(NI|IPC|BNS|section|act)\b|^\d+$/i.test(q) ? "Acts" : "Directory",
    );
  };
  const askButton = button("Ask Kaal", () => ask($("question").value));
  askButton.type = "button";
  askButton.title = "Optional local generator, with keyword fallback";
  $("query").querySelector(".searchBar").append(askButton);
  const originalsBar = $("actions");
  originalsBar.append(button("Watchlist", watchList));
}
initLibrary();
