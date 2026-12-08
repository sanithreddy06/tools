/**
 * File-signature ("magic bytes") detection.
 * A file name or extension is never treated as proof of content: everything
 * here looks at the bytes. Shared by the file inspectors, upload validation,
 * archive inspector and Base64 decoder.
 */

export interface Detected {
  /** Short id, e.g. "png", "zip", "docx". */
  id: string;
  label: string;
  mime: string;
  /** Canonical extensions for this type. */
  extensions: string[];
  /** Broad family used by tools for validation. */
  family: "image" | "audio" | "document" | "archive" | "text" | "executable" | "font" | "data" | "other";
  /** Hex signature that matched, for display. */
  signature?: string;
  /** Extra details discovered while sniffing. */
  details?: Record<string, string>;
}

type Rule = {
  id: string;
  label: string;
  mime: string;
  ext: string[];
  family: Detected["family"];
  offset?: number;
  bytes: (number | null)[]; // null = wildcard
};

const r = (id: string, label: string, mime: string, ext: string[], family: Detected["family"], sig: string, offset = 0): Rule => ({
  id, label, mime, ext, family, offset,
  bytes: sig.split(" ").map((b) => (b === "??" ? null : parseInt(b, 16))),
});

// Order matters: more specific signatures first.
const RULES: Rule[] = [
  r("png", "PNG image", "image/png", ["png"], "image", "89 50 4E 47 0D 0A 1A 0A"),
  r("jpeg", "JPEG image", "image/jpeg", ["jpg", "jpeg"], "image", "FF D8 FF"),
  r("gif", "GIF image", "image/gif", ["gif"], "image", "47 49 46 38"),
  r("webp", "WebP image", "image/webp", ["webp"], "image", "52 49 46 46 ?? ?? ?? ?? 57 45 42 50"),
  r("wav", "WAV audio", "audio/wav", ["wav"], "audio", "52 49 46 46 ?? ?? ?? ?? 57 41 56 45"),
  r("avi-riff", "RIFF container (AVI)", "application/octet-stream", ["avi"], "other", "52 49 46 46 ?? ?? ?? ?? 41 56 49 20"),
  r("bmp", "BMP image", "image/bmp", ["bmp"], "image", "42 4D"),
  r("ico", "ICO icon", "image/vnd.microsoft.icon", ["ico"], "image", "00 00 01 00"),
  r("cur", "CUR cursor", "image/x-icon", ["cur"], "image", "00 00 02 00"),
  r("tiff-le", "TIFF image", "image/tiff", ["tif", "tiff"], "image", "49 49 2A 00"),
  r("tiff-be", "TIFF image", "image/tiff", ["tif", "tiff"], "image", "4D 4D 00 2A"),
  r("psd", "Photoshop document", "image/vnd.adobe.photoshop", ["psd"], "image", "38 42 50 53"),
  r("jxl", "JPEG XL image", "image/jxl", ["jxl"], "image", "FF 0A"),
  r("jxl-box", "JPEG XL image", "image/jxl", ["jxl"], "image", "00 00 00 0C 4A 58 4C 20 0D 0A 87 0A"),
  r("pdf", "PDF document", "application/pdf", ["pdf"], "document", "25 50 44 46 2D"),
  r("ps", "PostScript", "application/postscript", ["ps", "eps"], "document", "25 21 50 53"),
  r("rtf", "Rich Text Format", "application/rtf", ["rtf"], "document", "7B 5C 72 74 66"),
  r("ole", "Microsoft Office 97–2003 (OLE2)", "application/x-ole-storage", ["doc", "xls", "ppt", "msg"], "document", "D0 CF 11 E0 A1 B1 1A E1"),
  r("zip", "ZIP archive", "application/zip", ["zip"], "archive", "50 4B 03 04"),
  r("zip-empty", "ZIP archive (empty)", "application/zip", ["zip"], "archive", "50 4B 05 06"),
  r("zip-spanned", "ZIP archive (spanned)", "application/zip", ["zip"], "archive", "50 4B 07 08"),
  r("rar5", "RAR archive (v5)", "application/vnd.rar", ["rar"], "archive", "52 61 72 21 1A 07 01 00"),
  r("rar", "RAR archive (v1.5–4)", "application/vnd.rar", ["rar"], "archive", "52 61 72 21 1A 07 00"),
  r("7z", "7-Zip archive", "application/x-7z-compressed", ["7z"], "archive", "37 7A BC AF 27 1C"),
  r("gzip", "GZIP compressed data", "application/gzip", ["gz", "tgz"], "archive", "1F 8B"),
  r("bzip2", "BZip2 compressed data", "application/x-bzip2", ["bz2"], "archive", "42 5A 68"),
  r("xz", "XZ compressed data", "application/x-xz", ["xz"], "archive", "FD 37 7A 58 5A 00"),
  r("zstd", "Zstandard compressed data", "application/zstd", ["zst"], "archive", "28 B5 2F FD"),
  r("lz4", "LZ4 frame", "application/x-lz4", ["lz4"], "archive", "04 22 4D 18"),
  r("cab", "Microsoft Cabinet", "application/vnd.ms-cab-compressed", ["cab"], "archive", "4D 53 43 46"),
  r("tar", "TAR archive", "application/x-tar", ["tar"], "archive", "75 73 74 61 72", 257),
  r("iso", "ISO 9660 disc image", "application/x-iso9660-image", ["iso"], "archive", "43 44 30 30 31", 0x8001),
  r("mp3-id3", "MP3 audio (ID3 tagged)", "audio/mpeg", ["mp3"], "audio", "49 44 33"),
  r("flac", "FLAC audio", "audio/flac", ["flac"], "audio", "66 4C 61 43"),
  r("ogg", "Ogg container", "audio/ogg", ["ogg", "oga", "opus"], "audio", "4F 67 67 53"),
  r("midi", "MIDI", "audio/midi", ["mid", "midi"], "audio", "4D 54 68 64"),
  r("aiff", "AIFF audio", "audio/aiff", ["aif", "aiff"], "audio", "46 4F 52 4D ?? ?? ?? ?? 41 49 46 46"),
  r("amr", "AMR audio", "audio/amr", ["amr"], "audio", "23 21 41 4D 52"),
  r("webm", "Matroska / WebM container", "audio/webm", ["webm", "mka"], "audio", "1A 45 DF A3"),
  r("wasm", "WebAssembly module", "application/wasm", ["wasm"], "executable", "00 61 73 6D"),
  r("elf", "ELF executable", "application/x-elf", ["elf", "so", "o"], "executable", "7F 45 4C 46"),
  r("pe", "Windows executable (PE/MZ)", "application/vnd.microsoft.portable-executable", ["exe", "dll"], "executable", "4D 5A"),
  r("macho64", "Mach-O executable (64-bit)", "application/x-mach-binary", ["dylib", ""], "executable", "CF FA ED FE"),
  r("macho32", "Mach-O executable (32-bit)", "application/x-mach-binary", ["dylib", ""], "executable", "CE FA ED FE"),
  r("macho-fat", "Mach-O universal binary / Java class", "application/octet-stream", ["", "class"], "executable", "CA FE BA BE"),
  r("dex", "Android DEX", "application/octet-stream", ["dex"], "executable", "64 65 78 0A"),
  r("woff", "WOFF font", "font/woff", ["woff"], "font", "77 4F 46 46"),
  r("woff2", "WOFF2 font", "font/woff2", ["woff2"], "font", "77 4F 46 32"),
  r("otf", "OpenType font (CFF)", "font/otf", ["otf"], "font", "4F 54 54 4F"),
  r("ttf", "TrueType font", "font/ttf", ["ttf"], "font", "00 01 00 00 00"),
  r("sqlite", "SQLite 3 database", "application/vnd.sqlite3", ["sqlite", "db"], "data", "53 51 4C 69 74 65 20 66 6F 72 6D 61 74 20 33 00"),
  r("parquet", "Apache Parquet", "application/vnd.apache.parquet", ["parquet"], "data", "50 41 52 31"),
  r("dmg-koly", "Apple disk image", "application/x-apple-diskimage", ["dmg"], "archive", "78 01 73 0D 62 62 60"),
  r("deb", "Debian package", "application/vnd.debian.binary-package", ["deb"], "archive", "21 3C 61 72 63 68 3E 0A 64 65 62 69 61 6E"),
  r("ar", "Unix ar archive", "application/x-archive", ["a", "ar"], "archive", "21 3C 61 72 63 68 3E 0A"),
  r("rpm", "RPM package", "application/x-rpm", ["rpm"], "archive", "ED AB EE DB"),
  r("pcap", "PCAP capture", "application/vnd.tcpdump.pcap", ["pcap"], "data", "D4 C3 B2 A1"),
  r("utf8-bom", "Text (UTF-8 with BOM)", "text/plain", ["txt"], "text", "EF BB BF"),
  r("utf16le-bom", "Text (UTF-16 LE)", "text/plain", ["txt"], "text", "FF FE"),
  r("utf16be-bom", "Text (UTF-16 BE)", "text/plain", ["txt"], "text", "FE FF"),
];

