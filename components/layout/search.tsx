"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search, X } from "lucide-react";
import type { ToolSummary } from "@/data/registry";
import { ToolIcon } from "@/components/icons";
import { Kbd, Badge } from "@/components/ui/feedback";
import { cn } from "@/lib/utils/cn";
import { useRecents } from "@/hooks/use-tool-prefs";
import { CATEGORY_MAP } from "@/data/categories";

type Registry = typeof import("@/data/registry");
type SearchLib = typeof import("@/lib/search");

/** Loads the registry + search code only when someone starts searching. */
function useSearchIndex(active: boolean) {
  const [mods, setMods] = React.useState<{ reg: Registry; lib: SearchLib } | null>(null);
  React.useEffect(() => {
    if (!active || mods) return;
    let alive = true;
    Promise.all([import("@/data/registry"), import("@/lib/search")]).then(([reg, lib]) => alive && setMods({ reg, lib }));
    return () => {
      alive = false;
    };
  }, [active, mods]);
  return mods;
}

function useResults(query: string, active: boolean): { results: ToolSummary[]; ready: boolean; suggestions: ToolSummary[] } {
  const mods = useSearchIndex(active);
  const { recent } = useRecents();
  return React.useMemo(() => {
    if (!mods) return { results: [], ready: false, suggestions: [] };
    const all = mods.reg.TOOL_SUMMARIES;
    const byId = new Map(all.map((t) => [t.id, t]));
    const rec = recent.map((id) => byId.get(id)).filter(Boolean) as ToolSummary[];
    const pop = mods.reg.popularTools().map((t) => byId.get(t.id)!);
    const suggestions = [...rec, ...pop.filter((p) => !rec.some((r) => r.id === p.id))].slice(0, 8);
    return { results: query.trim() ? mods.lib.searchTools(all, query, 30) : [], ready: true, suggestions };
  }, [mods, query, recent]);
}

function ResultList({
  items,
  active,
  onHover,
  onPick,
  listId,
  heading,
}: {
  items: ToolSummary[];
  active: number;
  onHover: (i: number) => void;
  onPick: (t: ToolSummary) => void;
  listId: string;
  heading?: string;
}) {
  return (
    <div>
      {heading && <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{heading}</p>}
      <ul id={listId} role="listbox" className="p-1.5">
        {items.map((t, i) => (
          <li
            key={t.id}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => onHover(i)}
            onMouseDown={(e) => {
              e.preventDefault();
              onPick(t);
            }}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2",
              i === active ? "bg-surface-3" : "hover:bg-surface-2",
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-fg-muted">
              <ToolIcon name={t.icon} className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-fg">{t.name}</span>
                {t.status === "unsupported" && <Badge>Not available</Badge>}
              </span>
              <span className="block truncate text-xs text-fg-muted">{t.description}</span>
            </span>
            <span className="hidden shrink-0 text-xs text-fg-subtle sm:block">{CATEGORY_MAP[t.category].short}</span>
            {i === active && <CornerDownLeft className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function useSearchController(onDone?: () => void) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const pick = React.useCallback(
    (t: ToolSummary) => {
      router.push(`/tools/${t.slug}`);
      setQuery("");
      onDone?.();
    },
    [router, onDone],
  );
  return { query, setQuery: (q: string) => { setQuery(q); setActive(0); }, active, setActive, pick };
}

function onKeyNav(e: React.KeyboardEvent, items: ToolSummary[], active: number, setActive: (n: number) => void, pick: (t: ToolSummary) => void) {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    setActive(Math.min(items.length - 1, active + 1));
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    setActive(Math.max(0, active - 1));
  } else if (e.key === "Enter" && items[active]) {
    e.preventDefault();
    pick(items[active]);
  }
}

/** Global ⌘K / Ctrl-K / "/" search dialog. */
export function SearchDialog() {
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const { query, setQuery, active, setActive, pick } = useSearchController(close);
  const { results, ready, suggestions } = useResults(query, open);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const restore = React.useRef<HTMLElement | null>(null);
  const items = query.trim() ? results : suggestions;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.tagName === "SELECT");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        restore.current = document.activeElement as HTMLElement;
        setOpen(true);
      }
    };
    const onOpen = () => {
      restore.current = document.activeElement as HTMLElement;
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-search", onOpen);
    };
  }, []);

  React.useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      restore.current?.focus?.();
    }
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-3 pt-[10vh] backdrop-blur-[2px]" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search tools"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key === "Tab") e.preventDefault();
        }}
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-3.5">
          <Search className="size-4 shrink-0 text-fg-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => onKeyNav(e, items, active, setActive, pick)}
            placeholder="Search tools… e.g. jpg to pdf, compress photo"
            className="h-12 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-subtle"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-dialog-list"
            aria-activedescendant={items.length ? `search-dialog-list-${active}` : undefined}
            aria-autocomplete="list"
          />
          <button onClick={close} className="rounded p-1 text-fg-muted hover:bg-surface-3" aria-label="Close search">
            <X className="size-4" />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {!ready ? (
            <p className="px-4 py-6 text-sm text-fg-muted">Loading…</p>
          ) : query.trim() && results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-fg-muted">No tools match “{query}”. Try a format (pdf, png) or an action (merge, compress).</p>
          ) : (
            <ResultList
              items={items}
              active={active}
              onHover={setActive}
              onPick={pick}
              listId="search-dialog-list"
              heading={query.trim() ? `${results.length} result${results.length === 1 ? "" : "s"}` : "Suggestions"}
            />
          )}
        </div>
        <div className="flex items-center gap-3 border-t border-border bg-surface-2 px-3.5 py-2 text-[11px] text-fg-muted">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
          <span className="flex items-center gap-1"><Kbd>esc</Kbd> close</span>
        </div>
      </div>
    </div>
  );
}

