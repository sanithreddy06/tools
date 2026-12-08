import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, toolsInCategory } from "@/data/registry";
import { PageHeader } from "@/components/layout/page-header";
import { ToolIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Categories",
  description: "Browse Saisanith Tools by studio: PDF, Image, Audio, Developer, QR & Barcode, Document, Everyday, Colour, Archive, Data, Privacy & Files and Productivity.",
  alternates: { canonical: "/categories" },
};

export default function CategoriesPage() {
  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <PageHeader title="Categories" description="Twelve studios, one consistent toolkit." crumbs={[{ href: "/", label: "Home" }, { label: "Categories" }]} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => {
          const tools = toolsInCategory(c.id);
          return (
            <Link key={c.id} href={`/categories/${c.slug}`} className="group rounded-lg border border-border bg-surface p-5 transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-muted group-hover:text-accent">
                  <ToolIcon name={c.icon} className="size-5" />
                </span>
                <div>
                  <h2 className="font-medium">{c.name}</h2>
                  <p className="text-xs text-fg-subtle">{tools.length} tools</p>
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-fg-muted">{c.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
