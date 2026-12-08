import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { FavouriteTools } from "@/components/tools/local-lists";

export const metadata: Metadata = { title: "Favourites", description: "Your favourite tools, saved in this browser.", alternates: { canonical: "/favourites" }, robots: { index: false } };

export default function FavouritesPage() {
  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <PageHeader title="Favourites" description="Tools you've starred. The list is kept in this browser only." crumbs={[{ href: "/", label: "Home" }, { label: "Favourites" }]} />
      <FavouriteTools empty={<p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-fg-muted">No favourites yet. Open any tool and press the star to keep it here, or <Link className="text-accent underline" href="/tools">browse all tools</Link>.</p>} />
    </div>
  );
}