const hex = (b: Uint8Array, start: number, len: number) =>
  Array.from(b.subarray(start, start + len))
    .map((x) => x.toString(16).padStart(2, "0").toUpperCase())
    .join(" ");

function matches(bytes: Uint8Array, rule: Rule): boolean {
  const o = rule.offset ?? 0;
  if (bytes.length < o + rule.bytes.length) return false;
  return rule.bytes.every((b, i) => b === null || bytes[o + i] === b);
}

const ascii = (b: Uint8Array, s: number, e: number) => String.fromCharCode(...b.subarray(s, e));

/** ISO-BMFF ("ftyp") brands: HEIC/HEIF/AVIF/MP4-family. */
function sniffFtyp(b: Uint8Array): Detected | null {
  if (b.length < 12 || ascii(b, 4, 8) !== "ftyp") return null;
  const brand = ascii(b, 8, 12).trim();
  const compat: string[] = [];
  const boxSize = (b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3];
  for (let i = 16; i + 4 <= Math.min(boxSize, b.length, 64); i += 4) compat.push(ascii(b, i, i + 4).trim());
  const all = [brand, ...compat];
  const details = { "Major brand": brand, "Compatible brands": compat.join(", ") || "—" };
  const sig = hex(b, 4, 8);
  if (all.includes("avif") || all.includes("avis"))
    return { id: "avif", label: "AVIF image", mime: "image/avif", extensions: ["avif"], family: "image", signature: sig, details };
  if (["heic", "heix", "heim", "heis", "hevc", "hevx"].some((x) => all.includes(x)))
    return { id: "heic", label: "HEIC image", mime: "image/heic", extensions: ["heic"], family: "image", signature: sig, details };
  if (all.includes("mif1") || all.includes("msf1"))
    return { id: "heif", label: "HEIF image", mime: "image/heif", extensions: ["heif"], family: "image", signature: sig, details };
  if (["M4A", "M4B", "M4P", "F4A"].includes(brand))
    return { id: "m4a", label: "MPEG-4 audio (M4A)", mime: "audio/mp4", extensions: ["m4a"], family: "audio", signature: sig, details };
  if (brand === "qt")
    return { id: "mov", label: "QuickTime container", mime: "application/octet-stream", extensions: ["mov"], family: "other", signature: sig, details };
  return { id: "isobmff", label: "ISO Base Media container (MP4 family)", mime: "application/mp4", extensions: ["mp4", "m4a"], family: "other", signature: sig, details };
}

