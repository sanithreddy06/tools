"use client";
import { useEffect } from "react";

// Object URLs are shared per Blob and revoked once no mounted component uses them.
const urls = new WeakMap<Blob, { url: string; refs: number }>();

function urlFor(blob: Blob): string {
  let e = urls.get(blob);
  if (!e) { e = { url: URL.createObjectURL(blob), refs: 0 }; urls.set(blob, e); }
  return e.url;
}

/** Object URL for a Blob, revoked automatically when no longer used. */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const url = blob ? urlFor(blob) : null;
  useEffect(() => {
    if (!blob) return;
    const e = urls.get(blob);
    if (!e) return;
    e.refs++;
    return () => {
      e.refs--;
      // Defer so a quick unmount/remount (Strict Mode, list reorder) keeps the URL.
      setTimeout(() => { if (e.refs <= 0 && urls.get(blob) === e) { URL.revokeObjectURL(e.url); urls.delete(blob); } }, 1000);
    };
  }, [blob]);
  return url;
}
