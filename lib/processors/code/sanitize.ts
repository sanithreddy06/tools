import DOMPurify from "dompurify";

/**
 * Sanitises untrusted HTML for preview. Scripts, event handlers, iframes,
 * forms and javascript: URLs are removed. Links open in a new tab safely.
 */
export function sanitizeHtml(html: string, opts: { allowImages?: boolean } = {}): string {
  const purify = DOMPurify(window);
  purify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer nofollow");
    }
  });
  const clean = purify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "iframe", "object", "embed", "link", "meta", "base", ...(opts.allowImages === false ? ["img"] : [])],
    FORBID_ATTR: ["style", "srcset"],
    ALLOW_DATA_ATTR: false,
  });
  purify.removeAllHooks();
  return clean;
}

export async function markdownToHtml(md: string, opts: { gfm?: boolean; breaks?: boolean } = {}): Promise<string> {
  const { marked } = await import("marked");
  return marked.parse(md, { gfm: opts.gfm ?? true, breaks: opts.breaks ?? false, async: false }) as string;
}

export async function markdownToSafeHtml(md: string, opts: { gfm?: boolean; breaks?: boolean } = {}): Promise<string> {
  return sanitizeHtml(await markdownToHtml(md, opts));
}

export async function htmlToMarkdown(html: string, opts: { headingStyle?: "atx" | "setext"; bullet?: "-" | "*" | "+"; codeBlockStyle?: "fenced" | "indented" } = {}): Promise<string> {
  const { default: TurndownService } = await import("turndown");
  const td = new TurndownService({
    headingStyle: opts.headingStyle ?? "atx",
    bulletListMarker: opts.bullet ?? "-",
    codeBlockStyle: opts.codeBlockStyle ?? "fenced",
  });
  td.remove(["script", "style", "noscript", "iframe"]);
  // Parse through the sanitiser first so nothing executes while turndown walks the DOM.
  return td.turndown(sanitizeHtml(html));
}

/** Extracts readable text from HTML using an inert document (no scripts run, no resources load). */
export function htmlToText(html: string, opts: { links?: boolean } = {}): string {
  const doc = new DOMParser().parseFromString(sanitizeHtml(html, { allowImages: false }), "text/html");
  const blocks = new Set(["P", "DIV", "SECTION", "ARTICLE", "HEADER", "FOOTER", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "TR", "BLOCKQUOTE", "PRE", "TABLE", "UL", "OL", "BR", "HR"]);
  let out = "";
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      out += (n.textContent ?? "").replace(/\s+/g, " ");
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as Element;
    if (el.tagName === "BR") {
      out += "\n";
      return;
    }
    const isBlock = blocks.has(el.tagName);
    if (isBlock) out += "\n";
    if (el.tagName === "LI") out += "• ";
    el.childNodes.forEach(walk);
    if (el.tagName === "A" && opts.links) {
      const href = el.getAttribute("href");
      if (href && !href.startsWith("#")) out += ` (${href})`;
    }
    if (el.tagName === "TD" || el.tagName === "TH") out += "\t";
    if (isBlock) out += "\n";
  };
  doc.body.childNodes.forEach(walk);
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Sanitises an SVG document (scripts, event handlers, foreignObject and external refs removed). */
export function sanitizeSvg(svg: string): { clean: string; removed: number } {
  const purify = DOMPurify(window);
  const clean = purify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject", "iframe", "a"],
    WHOLE_DOCUMENT: false,
  });
  const removed = purify.removed.length;
  return { clean, removed };
}
