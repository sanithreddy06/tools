// Copies browser runtime assets (workers, WebAssembly) from node_modules into
// public/vendor so they are served from our own origin. Nothing is fetched
// from third-party CDNs at runtime.
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "vendor");
mkdirSync(out, { recursive: true });

const assets = [
  ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
  ["node_modules/sql.js/dist/sql-wasm-browser.wasm", "sql-wasm-browser.wasm"],
];

for (const [from, to] of assets) {
  const src = join(root, from);
  if (!existsSync(src)) {
    console.warn(`[vendor] missing ${from} (run npm install)`);
    continue;
  }
  cpSync(src, join(out, to));
}
console.log(`[vendor] copied ${assets.length} runtime assets to public/vendor`);
