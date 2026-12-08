"use client";
import { useEffect, useState } from "react";

/** Current time (ms) as state, refreshed every `intervalMs` while `active`. Keeps renders pure. */
export function useNow(intervalMs = 1000, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [intervalMs, active]);
  return now;
}
