"use client";
import * as React from "react";
import { markdownToSafeHtml } from "@/lib/processors/code/sanitize";

/** Renders untrusted Markdown via marked → DOMPurify. */
export function MarkdownView({ source, className }: { source: string; className?: string }) {
  const [html, setHtml] = React.useState("");
  React.useEffect(() => {
    let alive = true;
    const t = setTimeout(() => markdownToSafeHtml(source).then((h) => alive && setHtml(h)), 80);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [source]);
  // Safe: html is produced by DOMPurify with scripts, handlers, iframes and styles removed.
  return <div className={`prose-tool ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
