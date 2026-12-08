import { defineCategory } from "./helpers";

const t = defineCategory("privacy", { inputs: ["Any file"], outputs: [] });
type P = Parameters<typeof t>[0];
const insp = (slug: string, name: string, mode: string, icon: P["icon"], description: string, keywords: string[], extra: Partial<P> = {}) =>
  t({ slug, name, icon, engine: "file-inspect", config: { mode }, description, keywords, ...extra });

export const privacyTools = [
  t({ slug: "file-hash", name: "File hash checker", icon: "hash", engine: "file-hash", config: { mode: "hash" }, processing: "worker", popular: true,
    description: "Compute MD5, SHA-1, SHA-256 and SHA-512 of any file, streamed in a worker so large files work.", keywords: ["file checksum", "sha256 file", "md5 file", "hash file"] }),
  insp("file-signature", "File signature inspector", "signature", "fingerprint", "Read a file's magic bytes and match them against known signatures.", ["magic number", "file header", "magic bytes"]),
  insp("file-metadata", "File metadata viewer", "metadata", "info", "See everything the browser knows about a file, plus embedded metadata for images, audio and PDFs.", ["file properties", "file info"]),
  insp("file-size-analyser", "File size analyser", "size", "bar-chart", "Analyse sizes of many files at once, sorted, with totals and a breakdown by type.", ["folder size", "largest files", "disk usage"], { inputs: ["Files", "Folder"] }),
  t({ slug: "duplicate-file-finder", name: "Duplicate file detector", icon: "copy", engine: "duplicate-files", processing: "worker", inputs: ["Files", "Folder"],
    description: "Find identical files by size and SHA-256 content hash, even with different names.", keywords: ["find duplicates", "duplicate photos", "same files"] }),
  insp("file-type-detector", "File type detector", "type", "file-search", "Detect a file's real type from its contents, not its name.", ["what file is this", "unknown file type", "identify file"], { popular: true }),
  insp("mime-type-detector", "MIME type detector", "mime", "file-code", "Find the correct MIME type of a file by inspecting its bytes.", ["content type detector", "detect mime"]),
  insp("file-extension-checker", "File extension checker", "extension", "file-check", "Check whether a file's extension matches its actual content, and flag mismatches.", ["fake extension", "renamed file", "extension mismatch"]),
  t({ slug: "hex-viewer", name: "Hexadecimal file viewer", icon: "binary", engine: "hex-viewer", config: { mode: "hex" },
    description: "View any file as hex and ASCII with offsets, paging and byte search.", keywords: ["hex dump", "hex editor", "xxd"] }),
  t({ slug: "binary-file-viewer", name: "Binary file viewer", icon: "binary", engine: "hex-viewer", config: { mode: "binary" },
    description: "View any file's bytes as binary bits with offsets and ASCII.", keywords: ["bits viewer", "binary dump"] }),
  t({ slug: "secure-random-generator", name: "Secure random generator", icon: "shuffle", engine: "random-string", config: { mode: "secure" }, processing: "web-crypto", inputs: [],
    description: "Generate random bytes as hex, Base64 or a key, plus random numbers, from the Web Crypto CSPRNG.", keywords: ["csprng", "random bytes", "secret key generator", "salt"] }),
  t({ slug: "password-strength", name: "Password strength checker", icon: "shield", engine: "password-strength", inputs: ["Text"],
    description: "Estimate password strength from entropy and common patterns, entirely offline.", keywords: ["how strong is my password", "password tester"],
    notes: ["Your password is never sent anywhere. The check runs in this page and nothing is stored."] }),
  t({ slug: "file-previewer", name: "Local file previewer", icon: "eye", engine: "file-preview",
    description: "Preview images, audio, PDFs, text and code files without uploading them.", keywords: ["open file", "view file", "preview any file"] }),
  t({ slug: "checksum-verifier", name: "File checksum verifier", icon: "file-check", engine: "file-hash", config: { mode: "verify" }, processing: "worker",
    description: "Verify a download against a published checksum. The algorithm is detected from the checksum's length.", keywords: ["verify sha256", "compare checksum", "verify download"] }),
  t({ slug: "batch-file-renamer", name: "File name batch renamer", icon: "type", engine: "batch-rename", inputs: ["Files"], outputs: ["ZIP"],
    description: "Rename many files with patterns, numbering, find/replace and case changes, then download as ZIP.", keywords: ["bulk rename", "rename files", "mass rename"],
    notes: ["Browsers can't rename files on your disk, so renamed copies are packaged in a ZIP."] }),
  insp("file-timestamp", "File timestamp viewer", "timestamp", "clock", "Show the last-modified time the browser reports, and capture dates embedded in photos and documents.", ["file date", "last modified", "date taken"],
    { notes: ["Browsers expose only the last-modified time; creation time is not available to web pages."] }),
  t({ slug: "pdf-metadata-inspector", name: "PDF metadata inspector", icon: "file-search", engine: "pdf-metadata", config: { readOnly: true }, inputs: ["PDF"], alsoIn: ["pdf"],
    description: "Inspect PDF document info, XMP metadata, PDF version, encryption, page count and producer.", keywords: ["pdf info", "pdf properties", "who made this pdf"] }),
];
