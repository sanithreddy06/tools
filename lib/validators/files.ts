import { detectFileType, type Detected } from "@/lib/files/signature";
import { extensionOf } from "@/lib/files/format";

export type FileKind =
  | "any" | "image" | "raster" | "jpeg" | "png" | "webp" | "avif" | "heic" | "svg" | "pdf" | "audio" | "zip" | "tar" | "gzip"
  | "archive" | "docx" | "xlsx" | "pptx" | "epub" | "csv" | "json" | "text" | "sqlite";

export interface Validated {
  file: File;
  detected: Detected | null;
  error?: string;
}

const TEXTUAL = new Set(["csv", "tsv", "txt", "json", "md", "markdown", "html", "htm", "xml", "yaml", "yml", "log", "sql", "js", "ts", "css"]);

/** Checks a file's actual bytes against the kinds a tool accepts. */
export function kindMatches(kind: FileKind, d: Detected | null, file: File): boolean {
  const ext = extensionOf(file.name);
  switch (kind) {
    case "any":
      return true;
    case "image":
      return d?.family === "image";
    case "raster":
      return d?.family === "image" && d.id !== "svg" && d.id !== "psd";
    case "jpeg":
      return d?.id === "jpeg";
    case "png":
      return d?.id === "png";
    case "webp":
      return d?.id === "webp";
    case "avif":
      return d?.id === "avif";
    case "heic":
      return d?.id === "heic" || d?.id === "heif";
    case "svg":
      return d?.id === "svg";
    case "pdf":
      return d?.id === "pdf";
    case "audio":
      return d?.family === "audio" || d?.id === "isobmff" || d?.id === "m4a";
    case "zip":
      return !!d && ["zip", "zip-empty", "zip-spanned", "docx", "xlsx", "pptx", "epub", "jar", "apk", "odt", "ods", "odp"].includes(d.id);
    case "tar":
      return d?.id === "tar" || d?.id === "gzip";
    case "gzip":
      return d?.id === "gzip";
    case "archive":
      return d?.family === "archive" || kindMatches("zip", d, file);
    case "docx":
      return d?.id === "docx";
    case "xlsx":
      return d?.id === "xlsx";
    case "pptx":
      return d?.id === "pptx";
    case "epub":
      return d?.id === "epub";
    case "sqlite":
      return d?.id === "sqlite";
    case "csv":
    case "json":
    case "text":
      // Text formats have no signature: require text-like content and a sensible extension or detection.
      return (d?.family === "text" || (d === null && file.size === 0)) && (TEXTUAL.has(ext) || d?.id === kind || kind === "text" || !ext);
  }
}

export const KIND_LABEL: Record<FileKind, string> = {
  any: "any file", image: "an image", raster: "a raster image", jpeg: "a JPG image", png: "a PNG image", webp: "a WebP image",
  avif: "an AVIF image", heic: "a HEIC/HEIF image", svg: "an SVG file", pdf: "a PDF", audio: "an audio file", zip: "a ZIP archive",
  tar: "a TAR archive", gzip: "a GZIP file", archive: "an archive", docx: "a Word .docx file", xlsx: "an Excel .xlsx file",
  pptx: "a PowerPoint .pptx file", epub: "an EPUB book", csv: "a CSV/TSV text file", json: "a JSON file", text: "a text file",
  sqlite: "a SQLite database",
};

export async function validateFiles(files: File[], kinds: FileKind[]): Promise<Validated[]> {
  return Promise.all(
    files.map(async (file) => {
      const detected = await detectFileType(file).catch(() => null);
      if (kinds.includes("any")) return { file, detected };
      if (file.size === 0 && !kinds.some((k) => k === "text" || k === "csv" || k === "json")) return { file, detected, error: "This file is empty." };
      const ok = kinds.some((k) => kindMatches(k, detected, file));
      if (ok) return { file, detected };
      const what = detected ? detected.label : "an unrecognised format";
      return {
        file,
        detected,
        error: `Expected ${kinds.map((k) => KIND_LABEL[k]).join(" or ")}, but the contents look like ${what}.`,
      };
    }),
  );
}
