"use strict";
let pageStarts = [],
  activeWorker,
  ocrJob,
  deadline;
function cancelFile() {
  clearTimeout(deadline);
  ocrJob?.then((x) => x.terminate()).catch(() => {});
  ocrJob = null;
  activeWorker?.terminate();
  activeWorker = null;
  pageStarts = [];
  $("fileStatus").textContent = "";
}
function setupRelease() {
  $("lineage").onclick = historyPanel;
  $("dashboard").onclick = $("auditDesk").onclick = coverage;
  $("sample").addEventListener("click", () => {
    cancelFile();
    scan();
  });
  const previous = $("clause").oninput;
  $("clause").oninput = () => {
    cancelFile();
    previous();
  };
  $("file").onchange = () => {
    const file = $("file").files[0];
    if (!file) return;
    $("erase").click();
    const status = $("fileStatus");
    if (
      !/\.(pdf|docx|txt)$/i.test(file.name) ||
      file.size > (/\.txt$/i.test(file.name) ? 262144 : 4194304)
    ) {
      status.textContent =
        "Choose a PDF or DOCX up to 4 MiB, or TXT up to 256 KiB.";
      return;
    }
    status.textContent = "Reading locally…";
    const worker = (activeWorker = new Worker("document.mjs", {
      type: "module",
    }));
    function finish(result) {
      if (activeWorker !== worker) return;
      cancelFile();
      status.textContent = result.error || result.info;
      if (result.error) return;
      $("clause").value = result.text;
      pageStarts = result.pages || [];
      scan();
    }
    const useOCR = $("ocr").checked && file.name.toLowerCase().endsWith(".pdf");
    deadline = setTimeout(
      () => finish({ error: "Processing timed out. Try a shorter extract." }),
      useOCR ? 90000 : 12000,
    );
    worker.onerror = () =>
      finish({ error: "Local parser unavailable. Paste plain text instead." });
    worker.onmessage = async (e) => {
      if (activeWorker !== worker) return;
      if (e.data?.scanImage) {
        status.textContent =
          "Reading scan on page " + e.data.page + " locally…";
        try {
          if (!ocrJob) ocrJob = makeOCR();
          const engine = await ocrJob;
          if (activeWorker !== worker) return;
          const r = await engine.recognize(e.data.scanImage);
          if (activeWorker === worker)
            worker.postMessage({ ocrText: r.data.text });
        } catch {
          finish({ error: "OCR unavailable. Paste a reviewed transcript." });
        }
        return;
      }
      if (typeof e.data?.text === "string" || typeof e.data?.error === "string")
        finish(e.data);
    };
    worker.postMessage({ file, useOCR });
  };
}
function localEvidence(id, title) {
  const had = used.has(id),
    el = evidence(id, title);
  if (!had) used.delete(id);
  return el;
}
function historyPanel() {
  const view = make("section", "", "recordBook"),
    row = data.sections[key];
  view.append(
    make("div", "Legislative history / " + key, "kicker"),
    make("h2", row.title),
    make(
      "p",
      "Selected records only · live sources unverified. Dates below are recorded events. Reference snapshots have no implied start date.",
    ),
  );
  if (!row.milestones.length)
    view.append(
      make("p", "No confirmed legislative events in this sample."),
      localEvidence(row.body[0], "Reference text"),
    );
  for (const [date, label, id] of row.milestones) {
    const step = make("section", "", "historyStep");
    step.append(
      make("small", pretty(date)),
      make("h3", label),
      localEvidence(id, "Event source"),
      button("Read on this date →", () => {
        mode = "read";
        choose(key, date);
      }),
    );
    view.append(step);
  }
  if (row.audit)
    view.append(
      make(
        "p",
        "The commencement notification is missing. The effective date uses a consolidated footnote and court record.",
      ),
    );
  const pairs = Object.entries(data.sections).filter(
    ([k, r]) => r.candidate && (k === key || r.candidate === key),
  );
  for (const [before, from] of pairs) {
    const after = from.candidate,
      step = make("section", "", "historyStep");
    step.append(
      make("small", "Editorial comparison · equivalence unverified"),
      make("h3", before + " → " + after),
      make(
        "p",
        "Wording may differ. This link cannot determine applicability.",
      ),
      localEvidence(from.body[0], before),
      localEvidence(data.sections[after].body[0], after),
      localEvidence(from.evidence[0], "Commencement notice"),
      localEvidence(from.evidence[1], "Repeal and savings"),
      button("Compare wording", () =>
        compareDialog(before, from.body, after, data.sections[after].body),
      ),
      button("Open linked section", () => {
        mode = "read";
        choose(before === key ? after : before);
      }),
    );
    view.append(step);
  }
  const linked = data.cases
    .filter((c) => c.passages.some((r) => r[0] === key))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (linked.length) {
    view.append(
      make("h3", "Linked judgments by decision date"),
      make(
        "p",
        "A decision date alone cannot establish which version the court interpreted.",
      ),
    );
    for (const c of linked) {
      const box = make("section", "", "decisionStep");
      box.append(
        make("h3", recordName(c.id)),
        localEvidence(c.fields.Decision, "Decision · " + pretty(c.date)),
        localEvidence(
          c.passages.find((r) => r[0] === key)[2],
          "Section passage",
        ),
        button("Explore links", () => traceCase(c.id)),
        button("Judgment X-Ray", () => xray([c.id])),
      );
      view.append(box);
    }
  }
  show(view);
}
async function coverage() {
  const view = make("section", "", "recordBook");
  show(view);
  view.append(
    make("div", "Local edition / 2.0", "kicker"),
    make("h2", "Coverage & accuracy"),
    make(
      "p",
      "Selected snapshots only. Original files have local fingerprints. Live verification and independent legal review remain outstanding.",
    ),
  );
  const list = Object.entries(data.sections);
  function line(a, b) {
    const l = make("div", "", "countline");
    l.append(make("span", a), make("strong", b));
    view.append(l);
  }
  for (const [act, name] of Object.entries(names)) {
    const rows = list
        .filter(([k]) => k.startsWith(act + " "))
        .map(([, r]) => r),
      audited = rows.filter((x) => x.audit);
    line(name, rows.length + " sections");
    line(
      "Literal matches in audited bodies",
      audited.length
        ? audited.filter((r) => r.audit.byteExact).length +
            " / " +
            audited.length
        : "Not audited",
    );
  }
  view.append(make("h3", "Court passages"));
  line("Decisions in Research", data.cases.length);
  line(
    "Selected passages",
    data.cases.reduce((n, c) => n + c.passages.length, 0),
  );
  try {
    const metrics = await (await fetch("/api/metrics")).json();
    line("Additional PDFs awaiting review", metrics.queue);
    view.append(button("Inspect the review queue →", queuePanel));
    line("Independently reviewed decisions recorded", "0 / 50");
    view.append(
      make(
        "p",
        "Coverage counts describe the local archive. There is no independent legal accuracy score. See the release report for tests and limitations.",
      ),
    );
    const [headings, dir, sample] = await Promise.all(
      ["provisions", "directory", "archive"].map(loadIndex),
    );
    view.append(
      make("h3", "Discovery collections"),
      make("p", "Collections may overlap. These counts measure coverage only."),
    );
    line("Section index entries", Object.keys(headings).length);
    line("English catalogue records", dir.records.length);
    line("Distinct archived PDFs screened", sample.processed);
    line("Possible statute mentions by PDF", sample.rows.length);
    view.append(
      button("Search discovery collections", () => archiveDesk("", "Acts")),
    );
  } catch {
    view.append(make("p", "Additional metrics unavailable."));
  }
  view.append(
    make("h3", "Open checks"),
    make(
      "p",
      "Missing commencement instruments, historical gaps, treatment, attribution, Lint accuracy and case-card accuracy still need review.",
    ),
  );
}
async function queuePanel() {
  const view = make("section", "", "recordBook");
  show(view);
  view.append(
    make("div", "Supreme Court · unverified candidates", "kicker"),
    make("h2", "Review queue"),
    make(
      "p",
      "Automated section mentions only. Some may refer to a different Act or quote a party. These extracts are excluded from Research, model training and evidence packs.",
    ),
    button("← Coverage", coverage),
  );
  let rows;
  try {
    rows = await (await fetch("/api/queue")).json();
  } catch {
    view.append(make("p", "Review index unavailable."));
    return;
  }
  const filter = make("select"),
    list = make("div"),
    pager = make("div", "", "fileActions");
  filter.setAttribute("aria-label", "Filter candidates by section");
  filter.add(new Option("All sections", ""));
  for (const k of new Set(rows.map((r) => r.section)))
    filter.add(new Option(k, k));
  view.append(filter, pager, list);
  let page = 0;
  function renderQueue() {
    const records = rows.filter(
      (x) => !filter.value || filter.value === x.section,
    );
    const ids = [...new Set(records.map((r) => r.id))];
    list.replaceChildren();
    const next = button("Next", () => {
        page++;
        renderQueue();
      }),
      prev = button("Previous", () => {
        page--;
        renderQueue();
      });
    prev.disabled = page === 0;
    next.disabled = (page + 1) * 5 >= ids.length;
    pager.replaceChildren(
      prev,
      make("span", ids.length + " documents · page " + (page + 1)),
      next,
    );
    for (const id of ids.slice(page * 5, page * 5 + 5)) {
      const group = records.filter((r) => r.id === id),
        first = group[0],
        item = make("section", "", "savedClip");
      const original = make("a", "Download archived PDF ↓");
      original.href = "/candidate/" + id;
      original.download = id + ".pdf";
      item.append(
        make("div", id + " / " + first.pages + " pages · unverified", "kicker"),
        make("p", first.url.split("/").pop()),
        original,
        make("span", " · "),
        link("Publisher ↗", first.url),
      );
      for (const record of group) {
        const excerpt = make("details");
        excerpt.append(
          make(
            "summary",
            record.section + " · possible mention · p. " + record.page,
          ),
          make("blockquote", record.excerpt, "clipText"),
          make(
            "code",
            id +
              " · [" +
              record.start +
              ", " +
              record.end +
              ") · " +
              first.fetched +
              " · SHA-256 " +
              first.sha256,
          ),
        );
        item.append(excerpt);
      }
      list.append(item);
    }
    $("dialog").scrollTop = 0;
  }
  filter.onchange = () => {
    page = 0;
    renderQueue();
  };
  renderQueue();
}
