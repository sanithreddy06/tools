import type { Block, Run, Style } from "./rich";

/**
 * Converts (already sanitised) HTML into rich blocks for the PDF renderer.
 * Runs in the browser (uses DOMParser). Unknown elements fall back to their text.
 */
export function htmlToBlocks(html: string): Block[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: Block[] = [];
  const inline = (node: Node, style: Style, link?: string, out: Run[] = []): Run[] => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) { const t = (n.textContent ?? "").replace(/\s+/g, " "); if (t) out.push({ text: t, style, link }); return; }
      if (!(n instanceof Element)) return;
      const tag = n.tagName.toLowerCase();
      if (tag === "br") { out.push({ text: " ", style }); return; }
      if (["ul", "ol", "table", "pre", "blockquote"].includes(tag)) return; // handled as blocks
      let s = style;
      if (tag === "strong" || tag === "b" || /^h\d$/.test(tag)) s = style === "i" ? "bi" : style === "m" ? "m" : "b";
      if (tag === "em" || tag === "i") s = style === "b" ? "bi" : style === "m" ? "m" : "i";
      if (tag === "code" || tag === "kbd" || tag === "samp") s = "m";
      const href = tag === "a" ? n.getAttribute("href") ?? undefined : link;
      inline(n, s, href && /^https?:|^mailto:/i.test(href) ? href : link, out);
      if (tag === "img" && n.getAttribute("alt")) out.push({ text: `[${n.getAttribute("alt")}]`, style: "i" });
    });
    return out;
  };
  const trimRuns = (r: Run[]) => { if (r.length) { r[0] = { ...r[0], text: r[0].text.trimStart() }; const l = r.length - 1; r[l] = { ...r[l], text: r[l].text.trimEnd() }; } return r.filter((x) => x.text); };
  const walk = (el: Element, depth = 0) => {
    el.childNodes.forEach((n) => {
      if (n.nodeType === 3) { const t = (n.textContent ?? "").trim(); if (t) blocks.push({ type: "para", runs: [{ text: t, style: "r" }] }); return; }
      if (!(n instanceof Element)) return;
      const tag = n.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) { const r = trimRuns(inline(n, "b")); if (r.length) blocks.push({ type: "heading", level: +tag[1], runs: r }); }
      else if (tag === "p" || tag === "figcaption" || tag === "dt" || tag === "dd") { const r = trimRuns(inline(n, "r")); if (r.length) blocks.push({ type: "para", runs: r }); walkNested(n, depth); }
      else if (tag === "ul" || tag === "ol") {
        let i = Number(n.getAttribute("start") ?? 1);
        n.querySelectorAll(":scope > li").forEach((li) => {
          const check = li.querySelector(":scope > input[type=checkbox]") as HTMLInputElement | null;
          const marker = check ? (check.hasAttribute("checked") ? "[x]" : "[ ]") : tag === "ol" ? `${i++}.` : depth % 2 ? "–" : "•";
          blocks.push({ type: "item", depth, marker, runs: trimRuns(inline(li, "r")) });
          li.querySelectorAll(":scope > ul, :scope > ol").forEach((sub) => { const wrap = doc.createElement("div"); wrap.appendChild(sub.cloneNode(true)); walk(wrap, depth + 1); });
        });
      }
      else if (tag === "blockquote") { const r = trimRuns(inline(n, "i")); if (r.length) blocks.push({ type: "quote", runs: r }); n.querySelectorAll(":scope > p").forEach((p) => { const pr = trimRuns(inline(p, "i")); if (pr.length) blocks.push({ type: "quote", runs: pr }); }); }
      else if (tag === "pre") blocks.push({ type: "code", text: n.textContent ?? "" });
      else if (tag === "hr") blocks.push({ type: "rule" });
      else if (tag === "table") n.querySelectorAll("tr").forEach((tr) => blocks.push({ type: "row", header: !!tr.closest("thead") || tr.querySelectorAll("th").length === tr.children.length, cells: Array.from(tr.children, (c) => (c.textContent ?? "").replace(/\s+/g, " ").trim()) }));
      else if (["script", "style", "noscript", "template"].includes(tag)) return;
      else if (tag === "img") { const a = n.getAttribute("alt"); if (a) blocks.push({ type: "para", runs: [{ text: `[Image: ${a}]`, style: "i" }] }); }
      else walk(n, depth); // div, section, article, body…
    });
  };
  const walkNested = (el: Element, depth: number) => el.querySelectorAll(":scope > ul, :scope > ol, :scope > pre, :scope > table").forEach((x) => { const w = doc.createElement("div"); w.appendChild(x.cloneNode(true)); walk(w, depth); });
  walk(doc.body);
  return blocks;
}

