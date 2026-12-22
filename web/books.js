"use strict";
self.onmessage = async ({ data: q }) => {
  try {
    const docs = await (await fetch("/index/volumes.json")).json(),
      groups = new Map();
    for (const d of docs) {
      if (!groups.has(d.book)) groups.set(d.book, []);
      groups.get(d.book).push(d);
    }
    let n = 0;
    for (const [k, group] of groups) {
      if (!/^book\d{4}-\d+$/.test(k)) throw Error();
      const r = await fetch("/index/" + k + ".gz");
      if (!r.ok) throw Error();
      const text = await new Response(
          r.body.pipeThrough(new DecompressionStream("gzip")),
        ).json(),
        matches = [];
      for (const d of group) {
        let page = text[d.sha256].findIndex((t) => t.toLowerCase().includes(q));
        if (page >= 0) matches.push({ d, page: page + 1 });
      }
      await new Promise((done) => setTimeout(done, 65));
      n += group.length;
      postMessage({ n, matches, done: n === docs.length });
    }
  } catch {
    postMessage({ error: true });
  }
};
