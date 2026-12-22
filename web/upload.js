"use strict";
async function readUpload(file, status, p) {
  if (file.size > 4194304 || !file.name.toLowerCase().endsWith(".pdf"))
    throw Error();
  const worker = new Worker("document.mjs", { type: "module" });
  let engine,
    finished = false;
  const ocr = [];
  return new Promise((resolve, reject) => {
    const stop = (r) => {
      if (finished) return;
      finished = true;
      clearTimeout(deadline);
      worker.terminate();
      engine?.then((w) => w.terminate()).catch(() => {});
      if (!r?.pages) return reject(Error());
      const pages = r.pages.map((a, i) =>
        r.text.slice(a, r.pages[i + 1]).trim(),
      );
      pages.ocr = ocr;
      resolve(pages);
    };
    const deadline = setTimeout(() => stop(), 90000);
    cleanup(p, () => stop());
    worker.onmessage = async ({ data: r }) => {
      if (!r.scanImage) {
        if (r.error || typeof r.text === "string") stop(r);
        return;
      }
      try {
        status.textContent =
          "English OCR · page " + r.page + " · processing locally";
        engine ??= makeOCR();
        const w = await engine;
        if (finished) return;
        const out = await w.recognize(r.scanImage);
        ocr.push(r.page);
        if (!finished) worker.postMessage({ ocrText: out.data.text });
      } catch {
        stop();
      }
    };
    worker.onerror = () => stop();
    worker.postMessage({ file, useOCR: true });
  });
}
async function paint21(canvas, pg, viewport, term, valid) {
  const frame = canvas.parentElement;
  if (!frame.classList.contains("paper2")) return;
  frame.querySelectorAll("mark").forEach((n) => n.remove());
  if (!term) return;
  const content = await pg.getTextContent();
  if (!valid()) return;
  let text = "";
  const runs = [];
  for (const item of content.items) {
    if (!item.str?.trim()) continue;
    const start = text.length;
    text += item.str.trim().replace(/\s+/g, " ").toLowerCase() + " ";
    runs.push([start, text.length - 1, item]);
  }
  const q = term.trim().replace(/\s+/g, " ").toLowerCase(),
    pos = text.indexOf(q);
  if (pos < 0 || !q) return;
  for (const [a, b, item] of runs) {
    if (b <= pos || a >= pos + q.length) continue;
    const [x, y] = viewport.convertToViewportPoint(
        item.transform[4],
        item.transform[5],
      ),
      h = item.height * viewport.scale;
    if (!Number.isFinite(x + y + h) || h < 1) continue;
    const mark = make("mark");
    mark.setAttribute("aria-hidden", "true");
    Object.assign(mark.style, {
      left: x + "px",
      top: y - h + "px",
      width: item.width * viewport.scale + "px",
      height: h * 1.2 + "px",
    });
    frame.append(mark);
  }
}
const cues21 = {
  "Court & case":
    /\b(?:supreme court|high court|criminal appeal|civil appeal|petition no|case no|appellate jurisdiction)\b/i,
  Parties: /\b(?:appellant|petitioner|respondent|versus|vs\.)/i,
  "Bench & date":
    /\b(?:bench|coram|justice|judgment dated|dated|[0-3]?\d\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*,?\s+\d{4})\b/i,
  Facts:
    /\b(?:facts|briefly|background|prosecution case|incident|complaint was)\b/i,
  Issues: /\b(?:whether|question of law|issue for|question arises)\b/i,
  "Appellant arguments":
    /\b(?:appellant|petitioner).{0,125}\b(?:submitted|contended|argued|urged)|\b(?:submitted|argued).{0,100}\b(?:appellant|petitioner)/i,
  "Respondent arguments":
    /\brespondent.{0,125}\b(?:submitted|contended|argued|urged)|\b(?:submitted|argued).{0,100}\brespondent/i,
  Evidence:
    /\b(?:exhibits?|witness(?:es)?|testimony|PW\s*[-.]?\s*\d+|evidence|post.mortem|medical report)/i,
  "Lower court":
    /\b(?:trial court|court below|high court held|sessions judge|learned magistrate|impugned judgment)\b/i,
  Reasoning:
    /\b(?:we find|our view|therefore|we are of|for these reasons|it follows)\b/i,
  "Possible holding":
    /\b(?:we hold|we conclude|we accordingly hold|we answer|it is held)\b/i,
  "Order language":
    /\b(?:dismissed|allowed|disposed of|set aside|acquitted|remanded|ordered)\b/i,
  Legislation: /\b(?:section|sec\.|article|rule)\s*\d+|\b(?:IPC|BNS|NI Act)\b/i,
  Precedents:
    /\b(?:v\.|vs\.|relied upon|distinguished|overruled|followed|INSC|SCC)\s/i,
};
function spans21(pages) {
  const rows = [];
  for (const [i, t] of pages.entries()) {
    const re = /.{1,490}(?:\s+|$)|.{1,490}/gs;
    for (const m of t.matchAll(re)) {
      const quote = m[0].trim();
      if (!quote) continue;
      const a = m.index + m[0].indexOf(quote),
        start = Array.from(t.slice(0, a)).length,
        end = start + Array.from(quote).length;
      rows.push({
        page: i + 1,
        start,
        end,
        quote,
        id: "u." + [i + 1, start, end].join("."),
        ocr: pages.ocr.includes(i + 1),
      });
    }
  }
  return rows;
}
function uploadDesk({
  p,
  layout,
  right,
  left,
  tools,
  pages,
  source,
  info,
  draw,
}) {
  const outline = make("div", "", "outline21"),
    count = make("small"),
    body = make("div"),
    details = make("details"),
    picks = new Map(),
    rows = spans21(pages),
    received = new Date().toISOString();
  layout.classList.add("upload21");
  layout.prepend(outline);
  right.append(body);
  const warn = make(
    "p",
    "Local PDF · no external verification. Matches may quote another court or party. " +
      pages.ocr.length +
      " OCR attempts · " +
      pages.filter((x) => !x).length +
      " blank pages. Check the original.",
  );
  details.append(
    make("summary", "Extraction details"),
    warn,
    make("code", "SHA-256 " + info.sha256 + " · read " + received),
  );
  p.querySelector(".head2 p").textContent =
    "Local upload · " +
    pages.length +
    " pages · unverified · leaving clears this session";
  p.insertBefore(details, tools);
  const save = button("Export selected ZIP", exportZip),
    report = make("small");
  tools.append(
    button("Toggle outline", () => layout.classList.toggle("fold")),
    count,
    save,
    button("Clear document", () => judges()),
    report,
  );
  function recount() {
    save.disabled = !picks.size;
    count.textContent = picks.size + " selected";
  }
  recount();
  async function exportZip() {
    save.disabled = true;
    try {
      const { zipSync, strToU8 } = await import("/vendor/zip.mjs"),
        raw = new Uint8Array(await source.arrayBuffer());
      if ((await sha2(raw)) !== info.sha256 || !p.isConnected) throw Error();
      const spans = [...picks.values()];
      for (const s of spans)
        if (
          Array.from(pages[s.page - 1])
            .slice(s.start, s.end)
            .join("") !== s.quote
        )
          throw Error();
      const manifest = {
        document: "original.pdf",
        sha256: info.sha256,
        origin: "Local upload",
        url: null,
        readAt: received,
        verification:
          "Unverified. Includes the entire original. Check OCR against pages.",
        offsets: "Unicode, zero based, end exclusive, per extracted page",
        spans,
      };
      download(
        "Kaal-upload.zip",
        new Blob(
          [
            zipSync(
              {
                "original.pdf": raw,
                "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
                "pages.json": strToU8(JSON.stringify(pages)),
              },
              { level: 0 },
            ),
          ],
          { type: "application/zip" },
        ),
      );
      report.textContent = "Includes your complete PDF. Review before sharing.";
    } catch {
      report.textContent = "Export unavailable. Recheck the source.";
    } finally {
      recount();
    }
  }
  function card(r) {
    const article = make("section", "", "hit21"),
      pin = button(picks.has(r.id) ? "Remove" : "Select", () => {
        if (picks.has(r.id)) picks.delete(r.id);
        else picks.set(r.id, r);
        pin.textContent = picks.has(r.id) ? "Remove" : "Select";
        recount();
      });
    article.append(
      make(
        "small",
        "Page " + r.page + (r.ocr ? " · OCR" : "") + " · unverified",
      ),
      make("p", r.quote),
      flow(
        button("Show page", () => {
          draw(r.page, r.quote);
          left.scrollTop = 0;
          if (innerWidth < 761) left.scrollIntoView({ block: "center" });
        }),
        pin,
      ),
    );
    return article;
  }
  const empty = () =>
    make("p", "No reliable match in extracted text. Check the original PDF.");
  function askHere() {
    const f = make("form", "", "row2"),
      q = make("input"),
      hits = make("div");
    q.placeholder = "What evidence was considered?";
    q.maxLength = 240;
    q.required = true;
    q.setAttribute("aria-label", "Question about this PDF");
    f.append(q, make("button", "Find passages"));
    body.append(
      make(
        "p",
        "Exact extracts from this PDF only. Search results cannot establish a conclusion.",
      ),
      f,
      flow(
        ...[
          "What evidence was considered?",
          "Was the appeal dismissed?",
          "What did the trial court decide?",
        ].map((t) =>
          button(t, () => {
            q.value = t;
            f.requestSubmit();
          }),
        ),
      ),
      hits,
    );
    f.onsubmit = (e) => {
      e.preventDefault();
      const terms = [
        ...new Set(q.value.toLowerCase().match(/[a-z0-9]+/g) || []),
      ]
        .filter(
          (w) =>
            (w.length > 2 || /^\d+$/.test(w) || w === "no") &&
            !/^(the|was|did|what|where|why|who|were|how|which|and|that|this|from|for|has|had|are|any|can|court|does|considered|decide)$/.test(
              w,
            ),
        )
        .slice(0, 100);
      if (terms.length > 14) {
        hits.replaceChildren(
          make("p", "Try a shorter search with up to 14 key words."),
        );
        return;
      }
      const scored = rows
        .map((r) => {
          const words = new Set(
            r.quote.toLowerCase().match(/[a-z0-9]+/g) || [],
          );
          return { r, matched: terms.filter((w) => words.has(w)) };
        })
        .filter((x) => terms.length > 0 && x.matched.length === terms.length)
        .sort((a, b) => b.matched.length - a.matched.length);
      hits.replaceChildren(...scored.slice(0, 8).map((x) => card(x.r)));
      if (!scored.length) hits.append(empty());
      else
        hits.prepend(
          make(
            "small",
            "Word matches only. Check who is speaking and inspect any negation on the original page.",
          ),
        );
    };
  }
  async function related() {
    const refs = new Set(),
      citations = new Set();
    for (const t of pages) {
      for (const r of references(t)) refs.add(r.key);
      for (const m of t.matchAll(/\b\d{4}\s+INSC\s+\d+\b/gi))
        citations.add(m[0]);
    }
    const zone = make("div");
    body.append(zone);
    zone.append(
      make(
        "p",
        "Possible links by explicit section or neutral citation. These do not establish treatment. Opening a different page clears this upload.",
      ),
    );
    for (const k of [...refs].slice(0, 15)) {
      zone.append(make("h4", k));
      if (data.sections[k]) {
        zone.append(
          button("Legislative history", () => {
            mode = "read";
            choose(k);
            historyPanel();
          }),
          button("Compare dates", () => {
            key = k;
            time2();
          }),
        );
      } else zone.append(make("small", "Outside dated coverage"));
      for (const c of data.cases.filter((x) => x.links[k]))
        zone.append(button(recordName(c.id), () => split(c.id)));
    }
    if (citations.size) {
      const dir = await loadIndex("directory");
      for (const cite of [...citations].slice(0, 20)) {
        const record = dir.records.find((r) => clean(r[4]) === clean(cite));
        zone.append(make("h4", cite));
        if (record) {
          zone.append(
            make("p", record[2]),
            citationProof(
              "Catalogue source",
              record[0] + " row " + record[1],
              dir.sources[record[0]],
            ),
          );
        } else zone.append(make("small", "No catalogue match"));
      }
    }
    if (!refs.size && !citations.size)
      zone.append(
        make(
          "p",
          "No explicit IPC, BNS, NI or INSC pattern matched. See Legislation and Precedents for broader matches.",
        ),
      );
  }
  const groups = new Map(
    Object.entries(cues21).map(([name, re]) => [
      name,
      rows.filter((x) => re.test(x.quote)),
    ]),
  );
  function activate(name) {
    for (const b of outline.children)
      b.setAttribute("aria-pressed", name === b.dataset.topic);
    body.replaceChildren(make("h3", name));
    right.scrollTop = 0;
    if (name === "Ask this PDF") return askHere();
    if (name === "Related records") return related();
    if (name !== "Selected")
      body.append(
        make(
          "small",
          "Possible matches by wording only. This may be a quotation or a party’s argument. Check the speaker on the page.",
        ),
      );
    const list = name === "Selected" ? [...picks.values()] : groups.get(name);
    if (!list.length) body.append(empty());
    let n = 0;
    const more = button("More passages", showMore);
    function showMore() {
      more.remove();
      for (const r of list.slice(n, n + 6)) body.append(card(r));
      n += 6;
      if (n < list.length) body.append(more);
    }
    showMore();
  }
  for (const name of [
    "Ask this PDF",
    "Related records",
    "Selected",
    ...groups.keys(),
  ]) {
    const b = button(
      name + (groups.has(name) ? " · " + groups.get(name).length : ""),
      () => activate(name),
    );
    b.dataset.topic = name;
    outline.append(b);
  }
  activate("Ask this PDF");
}
