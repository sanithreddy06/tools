import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { RecentTools } from "@/components/tools/local-lists";

export const metadata: Metadata = { title: "Recently used", description: "Tools you opened recently on this device.", alternates: { canonical: "/recent" }, robots: { index: false } };

export default function RecentPage() {
  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <PageHeader title="Recently used" description="Tools you opened recently. This history stays in this browser and you can clear it at any time." crumbs={[{ href: "/", label: "Home" }, { label: "Recently used" }]} />
      <RecentTools showClear empty={<p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-fg-muted">Nothing here yet. <Link className="text-accent underline" href="/tools">Browse all tools</Link>.</p>} />
    </div>
  );
}
