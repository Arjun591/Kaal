"use strict";
let sessionReady;
async function loadModel() {
  if (!sessionReady)
    sessionReady = (async () => {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = new URL("ml/", location.href).href;
      const [session, vocab, index] = await Promise.all([
        ort.InferenceSession.create("ml/mini.onnx", {
          executionProviders: ["wasm"],
        }),
        fetch("ml/vocab.txt").then((r) => r.text()),
        fetch("ml/index.json").then((r) => r.json()),
      ]);
      return {
        session,
        vocab: new Map(vocab.split(/\r?\n/).map((t, i) => [t, i])),
        index,
      };
    })();
  return sessionReady;
}
async function vector(text) {
  const { session, vocab } = await loadModel();
  const ids = [101];
  for (const word of text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .match(/[a-z0-9]+|[^a-z0-9\s]/g) || []) {
    const pieces = [];
    let i = 0;
    while (i < word.length) {
      let j = word.length;
      while (j > i && !vocab.has((i ? "##" : "") + word.slice(i, j))) j--;
      if (j === i) {
        pieces.splice(0, pieces.length, 100);
        break;
      }
      pieces.push(vocab.get((i ? "##" : "") + word.slice(i, j)));
      i = j;
    }
    ids.push(...pieces);
    if (ids.length >= 255) break;
  }
  ids.splice(255);
  ids.push(102);
  const tensor = (a) =>
    new ort.Tensor("int64", BigInt64Array.from(a, BigInt), [1, ids.length]);
  const out = await session.run({
    input_ids: tensor(ids),
    attention_mask: tensor(ids.map(() => 1)),
    token_type_ids: tensor(ids.map(() => 0)),
  });
  const hidden = Object.values(out)[0].data;
  const mean = new Float32Array(384);
  for (let i = 0; i < hidden.length; i++) mean[i % 384] += hidden[i];
  const norm = Math.hypot(...mean) || 1;
  return mean.map((x) => x / norm);
}
async function retrieve(rows, query, method) {
  const sparse = rank(rows, query, quote);
  if (method === "keyword" || !query.trim() || !rows.length) return sparse;
  const v = await vector(query),
    { index } = await loadModel();
  const dense = rows
    .map((row) => ({
      row,
      sim: index[row[2]].reduce((s, x, i) => s + x * v[i], 0),
    }))
    .sort((a, b) => b.sim - a.sim);
  if (method === "semantic") return dense.filter((x) => x.sim >= 0.22);
  return dense
    .map((h, i) => {
      const j = sparse.findIndex((s) => s.row[2] === h.row[2]);
      return {
        ...h,
        lexical: j >= 0,
        score: (h.sim >= 0.22 ? 1 / (10 + i) : 0) + (j >= 0 ? 1 / (10 + j) : 0),
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}
function eventsOnly(row) {
  const stops = row.milestones,
    dt = $("date").value;
  const panel = $("travel"),
    slider = $("scrub"),
    labels = $("timeline");
  panel.hidden = mode !== "read" || !stops.length;
  if (panel.hidden) return;
  const ix = stops.findLastIndex((e) => e[0] <= dt);
  const active = dt > row.until ? -1 : ix;
  const current = Math.max(0, active);
  slider.min = 0;
  slider.max = stops.length - 1;
  slider.step = 1;
  slider.value = current;
  slider.hidden = stops.length === 1;
  $("play").hidden = slider.hidden;
  $("prevStop").disabled = active <= 0;
  $("nextStop").disabled = active === stops.length - 1;
  $("prevStop").hidden = $("nextStop").hidden = slider.hidden;
  const step = stops[current];
  slider.setAttribute("aria-valuetext", pretty(step[0]) + " " + step[1]);
  $("day").textContent =
    active < 0 ? "Outside event window" : pretty(step[0]) + " · " + step[1];
  labels.replaceChildren(
    ...stops.map(([d, status, id], i) => {
      const b = button("", () => stopAt(i));
      b.append(make("small", status), make("strong", pretty(d)));
      b.setAttribute("aria-pressed", active === i);
      b.title = quote(id);
      return b;
    }),
  );
  labels.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      const i = Math.min(
        stops.length - 1,
        Math.max(0, current + (e.key === "ArrowLeft" ? -1 : 1)),
      );
      stopAt(i);
      labels.children[i].focus();
    }
  };
  $("proofStop").onclick = () => inspect(step[2]);
  $("proofStop").hidden = !data.spans[step[2]].page || active < 0;
  $("prevStop").onclick = () => stopAt(active - 1);
  $("nextStop").onclick = () => stopAt(active + 1);
  slider.oninput = () => stopAt(+slider.value);
  // Preview the nearest event without changing the lookup date until selection.
  const preview = $("stopHint");
  preview.hidden = true;
  slider.onpointermove = (e) => {
    if (e.buttons || e.pointerType !== "mouse") {
      preview.hidden = true;
      return;
    }
    const box = slider.getBoundingClientRect();
    const i = Math.max(
      0,
      Math.min(
        stops.length - 1,
        Math.round(((e.clientX - box.left) / box.width) * (stops.length - 1)),
      ),
    );
    preview.textContent = pretty(stops[i][0]) + " · " + stops[i][1];
    preview.classList.toggle("end", i >= stops.length / 2);
    preview.hidden = false;
  };
  slider.onpointerleave = slider.onpointerdown = () => {
    preview.hidden = true;
  };
  if (motionOn && active >= 0 && panel.dataset.event !== step[0]) {
    labels.children[current].animate(
      [
        { transform: "translateY(4px)", opacity: 0.5 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration: 250 },
    );
  }
  panel.dataset.event = step[0];
  const fill = active < 0 ? 0 : (current + 1) / stops.length;
  $("eventCount").textContent =
    stops.length === 1
      ? "1 recorded event"
      : (active < 0 ? "–" : current + 1) + " / " + stops.length;
  $("eventBar").value = fill;
}
function stopAt(i) {
  halt();
  const step = data.sections[key].milestones[i];
  if (!step) return;
  $("date").value = step[0];
  render();
}
function citationExplorer() {leave21();
  halt();
  document.body.className = "citations";
  document.querySelector("main").hidden = true;
  $("home").hidden = true;
  $("explorer").hidden = false;
  window.scrollTo(0, 0);
  history.replaceState(null, "", location.pathname);
  for (const id of ["homeBtn", "graph", "read", "research", "lint"])
    $(id).setAttribute("aria-pressed", id === "graph");
  const byId = new Map(data.cases.map((c) => [c.id, c]));
  const caption = (c) => quote(c.fields.Parties).replace(/\s+/g, " ");
  const name = (id) =>
    byId.has(id) ? caption(byId.get(id)) : id + " · " + data.sections[id].title;
  const adj = new Map();
  const edge = (a, b, kind, rel, span, date) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push({ id: b, kind, rel, span, date });
  };
  for (const c of data.cases) {
    for (const [k, rel] of Object.entries(c.links)) {
      const span = c.passages.find((x) => x[0] === k)?.[2] || c.linkSpans?.[k];
      if (!span) continue;
      edge(k, c.id, "Cases", rel, span, c.date);
      edge(c.id, k, "Sections", rel, span, c.date);
    }
    for (const [target, span] of Object.entries(c.cites || {})) {
      edge(c.id, target, "Cites", "Cites", span, c.date);
      edge(target, c.id, "Cited by", "Cited by", span, c.date);
    }
  }
  const ids = [...adj.keys()],
    trail = [];
  let focus = adj.has(key) ? key : "NI 148",
    kind = "All",
    page = 0;
  const input = $("findLink"),
    matches = $("matches"),
    results = $("linked"),
    panel = $("connection");
  function open(id) {
    if (id !== focus) trail.push(focus);
    focus = id;
    kind = "All";
    page = 0;
    input.value = "";
    matches.hidden = true;
    draw();
  }
  function find() {
    const term = input.value.trim().toLowerCase();
    matches.hidden = false;
    const found = ids.filter((id) =>
      (name(id) + " " + (byId.get(id)?.date || ""))
        .toLowerCase()
        .includes(term),
    );
    matches.replaceChildren(
      ...found.slice(0, 8).map((id) => button(name(id), () => open(id))),
    );
    if (!found.length)
      matches.append(make("p", "No indexed links for this search."));
  }
  input.oninput = find;
  input.onfocus = find;
  input.parentElement.onfocusout = (e) => {
    if (!input.parentElement.contains(e.relatedTarget)) matches.hidden = true;
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter") matches.querySelector("button")?.click();
    if (e.key === "Escape") matches.hidden = true;
  };
  $("backLink").onclick = () => {
    focus = trail.pop();
    kind = "All";
    page = 0;
    draw();
  };
  $("sortLink").onchange = $("through").onchange = () => {
    page = 0;
    draw();
  };
  $("through").value = "";
  $("sortLink").value = "new";
  input.value = "";
  matches.hidden = true;
  $("quick").replaceChildren(
    ...["NI 148", "NI 143A", "deswal"].map((id) =>
      button(id === "deswal" ? "Deswal" : id, () => open(id)),
    ),
  );
  function draw() {
    const c = byId.get(focus),
      links = adj.get(focus) || [];
    $("trail").hidden = !trail.length;
    $("trail").replaceChildren(make("span", "Your path", "kicker"));
    [...trail, focus].forEach((id, i) => {
      const crumb = button(name(id), () => {
        focus = id;
        trail.splice(i);
        page = 0;
        kind = "All";
        draw();
      });
      crumb.title = name(id);
      crumb.disabled = i === trail.length;
      $("trail").append(crumb);
      if (!crumb.disabled) $("trail").append(make("span", "→"));
    });
    $("trail").scrollLeft = $("trail").scrollWidth;
    $("backLink").disabled = !trail.length;
    $("origin").replaceChildren(
      make(
        "small",
        c
          ? "SUPREME COURT   /   " + pretty(c.date)
          : names[focus.split(" ")[0]],
        "eyebrow",
      ),
      make("h2", name(focus)),
    );
    if (c)
      $("origin").append(link("Download judgment ↓", "/original/" + focus));
    else
      $("origin").append(
        button("Open in reader →", () => {
          mode = "read";
          choose(focus);
        }),
      );
    const until = $("through").value;
    const filtered = links.filter((x) => !until || x.date <= until);
    $("relations").replaceChildren(
      ...["All", ...new Set(links.map((x) => x.kind))].map((k) => {
        const b = button(
          k + "  " + filtered.filter((x) => k === "All" || x.kind === k).length,
          () => {
            kind = k;
            page = 0;
            draw();
          },
        );
        b.setAttribute("aria-pressed", kind === k);
        return b;
      }),
    );
    const rows = filtered
      .filter((x) => kind === "All" || x.kind === kind)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) *
          ($("sortLink").value === "new" ? -1 : 1),
      );
    results.replaceChildren();
    panel.replaceChildren();
    const limit = 5;
    for (const x of rows.slice(page * limit, page * limit + limit)) {
      const b = button("", () => {
        for (const el of results.children)
          el.setAttribute("aria-pressed", String(el === b));
        const src = data.spans[x.span];
        panel.replaceChildren(
          make("div", "Connection evidence", "eyebrow"),
          make("h2", x.rel + " · " + pretty(x.date)),
          make(
            "p",
            x.kind === "Cited by"
              ? "This decision refers to your selected judgment."
              : x.kind === "Cites"
                ? "Your selected judgment refers to this decision."
                : "This passage links the provision and the decision.",
          ),
          make("blockquote", quote(x.span)),
          make(
            "small",
            "From " + caption(byId.get(src.doc)) + " · p. " + src.page,
          ),
          button("Inspect page", () => inspect(x.span)),
          button("Follow this link →", () => open(x.id)),
        );
        panel.lastChild.className = "solid";
        if (motionOn)
          panel.animate(
            [
              { opacity: 0.5, transform: "translateX(6px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 240 },
          );
      });
      const target = byId.get(x.id);
      b.append(
        make("small", x.rel + "  /  " + pretty(target?.date || x.date)),
        make("strong", name(x.id)),
      );
      const peek = make("span", "", "citePeek");
      const source = data.spans[x.span];
      peek.append(
        make("small", "Preview · p. " + source.page + " · Unverified"),
        make("span", quote(x.span)),
      );
      b.append(peek);
      results.append(b);
    }
    if (!rows.length)
      results.append(make("p", "No connections match these filters."));
    else results.firstChild.click();
    const prev = button("Previous", () => {
        page--;
        draw();
      }),
      next = button("Next", () => {
        page++;
        draw();
      });
    prev.disabled = page === 0;
    next.disabled = (page + 1) * limit >= rows.length;
    $("paging").replaceChildren(
      prev,
      make(
        "small",
        rows.length
          ? "Page " + (page + 1) + " of " + Math.ceil(rows.length / limit)
          : "0 results",
      ),
      next,
    );
  }
  draw();
}
