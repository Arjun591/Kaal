"use strict";
function lookup(row, date) {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("Choose a valid date");
  const ev = row.events.filter((e) => e[0] <= date).at(-1);
  if (!ev || date > row.until) return { status: "Outside coverage", ids: [] };
  return {
    status: ev[1],
    ids:
      row.prior && ev === row.events[0]
        ? row.prior
        : ev[2]
          ? row.body.slice(0, ev[1].startsWith("Partly") ? 1 : undefined)
          : [],
  };
}
function references(t) {
  const act = String.raw`(Negotiable\s+Instruments\s+Act|Indian\s+Penal\s+Code|Bharatiya\s+Nyaya\s+Sanhita|NI(?:\s+Act)?|IPC|BNS)`;
  const tag = String.raw`(?:section|sec\.?|s\.|§)`;
  const num = String.raw`(?!(?:1881|1860|2023)\b)(\d{1,4}[a-z]?)\b(?:\s*(\(\d+\)))?`;
  const re = new RegExp(
    String.raw`\b${act}(?:,?\s+(?:1881|1860|2023)\s*,?\s*(?=section|sec\.|§))?\s*(?:[,.:–-]\s*)?(?:${tag})?\s*${num}|(?:\bsection|\bsec\.?|\bs\.|§)\s*${num}\s*(?:of\s+(?:the\s+)?)?${act}\b`,
    "gi",
  );
  return Array.from(t.matchAll(re), (m) => {
    const actName = m[1] || m[6],
      code = /^n/i.test(actName) ? "NI" : /^i/i.test(actName) ? "IPC" : "BNS";
    return {
      key: code + " " + (m[2] || m[4]).toUpperCase(),
      start: m.index,
      end: m.index + m[0].length,
      sub: m[3] || m[5] || "",
    };
  }).slice(0, 100);
}
function scope26(q) {
  const refs = references(q);
  if (
    refs.length > 1 ||
    /\bsections\s+\d|\d[a-z]?\s*(?:&|and|or|,)\s*(?:section\s*)?\d/i.test(q)
  )
    return "Choose a single section. Search each provision separately.";
  if (refs[0]?.sub || /\d[a-z]?\s*\(\d+\)/i.test(q))
    return "Subsection coverage is incomplete. Open the parent section and check the original text.";
  if (
    /\b(?:as of|as on|today|latest|currently|current law|in force|till date|good law|overruled|predict|strategy|win my case)\b|\b(?:18|19|20)\d\d\b/i.test(
      q,
    )
  )
    return "This search cannot establish current status, historical applicability or outcomes. Use the dated Reader for a section and date.";
  if (
    !refs.length &&
    (/^\s*\d+[a-z]?\s*$/i.test(q) ||
      /\b(?:section|sec\.?|article|act|code|ipc|bns|ni|crpc|cpc|bnss|constitution)\b|§/i.test(
        q,
      ))
  )
    return "Name one supported Act and section, for example NI 143A. This search cannot infer the law from a number.";
  return "";
}
function terms26(q) {
  const omit = new Set(
    "the are and for what can should does how has from was will section court law decision judgment judgments under where when which case cases about whether explain tell give find show please did been that this with mean meaning there with into".split(
      " ",
    ),
  );
  return [
    ...new Set(
      (q.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
        (t) => t.length > 2 && !omit.has(t),
      ),
    ),
  ];
}
function relatedWord26(w) {
  // Lightweight variants for search only. Source and quoted text stay unchanged.
  return w.length < 6 ? w : w.replace(/(?:ingly|ing|ies|ed|al|s)$/, "");
}
async function checked26(rows, q, method) {
  if (scope26(q)) return [];
  const ref = references(q)[0];
  const remaining = ref ? q.slice(0, ref.start) + " " + q.slice(ref.end) : q;
  const words = terms26(remaining);
  if (
    /\b(?:ipc|bns|crpc|bnss|constitution|article|code|act|section|sec|tax|gst|divorce|bail|murder|copyright|bankruptcy|immigration|patent|usa|uk|foreign)\b/i.test(
      remaining,
    )
  )
    return [];
  const eligible = rows.filter(
    ([sec, role, sid, c]) =>
      (!ref || sec === ref.key) &&
      ["Analysis", "Holding"].includes(role) &&
      data.spans[sid]?.doc === c.id,
  );
  if (!words.length)
    return !q.trim() || ref ? eligible.map((row) => ({ row })) : [];
  const counts = new Map();
  const inTitle = new Map();
  for (const [section, , sid] of eligible) {
    const tokens = new Set(terms26(quote(sid)).map(relatedWord26));
    counts.set(sid, words.filter((w) => tokens.has(relatedWord26(w))).length);
    const title = new Set(terms26(data.sections[section].title).map(relatedWord26));
    inTitle.set(sid,words.filter(w=>title.has(relatedWord26(w)) && !tokens.has(relatedWord26(w))).length);
  }
  const candidates = eligible.filter(
    (r) => counts.get(r[2]) >= Math.max(1, Math.floor(words.length / 2)),
  );
  if (!candidates.length) return [];
  let hits = await retrieve(
    candidates,
    remaining.trim(),
    method === "neural" ? "hybrid" : method,
  );
  if (method === "neural" && hits.length)
    hits = await rerank(hits, remaining.trim());
  return hits
    .map((h) => {
      const id = h.row[2],
        heading = inTitle.get(id);
      return {
        ...h,
        heading,
        partial: counts.get(id) + heading < Math.ceil(words.length * 0.6),
      };
    })
    .filter((h) => !h.partial || h.sim >= 0.3)
    .sort(
      (a, b) =>
        Number(a.partial) - Number(b.partial) ||
        counts.get(b.row[2]) + b.heading - (counts.get(a.row[2]) + a.heading),
    );
}
function rank(rows, query, quote) {
  const words = (x) => x.toLowerCase().match(/[a-z0-9]+/g) || [];
  const terms = [...new Set(words(query))].filter(
    (x) =>
      x.length > 2 &&
      !["the", "and", "for", "are", "was", "does", "section"].includes(x),
  );
  const docs = rows.map((x) => words(quote(x[2]))),
    N = docs.length;
  const avg = docs.reduce((s, d) => s + d.length, 0) / N;
  return rows
    .map((row, i) => {
      let score = 0;
      for (const w of terms) {
        const n = docs.filter((d) => d.includes(w)).length,
          f = docs[i].filter((t) => t === w).length;
        score +=
          (Math.log(1 + (N - n + 0.5) / (n + 0.5)) * f * 2.2) /
          (f + 1.2 * (0.25 + (0.75 * docs[i].length) / avg));
      }
      return { row, score };
    })
    .filter((x) => !query.trim() || x.score > 0)
    .sort((a, b) => b.score - a.score);
}
