"use strict";
function sources() {
  const docs = new Map();
  for (const id of used) {
    const { doc, page } = data.spans[id];
    if (!docs.has(doc)) docs.set(doc, new Set());
    if (page) docs.get(doc).add(page);
  }
  return docs;
}
function originals() {
  const list = make("div", "", "originals");
  for (const [doc, pages] of sources()) {
    const source = data.docs[doc];
    const item = make("div");
    const decision = data.cases.find((c) => c.id === doc);
    item.append(
      make("strong", decision ? quote(decision.fields.Parties) : source.title),
      make(
        "p",
        pages.size
          ? "PDF pages " + [...pages].sort((a, b) => a - b).join(", ")
          : "HTML reference only. No original PDF in the archive.",
      ),
    );
    if (pages.size) {
      const a = make("a", "Download full PDF ↓", "solid");
      a.href = "/original/" + doc;
      a.download = "";
      item.append(a);
    }
    item.append(link("Publisher →", source.url));
    list.append(item);
  }
  show(
    make("h2", "Original documents"),
    make(
      "p",
      "Complete files as archived. The page numbers below refer to the PDF viewer.",
    ),
    list,
  );
}
function pack() {
  const cases = [...sources().keys()].filter((id) =>
    data.cases.some((c) => c.id === id),
  );
  const params = new URLSearchParams({
    key,
    on: $("date").value,
    cases: cases.join(","),
  });
  if (!$("second").hidden && $("other").value)
    params.set("compare", $("other").value);
  const a = make("a");
  a.href = "/evidence.zip?" + params;
  a.download = "";
  a.click();
  $("msg").textContent =
    "Download requested. Keep the local server open until it finishes.";
}
