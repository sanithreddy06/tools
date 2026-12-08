import type { MetadataRoute } from "next";
import { CATEGORIES, TOOLS } from "@/data/registry";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const u = (p: string) => `${SITE.url}${p}`;
  return [
    { url: u("/"), changeFrequency: "weekly", priority: 1 },
    { url: u("/tools"), changeFrequency: "weekly", priority: 0.9 },
    { url: u("/categories"), changeFrequency: "monthly", priority: 0.8 },
    ...["/about", "/privacy", "/contact", "/status"].map((p) => ({ url: u(p), changeFrequency: "monthly" as const, priority: 0.4 })),
    ...CATEGORIES.map((c) => ({ url: u(`/categories/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...TOOLS.filter((t) => t.status !== "unsupported").map((t) => ({ url: u(`/tools/${t.slug}`), changeFrequency: "monthly" as const, priority: t.popular ? 0.8 : 0.6 })),
  ];
}
