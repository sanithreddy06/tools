import type { EngineId, ProcessingMethod, ToolDef } from "./types";

/** Default how-to steps per shared engine. Tools can override with `steps`. */
const STEPS: Partial<Record<EngineId, string[]>> = {
  "text-transform": ["Paste or type your input, or open a text file.", "Adjust the options if there are any. The output updates as you type.", "Copy the result or download it as a file."],
  "text-stats": ["Paste or type your text.", "Counts update instantly as you edit.", "Use the settings to change reading speed or limits."],
  "image-process": ["Add one or more images.", "Choose your options; the preview shows the result for the first image.", "Process, then download files individually or all together as a ZIP."],
  "image-to-pdf": ["Add your images and put them in order.", "Pick page size, orientation, margins and how images fit.", "Create the PDF and download it."],
  "pdf-pages": ["Open a PDF. Page thumbnails are rendered locally.", "Select pages and apply the action using the toolbar.", "Save to download the new PDF."],
  "pdf-to-image": ["Open a PDF.", "Choose pages, resolution (DPI) and quality.", "Convert, preview the images, and download one or all as a ZIP."],
  "pdf-stamp": ["Open a PDF.", "Set the text, position and style; the preview updates on the first page.", "Apply and download."],
  "pdf-editor": ["Open a PDF and go to the page you want.", "Choose a tool from the toolbar and click or drag on the page.", "Select an item to move or delete it, then save to bake everything into the PDF."],
  "audio-convert": ["Add an audio file.", "Choose the output format, bitrate, sample rate and channels.", "Convert, listen to the result and download it."],
  "audio-edit": ["Add an audio file. Its waveform is shown once decoded.", "Set the options and preview the result.", "Export and download."],
  "zip-create": ["Add files or a folder.", "Choose compression and, if you like, a password.", "Create the ZIP and download it."],
  "archive-extract": ["Open an archive.", "Browse the file list; preview text and images.", "Download single files, a selection, or everything as a new ZIP."],
  "csv-tool": ["Open a CSV/TSV file or paste data.", "Configure the operation; the table updates as you go.", "Download the result as CSV."],
  "spreadsheet": ["Open a file.", "Pick a sheet and check the preview.", "Download the converted file."],
  "file-inspect": ["Add one or more files.", "Results are computed by reading the file's bytes locally.", "Copy or export the findings."],
  "unit-converter": ["Choose what you're converting.", "Type a value; every unit updates at once.", "Copy any result."],
  finance: ["Enter the amounts and rates.", "Results update instantly as you type.", "Review the breakdown and copy the figures you need."],
  "date-tools": ["Pick the dates.", "Results update instantly.", "Dates use your device's local time zone."],
  "colour-convert": ["Enter a colour in any format, or use the picker.", "Every format updates instantly.", "Copy the value you need."],
};

const GENERIC = ["Add your input using the controls on this page.", "Adjust the options to suit.", "Copy or download the result."];

export function stepsFor(tool: ToolDef): string[] {
  return tool.steps ?? STEPS[tool.engine] ?? GENERIC;
}

const PRIVACY: Record<ProcessingMethod, string> = {
  browser: "Runs entirely in this page with JavaScript. Your input is not sent anywhere.",
  worker: "Runs in a Web Worker in your browser, so the page stays responsive. Nothing is uploaded.",
  wasm: "Uses a WebAssembly/JavaScript engine served from this site and running in your browser. Files are not uploaded.",
  canvas: "Uses your browser's image decoders and the Canvas API. Images never leave your device.",
  "web-audio": "Uses the Web Audio API in your browser. Audio is decoded and processed on your device.",
  "web-crypto": "Uses the Web Crypto API built into your browser. Secrets and keys never leave this page.",
  "browser-api": "Uses a built-in browser feature. See the notes below for exactly what the browser does.",
  reference: "Static reference content. Nothing you type is sent anywhere.",
};

export function privacyFor(tool: ToolDef): string {
  return PRIVACY[tool.processing];
}

export const PROCESSING_LABEL: Record<ProcessingMethod, string> = {
  browser: "In-browser JavaScript",
  worker: "Web Worker",
  wasm: "In-browser engine",
  canvas: "Canvas API",
  "web-audio": "Web Audio API",
  "web-crypto": "Web Crypto API",
  "browser-api": "Browser API",
  reference: "Reference",
};
