import { expect, type Page } from "@playwright/test";

/** Collects uncaught page errors and CSP violations so a test can assert there were none. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && /Content Security Policy|Refused to/i.test(t)) errors.push(`csp: ${t}`);
  });
  return errors;
}

/** Records every request that leaves localhost: the app promises not to send data anywhere. */
export function watchExternal(page: Page) {
  const external: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(u.hostname) && !["data:", "blob:"].includes(u.protocol)) external.push(r.url());
  });
  return external;
}

/** Slugs of every tool, read from the generated sitemap. */
export async function allToolSlugs(page: Page): Promise<string[]> {
  const res = await page.request.get("/sitemap.xml");
  expect(res.ok()).toBeTruthy();
  const xml = await res.text();
  return [...xml.matchAll(/\/tools\/([a-z0-9-]+)<\/loc>/g)].map((m) => m[1]);
}

/** Opens a tool and waits until its engine has replaced the loading placeholder. */
export async function openTool(page: Page, slug: string) {
  await page.goto(`/tools/${slug}`);
  await expect(page.getByText("Loading tool…")).toHaveCount(0, { timeout: 20_000 });
}
