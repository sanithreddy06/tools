import type { PDFDocumentProxy } from "pdfjs-dist";

/** Extracts the text layer page by page, rebuilding line breaks from positions. */
export async function extractText(doc: PDFDocumentProxy, onPage?: (i: number) => void, signal?: AbortSignal): Promise<string[]> {
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    onPage?.(i);
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    let out = "", lastY: number | null = null, lastX = 0;
    for (const it of tc.items) {
      if (!("str" in it)) continue;
      const y = it.transform[5], x = it.transform[4];
      if (lastY !== null && Math.abs(y - lastY) > Math.max(2, (it.height || 10) * 0.5)) out += Math.abs(y - lastY) > (it.height || 10) * 1.8 ? "\n\n" : "\n";
      else if (lastY !== null && x - lastX > (it.height || 10) * 0.25 && !out.endsWith(" ") && !it.str.startsWith(" ")) out += " ";
      out += it.str;
      if (it.hasEOL) out += "\n";
      lastY = y; lastX = x + (it.width || 0);
    }
    pages.push(out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
    page.cleanup();
  }
  return pages;
}
