import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, toolsInCategory, summarize } from "@/data/registry";
import { getCategoryBySlug } from "@/data/categories";
import { PageHeader } from "@/components/layout/page-header";
import { ToolGrid } from "@/components/tools/tool-card";
import { ToolIcon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";
import { SITE } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = getCategoryBySlug((await params).slug);
  if (!c) return {};
  return {
    title: c.name,
    description: c.description,
    alternates: { canonical: `/categories/${c.slug}` },
    openGraph: { title: `${c.name} · ${SITE.name}`, description: c.description, url: `/categories/${c.slug}`, images: ["/og.png"] },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = getCategoryBySlug((await params).slug);
  if (!c) notFound();
  const tools = toolsInCategory(c.id);
  const own = tools.filter((t) => t.category === c.id).map(summarize);
  const shared = tools.filter((t) => t.category !== c.id).map(summarize);
  return (
    <div className="mx-auto grid max-w-[1240px] gap-10 px-4 sm:px-6 lg:grid-cols-[220px_1fr]">
      <aside className="hidden pt-10 lg:block" aria-label="Categories">
        <nav className="sticky top-20 space-y-0.5">
          {CATEGORIES.map((x) => (
            <Link
              key={x.id}
              href={`/categories/${x.slug}`}
              aria-current={x.id === c.id ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px]",
                x.id === c.id ? "bg-surface-3 font-medium text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <ToolIcon name={x.icon} className="size-4" /> {x.name}
            </Link>
          ))}
        </nav>
      </aside>
      <div>
        <PageHeader title={c.name} description={c.description} crumbs={[{ href: "/", label: "Home" }, { href: "/categories", label: "Categories" }, { label: c.name }]} />
        {own.length > 0 && <ToolGrid tools={own} />}
        {shared.length > 0 && (
          <section className="mt-10 space-y-4">
            <h2 className="text-sm font-semibold text-fg-muted">{own.length ? "Also useful here" : "Tools in this studio"}</h2>
            <ToolGrid tools={shared} />
          </section>
        )}
        {c.id === "qr" && (
          <p className="mt-8 max-w-2xl rounded-lg border border-dashed border-border p-5 text-sm text-fg-muted">
            No dedicated QR or barcode tools were selected for this studio yet, so it currently lists the QR code generator from the
            Developer Toolkit. New QR and barcode tools can be added to the registry and will appear here automatically.
          </p>
        )}
      </div>
    </div>
  );
}
