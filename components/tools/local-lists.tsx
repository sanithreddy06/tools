"use client";
import * as React from "react";
import Link from "next/link";
import { useFavourites, useRecents, useRegistry, useUsageCounts } from "@/hooks/use-tool-prefs";
import { ToolGrid } from "./tool-card";
import { Button } from "@/components/ui/button";
import type { ToolSummary } from "@/data/registry";

function useResolve(ids: string[]): ToolSummary[] | null {
  const reg = useRegistry();
  return React.useMemo(() => {
    if (!reg) return null;
    const m = new Map(reg.TOOL_SUMMARIES.map((t) => [t.id, t]));
    return ids.map((id) => m.get(id)).filter(Boolean) as ToolSummary[];
  }, [reg, ids]);
}

export function RecentTools({ limit, empty, showClear = false }: { limit?: number; empty?: React.ReactNode; showClear?: boolean }) {
  const { recent, clear } = useRecents();
  const tools = useResolve(recent);
  if (!tools) return <div className="h-20" aria-hidden />;
  if (!tools.length) return <>{empty ?? null}</>;
  return (
    <div className="space-y-3">
      <ToolGrid tools={limit ? tools.slice(0, limit) : tools} compact />
      {showClear && (
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear history
        </Button>
      )}
    </div>
  );
}

export function FavouriteTools({ empty }: { empty?: React.ReactNode }) {
  const { favourites } = useFavourites();
  const tools = useResolve(favourites);
  if (!tools) return <div className="h-20" aria-hidden />;
  if (!tools.length) return <>{empty ?? null}</>;
  return <ToolGrid tools={tools} />;
}

/** Most-used tools on this device, falling back to a curated starter set. */
export function FrequentTools({ fallback }: { fallback: string[] }) {
  const { counts } = useUsageCounts();
  const ids = React.useMemo(() => {
    const used = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id)
      .slice(0, 8);
    const merged = [...used, ...fallback.filter((f) => !used.includes(f))];
    return merged.slice(0, 8);
  }, [counts, fallback]);
  const tools = useResolve(ids);
  if (!tools) return <div className="h-40" aria-hidden />;
  return <ToolGrid tools={tools} compact />;
}

export function HomeLocalSections() {
  const { recent } = useRecents();
  const { favourites } = useFavourites();
  if (!recent.length && !favourites.length) return null;
  return (
    <div className="grid gap-10">
      {favourites.length > 0 && (
        <section aria-labelledby="fav-h" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="fav-h" className="text-lg font-semibold tracking-tight">Your favourites</h2>
            <Link href="/favourites" className="text-sm text-fg-muted hover:text-fg">Manage</Link>
          </div>
          <FavouriteTools />
        </section>
      )}
      {recent.length > 0 && (
        <section aria-labelledby="recent-h" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="recent-h" className="text-lg font-semibold tracking-tight">Recently used</h2>
            <Link href="/recent" className="text-sm text-fg-muted hover:text-fg">View all</Link>
          </div>
          <RecentTools limit={8} />
        </section>
      )}
    </div>
  );
}
