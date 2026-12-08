import { describe, expect, it } from "vitest";
import { TOOLS, CATEGORIES, toolsInCategory, getTool, relatedTools } from "@/data/registry";
import { CATEGORY_IDS } from "@/data/types";

describe("tool registry", () => {
  it("has unique ids and slugs", () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
  });
  it("uses URL-safe slugs", () => {
    for (const t of TOOLS) expect(t.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it("defines all 12 categories", () => {
    expect(CATEGORIES.map((c) => c.id).sort()).toEqual([...CATEGORY_IDS].sort());
  });
  it("lists the QR generator in the QR & Barcode category", () => {
    expect(toolsInCategory("qr").map((t) => t.slug)).toContain("qr-code-generator");
  });
  it("explains every limited or unsupported tool", () => {
    for (const t of TOOLS.filter((t) => t.status !== "available")) expect(t.statusNote, t.slug).toBeTruthy();
  });
  it("has no video tools", () => {
    for (const t of TOOLS) expect(`${t.name} ${t.keywords.join(" ")} ${t.description}`.toLowerCase()).not.toMatch(/\bvideo|mp4|movie\b/);
  });
  it("does not cross-list a tool into its own category", () => {
    for (const t of TOOLS) expect(t.alsoIn ?? []).not.toContain(t.category);
  });
  it("returns related tools without the tool itself", () => {
    const t = getTool("merge-pdf")!;
    const rel = relatedTools(t);
    expect(rel.length).toBeGreaterThan(0);
    expect(rel.find((r) => r.id === t.id)).toBeUndefined();
  });
});
