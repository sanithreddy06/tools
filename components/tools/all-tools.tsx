"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import type { ToolSummary } from "@/data/registry";
import type { CategoryDef } from "@/data/types";
import { searchTools } from "@/lib/search";
import { ToolGrid } from "./tool-card";
import { Segmented } from "@/components/ui/field";

/** Filterable catalogue used on /tools. Receives summaries from the server page. */
export function AllToolsBrowser({ tools, categories }: { tools: ToolSummary[]; categories: (CategoryDef & { toolIds: string[] })[] }) {
  const params = useSearchParams();
  const [q, setQ] = React.useState(params.get("q") ?? "");
  const [status, setStatus] = React.useState<"all" | "available">("all");
  const byId = React.useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);
  const results = q.trim() ? searchTools(tools, q, 200) : null;
  const filter = (list: ToolSummary[]) => (status === "available" ? list.filter((t) => t.status !== "unsupported") : list);

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex h-10 flex-1 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-[var(--ring)]">
          <Search className="size-4 text-fg-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Filter ${tools.length} tools`}
            aria-label="Filter tools"
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-fg-subtle"
          />
        </div>
        <Segmented
          value={status}
          onChange={setStatus}
          label="Show"
          options={[
            { value: "all", label: "All" },
            { value: "available", label: "Working only" },
          ]}
        />
      </div>
      {results ? (
        <section className="space-y-4">
          <h2 className="text-sm text-fg-muted">{filter(results).length} matching tools</h2>
          {filter(results).length ? <ToolGrid tools={filter(results)} /> : <p className="text-sm text-fg-muted">Nothing matches. Try another word.</p>}
        </section>
      ) : (
        categories.map((c) => {
          const list = filter(c.toolIds.map((id) => byId.get(id)!).filter(Boolean));
          if (!list.length) return null;
          return (
            <section key={c.id} id={c.slug} className="scroll-mt-20 space-y-4">
              <div className="flex items-baseline gap-3">
                <h2 className="text-lg font-semibold tracking-tight">{c.name}</h2>
                <span className="font-mono text-xs text-fg-subtle">{list.length}</span>
              </div>
              <ToolGrid tools={list} />
            </section>
          );
        })
      )}
    </div>
  );
}
