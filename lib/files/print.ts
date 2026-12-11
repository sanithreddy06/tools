import { nativePort, printHtmlNative } from "@/lib/native/bridge";

/**
 * Prints already-sanitised HTML through the browser's own print dialog
 * ("Save as PDF"). Used where a layout needs fonts the standard PDF fonts
 * don't cover (Indic, CJK, Arabic, emoji). The iframe is sandboxed without
 * scripts; same-origin is needed only so the parent can call print().
 */
export function printHtml(bodyHtml: string, opts: { title?: string; css?: string; landscape?: boolean; pageSize?: string } = {}): Promise<void> {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const title = opts.title ?? "Document";
  const doc = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page { size: ${opts.pageSize ?? "A4"} ${opts.landscape ? "landscape" : "portrait"}; margin: 16mm; }
html { font-family: system-ui, -apple-system, "Segoe UI", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Telugu", sans-serif; color: #111; line-height: 1.5; font-size: 11pt; }
img { max-width: 100%; } pre, code { font-family: ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; word-break: break-word; }
pre { background: #f4f4f4; padding: 8px; border-radius: 4px; } table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; vertical-align: top; }
thead { display: table-header-group; } tr { break-inside: avoid; } h1, h2, h3 { break-after: avoid; } blockquote { border-left: 3px solid #ccc; margin-left: 0; padding-left: 12px; color: #444; }
${opts.css ?? ""}</style></head><body>${bodyHtml}</body></html>`;
  // Android WebView can't print from a page; the app prints the document with Android's print service.
  if (nativePort()) {
    printHtmlNative(doc, title);
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-same-origin allow-modals");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    f.srcdoc = doc;
    f.onload = () => {
      try {
        const w = f.contentWindow!;
        const done = () => { setTimeout(() => f.remove(), 1000); resolve(); };
        w.addEventListener("afterprint", done, { once: true });
        w.focus();
        w.print();
        setTimeout(done, 60000);
      } catch (e) { f.remove(); reject(e); }
    };
    document.body.appendChild(f);
  });
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