/** Very small ZIP central-directory peek to tell DOCX/XLSX/PPTX/EPUB/JAR/APK apart. */
function sniffZipFlavour(b: Uint8Array): Detected | null {
  // Local header file name of first entry.
  const nameLen = b[26] | (b[27] << 8);
  const first = ascii(b, 30, 30 + Math.min(nameLen, 200));
  const window = ascii(b, 0, Math.min(b.length, 64 * 1024));
  const base = { family: "document" as const, signature: hex(b, 0, 4) };
  if (first === "mimetype") {
    const mt = ascii(b, 30 + nameLen, 30 + nameLen + 60);
    if (mt.startsWith("application/epub+zip")) return { id: "epub", label: "EPUB e-book", mime: "application/epub+zip", extensions: ["epub"], ...base };
    if (mt.startsWith("application/vnd.oasis.opendocument.text")) return { id: "odt", label: "OpenDocument text", mime: "application/vnd.oasis.opendocument.text", extensions: ["odt"], ...base };
    if (mt.startsWith("application/vnd.oasis.opendocument.spreadsheet")) return { id: "ods", label: "OpenDocument spreadsheet", mime: "application/vnd.oasis.opendocument.spreadsheet", extensions: ["ods"], ...base };
    if (mt.startsWith("application/vnd.oasis.opendocument.presentation")) return { id: "odp", label: "OpenDocument presentation", mime: "application/vnd.oasis.opendocument.presentation", extensions: ["odp"], ...base };
  }
  if (window.includes("word/")) return { id: "docx", label: "Word document (DOCX)", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", extensions: ["docx"], ...base };
  if (window.includes("xl/")) return { id: "xlsx", label: "Excel workbook (XLSX)", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extensions: ["xlsx"], ...base };
  if (window.includes("ppt/")) return { id: "pptx", label: "PowerPoint presentation (PPTX)", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", extensions: ["pptx"], ...base };
  if (window.includes("AndroidManifest.xml")) return { id: "apk", label: "Android package (APK)", mime: "application/vnd.android.package-archive", extensions: ["apk"], family: "archive", signature: base.signature };
  if (window.includes("META-INF/MANIFEST.MF")) return { id: "jar", label: "Java archive (JAR)", mime: "application/java-archive", extensions: ["jar"], family: "archive", signature: base.signature };
  return null;
}

function looksLikeText(b: Uint8Array): boolean {
  if (b.length === 0) return false;
  const n = Math.min(b.length, 4096);
  let bad = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i];
    if (c === 0) return false;
    if (c < 9 || (c > 13 && c < 32)) bad++;
  }
  if (bad / n > 0.02) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(0, n - 4 > 0 ? n - 4 : n));
    return true;
  } catch {
    return false;
  }
}

