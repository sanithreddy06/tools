import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { TOOLS, CATEGORY_MAP, getTool, relatedTools, summarize } from "@/data/registry";
import { stepsFor, privacyFor, PROCESSING_LABEL } from "@/data/engine-docs";
import { Breadcrumbs } from "@/components/layout/page-header";
import { ToolIcon } from "@/components/icons";
import { Badge } from "@/components/ui/feedback";
import { ToolCard } from "@/components/tools/tool-card";
import { ToolRunner } from "@/components/tools/tool-runner";
import { FavouriteButton, RecordVisit } from "@/components/tools/tool-client-bits";
import { SITE } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = getTool((await params).slug);
  if (!t) return {};
  const cat = CATEGORY_MAP[t.category];
  const description = `${t.description} Free, no sign-up, and ${t.status === "unsupported" ? "honest about limitations" : "processed in your browser"}.`;
  return {
    title: `${t.name} — free online ${cat.short.toLowerCase()} tool`,
    description,
    keywords: t.keywords,
    alternates: { canonical: `/tools/${t.slug}` },
    openGraph: { title: `${t.name} · ${SITE.name}`, description, url: `/tools/${t.slug}`, type: "website", images: ["/og.png"] },
    robots: t.status === "unsupported" ? { index: false, follow: true } : undefined,
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();
  const cat = CATEGORY_MAP[tool.category];
  const related = relatedTools(tool, 6).map(summarize);
  const steps = stepsFor(tool);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.name,
    description: tool.description,
    url: `${SITE.url}/tools/${tool.slug}`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (web browser)",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    isAccessibleForFree: true,
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      { "@type": "ListItem", position: 2, name: cat.name, item: `${SITE.url}/categories/${cat.slug}` },
      { "@type": "ListItem", position: 3, name: tool.name, item: `${SITE.url}/tools/${tool.slug}` },
    ],
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, breadcrumbLd]) }} />
      <RecordVisit id={tool.id} />
      <div className="space-y-4 pb-6 pt-6 sm:pt-8">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: `/categories/${cat.slug}`, label: cat.name }, { label: tool.name }]} />
        <div className="flex items-start gap-4">
          <span className="hidden size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent shadow-sm sm:flex">
            <ToolIcon name={tool.icon} className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight sm:text-[1.75rem]">{tool.name}</h1>
              {tool.status === "limited" && <Badge tone="warning">Limited</Badge>}
              {tool.status === "unsupported" && <Badge tone="danger">Not available</Badge>}
            </div>
            <p className="mt-1.5 max-w-2xl text-[15px] text-fg-muted">{tool.description}</p>
          </div>
          <FavouriteButton id={tool.id} name={tool.name} />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          {tool.status === "limited" && tool.statusNote && (
            <p className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-[13px] leading-relaxed text-fg">
              <span className="font-medium">Limitation: </span>
              <span className="text-fg-muted">{tool.statusNote}</span>
            </p>
          )}
          <ToolRunner tool={tool} />
        </div>

        <aside className="space-y-6 text-sm" aria-label="About this tool">
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">How to use</h2>
            <ol className="space-y-2">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-fg-muted">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-surface font-mono text-[10.5px] text-fg">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </section>

          {(tool.inputs.length > 0 || tool.outputs.length > 0) && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Formats</h2>
              <dl className="space-y-1.5 text-[13px]">
                {tool.inputs.length > 0 && (
                  <div className="flex gap-2"><dt className="w-14 shrink-0 text-fg-subtle">Input</dt><dd className="text-fg-muted">{tool.inputs.join(", ")}</dd></div>
                )}
                {tool.outputs.length > 0 && (
                  <div className="flex gap-2"><dt className="w-14 shrink-0 text-fg-subtle">Output</dt><dd className="text-fg-muted">{tool.outputs.join(", ")}</dd></div>
                )}
                <div className="flex gap-2"><dt className="w-14 shrink-0 text-fg-subtle">Engine</dt><dd className="text-fg-muted">{PROCESSING_LABEL[tool.processing]}</dd></div>
              </dl>
            </section>
          )}

          <section className="space-y-2 rounded-lg border border-border bg-surface p-3.5">
            <h2 className="flex items-center gap-1.5 text-[13px] font-medium"><ShieldCheck className="size-4 text-accent" aria-hidden /> Privacy</h2>
            <p className="text-[13px] leading-relaxed text-fg-muted">{privacyFor(tool)}</p>
          </section>

          {tool.notes && tool.notes.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Good to know</h2>
              <ul className="space-y-2">
                {tool.notes.map((n, i) => (
                  <li key={i} className="text-[13px] leading-relaxed text-fg-muted">{n}</li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16 space-y-4" aria-labelledby="related-h">
          <div className="flex items-baseline justify-between">
            <h2 id="related-h" className="text-lg font-semibold tracking-tight">Related tools</h2>
            <Link href={`/categories/${cat.slug}`} className="text-sm text-fg-muted hover:text-fg">More in {cat.name}</Link>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((t) => <ToolCard key={t.id} tool={t} />)}
          </div>
        </section>
      )}
    </div>
  );
}
