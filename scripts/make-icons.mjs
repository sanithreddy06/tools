// Renders PNG icons and the Open Graph image from SVG with the preinstalled Chromium.
// Run: node scripts/make-icons.mjs  (outputs are committed; not part of the build)
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const svg = readFileSync(new URL("../public/icon.svg", import.meta.url), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, w, h, out) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0">${html}</body></html>`);
  await page.screenshot({ path: new URL(`../public/${out}`, import.meta.url).pathname, omitBackground: true });
}
const img = (s, pad = 0, bg = "transparent") => `<div style="width:${s}px;height:${s}px;display:grid;place-items:center;background:${bg}"><div style="width:${s - pad * 2}px;height:${s - pad * 2}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></div>`;
await shot(img(192), 192, 192, "icon-192.png");
await shot(img(512), 512, 512, "icon-512.png");
await shot(img(180, 0, "#1c1b19"), 180, 180, "apple-touch-icon.png");
await shot(img(512, 80, "#1c1b19"), 512, 512, "icon-maskable-512.png");
await shot(`<div style="width:1200px;height:630px;background:#faf9f7;font-family:system-ui,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box">
  <div style="width:96px;height:96px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div>
  <div style="font-size:72px;font-weight:700;color:#1c1b19;margin-top:40px;letter-spacing:-1px">Saisanith Tools</div>
  <div style="font-size:34px;color:#5f5c57;margin-top:16px">Free, private tools for PDFs, images, audio, data and more.</div>
  <div style="font-size:28px;color:#2b8a76;margin-top:28px">Runs in your browser · No uploads · No sign-up</div></div>`, 1200, 630, "og.png");
await browser.close();
console.log("icons written");
