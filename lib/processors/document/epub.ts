import { openArchive, type Archive } from "@/lib/processors/archive/read";

export interface EpubChapter { id: string; href: string; title: string }
export interface Epub {
  title: string; author: string; language: string;
  chapters: EpubChapter[];
  cover?: string; // path of cover image inside the archive
  read: (path: string) => Promise<Blob | null>;
  close: () => Promise<void>;
}

/** Resolves a relative path inside the archive (handles ../ and fragments). */
export function resolvePath(base: string, rel: string): string {
  const clean = rel.split("#")[0];
  if (!clean) return base;
  const u = new URL(clean, `http://epub/${base.split("/").map(encodeURIComponent).join("/")}`);
  try { return decodeURIComponent(u.pathname.replace(/^\//, "")); } catch { return u.pathname.replace(/^\//, ""); }
}

const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? "";

export async function openEpub(file: File): Promise<Epub> {
  const arc: Archive = await openArchive(file);
  if (!arc.format.startsWith("ZIP")) { await arc.close(); throw new Error("This isn't an EPUB (EPUB books are ZIP files)."); }
  if (arc.problems.length) { await arc.close(); throw new Error(`This book can't be opened safely: ${arc.problems[0]}`); }
  const byPath = new Map(arc.entries.filter((e) => !e.dir).map((e) => [e.path.replace(/^\//, ""), e]));
  const read = async (p: string) => { const e = byPath.get(p); return e ? e.read() : null; };
  const readText = async (p: string) => (await read(p))?.text() ?? null;
  const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");

  const container = await readText("META-INF/container.xml");
  if (!container) { await arc.close(); throw new Error("This EPUB is missing META-INF/container.xml."); }
  const opfPath = xml(container).querySelector("rootfile")?.getAttribute("full-path");
  const opfText = opfPath ? await readText(opfPath) : null;
  if (!opfPath || !opfText) { await arc.close(); throw new Error("This EPUB's package file couldn't be found."); }
  const opf = xml(opfText);
  const manifest = new Map<string, { href: string; type: string; props: string }>();
  opf.querySelectorAll("manifest > item").forEach((it) => manifest.set(it.getAttribute("id") ?? "", { href: resolvePath(opfPath, it.getAttribute("href") ?? ""), type: it.getAttribute("media-type") ?? "", props: it.getAttribute("properties") ?? "" }));

  // Titles from the EPUB3 nav document or the EPUB2 NCX, when present.
  const titles = new Map<string, string>();
  const nav = [...manifest.values()].find((m) => m.props.split(" ").includes("nav"));
  if (nav) {
    const doc = new DOMParser().parseFromString((await readText(nav.href)) ?? "", "application/xhtml+xml");
    doc.querySelectorAll("nav a[href]").forEach((a) => { const p = resolvePath(nav.href, a.getAttribute("href") ?? ""); if (!titles.has(p)) titles.set(p, text(a)); });
  } else {
    const ncxId = opf.querySelector("spine")?.getAttribute("toc");
    const ncx = ncxId ? manifest.get(ncxId) : [...manifest.values()].find((m) => m.type === "application/x-dtbncx+xml");
    if (ncx) xml((await readText(ncx.href)) ?? "<x/>").querySelectorAll("navPoint").forEach((np) => { const p = resolvePath(ncx.href, np.querySelector("content")?.getAttribute("src") ?? ""); if (!titles.has(p)) titles.set(p, text(np.querySelector("navLabel"))); });
  }
  const chapters: EpubChapter[] = [];
  opf.querySelectorAll("spine > itemref").forEach((ref, i) => {
    const m = manifest.get(ref.getAttribute("idref") ?? "");
    if (m && /html|xml/.test(m.type)) chapters.push({ id: ref.getAttribute("idref")!, href: m.href, title: titles.get(m.href) || `Section ${i + 1}` });
  });
  const meta = (tag: string) => text(opf.getElementsByTagNameNS("http://purl.org/dc/elements/1.1/", tag)[0]);
  const coverItem = [...manifest.values()].find((m) => m.props.split(" ").includes("cover-image")) ?? manifest.get(opf.querySelector('meta[name="cover"]')?.getAttribute("content") ?? "");
  return { title: meta("title") || file.name, author: meta("creator"), language: meta("language"), chapters, cover: coverItem?.href, read, close: () => arc.close() };
}
