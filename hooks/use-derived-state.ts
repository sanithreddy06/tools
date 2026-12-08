"use client";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

/**
 * Local, editable state that starts from `init(source)` and resets whenever
 * `source` changes identity (a new file loaded, a new mode, …) — without an
 * effect that sets state. Edits made against an old source are dropped.
 * The returned setter is stable, like useState's.
 */
export function useDerivedState<S, T>(source: S, init: (source: S) => T): [T, (next: T | ((prev: T) => T)) => void] {
  const [st, setSt] = useState<{ src: S; val: T } | null>(null);
  const value = st && Object.is(st.src, source) ? st.val : init(source);
  const latest = useRef({ source, init });
  useLayoutEffect(() => { latest.current = { source, init }; });
  const set = useCallback((next: T | ((prev: T) => T)) => {
    const { source: src, init: mk } = latest.current;
    setSt((prev) => {
      const base = prev && Object.is(prev.src, src) ? prev.val : mk(src);
      return { src, val: typeof next === "function" ? (next as (p: T) => T)(base) : next };
    });
  }, []);
  return [value, set];
}
