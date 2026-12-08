import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { allToolSlugs, openTool, watchErrors, watchExternal } from "./helpers";

// Generated from the registry by tests/unit/tool-status-doc.test.ts, which fails if it drifts.
const SLUGS: string[] = JSON.parse(readFileSync(path.join(process.cwd(), "tests", "e2e", "slugs.json"), "utf8"));

test("registry has 315 tools and the sitemap lists every supported one", async ({ page }) => {
  expect(new Set(SLUGS).size).toBe(315);
  const listed = await allToolSlugs(page);
  // The one tool honestly marked "unsupported" (OCR) is kept out of the sitemap.
  expect(new Set(listed).size).toBe(314);
  expect(listed).not.toContain("ocr-pdf");
});

// Every tool page must load its engine without crashing, without CSP violations
// and without contacting another server just by being opened.
const CHUNKS = 12;
for (let c = 0; c < CHUNKS; c++) {
  const part = SLUGS.filter((_, i) => i % CHUNKS === c);
  test(`tool pages render (part ${c + 1} of ${CHUNKS})`, async ({ context }) => {
    test.setTimeout(10 * 60_000);
    const failures: string[] = [];
    for (const slug of part) {
      const page = await context.newPage(); // a fresh tab, so one failure can't hide another
      const errors = watchErrors(page);
      const external = watchExternal(page);
      try {
        await openTool(page, slug);
        await expect(page.locator("h1").first()).toBeVisible();
        if (await page.getByText("Something went wrong").count()) errors.push("error boundary shown");
        if (await page.getByText(/misconfigured/i).count()) errors.push("misconfigured engine");
      } catch (e) {
        errors.push(String(e).split("\n")[0]);
      }
      if (external.length) errors.push(`external requests: ${external.join(", ")}`);
      if (errors.length) failures.push(`${slug}: ${errors.join(" | ")}`);
      await page.close();
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });
}
