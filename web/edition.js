"use strict";
let timer,
  motionOn,
  lastShown = "";
const root = document.documentElement;
function halt() {
  clearInterval(timer);
  timer = null;
  if ($("play")) $("play").textContent = "Replay";
}
function setupEdition() {
  $("goReader").onclick = () => {
    $("read").click();
  };
  const toggle = (name, on) => {
    root.classList.toggle(name, on);
    $(name).setAttribute("aria-pressed", String(on));
  };
  $("night").onclick = () => toggle("night", !root.classList.contains("night"));
  function motion(on) {
    motionOn = on;
    root.classList.toggle("still", !on);

    if (!on) {
      halt();
      $("scene")
        .getAnimations({ subtree: true })
        .forEach((x) => x.cancel());
    }
  }
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  motion(!mq.matches);
  mq.onchange = () => motion(!mq.matches);
  const headline = document.querySelector(".intro em");
  const words = ["through time.", "in context.", "with sources."];
  let at = 0;
  setInterval(() => {
    if (!motionOn || document.hidden || $("home").hidden || $("dialog").open)
      return;
    at = (at + 1) % words.length;
    headline.textContent = words[at];
    headline.animate(
      [
        { opacity: 0.1, transform: "translateY(12px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 550, easing: "ease-out" },
    );
  }, 4600);
  $("scene").onpointermove = (e) => {
    if (!motionOn || e.pointerType !== "mouse") return;
    const r = $("scene").getBoundingClientRect();
    $("scene").animate(
      {
        transform:
          "perspective(800px) rotateY(" +
          ((e.clientX - r.left) / r.width - 0.5) * 10 +
          "deg) rotateX(" +
          (0.5 - (e.clientY - r.top) / r.height) * 7 +
          "deg)",
      },
      { duration: 300, fill: "forwards" },
    );
  };
  $("scene").onpointerleave = () => {
    if (motionOn)
      $("scene").animate(
        { transform: "none" },
        { duration: 480, fill: "forwards" },
      );
  };
  $("shelves").onclick = () => {
    $("shelves").textContent = $("collection").classList.toggle("books")
      ? "List view"
      : "Bookshelf";
  };
  $("focus").onclick = () => {
    $("focus").textContent = root.classList.toggle("focused")
      ? "Exit focus"
      : "Focus";
  };
  $("graph").onclick = citationExplorer;
  $("play").onclick = () => {
    if (timer) {
      halt();
      return;
    }
    const events = data.sections[key].milestones;
    let i = 0;
    const step = () => {
      $("date").value = events[i++][0];
      render();
      if (i === events.length) halt();
    };
    timer = setInterval(step, 1600);
    $("play").textContent = "Stop";
    step();
  };
  for (const id of ["date", "other", "compare", "timeline", "jump"])
    $(id).addEventListener("pointerdown", halt);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) halt();
  });
}
function enhancements(row, now, n) {
  const multi = row.events.length > 1;
  eventsOnly(row);
  if (mode === "read" && motionOn && lastShown !== key + now.status)
    $("text").animate(
      [
        { opacity: 0.25, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 320 },
    );
  lastShown = key + now.status;
  if (row.audit) {
    const a = row.audit;
    n.append(
      make(
        "p",
        a.byteExact
          ? "Extracted bodies match exactly."
          : a.citationOnly
            ? "The compilation includes additional cross-references. Compare the wording and inspect both originals."
            : "Exact text check failed. Review the two extractions.",
        "audit",
      ),
      button("Compare source wording", () =>
        compareDialog("Amendment", row.body, "India Code", a.comparison),
      ),
    );
  }
  if (row.prior)
    n.append(
      make(
        "p",
        "Earlier wording reconstructed by reversing the insertion and renumbering. Editorial markers retained.",
      ),
    );
  if (!multi && key.startsWith("NI"))
    n.append(
      make(
        "p",
        "Provisional reference date from the consolidated edition. Earlier and later versions have not been verified.",
      ),
    );
  if (row.candidate)
    n.append(
      button("Compare with " + row.candidate, () =>
        compareDialog(
          key + " · reference",
          row.body,
          row.candidate + " · candidate",
          data.sections[row.candidate].body,
        ),
      ),
    );
  const other = $("other").value;
  $("diff").hidden = $("second").hidden || !other;
  if (!$("diff").hidden) {
    const old = lookup(row, other);
    $("diff").replaceChildren();
    if ([old, now].every((s) => s.status !== "Outside coverage"))
      $("diff").append(
        columns(pretty(other), old.ids, pretty($("date").value), now.ids),
      );
  }
}
function compareDialog(a, x, b, y) {
  show(
    make("h2", "Compare wording"),
    make(
      "p",
      "Editorial comparison of source extracts. Differences can include PDF extraction errors. No automatic substitution.",
    ),
    columns(a, x, b, y, true),
  );
}
function columns(a, x, b, y, expanded = false) {
  const wrap = make("div", "", "columns");
  const words = (ids) => ids.map(quote).join(" ").match(/\S+/g) || [];
  const l = words(x),
    r = words(y);
  const table = Array.from(
    { length: l.length + 1 },
    () => new Uint16Array(r.length + 1),
  );
  for (let i = l.length - 1; i >= 0; i--)
    for (let j = r.length - 1; j >= 0; j--)
      table[i][j] =
        l[i] === r[j]
          ? 1 + table[i + 1][j + 1]
          : Math.max(table[i + 1][j], table[i][j + 1]);
  const left = make("div"),
    right = make("div");
  for (const [pane, title] of [
    [left, a],
    [right, b],
  ]) {
    pane.tabIndex = 0;
    pane.append(make("h3", title));
    wrap.append(pane);
  }
  let i = 0,
    j = 0;
  while (i < l.length || j < r.length) {
    if (i < l.length && j < r.length && l[i] === r[j]) {
      left.append(l[i++] + " ");
      right.append(r[j++] + " ");
    } else if (
      j === r.length ||
      (i < l.length && table[i + 1][j] >= table[i][j + 1])
    )
      left.append(make("del", l[i++] + " "));
    else right.append(make("ins", r[j++] + " "));
  }
  if (!l.length)
    left.append(
      "No active wording in this snapshot. See the section status for this date.",
    );
  const changes = [...wrap.querySelectorAll("del,ins")].filter(
    (el) => !el.previousElementSibling || el.previousSibling?.nodeType === 3,
  );
  const bar = make("div", "", "compareBar");
  const tally = make(
    "span",
    wrap.querySelectorAll("del").length +
      " words removed · " +
      wrap.querySelectorAll("ins").length +
      " added",
  );
  bar.append(tally);
  let cursor = -1;
  if (changes.length)
    bar.append(
      button("Next change ↓", () => {
        const target = changes[++cursor % changes.length];
        target.scrollIntoView({
          block: "center",
          behavior: motionOn ? "smooth" : "instant",
        });
        if (motionOn)
          target.animate(
            [
              { backgroundColor: "#efb751" },
              { backgroundColor: "transparent" },
            ],
            { duration: 950 },
          );
      }),
    );
  if (!expanded)
    bar.append(button("Expand ↗", () => compareDialog(a, x, b, y)));
  const container = make("div", "", "compareView");
  container.append(bar, wrap);
  if (!r.length)
    right.append(
      "No active wording in this snapshot. See the section status for this date.",
    );
  let busy = false;
  for (const [pane, peer] of [
    [left, right],
    [right, left],
  ])
    pane.onscroll = () => {
      if (busy) return;
      busy = true;
      peer.scrollTop =
        (pane.scrollTop / Math.max(1, pane.scrollHeight - pane.clientHeight)) *
        (peer.scrollHeight - peer.clientHeight);
      requestAnimationFrame(() => (busy = false));
    };
  return container;
}
function inspect(id) {
  const p = data.spans[id],
    canvas = make("canvas"),
    img = new Image(),
    note = make("p", quote(id), "excerpt");
  const a = make("a", "Original PDF ↓", "solid");
  a.href = "/original/" + p.doc;
  a.download = "";
  show(
    make("h2", data.docs[p.doc].title + " · p. " + p.page),
    a,
    make(
      "p",
      p.rects
        ? "Matched text highlighted in this preview only."
        : "Exact location unavailable. Check the page manually.",
    ),
    canvas,
    note,
  );
  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.fillStyle = "rgba(230,165,33,.36)";
    for (const [x, y, w, h] of p.rects || [])
      ctx.fillRect(
        x * img.width,
        y * img.height,
        w * img.width,
        h * img.height,
      );
    if (p.rects && $("dialog").open)
      $("dialog").scrollTop = Math.max(
        0,
        canvas.offsetTop +
          p.rects[0][1] * canvas.clientHeight -
          $("dialog").clientHeight * 0.35,
      );
  };
  img.src = "assets/" + p.doc + "-" + p.page + ".jpg";
}
