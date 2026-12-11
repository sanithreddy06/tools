"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { SearchDialog, SearchTrigger, openSearch } from "./search";
import { Button } from "@/components/ui/button";
import { CATEGORIES } from "@/data/categories";
import { ToolIcon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";

const NAV = [
  { href: "/tools", label: "All tools" },
  { href: "/categories", label: "Categories" },
  { href: "/favourites", label: "Favourites" },
  { href: "/recent", label: "Recently used" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  const pathname = usePathname();
  // The menu closes on navigation: it is only "open" for the page it was opened on.
  const [openOn, setOpenOn] = React.useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean) => setOpenOn(v ? pathname : null);
  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href + "/"));

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/75">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-2 px-3 min-[360px]:gap-4 min-[360px]:px-4 sm:px-6">
          <Brand />
          <nav aria-label="Main" className="ml-4 hidden items-center gap-0.5 lg:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={isActive(n.href) ? "page" : undefined}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-[13.5px] transition-colors",
                  isActive(n.href) ? "font-medium text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 min-[360px]:gap-1.5">
            <SearchTrigger className="hidden w-56 md:flex" />
            <Button variant="ghost" size="icon" className="md:hidden" onClick={openSearch} aria-label="Search tools">
              <Search />
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
              <Menu />
            </Button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(340px,88vw)] flex-col overflow-y-auto border-l border-border bg-surface shadow-lg">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Brand />
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close menu" autoFocus>
                <X />
              </Button>
            </div>
            <nav aria-label="Mobile" className="space-y-0.5 p-3">
              <Link href="/" className={cn("block rounded-md px-3 py-2.5 text-[15px]", pathname === "/" ? "bg-surface-3 font-medium" : "text-fg")}>
                Home
              </Link>
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn("block rounded-md px-3 py-2.5 text-[15px]", isActive(n.href) ? "bg-surface-3 font-medium" : "text-fg")}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="border-t border-border p-3">
              <p className="px-3 pb-2 pt-1 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">Categories</p>
              {CATEGORIES.map((c) => (
                <Link key={c.id} href={`/categories/${c.slug}`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-fg hover:bg-surface-2">
                  <ToolIcon name={c.icon} className="size-4 text-fg-muted" />
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
      <SearchDialog />
    </>
  );
}
