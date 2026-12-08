import type { CategoryId, ToolDef } from "../types";

type Input = Omit<ToolDef, "id" | "category" | "status" | "processing" | "inputs" | "outputs" | "keywords"> &
  Partial<Pick<ToolDef, "status" | "processing" | "inputs" | "outputs" | "keywords">> & { id?: string };

/** Small factory that fills in category-wide defaults for registry entries. */
export function defineCategory(category: CategoryId, defaults: Partial<ToolDef> = {}) {
  return (t: Input): ToolDef => ({
    status: "available",
    processing: "browser",
    inputs: [],
    outputs: [],
    keywords: [],
    ...defaults,
    ...t,
    id: t.id ?? t.slug,
    category,
  });
}
