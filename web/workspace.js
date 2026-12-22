"use strict";
// Pins are temporary and can include a search. Only deliberately saved clips enter IndexedDB.
const tabs = [];
let scrollTarget = null;
let files = [{ title: "Reading list", clips: [] }],
  current = 0,
  libraryDB,
  pendingClip;
const matter = () => files[current];
function persist(after) {
  if (!libraryDB) {
    after();
    return;
  }
  const tx = libraryDB.transaction("files", "readwrite");
  tx.objectStore("files").put({ files, current }, "desk");
  tx.oncomplete = after;
  tx.onabort = () => {
    libraryDB = null;
    after();
  };
}
function sourceInfo(clip) {
  const span = data.spans[clip.id],
    doc = data.docs[span.doc];
  return {
    ...span,
    start: span.start + clip.from,
    end: span.start + clip.to,
    url: doc.url,
    sha256: doc.sha256,
    fetched: doc.fetched,
    verification: "unverified live",
  };
}
function excerpt(clip) {
  return quote(clip.id).slice(clip.from, clip.to);
}
function validClip(clip) {
  const span = data.spans[clip.id];
  return (
    span &&
    data.docs[span.doc].sha256 === clip.hash &&
    clip.from >= 0 &&
    clip.to <= quote(clip.id).length &&
    clip.from < clip.to
  );
}
function clipFor(id, from = 0, to = quote(id).length) {
  return {
    id,
    from,
    to,
    hash: data.docs[data.spans[id].doc].sha256,
    section: key,
    date: $("date").value,
    note: "",
  };
}
function folderSelect() {
  const select = make("select");
  select.setAttribute("aria-label", "Active matter");
  files.forEach((f, i) =>
    select.add(new Option(f.title, i, false, current === i)),
  );
  return select;
}
function noteEditor(clip, index = -1) {
  const area = make("textarea"),
    select = folderSelect(),
    save = button("Save to matter", () => {
      const dest = Number(select.value);
      if (index >= 0) matter().clips.splice(index, 1);
      current = dest;
      matter().clips.push({ ...clip, note: area.value });
      save.disabled = true;
      persist(openFiles);
    });
  area.maxLength = 3000;
  area.placeholder = "Your private note (optional)";
  area.value = clip.note;
  const sample = make("blockquote", excerpt(clip), "clipText");
  show(
    make("div", "Personal annotation / " + clip.section, "kicker"),
    make("h2", "Save a passage"),
    select,
    sample,
    area,
    make(
      "p",
      libraryDB
        ? "Stored in this browser. Avoid sensitive information."
        : "Storage unavailable. Session only.",
    ),
    save,
  );
  area.focus();
}
function openFiles() {
  deskRefresh();
  const contents = make("div", "", "files"),
    select = folderSelect(),
    name = make("input");
  name.placeholder = "New matter name";
  name.maxLength = 60;
  select.onchange = () => {
    current = Number(select.value);
    persist(openFiles);
  };
  const add = button("Create matter", () => {
    const title = name.value.trim();
    if (!title || files.some((f) => f.title === title)) {
      name.setCustomValidity("Enter a new, unique name.");
      name.reportValidity();
      return;
    }
    current = files.push({ title, clips: [] }) - 1;
    persist(openFiles);
  });
  name.oninput = () => name.setCustomValidity("");
  name.onkeydown = (e) => {
    if (e.key === "Enter") add.click();
  };
  const actions = make("div", "", "fileActions");
  actions.append(
    select,
    name,
    add,
    button("Encrypted copy", () => vault(JSON.stringify(matter(), null, 2))),
  );
  let dragged = null;
  contents.append(
    make(
      "div",
      libraryDB ? "Saved in this browser" : "Temporary session only",
      "kicker",
    ),
    make("h2", "My matters"),
    actions,
    make(
      "p",
      "Select text within a statute paragraph or a court passage to save it here. Personal notes are kept separate from evidence.",
    ),
  );
  matter().clips.forEach((clip, i) => {
    const row = make("section", "", "savedClip");
    row.draggable = true;
    row.ondragstart = () => {
      dragged = i;
    };
    row.ondragend = () => {
      dragged = null;
    };
    row.ondragover = (e) => e.preventDefault();
    function move(from, to) {
      const arr = matter().clips;
      arr.splice(to, 0, arr.splice(from, 1)[0]);
      persist(openFiles);
    }
    row.ondrop = (e) => {
      e.preventDefault();
      if (dragged !== null) move(dragged, i);
    };
    if (i > 0) row.append(button("Move up", () => move(i, i - 1)));
    const remove = button("Remove", () => {
      matter().clips.splice(i, 1);
      persist(openFiles);
    });
    if (validClip(clip)) {
      const src = sourceInfo(clip);
      row.append(
        make(
          "small",
          clip.section +
            " · " +
            pretty(clip.date) +
            " · " +
            src.doc +
            (src.page ? " · p. " + src.page : " · HTML") +
            " · Unverified",
        ),
        make("blockquote", excerpt(clip), "clipText"),
        make("p", clip.note, "personal"),
        button("Edit", () => noteEditor(clip, i)),
        button("Read section", () => {
          mode = "read";
          choose(clip.section, clip.date);
        }),
      );
      if (src.page) row.append(button("Inspect page", () => inspect(clip.id)));
      else row.append(link("Publisher", src.url));
    } else
      row.append(
        make(
          "p",
          "Source changed or missing. This passage cannot be displayed.",
        ),
        make("p", clip.note),
      );
    row.append(remove);
    contents.append(row);
  });
  const exportFile = button("Export notes · JSON", () => {
    const payload = {
      title: matter().title,
      type: "Personal notes, not an evidence pack",
      clips: matter().clips.map((c) =>
        validClip(c)
          ? { ...c, excerpt: excerpt(c), source: sourceInfo(c) }
          : { ...c, error: "Source missing or changed" },
      ),
    };
    download(
      "Kaal-notes.json",
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
  });
  exportFile.disabled = !matter().clips.length;
  contents.append(exportFile);
  if (files.length > 1 && !matter().clips.length)
    contents.append(
      button("Delete empty matter", () => {
        files.splice(current, 1);
        current = 0;
        persist(openFiles);
      }),
    );
  show(contents);
}
function paintNotes() {
  for (const el of document.querySelectorAll("[data-anchor]")) {
    for (const mark of el.querySelectorAll("mark"))
      mark.replaceWith(...mark.childNodes);
    el.normalize();
    const clips = matter().clips.filter(
      (c) => c.id === el.dataset.anchor && validClip(c),
    );
    if (!clips.length || el.textContent !== quote(el.dataset.anchor)) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let offset = 0;
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const start = offset,
        end = (offset += node.length);
      const cuts = [
        ...new Set([
          start,
          end,
          ...clips
            .flatMap((c) => [c.from, c.to])
            .filter((x) => x > start && x < end),
        ]),
      ].sort((a, b) => a - b);
      const fragment = document.createDocumentFragment();
      for (let i = 1; i < cuts.length; i++) {
        const part = node.data.slice(cuts[i - 1] - start, cuts[i] - start);
        const covering = clips.filter(
          (c) => c.from <= cuts[i - 1] && c.to >= cuts[i],
        );
        if (!covering.length) fragment.append(part);
        else {
          const mark = make("mark", part);
          mark.title = covering
            .map((c) => c.note || "Saved highlight")
            .join("\n");
          mark.onclick = () => {
            if (getSelection().isCollapsed) openFiles();
          };
          fragment.append(mark);
        }
      }
      node.replaceWith(fragment);
    }
  }
}
function captureSelection() {
  const sel = getSelection(),
    action = $("annotate");
  action.hidden = true;
  if (!sel.rangeCount || sel.isCollapsed || $("dialog").open) return;
  const range = sel.getRangeAt(0),
    el = range.startContainer.parentElement?.closest("[data-anchor]");
  if (
    !el ||
    !el.contains(range.endContainer) ||
    el.textContent !== quote(el.dataset.anchor)
  )
    return;
  const before = document.createRange();
  before.selectNodeContents(el);
  before.setEnd(range.startContainer, range.startOffset);
  const from = before.toString().length,
    to = from + range.toString().length;
  if (from >= to || el.textContent.slice(from, to) !== range.toString()) return;
  pendingClip = clipFor(el.dataset.anchor, from, to);
  action.hidden = false;
}
function redrawTabs() {
  $("pins").replaceChildren(
    ...tabs.map((t, i) => {
      const pin = make("span", "", "pin");
      const open = button(t.title, () => {
        if (t.id) {
          inspect(t.id);
          return;
        }
        mode = t.mode;
        $("question").value = t.query;
        $("method").value = t.method;
        choose(t.key, t.date);
        if (t.other) {
          $("other").value = t.other;
          $("second").hidden = false;
          render();
        }
        if (t.mode === "research") scrollTarget = { id: requestNumber, y: t.y };
        else requestAnimationFrame(() => window.scrollTo(0, t.y));
      });
      open.title = t.title;
      const close = button("×", () => {
        tabs.splice(i, 1);
        redrawTabs();
      });
      close.setAttribute("aria-label", "Close " + t.title);
      pin.append(open, close);
      return pin;
    }),
  );
}
function addTab(t) {
  tabs.push(t);
  redrawTabs();
  $("pins").scrollLeft = $("pins").scrollWidth;
}
function deskRefresh() {
  $("matters").textContent = matter().title + " · " + matter().clips.length;
  $("matters").title = "My matters";
  paintNotes();
  redrawTabs();
}
function decisionTools(entry, c, id, q, sim, score, role) {
  entry.querySelector("blockquote").dataset.anchor = id;
  const save = button("Save passage", () => noteEditor(clipFor(id)));
  const pin = button("Pin page", () => {
    addTab({
      id,
      title:
        quote(c.fields.Parties).slice(0, 30) + " · p. " + data.spans[id].page,
    });
    pin.textContent = "Page pinned";
  });
  entry.append(save, pin);
}
function setupDesk() {
  $("matters").onclick = openFiles;
  $("pin").onclick = () =>
    addTab({
      title:
        key +
        " · " +
        (mode === "research" ? "Research" : "Reader") +
        " · " +
        pretty($("date").value),
      key,
      mode,
      date: $("date").value,
      query: $("question").value,
      method: $("method").value,
      other: $("second").hidden ? "" : $("other").value,
      y: scrollY,
    });
  $("annotate").onpointerdown = (e) => e.preventDefault();
  $("annotate").onclick = () => {
    if (pendingClip) {
      $("annotate").hidden = true;
      noteEditor(pendingClip);
    }
  };
  document.addEventListener("selectionchange", captureSelection);
  const req = indexedDB.open("kaal-workspace", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("files");
  req.onsuccess = () => {
    const handle = req.result;
    const read = handle.transaction("files").objectStore("files").get("desk");
    read.onsuccess = () => {
      libraryDB = handle;
      if (read.result) {
        files = read.result.files;
        current = read.result.current;
      }
      deskRefresh();
      if (!$("home").hidden) resume21();
    };
  };
}
