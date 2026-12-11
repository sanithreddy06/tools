// Builds the static export of the site for the Android app and copies it into
// android/app/src/main/assets/site, along with the security headers the app
// applies to every response it serves.
//
//   node scripts/build-android-web.mjs            # build + copy
//   node scripts/build-android-web.mjs --no-build # copy an existing out/
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, rmSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const dest = join(root, "android", "app", "src", "main", "assets", "site");

if (!process.argv.includes("--no-build")) {
  const r = spawnSync("npx", ["next", "build"], { cwd: root, stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_APP_SHELL: "android", NEXT_TELEMETRY_DISABLED: "1" } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
if (!existsSync(join(out, "index.html"))) {
  console.error("[android] out/index.html is missing: the static export failed.");
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true });
// The app serves everything locally, so web-only files are left out.
const skip = new Set(["sw.js", "robots.txt", "sitemap.xml", "og.png", "manifest.webmanifest"]);
cpSync(out, dest, { recursive: true, filter: (src) => !(dirname(src) === out && skip.has(src.slice(out.length + 1))) });

const { securityHeaders } = await import(join(root, "security-headers.ts"));
const headers = Object.fromEntries(securityHeaders(false).filter((h) => h.key !== "Strict-Transport-Security").map((h) => [h.key, h.value]));
writeFileSync(join(dest, "_headers.json"), JSON.stringify(headers, null, 2) + "\n");

let files = 0, bytes = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); const s = statSync(p); if (s.isDirectory()) walk(p); else { files++; bytes += s.size; } } };
walk(dest);
console.log(`[android] copied ${files} files (${(bytes / 1048576).toFixed(1)} MiB) to ${dest}`);