function sniffText(b: Uint8Array): Detected {
  const s = new TextDecoder().decode(b.subarray(0, 2048)).trimStart();
  const base = { family: "text" as const };
  if (/^<svg[\s>]/i.test(s) || (/^<\?xml/i.test(s) && /<svg[\s>]/i.test(s)))
    return { id: "svg", label: "SVG image", mime: "image/svg+xml", extensions: ["svg"], family: "image" };
  if (/^<\?xml/i.test(s)) return { id: "xml", label: "XML document", mime: "application/xml", extensions: ["xml"], ...base };
  if (/^<!doctype html|^<html[\s>]/i.test(s)) return { id: "html", label: "HTML document", mime: "text/html", extensions: ["html"], ...base };
  if (/^[[{]/.test(s)) {
    try {
      JSON.parse(new TextDecoder().decode(b));
      return { id: "json", label: "JSON", mime: "application/json", extensions: ["json"], ...base };
    } catch {
      /* fall through */
    }
  }
  if (/^#!/.test(s)) return { id: "script", label: "Script (shebang)", mime: "text/plain", extensions: ["sh"], ...base };
  if (/^%PDF/.test(s)) return { id: "pdf", label: "PDF document", mime: "application/pdf", extensions: ["pdf"], family: "document" };
  if (/^BEGIN:VCARD/i.test(s)) return { id: "vcf", label: "vCard", mime: "text/vcard", extensions: ["vcf"], ...base };
  if (/^BEGIN:VCALENDAR/i.test(s)) return { id: "ics", label: "iCalendar", mime: "text/calendar", extensions: ["ics"], ...base };
  const lines = s.split(/\r?\n/).slice(0, 5).filter(Boolean);
  if (lines.length >= 2 && lines.every((l) => l.split(",").length === lines[0].split(",").length && l.includes(",")))
    return { id: "csv", label: "CSV (comma-separated text)", mime: "text/csv", extensions: ["csv"], ...base };
  return { id: "text", label: "Plain text (UTF-8)", mime: "text/plain", extensions: ["txt"], ...base };
}

/** Detects a file type from its first bytes (pass at least 64 KB for best results). */
export function detectType(bytes: Uint8Array): Detected | null {
  const ftyp = sniffFtyp(bytes);
  if (ftyp) return ftyp;
  for (const rule of RULES) {
    if (!matches(bytes, rule)) continue;
    const det: Detected = {
      id: rule.id, label: rule.label, mime: rule.mime, extensions: rule.ext.filter(Boolean), family: rule.family,
      signature: hex(bytes, rule.offset ?? 0, Math.min(rule.bytes.length, 16)),
    };
    if (rule.id === "zip") return sniffZipFlavour(bytes) ?? det;
    if (rule.id === "gzip" && bytes.length > 3) det.details = { Method: bytes[2] === 8 ? "deflate" : String(bytes[2]) };
    if (rule.id === "jxl" && bytes.length < 2) continue;
    return det;
  }
  // MPEG audio frame sync without ID3 tag
  if (bytes.length > 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    const layer = (bytes[1] >> 1) & 3;
    if (layer === 1) return { id: "mp3", label: "MP3 audio", mime: "audio/mpeg", extensions: ["mp3"], family: "audio", signature: hex(bytes, 0, 2) };
    if ((bytes[1] & 0xf6) === 0xf0) return { id: "aac", label: "AAC audio (ADTS)", mime: "audio/aac", extensions: ["aac"], family: "audio", signature: hex(bytes, 0, 2) };
  }
  if (looksLikeText(bytes)) return sniffText(bytes);
  return null;
}

export async function detectFileType(file: Blob): Promise<Detected | null> {
  const head = new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer());
  // TAR magic sits at offset 257, ISO at 32769 – read further only if needed.
  if (head.length < 0x8006 && file.size > head.length) return detectType(new Uint8Array(await file.slice(0, 0x8010).arrayBuffer()));
  if (file.size > 0x8001 && head.length >= 0x8006) return detectType(head);
  return detectType(head);
}

export function hexPreview(bytes: Uint8Array, len = 16): string {
  return hex(bytes, 0, Math.min(len, bytes.length));
}
