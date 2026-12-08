import { CATEGORIES, CATEGORY_MAP } from "./categories";
import type { CategoryId, ToolDef } from "./types";
import { pdfTools } from "./tools/pdf";
import { imageTools } from "./tools/image";
import { audioTools } from "./tools/audio";
import { developerTools } from "./tools/developer";
import { qrTools } from "./tools/qr";
import { documentTools } from "./tools/document";
import { everydayTools } from "./tools/everyday";
import { colourTools } from "./tools/colour";
import { archiveTools } from "./tools/archive";
import { dataTools } from "./tools/data";
import { privacyTools } from "./tools/privacy";
import { productivityTools } from "./tools/productivity";

export { CATEGORIES, CATEGORY_MAP };

/** Every tool, in catalogue order. */
export const TOOLS: ToolDef[] = [
  ...pdfTools,
  ...imageTools,
  ...audioTools,
  ...developerTools,
  ...qrTools,
  ...documentTools,
  ...everydayTools,
  ...colourTools,
  ...archiveTools,
  ...dataTools,
  ...privacyTools,
  ...productivityTools,
];

const bySlug = new Map(TOOLS.map((t) => [t.slug, t]));
const byId = new Map(TOOLS.map((t) => [t.id, t]));

export function getTool(slug: string): ToolDef | undefined {
  return bySlug.get(slug);
}
export function getToolById(id: string): ToolDef | undefined {
  return byId.get(id);
}

/** Tools listed in a category: owned tools first, then cross-listed ones. */
export function toolsInCategory(category: CategoryId): ToolDef[] {
  const own = TOOLS.filter((t) => t.category === category);
  const shared = TOOLS.filter((t) => t.category !== category && t.alsoIn?.includes(category));
  return [...own, ...shared];
}

export function popularTools(): ToolDef[] {
  return TOOLS.filter((t) => t.popular && t.status !== "unsupported");
}

/** Related tools: same engine first, then same category, excluding unsupported. */
export function relatedTools(tool: ToolDef, limit = 6): ToolDef[] {
  const score = (t: ToolDef) =>
    (t.engine === tool.engine ? 4 : 0) +
    (t.category === tool.category ? 2 : 0) +
    (t.alsoIn?.includes(tool.category) || tool.alsoIn?.includes(t.category) ? 1 : 0) +
    t.keywords.filter((k) => tool.keywords.includes(k)).length;
  return TOOLS.filter((t) => t.id !== tool.id && t.status !== "unsupported")
    .map((t) => ({ t, s: score(t) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.t);
}

export function toolHref(tool: Pick<ToolDef, "slug">): string {
  return `/tools/${tool.slug}`;
}
export function categoryHref(category: CategoryId): string {
  return `/categories/${CATEGORY_MAP[category].slug}`;
}

/** Lightweight shape sent to client components (search, favourites, recents). */
export interface ToolSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: CategoryId;
  alsoIn?: CategoryId[];
  icon: ToolDef["icon"];
  keywords: string[];
  status: ToolDef["status"];
  inputs: string[];
  outputs: string[];
}
export function summarize(t: ToolDef): ToolSummary {
  return {
    id: t.id, slug: t.slug, name: t.name, description: t.description, category: t.category, alsoIn: t.alsoIn,
    icon: t.icon, keywords: t.keywords, status: t.status, inputs: t.inputs, outputs: t.outputs,
  };
}
export const TOOL_SUMMARIES: ToolSummary[] = TOOLS.map(summarize);
