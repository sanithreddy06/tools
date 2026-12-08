import type { Metadata } from "next";
import { Suspense } from "react";
import { CATEGORIES, TOOL_SUMMARIES, toolsInCategory } from "@/data/registry";
import { PageHeader } from "@/components/layout/page-header";
import { AllToolsBrowser } from "@/components/tools/all-tools";

export const metadata: Metadata = {
  title: "All tools",
  description: "Every Saisanith tool in one place: PDF, image, audio, developer, document, data, colour, archive, privacy and productivity utilities.",
  alternates: { canonical: "/tools" },
};

export default function AllToolsPage() {
  const cats = CATEGORIES.map((c) => ({ ...c, toolIds: toolsInCategory(c.id).filter((t) => t.category === c.id).map((t) => t.id) }));
  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <PageHeader title="All tools" description="Every tool, grouped by studio. Each tool appears once here, in its home category." crumbs={[{ href: "/", label: "Home" }, { label: "All tools" }]} />
      <Suspense>
        <AllToolsBrowser tools={TOOL_SUMMARIES} categories={cats} />
      </Suspense>
    </div>
  );
}
