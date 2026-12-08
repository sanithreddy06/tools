import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function Panel({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface shadow-sm", className)}>
      {title || actions ? (
        <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
          {title ? <h2 className="text-[13px] font-semibold text-fg">{title}</h2> : <span />}
          {actions ? <div className="flex flex-wrap items-center gap-1.5">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, className }: { label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-md border border-border bg-surface-2 px-3 py-2.5", className)}>
      <div className="text-xs text-fg-muted">{label}</div>
      <div className="mt-0.5 truncate text-lg font-semibold tabular-nums tracking-tight text-fg">{value}</div>
      {hint ? <div className="mt-0.5 text-[11px] text-fg-subtle">{hint}</div> : null}
    </div>
  );
}

/** Two-column key/value list for metadata and results. */
export function KeyValue({ rows, className }: { rows: [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-border rounded-md border border-border text-sm", className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-[minmax(110px,38%)_1fr] gap-3 px-3 py-2">
          <dt className="text-fg-muted">{k}</dt>
          <dd className="min-w-0 break-words font-mono text-[12.5px] text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
