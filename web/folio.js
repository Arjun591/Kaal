"use strict";
const extra25 = {
  "Upload judgment": "Inspect a public PDF on this computer",
  "Data Studio": "Explore archive coverage and review queues",
  "Coverage & accuracy": "Check what is included and missing",
  "Recent documents": "Reopen a judgment from this session",
};
function recent25() {
  const p = studio(
    "Recent documents",
    "This tab only. Uploaded files are excluded. Closing or reloading clears this list.",
  );
  const list = make("div");
  function render() {
    list.replaceChildren(
      ...docTabs.map((t) => button(t.title, () => split(t.source))),
    );
    if (!docTabs.length)
      list.append(
        make("p", "Open a judgment in X-Ray to return to it here."),
        button("Browse judgments", () => judges()),
      );
    else
      list.append(
        button("Clear recent documents", () => {
          docTabs = [];
          resume21();
          render();
        }),
      );
  }
  p.append(list);
  render();
}
function quick25() {
  closeMenu();
  const box = make("section", "", "quick25"),
    i = make("input"),
    list = make("div"),
    foot = make("small", "↑ ↓  Move     Enter  Open     Esc  Close");
  const descriptions = {
    ...Object.fromEntries(Object.values(menus21).flat()),
    ...extra25,
  };
  const names = Object.keys(descriptions);
  let recent = [];
  try {
    recent = JSON.parse(localStorage.getItem("kaal.features") || "[]")
      .filter((k) => names.includes(k))
      .slice(0, 3);
  } catch {}
  i.id = "filter";
  i.placeholder = "Find a feature";
  i.setAttribute("aria-label", "Quick Find");
  i.autocomplete = "off";
  i.maxLength = 80;
  const wipe = button("Clear recent", () => {
    recent = [];
    try {
      localStorage.removeItem("kaal.features");
    } catch {}
    render();
  });
  box.append(make("strong", "Quick Find"), i, list, flow(foot, wipe));
  let pos, opts;
  function select(n) {
    if (!opts.length) return;
    pos = (n + opts.length) % opts.length;
    opts.forEach((b, j) => b.classList.toggle("chosen", j === pos));
    i.setAttribute("aria-activedescendant", opts[pos].id);
    if (pos) opts[pos].scrollIntoView({ block: "nearest" });
    else list.scrollTop = 0;
  }
  const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  function render() {
    pos = 0;
    opts = [];
    list.replaceChildren();
    list.scrollTop = 0;
    const q = clean(i.value);
    wipe.hidden = !recent.length || !!q;
    function group(title, keys) {
      if (!keys.length) return;
      list.append(make("small", title, "kicker"));
      for (const k of keys) {
        const b = button("", () => {
          try {
            localStorage.setItem(
              "kaal.features",
              JSON.stringify([k, ...recent.filter((t) => t !== k)].slice(0, 3)),
            );
          } catch {}
          $("dialog").close();
          action21(k)();
        });
        b.id = "option25-" + opts.length;
        b.append(make("strong", k), make("small", descriptions[k]));
        opts.push(b);
        list.append(b);
      }
    }
    if (q) {
      const scores = names
        .map((k) => {
          const t = clean(k);
          let at = 0;
          for (const c of q) {
            at = t.indexOf(c, at);
            if (at < 0) break;
            at++;
          }
          return [
            k,
            t === q
              ? 0
              : t.startsWith(q)
                ? 1
                : t.includes(q)
                  ? 2
                  : at >= 0
                    ? 3
                    : clean(descriptions[k]).includes(q)
                      ? 4
                      : 5,
          ];
        })
        .filter((x) => x[1] < 5)
        .sort((a, b) => a[1] - b[1]);
      group(
        "Features",
        scores.map((x) => x[0]),
      );
      if (!opts.length)
        group("Search inside a feature", [
          "Reader",
          "Judgment X-Ray",
          "Ask Kaal",
        ]);
    } else {
      group("Recently used", recent);
      const suggested = (
        document.querySelector("#page .split2")
          ? ["Compare judgments", "Citation Doctor"]
          : mode === "read"
            ? ["Time Machine", "Ask Kaal"]
            : ["Reader", "Judgment X-Ray"]
      ).filter((k) => !recent.includes(k));
      group("Suggested", suggested);
      const done = new Set([...recent, ...suggested]);
      for (const [g, items] of Object.entries(menus21))
        group(
          g,
          items.map((x) => x[0]).filter((k) => !done.has(k)),
        );
      group(
        "More",
        names.filter((k) => !opts.some((b) => b.firstChild.textContent === k)),
      );
    }
    select(0);
  }
  i.oninput = render;
  i.onkeydown = (e) => {
    if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "Enter") opts[pos]?.click();
      else select(pos + (e.key === "ArrowDown" ? 1 : -1));
    }
  };
  show(box);
  i.focus();
  render();
}
function map25(left, pages, draw, tools, layout) {
  const bar = make("div", "", "map25"),
    label = make("small"),
    strip = make("div"),
    buttons = [];
  const summary = pages.map((t) =>
    Object.keys(cues21).filter((k) => cues21[k].test(t)),
  );
  const filter = make("select");
  filter.setAttribute("aria-label", "Find pages by wording");
  filter.add(new Option("All pages", ""));
  for (const k of Object.keys(cues21))
    if (summary.some((a) => a.includes(k))) filter.add(new Option(k, k));
  const delta = Math.ceil(pages.length / 90);
  for (let j = 0; j < pages.length; j += delta) {
    const last = Math.min(j + delta, pages.length),
      b = button("", () => draw(+b.dataset.dest));
    b.style.height = 9 + Math.min(20, Math.round(pages[j].length / 150)) + "px";
    buttons.push(b);
    strip.append(b);
  }
  function update() {
    buttons.forEach((b, j) => {
      const start = j * delta,
        offset = summary
          .slice(start, start + delta)
          .findIndex((a) => !filter.value || a.includes(filter.value));
      b.disabled = offset < 0;
      b.dataset.dest = start + offset + 1;
      b.title = b.disabled
        ? "No match"
        : "Page " +
          b.dataset.dest +
          " · " +
          summary[b.dataset.dest - 1].join(", ");
      b.setAttribute("aria-label", b.title);
    });
  }
  filter.onchange = update;
  update();
  bar.append(
    flow(label, filter),
    strip,
    make(
      "small",
      "Taller marks mean more text. Filters find wording that may indicate a role.",
    ),
  );
  left.prepend(bar);
  const focus = button("Focus reading", () => {
    const on = layout.classList.toggle("focus25");
    focus.textContent = on ? "Show panels" : "Focus reading";
  });
  tools.append(focus);
  return (n) => {
    label.textContent = "Page " + n + " of " + pages.length;
    buttons.forEach((b, i) =>
      b.classList.toggle("here", i === Math.floor((n - 1) / delta)),
    );
  };
}
