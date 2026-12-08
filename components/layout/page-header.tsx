import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-fg-muted">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 text-fg-subtle" aria-hidden />}
            {it.href ? (
              <Link href={it.href} className="hover:text-fg">{it.label}</Link>
            ) : (
              <span aria-current="page" className="text-fg">{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, description, crumbs, children }: { title: string; description?: string; crumbs?: { href?: string; label: string }[]; children?: React.ReactNode }) {
  return (
    <div className="space-y-3 pb-8 pt-8 sm:pt-10">
      {crumbs && <Breadcrumbs items={crumbs} />}
      <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
      {description && <p className="max-w-2xl text-[15px] text-fg-muted">{description}</p>}
      {children}
    </div>
  );
}
