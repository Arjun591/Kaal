"use strict";
const flow = (...kids) => {
  const n = make("div", "", "row2");
  n.append(...kids);
  return n;
};
const sha2 = async (raw) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", raw)))
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
function studio(title, description, kind = "Research desk") {
  const p = make("section", "", "studio"),
    head = make("div", "", "head2");
  head.append(
    button("Kaal  /  " + kind + "   +", toolMenu),
    make("h2", title),
    make("p", description),
  );
  p.append(head);
  if (["Private notebook", "Privacy preview"].includes(title)) show(p);
  else page21(p);
  return p;
}
function cleanup(p, fn) {
  const stop = () => {
    watch.disconnect();
    $("dialog").removeEventListener("close", stop);
    fn();
  };
  const watch = new MutationObserver(() => {
    if (!p.isConnected) stop();
  });
  watch.observe(p.parentElement, { childList: true });
  if ($("modal").contains(p)) $("dialog").addEventListener("close", stop);
}
function navigate(id) {
  $("dialog").close();
  $(id).click();
}
const features = () => ({
  "Recent documents": recent25,
  "Ask Kaal": () => ask(),
  "Judgment X-Ray": () => judges(),

  "Workspace · My matters": openFiles,
  "Time Machine": time2,
  "Citation Doctor": () => archiveDesk("", "Verify"),
  "Data Studio": inventory,
  "Private notebook": () => vault(),
  "Trust Centre": trust,
  "Help Centre": help21,
  "Upload judgment": uploadHome,
  Watchlist: watchList,
  "Compare judgments": () => xray(data.cases.slice(0, 2).map((c) => c.id)),
  "Coverage & accuracy": coverage,
  Reader: () => navigate("read"),
  Research: () => navigate("research"),
  "Lint · OCR": () => navigate("lint"),
  Library: () => archiveDesk("", "Acts"),
  Citations: () => navigate("graph"),
});
function commands(q) {
  return Object.entries(features())
    .filter(([k]) => k.toLowerCase().includes(q.trim().toLowerCase()))
    .map(([k, f]) => button(k + " →", f));
}
function toolMenu() {
  studio("Tools", "Use Ctrl + K to find a feature.").append(
    flow(...commands("")),
  );
}
function initStudio() {
  for (const [id, fn] of Object.entries({
    ask2: () => ask(),
    judge2: () => judges(),
    more2: toolMenu,

    note2: openFiles,
    trust2: trust,
    mask2: mask2,
  }))
    $(id).onclick = fn;
}
function ask(seed = "", auto = false, subset = null) {
  const p = studio(
    "Ask Kaal",
    subset
      ? "Search the selected provision."
      : "Search passages from nine selected judgments. Check the original before relying on a passage. No live verification.",
  );
  const field = make("input"),
    form = make("form", "", "row2"),
    method = make("select"),
    results = make("div"),
    status = make("p");
  status.setAttribute("role", "status");
  field.value = seed;
  field.placeholder = "Is interim compensation mandatory?";
  field.maxLength = 320;
  field.required = true;
  field.setAttribute("aria-label", "Research question");
  method.setAttribute("aria-label", "Ranking method");
  for (const [id, name] of Object.entries({
    hybrid: "Words and subject",
    neural: "Check closest passages again",
    keyword: "Words only",
    semantic: "Subject",
  }))
    method.add(new Option(name, id));
  form.append(field, method, make("button", "Search →", "solid"));
  p.append(
    form,
    flow(
      ...[
        "Is interim compensation mandatory?",
        "NI 148 deposit",
        "territorial jurisdiction",
      ].map((q) =>
        button(q, () => {
          field.value = q;
          form.requestSubmit();
        }),
      ),
    ),
    status,
    results,
  );
  const guide = make("div", "", "askGuide");
  guide.append(
    make("h3", "What can I ask?"),
    make(
      "p",
      "Search selected court passages or open a public PDF and ask about that judgment. Check the original page and who is speaking.",
    ),
    button("Ask about a PDF", uploadHome),
  );
  p.append(guide);
  let revision = 0;
  form.onsubmit = async (e) => {
    e.preventDefault();
    guide.hidden = true;
    const rev = ++revision,
      raw = field.value.trim(),
      algo = method.value;
    results.replaceChildren();
    if (!raw) return;
    status.textContent = "Reading local sources…";
    status.classList.add("loading25");
    const q = raw,
      ref = references(raw)[0]?.key;
    const rows =
      subset || data.cases.flatMap((c) => c.passages.map((r) => [...r, c]));
    const state = "Selected decisions only";
    status.classList.remove("loading25");
    const conflict = scope26(raw);
    if (conflict) {
      status.textContent = conflict;
      return;
    }
    if (!rows.length || (ref && !rows.some((r) => r[0] === ref))) {
      status.textContent =
        "Insufficient evidence. No selected decisions for this provision.";
      if (ref && data.sections[ref])
        results.append(
          button("Read " + ref, () => {
            mode = "read";
            choose(ref);
          }),
        );
      return;
    }
    if (ref && data.sections[ref])
      results.append(
        button("Read " + ref, () => {
          mode = "read";
          choose(ref);
        }),
      );
    if (!subset && ref && data.sections[ref])
      results.append(
        button("Compare dates", () => {
          key = ref;
          time2();
        }),
      );
    const run = (query) => checked26(rows, query, algo);
    try {
      status.classList.add("loading25");
      const hits = await run(q);
      if (rev !== revision || !p.isConnected) return;
      status.classList.remove("loading25");
      status.textContent = hits.length
        ? state +
          " · " +
          new Set(hits.map((h) => h.row[3].id)).size +
          " decisions · one passage per decision · unverified"
        : "Insufficient evidence in the selected passages.";
      if (!hits.length)
        results.append(
          make("p", "No passages matched. Absence here is inconclusive."),
        );
      const seen = new Set();
      for (const h of hits) {
        const [sec, role, sid, c] = h.row;
        if (seen.has(c.id)) continue;
        seen.add(c.id);
        const card = make("article", "", "result2");
        card.append(
          make(
            "small",
            sec +
              "   /   Selected " +
              role.toLowerCase() +
              " · check speaker" +
              "   /   " +
              quote(c.fields.Decision),
          ),
          make("h3", recordName(c.id)),
          make(
            "small",
            h.partial
              ? "Partial wording match. This may concern a different issue."
              : h.heading
                ? "Some search words occur in the section title only. Check the wording below."
                : "Check the full page for qualifications and context.",
          ),
          make("blockquote", quote(sid)),
          localEvidence(sid, "Inspect evidence"),
          flow(
            button("Judgment X-Ray", () =>
              split(c.id, data.spans[sid].page, quote(sid)),
            ),
            button("Open " + sec, () => {
              mode = "read";
              choose(sec);
            }),
            button("History", () => {
              mode = "read";
              choose(sec);
              historyPanel();
            }),
            button("Save passage", () => {
              const clip = clipFor(sid);
              clip.section = sec;
              clip.date = c.date;
              noteEditor(clip);
            }),
          ),
        );
        const preview = make("details", "", "source25"),
          page = data.spans[sid].page;
        preview.append(make("summary", "Read in context · page " + page));
        preview.ontoggle = () => {
          if (preview.open && preview.childElementCount === 1) {
            const doc = data.docs[c.id],
              source = doc.pages[page],
              pos = data.spans[sid].start;
            const para = make("p");
            if (pos >= 0)
              para.append(
                source.slice(0, pos),
                make("mark", quote(sid)),
                source.slice(pos + quote(sid).length),
              );
            else para.textContent = source;
            preview.append(
              para,
              link(
                "Original PDF · page " + page,
                srcPath(c.id) + "#page=" + page,
              ),
            );
            const m = para.querySelector("mark");
            if (m) para.scrollTop = m.offsetTop - 60;
          }
        };
        card.append(preview);

        results.append(card);
      }
      results.append(button("Search full judgment texts", () => judges(raw)));
    } catch {
      status.classList.remove("loading25");
      status.textContent =
        "Local model unavailable. Select Words only and search again.";
    }
  };
  field.focus();
  if (auto && seed) form.requestSubmit();
}
let docTabs = [];
async function judges(seed = "") {
  const p = studio(
    "Judgment X-Ray",
    "Read an original beside its extracted passages. Archive volumes have text only. All sources are live-unverified.",
    "Judgments",
  );
  const local = await loadIndex("judgments"),
    volumes = await loadIndex("volumes"),
    list = make("div"),
    input = make("input"),
    notice = make("p"),
    form = make("form", "", "row2"),
    upload = make("input");
  input.placeholder = "Find a case or phrase";
  input.type = "search";
  input.maxLength = 320;
  input.value = seed;
  input.setAttribute("aria-label", "Judgment search");
  const shortlist = Object.keys(local).map((id) => ({
    id,
    title: recordName(id),
    file: local[id].url.split("/").pop(),
    pages: local[id].pages.length,
  }));
  upload.type = "file";
  upload.accept = ".pdf";
  upload.setAttribute("aria-label", "Inspect public PDF");
  upload.onchange = () => {
    if (upload.files[0]) split(upload.files[0]);
  };
  const controls = flow(
    button("Compare decisions", () =>
      xray(data.cases.slice(0, 2).map((c) => c.id)),
    ),
    button("Bench explorer", () => {
      const area = studio(
        "Bench explorer",
        "Selected decisions with source anchors.",
      );
      for (const c of data.cases)
        if (c.fields.Bench)
          area.append(
            make("h3", recordName(c.id)),
            localEvidence(c.fields.Bench, "Bench"),
            button("Inspect page", () =>
              split(
                c.id,
                data.spans[c.fields.Bench].page,
                quote(c.fields.Bench),
              ),
            ),
          );
    }),
    button("Directory", () => archiveDesk(input.value, "Directory")),
  );
  form.append(input, make("button", "Search all page text →", "solid"));
  const up = make("details");
  up.append(
    make("summary", "Inspect your own public PDF"),
    make(
      "p",
      "Maximum 4 MiB and 60 pages. Session only. Scans use local English OCR on up to six low-text pages.",
    ),
    upload,
  );
  p.append(form, controls, up, notice, list);
  let rows = [],
    limit = 0,
    worker;
  function stop() {
    worker?.terminate();
    worker = null;
  }
  cleanup(p, stop);
  function draw() {
    list.replaceChildren();
    limit = Math.min(rows.length, limit + 12);
    for (const { d, page } of rows.slice(0, limit)) {
      const card = make("div", "", "recordRow"),
        info = make("div");
      info.append(
        make(
          "small",
          d.id
            ? data.docs[d.id]
              ? "Selected  /  PDF"
              : "Review queue  /  PDF"
            : "Volume " + d.year + "  /  Extracted text",
        ),
        make("h3", d.id && !data.docs[d.id] ? d.file : d.title),
        make(
          "small",
          d.pages + " pages" + (page ? " · match on p. " + page : ""),
        ),
      );
      card.append(
        info,
        button("Open X-Ray →", () =>
          split(d.id || d, page || 1, page ? input.value.trim() : ""),
        ),
      );
      list.append(card);
    }
    if (rows.length > limit) list.append(button("Show more", draw));
  }
  function filter() {
    stop();
    const q = input.value.toLowerCase().trim();
    rows = shortlist
      .concat(volumes)
      .filter((d) => !q || (d.title + " " + d.file).toLowerCase().includes(q))
      .map((d) => ({ d }));
    limit = 0;
    notice.textContent =
      rows.length.toLocaleString() +
      " entries · " +
      shortlist.length +
      " PDFs and " +
      volumes.length.toLocaleString() +
      " archive texts in this edition. Filtered by heading or filename.";
    draw();
  }
  input.oninput = filter;
  form.onsubmit = (e) => {
    e.preventDefault();
    const q = input.value.trim().toLowerCase();
    if (!q) return filter();
    stop();
    rows = shortlist
      .map((d) => ({
        d,
        page:
          local[d.id].pages.findIndex((t) => t.toLowerCase().includes(q)) + 1,
      }))
      .filter((r) => r.page);
    limit = 0;
    draw();
    notice.textContent = "Searching local volumes…";
    worker = new Worker("books.js");
    worker.onerror = () =>
      (notice.textContent = "Search incomplete. Use a recent browser.");
    worker.onmessage = ({ data: r }) => {
      if (r.error) {
        notice.textContent = "Search incomplete. Check local volume files.";
        stop();
        return;
      }
      rows.push(...r.matches);
      notice.textContent =
        rows.length +
        " matching documents · " +
        r.n +
        " archive texts searched · " +
        (r.done ? "complete" : "searching…");
      if (r.done || (limit < 12 && r.matches.length)) {
        limit = Math.max(0, limit - 12);
        draw();
      }
      if (r.done) stop();
    };
    worker.postMessage(q);
  };
  filter();
  if (seed) form.requestSubmit();
}
async function scanPublic(file) {
  if (file.size > 4194304 || !file.name.toLowerCase().endsWith(".pdf"))
    throw Error();
  return new Promise((resolve, reject) => {
    const w = new Worker("document.mjs", { type: "module" });
    const end = (r) => {
      w.terminate();
      clearTimeout(timeout);
      if (!r?.pages) return reject(Error());
      resolve(
        r.pages.map((start, i) => r.text.slice(start, r.pages[i + 1]).trim()),
      );
    };
    const timeout = setTimeout(() => end(), 12000);
    w.onmessage = (e) => end(e.data);
    w.onerror = () => end();
    w.postMessage({ file, useOCR: false });
  });
}
async function parallelPDF(ids) {
  const p = studio(
      "Parallel reading",
      "Original pages are independent. Verify the context in each decision.",
    ),
    grid = make("div", "", "pair2");
  p.append(
    button("← Compare fields", () => xray(ids)),
    grid,
  );
  for (const id of ids.slice(0, 2)) {
    const col = make("section");
    grid.append(col);
    col.append(
      make("h3", recordName(id)),
      button("Open X-Ray", () => split(id)),
    );
    await split(id, 1, "", { p, col });
  }
}
async function split(source, page = 1, term = "", pair = null) {
  const own = source instanceof File,
    id = typeof source === "string" ? source : null,
    c = data.cases.find((x) => x.id === id),
    title = own ? source.name : id ? recordName(id) : source.file;
  const p = pair?.p || studio(title, "Loading source…", "Judgment X-Ray"),
    status = pair ? make("small") : p.querySelector("p"),
    tools = flow(button("← Judgments", () => judges())),
    layout = make("div", "", "split2"),
    left = pair?.col || make("section"),
    right = make("aside"),
    text = make("div", "", "transcript"),
    pageNo = make("input"),
    canvas = make("canvas"),
    find = make("input");
  let pages,
    handle,
    doc,
    job,
    version = 0,
    zoom = 1,
    closed = false;
  if (!p.isConnected) return;
  cleanup(p, () => {
    closed = true;
    job?.cancel();
    handle?.destroy();
  });
  if (pair) left.append(status);
  else {
    p.append(tools, layout);
    layout.append(left, right);
  }
  try {
    let raw, info;
    if (id) {
      info = (await loadIndex("judgments"))[id];
      pages = info.pages;
      raw = await (await fetch(srcPath(id))).arrayBuffer();
      if ((await sha2(raw)) !== info.sha256) throw Error();
    } else if (own) {
      pages = await readUpload(source, status, p);
      if (closed) return;
      raw = await source.arrayBuffer();
      info = { sha256: await sha2(raw) };
    } else {
      info = source;
      if (!/^book\d{4}-\d+$/.test(source.book)) throw Error();
      const r = await fetch("/index/" + source.book + ".gz");
      pages = (
        await new Response(
          r.body.pipeThrough(new DecompressionStream("gzip")),
        ).json()
      )[source.sha256];
      if (
        (await sha2(new TextEncoder().encode(pages.join("\n")))) !==
        source.textHash
      )
        throw Error();
    }
    if (closed) return;
    if (raw) {
      const pdf = await import("/vendor/pdf.min.mjs");
      pdf.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
      if (closed) return;
      handle = pdf.getDocument({
        data: raw,
        isEvalSupported: false,
        useWasm: false,
        disableFontFace: true,
        verbosity: 0,
      });
      doc = await handle.promise;
      if (doc.numPages !== pages.length) throw Error();
    }
    if (closed) return;
    status.textContent = own
      ? "Local upload · exploratory only · SHA-256 " + info.sha256
      : id
        ? "PDF fingerprint matched · live unverified"
        : "Archive transcript · " +
          info.missing +
          " blank pages · OCR may contain errors · live unverified";
    if (!own && !pair) {
      const token = info.sha256;
      docTabs = [
        { source, title, token },
        ...docTabs.filter((t) => t.token !== token),
      ].slice(0, 5);
      const tabbar = flow(
        ...docTabs.map((t) =>
          button(t.title.slice(0, 26), () => split(t.source)),
        ),
        button("Clear tabs", () => {
          docTabs = [];
          tabbar.remove();
        }),
      );
      p.insertBefore(tabbar, tools);
      right.append(
        citationProof(
          "Source & fingerprint",
          id ||
            info.file +
              " · TAR byte " +
              info.offset +
              " · text SHA-256 " +
              info.textHash,
          info,
        ),
      );
    }
    if (id) {
      const a = make("a", "Original PDF ↓");
      a.href = srcPath(id);
      a.download = "";
      tools.append(
        a,
        button("Compare", () => xray([id])),
      );
      if (c) tools.append(button("Trace citations", () => traceCase(id)));
    }
    pageNo.type = "number";
    pageNo.min = 1;
    pageNo.max = pages.length;
    pageNo.setAttribute("aria-label", "Page");
    pageNo.onchange = () => draw(+pageNo.value);
    find.placeholder = "Find on next page";
    find.type = "search";
    const next = () => {
      const q = find.value.trim();
      if (!q) return;
      for (let j = 0; j < pages.length; j++) {
        const n = (page + j) % pages.length;
        if (pages[n].toLowerCase().includes(q.toLowerCase()))
          return draw(n + 1, q);
      }
      find.setCustomValidity("No matching text");
      find.reportValidity();
    };
    find.oninput = () => find.setCustomValidity("");
    find.onkeydown = (e) => {
      if (e.key === "Enter") next();
    };
    left.append(
      flow(
        button("←", () => draw(page - 1)),
        pageNo,
        make("span", "/ " + pages.length),
        button("→", () => draw(page + 1)),
        find,
        button("Find", next),
      ),
      text,
    );
    if (pair) left.append(canvas, citationProof("Source", id, info));
    else if (doc) {
      const frame = make("div", "", "paper2");
      frame.append(canvas);
      left.append(
        flow(
          button("−", () => {
            zoom = Math.max(0.6, zoom - 0.25);
            draw(page, term);
          }),
          button("+", () => {
            zoom = Math.min(2, zoom + 0.25);
            draw(page, term);
          }),
        ),
        frame,
      );
    } else text.classList.add("fullText");
    const position25 = pair
      ? () => {}
      : map25(left, pages, draw, tools, layout);
    async function draw(n, q = "") {
      canvas.parentElement
        ?.querySelectorAll(".paper2 mark")
        .forEach((m) => m.remove());
      const ticket = ++version;
      job?.cancel();
      page = Math.max(1, Math.min(pages.length, Math.floor(n) || 1));
      pageNo.value = page;
      position25(page);
      term = q;
      const t = pages[page - 1],
        a = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1;
      text.replaceChildren(
        make("small", "Extract · page " + page + " · offsets from 0"),
      );
      if (a < 0) {
        if (q)
          text.append(
            make("small", "Different extraction · check the original page."),
          );
        text.append(make("p", t || "Text unavailable for this page."));
        text.scrollTop = 0;
      } else {
        const mark = make("mark", t.slice(a, a + q.length));
        text.append(t.slice(0, a), mark, t.slice(a + q.length));
        text.scrollTop = mark.offsetTop - 50;
      }
      if (!doc) return;
      try {
        const pg = await doc.getPage(page);
        if (closed || ticket !== version) return;
        const viewport = pg.getViewport({
          scale:
            Math.min(2100, Math.max(360, left.clientWidth) * zoom) /
            pg.getViewport({ scale: 1 }).width,
        });
        if (viewport.height > 5400) throw Error();
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        job = pg.render({ canvasContext: canvas.getContext("2d"), viewport });
        await job.promise;
        if (!closed && ticket === version)
          await paint21(
            canvas,
            pg,
            viewport,
            q,
            () => !closed && ticket === version,
          ).catch(() => {});
      } catch {
        if (!closed && ticket === version) {
          canvas.width = 0;
          status.textContent =
            "Unable to render this page. Inspect the original.";
        }
      }
    }
    if (pair) return draw(page, term);
    if (own) {
      uploadDesk({ p, layout, right, left, tools, pages, source, info, draw });
      draw(page, term);
      return;
    }
    tools.append(
      button("Toggle notes", () => layout.classList.toggle("solo21")),
    );
    if (c) {
      right.append(make("h3", "Selected evidence"));
      for (const [label, sid] of [
        ...Object.entries(c.fields),
        ...c.passages.map(([k, r, s]) => [k + " · " + r, s]),
      ]) {
        const hit = data.spans[sid];
        right.append(
          button(label + "   /   p. " + hit.page, () =>
            draw(hit.page, quote(sid)),
          ),
        );
      }
    }
    right.append(
      make("h3", "Automatic matches"),
      make(
        "p",
        "First five page matches per rule. Verify the speaker and context. No holding is inferred.",
      ),
    );
    for (const [label, re] of Object.entries({
      Issues: /\bwhether\b/i,
      Statutes: /\b(?:section|sec\.|article)\s*\d+[A-Z]?/i,
      Bench: /\b(?:bench|coram|JJ\.|CJI)\b/i,
      Arguments: /\b(?:argued|submitted|contended)\b/i,
      Citations: /\b(?:v\.|versus|vs\.)\s+/i,
      Evidence: /\b(?:exhibit|witness|testimony|PW\s*\d+)/i,
      Reasoning: /\b(?:therefore|we find|our view|we hold)\b/i,
      Order: /\b(?:dismissed|allowed|disposed of|set aside)\b/i,
    })) {
      let count = 0;
      const d = make("details");
      d.append(
        make("summary", label),
        make(
          "small",
          "The words in quotation marks prompted this suggestion. Check who is speaking.",
        ),
      );
      for (const [i, t] of pages.entries()) {
        const m = t.match(re);
        if (!m) continue;
        const start = Math.max(0, m.index - 45),
          end = Math.min(m.index + 100, t.length),
          snip = t.slice(start, end);
        d.append(
          button("p. " + (i + 1) + " · “" + m[0] + "” · " + snip, () =>
            draw(i + 1, snip),
          ),
        );
        if (++count === 5) break;
      }
      if (count) right.append(d);
    }
    draw(page, term);
  } catch {
    if (!closed)
      status.textContent =
        "Could not verify or parse this file. Check the format, archive and size limits.";
  }
}
function time2() {
  const p = studio(
    "Time Machine",
    "Compare archived wording and decision dates. A decision date alone cannot establish the interpreted version.",
  );
  const pick = make("select"),
    a = make("input"),
    b = make("input"),
    area = make("div");
  for (const [k, r] of Object.entries(data.sections))
    pick.add(new Option(k + " · " + r.title, k));
  pick.value = key;
  pick.setAttribute("aria-label", "Provision");
  a.type = b.type = "date";
  a.setAttribute("aria-label", "Start");
  b.setAttribute("aria-label", "End");
  function renderPair() {
    const row = data.sections[pick.value];
    if (!a.value || !b.value || a.value > b.value) {
      area.textContent = "Choose dates in order.";
      return;
    }
    const pair = make("div", "", "pair2");
    area.replaceChildren(pair);
    const snapshots = [a.value, b.value].map((d) => lookup(row, d));
    snapshots.forEach((s, i) => {
      const date = i ? b.value : a.value,
        side = make("section");
      side.append(
        make("h3", pretty(date)),
        make("small", s.status + " · unverified"),
      );
      for (const sid of s.ids)
        side.append(
          make("blockquote", quote(sid)),
          localEvidence(sid, "Inspect source"),
        );
      if (!s.ids.length)
        side.append(
          make(
            "p",
            "No operative passage available for this date. Check coverage and sources.",
          ),
        );
      side.append(
        button("Open reader", () => {
          mode = "read";
          choose(pick.value, date);
        }),
      );
      pair.append(side);
    });
    if (snapshots.every((s) => s.ids.length))
      area.append(
        button("Compare wording", () =>
          compareDialog(a.value, snapshots[0].ids, b.value, snapshots[1].ids),
        ),
      );
    area.append(make("h3", "Between these dates"));
    let count = 0;
    for (const [day, label, sid] of [
      ...row.milestones,
      ...data.cases
        .filter((c) => c.links[pick.value])
        .map((c) => [c.date, "Linked decision", c.fields.Decision]),
    ].sort((x, y) => x[0].localeCompare(y[0])))
      if (day >= a.value && day <= b.value) {
        count++;
        area.append(localEvidence(sid, pretty(day) + " · " + label));
      }
    if (!count)
      area.append(make("p", "No linked events in the selected sample."));
  }
  pick.onchange = () => {
    const r = data.sections[pick.value];
    a.value = r.events[0][0];
    b.value = r.until;
    renderPair();
  };
  a.onchange = b.onchange = renderPair;
  p.append(flow(pick, a, b), area);
  pick.onchange();
}
async function inventory() {
  const p = studio(
    "Data Studio",
    "Read-only inventory. Candidate excerpts stay separate from selected passages. Collections overlap.",
  );
  const [v, d, a, h] = await Promise.all(
    ["volumes", "directory", "archive", "provisions"].map(loadIndex),
  );
  for (const [label, n] of Object.entries({
    "Catalogue rows": d.records.length,
    "Additional texts by PDF hash": v.length,
    "Extracts containing blank pages": v.filter((r) => r.missing).length,
    "Screened PDFs": a.processed,
    "Possible statute matches": a.rows.length,
    "Reference entries": Object.keys(h).length,
    "Reader records": Object.keys(data.sections).length,
    "Decisions with selected evidence": data.cases.length,
  })) {
    p.append(flow(make("strong", n.toLocaleString()), make("span", label)));
  }
  p.append(
    flow(
      button("Review queue", () => queuePanel()),
      button("Coverage", coverage),
      button("Search texts", () => judges()),
      button("Export inventory", () =>
        download("inventory.json", new Blob([JSON.stringify(v)])),
      ),
    ),
  );
}
function mask2() {
  const p = studio(
    "Privacy preview",
    "Patterns can miss personal details and mask unrelated numbers. The original file and metadata remain untouched.",
  );
  let n = 0;
  const t = make("textarea");
  t.value = $("clause").value.replace(
    /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|\b[A-Z]{5}\d{4}[A-Z]\b|(?:\+91[ -]?)?\b\d{5}[ -]?\d{5}\b|\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/gi,
    () => {
      n++;
      return "[MASKED]";
    },
  );
  t.spellcheck = false;
  p.append(
    make("h3", n + " possible identifiers masked"),
    t,
    flow(
      button("Use edited text in Lint", () => {
        $("clause").value = t.value;
        $("clause").dispatchEvent(new Event("input"));
        $("dialog").close();
      }),
      button("Download text only", () =>
        download("Preview.txt", new Blob([t.value], { type: "text/plain" })),
      ),
    ),
  );
}
const b642 = (arr) => {
  let s = "";
  for (let i = 0; i < arr.length; i += 8192)
    s += String.fromCharCode(...arr.slice(i, i + 8192));
  return btoa(s);
};
const un64 = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
async function notebookKey(pass, salt) {
  const initial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    initial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function sealNote(text, pass) {
  if (pass.length < 12 || text.length > 150000) throw Error();
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    k = await notebookKey(pass, salt);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      k,
      new TextEncoder().encode(text),
    ),
  );
  return JSON.stringify({
    version: 2,
    salt: b642(salt),
    iv: b642(iv),
    ciphertext: b642(ciphertext),
  });
}
async function unlockNote(packet, pass) {
  if (packet.length > 1000000) throw Error();
  const r = JSON.parse(packet),
    salt = un64(r.salt),
    iv = un64(r.iv);
  if (r.version !== 2 || salt.length !== 16 || iv.length !== 12) throw Error();
  const k = await notebookKey(pass, salt);
  return new TextDecoder().decode(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k, un64(r.ciphertext)),
  );
}
function vault(initial = "") {
  const p = studio(
    "Private notebook",
    "Separate from ordinary matters. This editor clears on close or five minutes of inactivity, including unsaved changes. Download an encrypted copy before leaving. Lost passphrases cannot be recovered.",
  );
  const note = make("textarea"),
    pw = make("input"),
    pick = make("input"),
    state = make("p");
  note.value = initial;
  note.maxLength = 150000;
  note.placeholder = "Temporary notes · public examples only";
  note.spellcheck = false;
  pw.type = "password";
  pw.placeholder = "Passphrase · 12+ characters";
  pw.autocomplete = "new-password";
  pick.type = "file";
  pick.accept = ".kaal";
  let timer,
    dead = false;
  const clear = () => {
    dead = true;
    clearTimeout(timer);
    note.value = pw.value = pick.value = "";
  };
  function restart() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      clear();
      if (p.isConnected) $("dialog").close();
    }, 300000);
  }
  p.oninput = restart;
  p.onclick = restart;
  restart();
  cleanup(p, clear);
  const save = button("Encrypt & export", async () => {
    try {
      const packet = await sealNote(note.value, pw.value);
      if (dead) return;
      download("Notebook.kaal", new Blob([packet]));
      pw.value = "";
      state.textContent = "Encrypted copy created. Close to clear the editor.";
    } catch {
      state.textContent =
        "Use 12+ characters and keep the notebook under 150,000 characters.";
    }
  });
  const load = button("Unlock selected file", async () => {
    try {
      if (note.value) {
        state.textContent = "Open a blank notebook first.";
        return;
      }
      const f = pick.files[0];
      if (!f || f.size > 1000000) throw Error();
      const text = await unlockNote(await f.text(), pw.value);
      if (dead) return;
      note.value = text;
      state.textContent = "Unlocked in this editor.";
    } catch {
      state.textContent = "Unable to unlock. Check the file and passphrase.";
    } finally {
      pw.value = "";
    }
  });
  p.append(note, flow(pw, save), flow(pick, load), state);
}
function trust() {
  const p = studio(
    "Trust Centre",
    "Local research prototype · public samples only. No independent legal review or live verification.",
  );
  p.append(
    make("h3", "What stays here"),
    make(
      "p",
      "Search runs in this browser. Standard matters and bookmarks persist without encryption. Watchlist and recent Quick Find features use local storage. Original links can leave Kaal. No account, analytics or hosted chat service.",
    ),
    flow(
      button("Private notebook", () => vault()),
      button("Data Studio", inventory),
      button("Corrections", () => navigate("log")),
    ),
    make("h3", "Check local files"),
  );
  const status = make(
    "p",
    "Checks a signed file list against this installation. A local attacker could replace the verifier and key. Compare the release fingerprint independently.",
  );
  const go = button("Check installed files", async () => {
    go.disabled = true;
    status.textContent = "Checking local files…";
    try {
      const r = await fetch("/api/integrity");
      if (!r.ok) throw Error();
      const { manifest, signature, key } = await r.json();
      const vk = await crypto.subtle.importKey(
        "raw",
        un64(key),
        "Ed25519",
        false,
        ["verify"],
      );
      if (
        !(await crypto.subtle.verify(
          "Ed25519",
          vk,
          un64(signature),
          new TextEncoder().encode(manifest),
        ))
      )
        throw Error();
      status.textContent =
        JSON.parse(manifest).length +
        " files match the signed list · public key SHA-256 " +
        (await sha2(un64(key)));
    } catch {
      status.textContent =
        "Unable to verify. Check package integrity and Ed25519 browser support.";
    } finally {
      go.disabled = false;
    }
  });
  p.append(
    go,
    status,
    make("h3", "Security limits"),
    make(
      "p",
      "Workers and timeouts do not provide OS-level isolation. Browser history, extensions and downloaded packs can expose information. Never expose the local server to a network. See SECURITY.md and included scan reports.",
    ),
  );
}
