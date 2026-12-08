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
  // MP3 (LAME, LGPL) and Ogg Vorbis encoders compiled to WebAssembly.
  ["node_modules/wasm-media-encoders/wasm/mp3.wasm", "encoders/mp3.wasm"],
  ["node_modules/wasm-media-encoders/wasm/ogg.wasm", "encoders/ogg.wasm"],
  // pdf.js data: character maps (CJK text), standard fonts and image-decoder WebAssembly.
  ["node_modules/pdfjs-dist/cmaps", "pdfjs/cmaps"],
  ["node_modules/pdfjs-dist/standard_fonts", "pdfjs/standard_fonts"],
  ["node_modules/pdfjs-dist/wasm", "pdfjs/wasm"],
  ["node_modules/pdfjs-dist/iccs", "pdfjs/iccs"],
];

for (const [from, to] of assets) {
  const src = join(root, from);
  if (!existsSync(src)) {
    console.warn(`[vendor] missing ${from} (run npm install)`);
    continue;
  }
  mkdirSync(dirname(join(out, to)), { recursive: true });
  cpSync(src, join(out, to), { recursive: true });
}
console.log(`[vendor] copied ${assets.length} runtime assets to public/vendor`);
