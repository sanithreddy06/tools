import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CATEGORIES, TOOLS } from "@/data/registry";

// docs/TOOL_STATUS.md is generated from the registry so it can never drift.
// Regenerate with: UPDATE_DOCS=1 npx vitest run tests/unit/tool-status-doc.test.ts
const FILE = path.join(process.cwd(), "docs", "TOOL_STATUS.md");
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

function render(): string {
  const count = (s: string) => TOOLS.filter((t) => t.status === s).length;
  const out = [
    "# Tool status",
    "",
    "Generated from the registry in `data/tools/`. Do not edit by hand; see the note at the top of `tests/unit/tool-status-doc.test.ts`.",
    "",
    `**${TOOLS.length} tools:** ${count("available")} available, ${count("limited")} limited, ${count("unsupported")} unsupported.`,
    "",
    "- **available**: works fully in current browsers, entirely on your device.",
    "- **limited**: works, with a stated limitation (browser support, layout fidelity, or a browser service).",
    "- **unsupported**: listed so people can find it, but not implemented. The page says so plainly.",
    "",
    "Video tools are intentionally out of scope.",
  ];
  const notes = TOOLS.filter((t) => t.status !== "available");
  out.push("", "## Limited and unsupported tools", "", "| Tool | Status | Why |", "|---|---|---|");
  for (const t of notes) out.push(`| [${cell(t.name)}](/tools/${t.slug}) | ${t.status} | ${cell(t.statusNote ?? "")} |`);
  for (const c of CATEGORIES) {
    const list = TOOLS.filter((t) => t.category === c.id);
    out.push("", `## ${c.name} (${list.length})`, "", "| Tool | Status | Runs with |", "|---|---|---|");
    for (const t of list) out.push(`| [${cell(t.name)}](/tools/${t.slug}) | ${t.status} | ${t.processing} |`);
  }
  return out.join("\n") + "\n";
}

describe("docs/TOOL_STATUS.md", () => {
  it("matches the registry", () => {
    const next = render();
    if (process.env.UPDATE_DOCS) writeFileSync(FILE, next);
    expect(readFileSync(FILE, "utf8")).toBe(next);
  });
  // The browser tests read this list to split the every-page check across workers.
  it("tests/e2e/slugs.json matches the registry", () => {
    const file = path.join(process.cwd(), "tests", "e2e", "slugs.json");
    const next = JSON.stringify(TOOLS.map((t) => t.slug), null, 1) + "\n";
    if (process.env.UPDATE_DOCS) writeFileSync(file, next);
    expect(readFileSync(file, "utf8")).toBe(next);
  });
  it("gives every non-available tool a reason", () => {
    expect(TOOLS.filter((t) => t.status !== "available" && !t.statusNote).map((t) => t.slug)).toEqual([]);
  });
});
