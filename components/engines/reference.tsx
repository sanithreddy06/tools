"use client";
import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { HTTP_STATUS, REGEX_REFERENCE } from "@/data/reference";
import { MIME_BY_EXT } from "@/lib/files/mime";
import { CopyButton } from "@/components/tools/common";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

function Filter({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="flex h-10 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 focus-within:border-accent">
      <Search className="size-4 text-fg-muted" aria-hidden />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-full flex-1 bg-transparent text-sm outline-none" />
    </div>
  );
}

const CLASS_LABEL: Record<number, string> = { 1: "Informational", 2: "Success", 3: "Redirection", 4: "Client error", 5: "Server error" };

export default function ReferenceEngine({ tool }: EngineProps) {
  const ref = cfg(tool, "ref", "http");
  const [q, setQ] = React.useState("");
  const ql = q.trim().toLowerCase();

  if (ref === "http") {
    const list = HTTP_STATUS.filter(([c, n, d]) => !ql || String(c).startsWith(ql) || n.toLowerCase().includes(ql) || d.toLowerCase().includes(ql));
    return (
      <div className="space-y-4">
        <Filter value={q} onChange={setQ} placeholder="Filter by code or words, e.g. 4, redirect, rate" />
        {[1, 2, 3, 4, 5].map((cls) => {
          const items = list.filter(([c]) => Math.floor(c / 100) === cls);
          if (!items.length) return null;
          return (
            <section key={cls} className="overflow-hidden rounded-lg border border-border bg-surface">
              <h3 className="border-b border-border bg-surface-2 px-4 py-2 text-[13px] font-semibold">{cls}xx · {CLASS_LABEL[cls]}</h3>
              <dl className="divide-y divide-border">
                {items.map(([c, n, d]) => (
                  <div key={c} className="grid grid-cols-[64px_1fr] gap-3 px-4 py-2.5 text-sm sm:grid-cols-[64px_220px_1fr]">
                    <dt className={cn("font-mono font-semibold", cls === 2 && "text-success", cls >= 4 && "text-danger", cls === 3 && "text-accent")}>{c}</dt>
                    <dd className="font-medium">{n}</dd>
                    <dd className="col-span-2 text-fg-muted sm:col-span-1">{d}</dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      </div>
    );
  }

  if (ref === "mime") {
    const entries = Object.entries(MIME_BY_EXT).sort(([a], [b]) => a.localeCompare(b));
    const list = entries.filter(([e, m]) => !ql || e.includes(ql.replace(/^\./, "")) || m.includes(ql));
    return (
      <div className="space-y-4">
        <Filter value={q} onChange={setQ} placeholder="Type an extension (.webp) or MIME type (image/)" />
        <p className="text-xs text-fg-muted">To identify an actual file, use the <Link className="underline" href="/tools/mime-type-detector">MIME type detector</Link>, which reads its bytes.</p>
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs text-fg-muted"><tr><th className="px-4 py-2 font-medium">Extension</th><th className="px-4 py-2 font-medium">MIME type</th><th /></tr></thead>
            <tbody>
              {list.slice(0, 300).map(([e, m]) => (
                <tr key={e} className="border-t border-border/60">
                  <td className="px-4 py-1.5 font-mono">.{e}</td>
                  <td className="px-4 py-1.5 font-mono text-fg-muted">{m}</td>
                  <td className="px-2 py-1 text-right"><CopyButton text={m} size="icon-sm" variant="ghost" label={`Copy ${m}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <p className="p-4 text-sm text-fg-muted">No match.</p>}
        </div>
      </div>
    );
  }

  const sections = REGEX_REFERENCE.map((s) => ({ ...s, items: s.items.filter((i) => !ql || i.join(" ").toLowerCase().includes(ql)) })).filter((s) => s.items.length);
  return (
    <div className="space-y-4">
      <Filter value={q} onChange={setQ} placeholder="Filter, e.g. lookahead, flag, email" />
      <div className="grid gap-4 md:grid-cols-2">
        {sections.map((s) => (
          <section key={s.section} className="overflow-hidden rounded-lg border border-border bg-surface">
            <h3 className="border-b border-border bg-surface-2 px-4 py-2 text-[13px] font-semibold">{s.section}</h3>
            <dl className="divide-y divide-border">
              {s.items.map(([tok, desc, ex]) => (
                <div key={tok} className="px-4 py-2 text-sm">
                  <dt className="flex items-center justify-between gap-2"><code className="break-all font-mono text-[13px] text-accent">{tok}</code>{s.section === "Common patterns" && <CopyButton text={tok} size="icon-sm" variant="ghost" />}</dt>
                  <dd className="text-fg-muted">{desc}{ex && <span className="block font-mono text-xs text-fg-subtle">{ex}</span>}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="text-sm text-fg-muted">Try patterns safely in the <Link className="text-accent underline" href="/tools/regex-tester">Regex tester</Link>.</p>
    </div>
  );
}