export function openSearch() {
  window.dispatchEvent(new Event("open-search"));
}

export function SearchTrigger({ className }: { className?: string }) {
  return (
    <button
      onClick={openSearch}
      className={cn(
        "flex h-9 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-sm text-fg-subtle transition-colors hover:border-fg-subtle",
        className,
      )}
    >
      <Search className="size-4" aria-hidden />
      <span className="flex-1 text-left">Search tools</span>
      <Kbd className="hidden sm:inline-flex">⌘K</Kbd>
    </button>
  );
}

/** Large inline search used on the homepage and the All tools page. */
export function InlineSearch({ autoFocus = false, placeholder }: { autoFocus?: boolean; placeholder?: string }) {
  const [focused, setFocused] = React.useState(false);
  const { query, setQuery, active, setActive, pick } = useSearchController();
  const [warm, setWarm] = React.useState(false);
  const { results, ready } = useResults(query, warm);
  const show = focused && query.trim().length > 0;
  return (
    <div className="relative">
      <div className="flex h-13 items-center gap-3 rounded-lg border border-border-strong bg-surface px-4 shadow-sm transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-[var(--ring)]">
        <Search className="size-[18px] shrink-0 text-fg-muted" aria-hidden />
        <input
          value={query}
          autoFocus={autoFocus}
          onFocus={() => {
            setFocused(true);
            setWarm(true);
          }}
          onBlur={() => setFocused(false)}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
            onKeyNav(e, results, active, setActive, pick);
          }}
          placeholder={placeholder ?? "What do you need to do? Try “jpg to pdf” or “remove metadata”"}
          className="h-full flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-subtle"
          role="combobox"
          aria-label="Search tools"
          aria-expanded={show}
          aria-controls="inline-search-list"
          aria-activedescendant={show && results.length ? `inline-search-list-${active}` : undefined}
          aria-autocomplete="list"
        />
        <Kbd className="hidden sm:inline-flex">/</Kbd>
      </div>
      {show && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-[60vh] overflow-y-auto rounded-lg border border-border bg-surface shadow-lg">
          {!ready ? (
            <p className="px-4 py-4 text-sm text-fg-muted">Loading…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-fg-muted">No tools match “{query}”.</p>
          ) : (
            <ResultList items={results.slice(0, 8)} active={active} onHover={setActive} onPick={pick} listId="inline-search-list" />
          )}
        </div>
      )}
    </div>
  );
}
