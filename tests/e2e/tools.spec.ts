import { test, expect } from "./test";
import type { Download } from "@playwright/test";
import { PDFDocument } from "@cantoo/pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { openTool, watchErrors, watchExternal } from "./helpers";
import { makePdf, samplePng, textFile } from "./fixtures";

const bytesOf = async (d: Download) => readFile((await d.path())!);

test.describe("real files through real tools", () => {
  test("merge PDF joins pages in order, without uploading anything", async ({ page }) => {
    const external = watchExternal(page);
    await openTool(page, "merge-pdf");
    await page.locator('input[type="file"]').first().setInputFiles([await makePdf("first", 2), await makePdf("second", 1)]);
    await page.getByRole("button", { name: /Merge 2 PDFs/ }).click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download/ }).first().click()]);
    const merged = await PDFDocument.load(await bytesOf(dl));
    expect(merged.getPageCount()).toBe(3);
    expect(external).toEqual([]);
  });

  test("hash generator matches Node's SHA-256", async ({ page }) => {
    await openTool(page, "hash-generator");
    await page.getByRole("textbox", { name: "Text" }).fill("Saisanith Tools");
    const expected = createHash("sha256").update("Saisanith Tools").digest("hex");
    await expect(page.getByText(expected)).toBeVisible();
  });

  test("ZIP creator output opens with a standard unzip library", async ({ page }) => {
    await openTool(page, "zip-creator");
    await page.locator('input[type="file"]').first().setInputFiles([textFile("a.txt", "alpha"), textFile("b.txt", "bravo")]);
    await page.getByRole("button", { name: "Create ZIP" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Download/ }).first().click()]);
    const files = unzipSync(new Uint8Array(await bytesOf(dl)));
    expect(Object.keys(files).sort()).toEqual(["a.txt", "b.txt"]);
    expect(strFromU8(files["b.txt"])).toBe("bravo");
  });

  test("resize image produces an image of the requested width", async ({ page }) => {
    const errors = watchErrors(page);
    await openTool(page, "resize-image");
    await page.locator('input[type="file"]').first().setInputFiles(await samplePng());
    await page.getByLabel("Width (px)").fill("96");
    await page.getByLabel("Height (px)").fill("");
    // The live preview reports the output size of the real re-encoded image.
    await expect(page.getByText(/Result · 96×96/)).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("security", () => {
  test("Markdown preview strips script and event-handler HTML", async ({ page }) => {
    let dialog = false;
    page.on("dialog", (d) => { dialog = true; void d.dismiss(); });
    await openTool(page, "markdown-previewer");
    const src = page.getByRole("textbox").first();
    await src.fill('# Hi\n\n<img src=x onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">x</a>');
    await page.waitForTimeout(800);
    expect(dialog).toBe(false);
    expect(await page.locator("main [onerror], main script:not([src]):not([type])").count()).toBe(0);
    expect(await page.locator('main a[href^="javascript:"]').count()).toBe(0);
  });

  test("JavaScript playground runs code in an isolated sandbox", async ({ page }) => {
    await openTool(page, "javascript-playground");
    const code = page.getByRole("textbox", { name: "Code" });
    await code.fill('console.log("sum", 2 + 3);\ntry { console.log(parent.document.title); } catch (e) { console.log("parent blocked"); }\ntry { console.log(localStorage.length); } catch (e) { console.log("storage blocked"); }');
    await page.getByRole("button", { name: /^Run/ }).click();
    const out = page.locator("[aria-live=polite] pre");
    await expect(out.filter({ hasText: "sum 5" })).toBeVisible();
    await expect(out.filter({ hasText: "parent blocked" })).toBeVisible();
    await expect(out.filter({ hasText: "storage blocked" })).toBeVisible();
  });

  test("pages send strict security headers", async ({ page }) => {
    const res = await page.request.get("/tools/merge-pdf");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("default-src 'self'");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBeTruthy();
  });
});

test.describe("site", () => {
  test("home page searches tools and switches theme", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    const search = page.locator('main input[aria-label="Search tools"]').first();
    await search.fill("merge pdf");
    await expect(page.getByRole("link", { name: /Merge PDF/ }).first()).toBeVisible();
    // The toggle cycles system → light → dark; dark mode must be reachable and remembered.
    const toggle = page.getByRole("button", { name: /^Theme:/ }).first();
    for (let i = 0; i < 3 && !(await page.locator("html.dark").count()); i++) await toggle.click();
    await expect(page.locator("html.dark")).toHaveCount(1);
    await page.reload();
    await expect(page.locator("html.dark")).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("service worker caches only the site's own files, never user files", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await openTool(page, "merge-pdf");
    await page.locator('input[type="file"]').first().setInputFiles([await makePdf("one"), await makePdf("two")]);
    await page.getByRole("button", { name: /Merge 2 PDFs/ }).click();
    await expect(page.getByRole("button", { name: /^Download/ }).first()).toBeVisible();
    const keys = await page.evaluate(async () => {
      const out: string[] = [];
      for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(r.url);
      return out;
    });
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((u) => u.startsWith("http://localhost"))).toBe(true);
    expect(keys.filter((u) => /\.pdf$|^blob:|^data:/.test(u))).toEqual([]);
  });

  test("unknown pages return 404", async ({ page }) => {
    const res = await page.goto("/tools/does-not-exist");
    expect(res?.status()).toBe(404);
  });

  test("the OCR tool is honest that it is not available", async ({ page }) => {
    await openTool(page, "ocr-pdf");
    await expect(page.getByText(/not available|isn.t available|unsupported/i).first()).toBeVisible();
  });
});
