"use client";
import { useCallback, useEffect, useState } from "react";
import { useLocalStore } from "./use-local-store";

const EMPTY: string[] = [];
const EMPTY_COUNTS: Record<string, number> = {};
const MAX_RECENT = 12;

export function useFavourites() {
  const [favs, setFavs] = useLocalStore<string[]>("favourites", EMPTY);
  const toggle = useCallback(
    (id: string) => setFavs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev])),
    [setFavs],
  );
  return { favourites: favs, isFavourite: (id: string) => favs.includes(id), toggle, clear: () => setFavs([]) };
}

export function useRecents() {
  const [recent, setRecent] = useLocalStore<string[]>("recent", EMPTY);
  const [, setCounts] = useLocalStore<Record<string, number>>("usage", EMPTY_COUNTS);
  const add = useCallback(
    (id: string) => {
      setRecent((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, MAX_RECENT));
      setCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    },
    [setRecent, setCounts],
  );
  return { recent, add, clear: () => setRecent([]) };
}

export function useUsageCounts() {
  const [counts, setCounts] = useLocalStore<Record<string, number>>("usage", EMPTY_COUNTS);
  return { counts, clear: () => setCounts({}) };
}

type Registry = typeof import("@/data/registry");
let registryPromise: Promise<Registry> | null = null;

/** Lazily loads the tool registry on the client (keeps first page load light). */
export function useRegistry(): Registry | null {
  const [reg, setReg] = useState<Registry | null>(null);
  useEffect(() => {
    registryPromise ??= import("@/data/registry");
    let alive = true;
    registryPromise.then((r) => alive && setReg(r));
    return () => {
      alive = false;
    };
  }, []);
  return reg;
}
