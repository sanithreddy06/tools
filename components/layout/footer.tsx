import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandMark } from "./brand";
import { CATEGORIES } from "@/data/categories";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-surface">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_2fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <BrandMark className="size-5" /> Saisanith Tools
          </div>
          <p className="max-w-xs text-sm text-fg-muted">{SITE.tagline} Free utilities that run in your browser. No accounts, no ads, no uploads.</p>
          <p className="flex items-center gap-1.5 text-xs text-fg-muted">
            <ShieldCheck className="size-3.5 text-accent" aria-hidden /> Files are processed on your device.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Categories</h2>
            <ul className="space-y-1.5 text-sm">
              {CATEGORIES.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link className="text-fg-muted hover:text-fg" href={`/categories/${c.slug}`}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">&nbsp;</h2>
            <ul className="space-y-1.5 text-sm">
              {CATEGORIES.slice(6).map((c) => (
                <li key={c.id}>
                  <Link className="text-fg-muted hover:text-fg" href={`/categories/${c.slug}`}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Site</h2>
            <ul className="space-y-1.5 text-sm">
              <li><Link className="text-fg-muted hover:text-fg" href="/about">About</Link></li>
              <li><Link className="text-fg-muted hover:text-fg" href="/privacy">Privacy</Link></li>
              <li><Link className="text-fg-muted hover:text-fg" href="/contact">Contact</Link></li>
              <li><Link className="text-fg-muted hover:text-fg" href="/status">Tool status</Link></li>
              <li><a className="text-fg-muted hover:text-fg" href={SITE.github} target="_blank" rel="noreferrer noopener">GitHub</a></li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-2 px-4 py-4 text-xs text-fg-subtle sm:px-6">
          <span>© {new Date().getFullYear()} Saisanith Tools · Open source under the MIT licence</span>
          <span>No cookies. No uploads. Anonymous page counts only.</span>
        </div>
      </div>
    </footer>
  );
}
