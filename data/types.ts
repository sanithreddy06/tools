/**
 * Central, strongly typed tool registry types.
 * The registry (data/registry.ts) is the single source of truth for every
 * listing in the app: homepage, search, categories, related tools,
 * favourites, recents, sitemap and the per-tool routes.
 */

export const CATEGORY_IDS = [
  "pdf",
  "image",
  "audio",
  "developer",
  "qr",
  "document",
  "everyday",
  "colour",
  "archive",
  "data",
  "privacy",
  "productivity",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** How a tool processes input. All methods run inside the user's browser. */
export type ProcessingMethod =
  | "browser" // plain JavaScript on the main thread
  | "worker" // Web Worker
  | "wasm" // WebAssembly module (lazy-loaded, served from this site)
  | "canvas" // Canvas 2D API
  | "web-audio" // Web Audio API
  | "web-crypto" // Web Crypto API
  | "browser-api" // other native browser APIs (speech, media devices, Intl…)
  | "reference"; // static reference content, no processing

/**
 * available   – fully implemented and tested
 * limited     – works, with a documented browser or format limitation
 * unsupported – listed for completeness, cannot be done honestly in-browser
 */
export type ToolStatus = "available" | "limited" | "unsupported";

export type EngineId =
  | "text-transform"
  | "text-stats"
  | "text-diff"
  | "find-replace"
  | "word-frequency"
  | "summarizer"
  | "markdown-editor"
  | "uuid"
  | "hash-text"
  | "jwt-decode"
  | "jwt-sign"
  | "regex-tester"
  | "timestamp"
  | "cron"
  | "sql-playground"
  | "css-gradient"
  | "box-shadow"
  | "contrast"
  | "url-parser"
  | "ua-parser"
  | "reference"
  | "password-generator"
  | "random-string"
  | "qr-generator"
  | "js-playground"
  | "json-tree"
  | "api-request"
  | "curl-parser"
  | "calculator"
  | "percentage"
  | "date-tools"
  | "time-duration"
  | "timezone"
  | "world-clock"
  | "unit-converter"
  | "number-base"
  | "roman"
  | "fraction"
  | "finance"
  | "randomizer"
  | "lorem"
  | "stopwatch"
  | "timer"
  | "calendar"
  | "colour-convert"
  | "colour-picker"
  | "colour-harmony"
  | "colour-blind"
  | "colour-name"
  | "colour-export"
  | "image-colours"
  | "image-process"
  | "image-crop"
  | "image-to-pdf"
  | "image-metadata"
  | "image-inspect"
  | "image-compare"
  | "image-picker"
  | "image-base64"
  | "base64-image"
  | "image-split"
  | "contact-sheet"
  | "favicon"
  | "svg-to-png"
  | "heic-convert"
  | "pdf-merge"
  | "pdf-pages"
  | "pdf-split"
  | "pdf-compress"
  | "pdf-to-image"
  | "pdf-stamp"
  | "pdf-protect"
  | "pdf-unlock"
  | "pdf-metadata"
  | "pdf-page-size"
  | "pdf-viewer"
  | "pdf-editor"
  | "pdf-forms"
  | "pdf-text"
  | "pdf-compare"
  | "pdf-flatten"
  | "pdf-crop"
  | "pdf-repair"
  | "pdf-analyse"
  | "audio-convert"
  | "audio-edit"
  | "audio-merge"
  | "audio-inspect"
  | "audio-waveform"
  | "audio-silence"
  | "audio-player"
  | "audio-recorder"
  | "mic-test"
  | "zip-create"
  | "archive-extract"
  | "archive-inspect"
  | "csv-tool"
  | "spreadsheet"
  | "json-compare"
  | "json-schema"
  | "table-pdf"
  | "file-hash"
  | "file-inspect"
  | "hex-viewer"
  | "duplicate-files"
  | "batch-rename"
  | "file-preview"
  | "password-strength"
  | "notepad"
  | "todo"
  | "clipboard"
  | "snippets"
  | "pomodoro"
  | "habits"
  | "planner"
  | "cipher"
  | "text-crypto"
  | "typing"
  | "random-name"
  | "office-extract"
  | "epub-reader"
  | "doc-to-pdf"
  | "speech-synthesis"
  | "speech-recognition"
  | "unsupported";

export type IconName =
  | "file-text" | "files" | "scissors" | "minimize" | "image" | "images" | "rotate" | "list-ordered"
  | "trash" | "file-output" | "hash" | "droplet" | "lock" | "unlock" | "tags" | "ruler" | "eye"
  | "highlighter" | "type" | "image-plus" | "pen" | "brush" | "form" | "search" | "git-compare"
  | "layers" | "crop" | "file-plus" | "copy" | "wrench" | "scan" | "bar-chart" | "repeat" | "zap"
  | "maximize" | "flip" | "info" | "pipette" | "file-search" | "columns" | "square" | "circle"
  | "paint" | "blur" | "grid" | "sun" | "contrast" | "palette" | "sliders" | "binary" | "split"
  | "layout-grid" | "star" | "share" | "music" | "volume" | "gauge" | "audio-lines" | "mic"
  | "radio" | "play" | "rewind" | "braces" | "check-circle" | "code" | "link" | "fingerprint"
  | "key" | "regex" | "clock" | "calendar" | "terminal" | "diff" | "database" | "globe" | "shield"
  | "qr" | "send" | "book" | "text" | "case" | "list" | "align" | "arrow-up-down" | "undo"
  | "table" | "sheet" | "presentation" | "replace" | "eraser" | "volume-2" | "calculator"
  | "percent" | "cake" | "hourglass" | "timer" | "scale" | "thermometer" | "wind" | "box"
  | "hard-drive" | "indian-rupee" | "receipt" | "landmark" | "heart-pulse" | "fuel" | "plug"
  | "coins" | "dice" | "shuffle" | "watch" | "archive" | "folder" | "package" | "file-archive"
  | "filter" | "sort" | "merge" | "chart" | "network" | "file-code" | "scan-search" | "file-check"
  | "notebook" | "check-square" | "clipboard" | "bookmark" | "target" | "flame" | "keyboard"
  | "user" | "radio-tower" | "languages" | "pilcrow" | "sigma" | "shuffle-2";

export interface ToolDef {
  /** Unique, stable identifier (also used for favourites/recents storage). */
  id: string;
  /** URL segment: /tools/<slug> */
  slug: string;
  name: string;
  /** One-sentence description shown on cards and in meta tags. */
  description: string;
  /** Primary category (owns the breadcrumb). */
  category: CategoryId;
  /** Additional categories in which the same tool is listed (no duplicate pages). */
  alsoIn?: CategoryId[];
  icon: IconName;
  /** Synonyms and related search phrases. */
  keywords: string[];
  inputs: string[];
  outputs: string[];
  processing: ProcessingMethod;
  /** Which shared engine renders and runs the tool. */
  engine: EngineId;
  /** Engine-specific configuration (mode, default formats, …). */
  config?: Record<string, unknown>;
  status: ToolStatus;
  /** Honest explanation for limited/unsupported tools. */
  statusNote?: string;
  popular?: boolean;
  /** Tool-specific how-to steps. Engines supply sensible defaults otherwise. */
  steps?: string[];
  /** Tool-specific notes (tips, caveats, format details). */
  notes?: string[];
}

export interface CategoryDef {
  id: CategoryId;
  slug: string;
  name: string;
  short: string;
  description: string;
  icon: IconName;
}
