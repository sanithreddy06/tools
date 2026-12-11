import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/feedback";
import { CATEGORIES, TOOLS, toolHref } from "@/data/registry";

export const metadata: Metadata = { title: "Tool status", description: "Which tools are fully available, which have browser limitations, and which aren't possible in a browser.", alternates: { canonical: "/status" } };

const TONE = { available: "success", limited: "warning", unsupported: "danger" } as const;
const LABEL = { available: "Available", limited: "Limited", unsupported: "Not available" } as const;

export default function StatusPage() {
  const count = (s: keyof typeof TONE) => TOOLS.filter((t) => t.status === s).length;
  const notable = TOOLS.filter((t) => t.status !== "available");
  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <PageHeader title="Tool status" description="An honest list of what works everywhere, what depends on your browser, and what isn't possible client-side." crumbs={[{ href: "/", label: "Home" }, { label: "Tool status" }]} />
      <div className="mb-8 grid grid-cols-3 gap-3 sm:max-w-xl">
        {(["available", "limited", "unsupported"] as const).map((s) => <div key={s} className="rounded-lg border border-border bg-surface p-3"><p className="text-xs text-fg-muted">{LABEL[s]}</p><p className="text-2xl font-semibold tabular-nums">{count(s)}</p></div>)}
      </div>
      <h2 className="mb-3 text-lg font-semibold">Limitations</h2>
      <ul className="mb-10 divide-y divide-border rounded-lg border border-border bg-surface">
        {notable.map((t) => (
          <li key={t.id} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:gap-4">
            <div className="flex shrink-0 items-center gap-2 sm:w-64"><Badge tone={TONE[t.status]}>{LABEL[t.status]}</Badge><Link className="font-medium hover:text-accent" href={toolHref(t)}>{t.name}</Link></div>
            <p className="text-sm text-fg-muted">{t.statusNote ?? "See the tool page for details."}</p>
          </li>
        ))}
      </ul>
      <h2 className="mb-3 text-lg font-semibold">All tools by category</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => (
          <section key={c.id}>
            <h3 className="mb-2 text-sm font-semibold">{c.name}</h3>
            <ul className="space-y-1 text-sm">{TOOLS.filter((t) => t.category === c.id).map((t) => <li key={t.id} className="flex items-center justify-between gap-2"><Link className="text-fg-muted hover:text-fg" href={toolHref(t)}>{t.name}</Link>{t.status !== "available" && <Badge tone={TONE[t.status]}>{LABEL[t.status]}</Badge>}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
