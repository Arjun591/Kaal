// One dedicated worker per file. Only extracted text crosses back to the page.
const limit = 262144;
function check(ok, why) {
  if (!ok) throw new Error(why);
}
const decode = (bytes) =>
  new TextDecoder("utf-8", { fatal: true }).decode(bytes);
async function word(bytes) {
  const { Unzip, UnzipInflate } = await import("./vendor/zip.mjs");
  const { default: sax } = await import("./vendor/sax.mjs");
  let count = 0,
    parts = [],
    size = 0,
    seen = false,
    done = false;
  const unzip = new Unzip((file) => {
    check(++count <= 500, "Too many archive entries.");
    check(
      !/vbaProject|embeddings\//i.test(file.name),
      "Embedded programs or files are unsupported.",
    );
    if (file.name !== "word/document.xml") return;
    check(!seen, "Duplicate main document.");
    seen = true;
    file.ondata = (err, chunk, final) => {
      check(
        !err && (size += chunk.length) <= 2097152,
        "Invalid or oversized document XML.",
      );
      parts.push(chunk);
      done = final;
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 4096)
    unzip.push(bytes.subarray(i, i + 4096), i + 4096 >= bytes.length);
  check(seen && done, "Missing DOCX body.");
  const xml = decode(await new Blob(parts).arrayBuffer());
  check(!/<!DOCTYPE|<!ENTITY/i.test(xml), "Unsupported XML declarations.");
  let result = "",
    depth = 0,
    inside = false;
  const parser = sax.parser(true, { strictEntities: true });
  parser.onopentag = (t) => {
    check(++depth <= 100, "Invalid nesting.");
    inside = t.name === "w:t";
    if (["w:tab", "w:br"].includes(t.name)) result += " ";
  };
  parser.ontext = (t) => {
    if (inside) result += t;
    check(result.length <= limit, "Text exceeds the limit.");
  };
  parser.onclosetag = (t) => {
    depth--;
    inside = false;
    if (t === "w:p") result += "\n";
  };
  parser.write(xml).close();
  return {
    text: result,
    info: "DOCX main body only. Check headers, notes, images and revisions separately.",
  };
}
async function pdf(bytes, useOCR) {
  check(decode(bytes.slice(0, 5)) === "%PDF-", "Invalid PDF.");
  await import("./vendor/pdf.worker.min.mjs");
  const library = await import("./vendor/pdf.min.mjs");
  const task = library.getDocument({
    CanvasFactory: class {
      create(w, h) {
        const canvas = new OffscreenCanvas(w, h);
        return { canvas, context: canvas.getContext("2d") };
      }
      reset(obj, w, h) {
        obj.canvas.width = w;
        obj.canvas.height = h;
      }
      destroy(obj) {
        obj.canvas.width = obj.canvas.height = 0;
        obj.canvas = obj.context = null;
      }
    },
    data: bytes,
    isEvalSupported: false,
    useWasm: false,
    disableFontFace: true,
    disableAutoFetch: true,
    disableStream: true,
    stopAtErrors: true,
    verbosity: 0,
  });
  const doc = await task.promise;
  check(doc.numPages <= 60, "PDF exceeds 60 pages.");
  let text = "",
    pages = [],
    blank = 0,
    scans = 0;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i),
      content = await page.getTextContent();
    let body = content.items
      .map((x) => x.str || "")
      .join(" ")
      .trim();
    if (useOCR && body.length < 15 && scans < 6) {
      const unit = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(2.4, 2100 / Math.max(unit.width, unit.height)),
      });
      const canvas = new OffscreenCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height),
      );
      await page.render({ canvasContext: canvas.getContext("2d"), viewport })
        .promise;
      const scanImage = await canvas.convertToBlob();
      const result = await new Promise((resolve) => {
        self.onmessage = (e) => resolve(e.data.ocrText);
        self.postMessage({ scanImage, page: i });
      });
      if (result.trim()) body = result.trim();
      scans++;
    }
    if (!body) blank++;
    pages.push(text.length);
    text += body + "\n";
    check(text.length <= limit, "Text exceeds the limit.");
    page.cleanup();
  }
  await task.destroy();
  return {
    text,
    pages,
    info:
      pages.length +
      " PDF pages · " +
      blank +
      " without text. " +
      scans +
      " OCR attempts. Check all text against the original.",
  };
}
self.onmessage = async ({ data: { file, useOCR } }) => {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = /\.pdf$/i.test(file.name)
      ? await pdf(bytes, useOCR)
      : /\.docx$/i.test(file.name)
        ? await word(bytes)
        : { text: decode(bytes), info: "UTF-8 plain text." };
    check(
      result.text.trim().length && result.text.length <= limit,
      "No usable text or text too long.",
    );
    self.postMessage(result);
  } catch (e) {
    self.postMessage({
      error:
        "Cannot read this file. Use an unlocked text PDF (up to 60 pages), simple DOCX or UTF-8 TXT. Extracted text is limited to 262,144 characters.",
    });
  }
};
