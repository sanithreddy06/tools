/** Extension → MIME type map (used for downloads, lookups and validation). */
export const MIME_BY_EXT: Record<string, string> = {
  aac: "audio/aac", abw: "application/x-abiword", apng: "image/apng", arc: "application/x-freearc", avif: "image/avif",
  azw: "application/vnd.amazon.ebook", bin: "application/octet-stream", bmp: "image/bmp", bz: "application/x-bzip",
  bz2: "application/x-bzip2", cda: "application/x-cdf", csh: "application/x-csh", css: "text/css", csv: "text/csv",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  eot: "application/vnd.ms-fontobject", epub: "application/epub+zip", flac: "audio/flac", gz: "application/gzip",
  gif: "image/gif", heic: "image/heic", heif: "image/heif", htm: "text/html", html: "text/html", ico: "image/vnd.microsoft.icon",
  ics: "text/calendar", jar: "application/java-archive", jpeg: "image/jpeg", jpg: "image/jpeg", js: "text/javascript",
  json: "application/json", jsonld: "application/ld+json", jxl: "image/jxl", m4a: "audio/mp4", md: "text/markdown",
  mid: "audio/midi", midi: "audio/midi", mjs: "text/javascript", mp3: "audio/mpeg", mpkg: "application/vnd.apple.installer+xml",
  odp: "application/vnd.oasis.opendocument.presentation", ods: "application/vnd.oasis.opendocument.spreadsheet",
  odt: "application/vnd.oasis.opendocument.text", oga: "audio/ogg", ogg: "audio/ogg", opus: "audio/opus", otf: "font/otf",
  pdf: "application/pdf", php: "application/x-httpd-php", png: "image/png", ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", rar: "application/vnd.rar",
  rtf: "application/rtf", sh: "application/x-sh", sql: "application/sql", sqlite: "application/vnd.sqlite3", svg: "image/svg+xml",
  tar: "application/x-tar", tgz: "application/gzip", tif: "image/tiff", tiff: "image/tiff", toml: "application/toml",
  ts: "text/typescript", ttf: "font/ttf", tsv: "text/tab-separated-values", txt: "text/plain", wasm: "application/wasm",
  wav: "audio/wav", weba: "audio/webm", webm: "audio/webm", webmanifest: "application/manifest+json", webp: "image/webp",
  woff: "font/woff", woff2: "font/woff2", xhtml: "application/xhtml+xml", xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xml: "application/xml", xz: "application/x-xz",
  yaml: "application/yaml", yml: "application/yaml", zip: "application/zip", "7z": "application/x-7z-compressed",
  zst: "application/zstd", exe: "application/vnd.microsoft.portable-executable", dll: "application/vnd.microsoft.portable-executable",
  elf: "application/x-elf", class: "application/java-vm", psd: "image/vnd.adobe.photoshop", ps: "application/postscript",
  eps: "application/postscript", ai: "application/postscript", dmg: "application/x-apple-diskimage", iso: "application/x-iso9660-image",
  deb: "application/vnd.debian.binary-package", rpm: "application/x-rpm", apk: "application/vnd.android.package-archive",
  py: "text/x-python", java: "text/x-java", c: "text/x-c", cpp: "text/x-c++", go: "text/x-go", rs: "text/x-rust",
  log: "text/plain", ini: "text/plain", cfg: "text/plain", vcf: "text/vcard", aif: "audio/aiff", aiff: "audio/aiff",
  amr: "audio/amr", wma: "audio/x-ms-wma", cr2: "image/x-canon-cr2", nef: "image/x-nikon-nef", dng: "image/x-adobe-dng",
};

export function mimeFromName(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function extensionsForMime(mime: string): string[] {
  const m = mime.toLowerCase().split(";")[0].trim();
  return Object.entries(MIME_BY_EXT)
    .filter(([, v]) => v === m)
    .map(([k]) => k);
}
