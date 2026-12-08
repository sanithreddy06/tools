import type { CategoryDef, CategoryId } from "./types";

export const CATEGORIES: CategoryDef[] = [
  { id: "pdf", slug: "pdf", name: "PDF Studio", short: "PDF", icon: "file-text",
    description: "Merge, split, convert, edit, sign, protect and inspect PDF documents without uploading them." },
  { id: "image", slug: "image", name: "Image Studio", short: "Image", icon: "image",
    description: "Convert, compress, resize, crop, adjust and inspect images using your browser's own codecs." },
  { id: "audio", slug: "audio", name: "Audio Studio", short: "Audio", icon: "music",
    description: "Convert, trim, merge, analyse and record audio with the Web Audio API." },
  { id: "developer", slug: "developer", name: "Developer Toolkit", short: "Developer", icon: "code",
    description: "Formatters, encoders, generators, parsers and playgrounds for everyday development work." },
  { id: "qr", slug: "qr-barcode", name: "QR & Barcode Studio", short: "QR & Barcode", icon: "qr",
    description: "QR code and barcode utilities. The QR code generator lives in the Developer Toolkit and is listed here too." },
  { id: "document", slug: "document", name: "Document Studio", short: "Document", icon: "book",
    description: "Count, clean and transform text, and read or convert Word, Excel, PowerPoint and EPUB files." },
  { id: "everyday", slug: "everyday", name: "Everyday Utilities", short: "Everyday", icon: "calculator",
    description: "Calculators, converters, date tools, timers and clocks, with Indian number and GST support." },
  { id: "colour", slug: "colour", name: "Colour Studio", short: "Colour", icon: "palette",
    description: "Convert, pick, generate and test colours, palettes and gradients." },
  { id: "archive", slug: "archive", name: "Archive Studio", short: "Archive", icon: "archive",
    description: "Create, inspect and extract ZIP, TAR and GZIP archives safely in your browser." },
  { id: "data", slug: "data", name: "Data Studio", short: "Data", icon: "table",
    description: "View, clean, convert, query and chart CSV, Excel, JSON, YAML and XML data locally." },
  { id: "privacy", slug: "privacy-files", name: "Privacy & File Tools", short: "Privacy & Files", icon: "shield",
    description: "Hash, identify, inspect and clean files. Nothing leaves your device." },
  { id: "productivity", slug: "productivity", name: "Productivity & Text", short: "Productivity", icon: "check-square",
    description: "Notes, tasks, timers, habit tracking and text encoders that keep your data in this browser." },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryDef> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, CategoryDef>;

export function getCategoryBySlug(slug: string): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}
