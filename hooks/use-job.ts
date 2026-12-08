"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type JobState<T> =
  | { status: "idle" }
  | { status: "running"; progress: number | null; message?: string }
  | { status: "done"; result: T }
  | { status: "error"; error: string }
  | { status: "cancelled" };

export interface JobContext {
  signal: AbortSignal;
  progress: (value: number | null, message?: string) => void;
}

export class CancelledError extends Error {
  constructor() {
    super("Cancelled");
    this.name = "CancelledError";
  }
}

export function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new CancelledError();
}

/** Human-friendly message from any thrown value. */
export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === "string") return e;
  return "Something went wrong.";
}

/**
 * Runs a cancellable async job with progress reporting.
 * Abort is cooperative: processors check the signal between steps, and
 * worker-based processors terminate their worker on abort.
 */
export function useJob<T>() {
  const [state, setState] = useState<JobState<T>>({ status: "idle" });
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  const run = useCallback(async (fn: (ctx: JobContext) => Promise<T>) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState({ status: "running", progress: null });
    let last = 0;
    const progress = (value: number | null, message?: string) => {
      const now = performance.now();
      if (value !== null && value < 1 && now - last < 50) return; // throttle re-renders
      last = now;
      if (!c.signal.aborted) setState({ status: "running", progress: value, message });
    };
    try {
      const result = await fn({ signal: c.signal, progress });
      if (c.signal.aborted) throw new CancelledError();
      setState({ status: "done", result });
      return result;
    } catch (e) {
      if (c.signal.aborted || e instanceof CancelledError || (e as Error)?.name === "AbortError") {
        setState({ status: "cancelled" });
      } else {
        console.error(e);
        setState({ status: "error", error: errorMessage(e) });
      }
      return undefined;
    }
  }, []);

  const cancel = useCallback(() => ctrl.current?.abort(), []);
  const reset = useCallback(() => {
    ctrl.current?.abort();
    setState({ status: "idle" });
  }, []);

  return { state, run, cancel, reset, running: state.status === "running" };
}
