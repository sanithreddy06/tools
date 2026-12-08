import { unzipSync, strFromU8 } from "fflate";
import { checkEntries } from "@/lib/processors/archive/safety";

/** Rejects Office files whose ZIP container looks like a decompression bomb. */
export async function assertSafeOfficeZip(file: Blob): Promise<void> {
  const z = await import("@zip.js/zip.js");
  z.configure({ useWebWorkers: false });
  const r = new z.ZipReader(new z.BlobReader(file));
  try {
    const entries = await r.getEntries();
    const c = checkEntries(entries.map((e) => ({ name: e.filename, compressed: e.compressedSize, uncompressed: e.uncompressedSize })));
    if (!c.ok) throw new Error(`This file can't be opened safely: ${c.problems[0]}`);
  } catch (e) {
    if ((e as Error).message.startsWith("This file")) throw e;
    throw new Error("This isn't a valid Office document (the ZIP container couldn't be read).");
  } finally { await r.close(); }
}

async function mammoth() {
  const m = await import("mammoth");
  return (m as unknown as { default?: typeof m }).default ?? m;
}

export async function docxToText(file: Blob): Promise<{ text: string; warnings: string[] }> {
  await assertSafeOfficeZip(file);
  const m = await mammoth();
  const r = await m.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return { text: r.value.replace(/\n{3,}/g, "\n\n").trim(), warnings: r.messages.map((x) => x.message) };
}

/** Returns UNSANITISED HTML from mammoth: always pass it through sanitizeHtml before display. */
export async function docxToHtml(file: Blob, opts: { images?: boolean } = {}): Promise<{ html: string; warnings: string[] }> {
  await assertSafeOfficeZip(file);
  const m = await mammoth();
  const r = await m.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, opts.images === false ? { convertImage: m.images.imgElement(async () => ({ src: "" })) } : undefined);
  return { html: r.value, warnings: [...new Set(r.messages.map((x) => x.message))] };
}

const decodeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&");

/** Pulls paragraphs of text out of DrawingML (<a:p><a:r><a:t>…). */
export function drawingText(xml: string): string[] {
  const paras: string[] = [];
  for (const p of xml.match(/<a:p[\s>][\s\S]*?<\/a:p>/g) ?? []) {
    const t = (p.match(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>|<a:br\/>/g) ?? []).map((x) => (x === "<a:br/>" ? "\n" : decodeXml(x.replace(/^<a:t[^>]*>|<\/a:t>$/g, "")))).join("");
    if (t.trim()) paras.push(t);
  }
  return paras;
}

export async function pptxToText(file: Blob, opts: { notes?: boolean } = {}): Promise<{ slides: { n: number; text: string[]; notes: string[] }[] }> {
  await assertSafeOfficeZip(file);
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => /^ppt\/(slides|notesSlides)\/\w+\.xml$/.test(f.name) || f.name === "ppt/presentation.xml" || f.name === "ppt/_rels/presentation.xml.rels" });
  // Slide order comes from presentation.xml (sldIdLst) via relationships.
  const rels = strFromU8(files["ppt/_rels/presentation.xml.rels"] ?? new Uint8Array());
  const relMap = new Map([...rels.matchAll(/<Relationship\b[^>]*\bId="([^"]+)"[^>]*\bTarget="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const pres = strFromU8(files["ppt/presentation.xml"] ?? new Uint8Array());
  let order = [...pres.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map((m) => relMap.get(m[1])).filter(Boolean).map((t) => `ppt/${t!.replace(/^\/?ppt\//, "")}`);
  if (!order.length) order = Object.keys(files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)![0]) - parseInt(b.match(/\d+/)![0]));
  if (!order.length) throw new Error("No slides found. Is this a PowerPoint .pptx file?");
  return {
    slides: order.map((path, i) => {
      const xml = files[path] ? strFromU8(files[path]) : "";
      const num = path.match(/slide(\d+)\.xml$/)?.[1];
      const notesXml = opts.notes && num ? files[`ppt/notesSlides/notesSlide${num}.xml`] : undefined;
      return { n: i + 1, text: drawingText(xml), notes: notesXml ? drawingText(strFromU8(notesXml)).filter((t) => !/^\d+$/.test(t.trim())) : [] };
    }),
  };
}
