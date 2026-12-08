import { test as base, expect } from "@playwright/test";

/**
 * Vercel serves /_vercel/insights/* (Web Analytics) only on its own platform; under
 * `next start` it is a 404. Answer it like Vercel would, with an empty script and
 * accepted beacons, so tests see the same same-origin requests as production.
 */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.route("**/_vercel/insights/**", (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ status: 200, contentType: "application/javascript", body: "" })
        : route.fulfill({ status: 200, body: "" }));
    await provide(context);
  },
});
export { expect };
