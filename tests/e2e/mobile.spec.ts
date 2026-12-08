import { test, expect } from "@playwright/test";
import { openTool } from "./helpers";

for (const path of ["/", "/tools", "/categories/pdf", "/tools/merge-pdf", "/tools/csv-viewer", "/tools/qr-code-generator"]) {
  test(`no horizontal scrolling on ${path}`, async ({ page }) => {
    if (path.startsWith("/tools/")) await openTool(page, path.slice(7)); else await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("mobile menu opens and closes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveCount(0);
});
