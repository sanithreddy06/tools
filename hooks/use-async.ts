"use client";
import { useEffect, useState, type DependencyList } from "react";

const same = (a: DependencyList, b: DependencyList) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

/**
 * Runs an async loader whenever `deps` change and returns its result for the
 * CURRENT deps only. Results for old inputs are never shown, so callers don't
 * need to clear state by hand when the input changes.
 * Pass `null` as the loader to skip (e.g. no file chosen yet). The loader gets an
 * AbortSignal that fires when its result is no longer wanted.
 * `dispose` releases a result (closing a document, etc.) once it is replaced.
 */
export function useAsync<T>(load: ((signal: AbortSignal) => Promise<T>) | null, deps: DependencyList, dispose?: (value: T) => void, opts: { keepPrevious?: boolean } = {}) {
  const [st, setSt] = useState<{ deps: DependencyList | null; value?: T; error?: unknown }>({ deps: null });
  useEffect(() => {
    if (!load) return;
    let live = true;
    const ctrl = new AbortController();
    let got: { v: T } | null = null;
    load(ctrl.signal).then(
      (value) => { got = { v: value }; if (live) setSt({ deps, value }); else dispose?.(value); },
      (error) => { if (live) setSt({ deps, error }); },
    );
    return () => { live = false; ctrl.abort(); if (got) dispose?.(got.v); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  const current = st.deps !== null && same(st.deps, deps);
  return {
    // keepPrevious shows the last result while a new one loads (live previews), but never after the input is cleared.
    value: current || (opts.keepPrevious && load) ? st.value : undefined,
    error: current ? st.error : undefined,
    loading: !!load && !current,
  };
}

/** Resolves after `ms`, or rejects with AbortError if the signal fires first (for debouncing loaders). */
export function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });
}
