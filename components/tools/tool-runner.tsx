"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { EngineId, ToolDef } from "@/data/types";
import type { EngineProps } from "@/components/engines/types";
import { Alert, Spinner } from "@/components/ui/feedback";

function Loading() {
  return (
    <div className="flex min-h-48 items-center justify-center gap-2 rounded-lg border border-border bg-surface text-sm text-fg-muted">
      <Spinner /> Loading tool…
    </div>
  );
}

/**
 * Every engine is code-split: a tool page downloads only the engine it uses,
 * and engines import their heavy libraries (PDF, audio, archives…) lazily.
 */
const ENGINES: Record<EngineId, ComponentType<EngineProps>> = {
  "text-transform": dynamic(() => import("@/components/engines/text-transform"), { ssr: false, loading: Loading }),
  "text-stats": dynamic(() => import("@/components/engines/text-stats"), { ssr: false, loading: Loading }),
  "text-diff": dynamic(() => import("@/components/engines/text-diff"), { ssr: false, loading: Loading }),
  "find-replace": dynamic(() => import("@/components/engines/find-replace"), { ssr: false, loading: Loading }),
  "word-frequency": dynamic(() => import("@/components/engines/word-frequency"), { ssr: false, loading: Loading }),
  "summarizer": dynamic(() => import("@/components/engines/summarizer"), { ssr: false, loading: Loading }),
  "markdown-editor": dynamic(() => import("@/components/engines/markdown-editor"), { ssr: false, loading: Loading }),
  "uuid": dynamic(() => import("@/components/engines/uuid"), { ssr: false, loading: Loading }),
  "hash-text": dynamic(() => import("@/components/engines/hash-text"), { ssr: false, loading: Loading }),
  "jwt-decode": dynamic(() => import("@/components/engines/jwt-decode"), { ssr: false, loading: Loading }),
  "jwt-sign": dynamic(() => import("@/components/engines/jwt-sign"), { ssr: false, loading: Loading }),
  "regex-tester": dynamic(() => import("@/components/engines/regex-tester"), { ssr: false, loading: Loading }),
  "timestamp": dynamic(() => import("@/components/engines/timestamp"), { ssr: false, loading: Loading }),
  "cron": dynamic(() => import("@/components/engines/cron"), { ssr: false, loading: Loading }),
  "sql-playground": dynamic(() => import("@/components/engines/sql-playground"), { ssr: false, loading: Loading }),
  "css-gradient": dynamic(() => import("@/components/engines/css-gradient"), { ssr: false, loading: Loading }),
  "box-shadow": dynamic(() => import("@/components/engines/box-shadow"), { ssr: false, loading: Loading }),
  "contrast": dynamic(() => import("@/components/engines/contrast"), { ssr: false, loading: Loading }),
  "url-parser": dynamic(() => import("@/components/engines/url-parser"), { ssr: false, loading: Loading }),
  "ua-parser": dynamic(() => import("@/components/engines/ua-parser"), { ssr: false, loading: Loading }),
  "reference": dynamic(() => import("@/components/engines/reference"), { ssr: false, loading: Loading }),
  "password-generator": dynamic(() => import("@/components/engines/password-generator"), { ssr: false, loading: Loading }),
  "random-string": dynamic(() => import("@/components/engines/random-string"), { ssr: false, loading: Loading }),
  "qr-generator": dynamic(() => import("@/components/engines/qr-generator"), { ssr: false, loading: Loading }),
  "js-playground": dynamic(() => import("@/components/engines/js-playground"), { ssr: false, loading: Loading }),
  "json-tree": dynamic(() => import("@/components/engines/json-tree"), { ssr: false, loading: Loading }),
  "api-request": dynamic(() => import("@/components/engines/api-request"), { ssr: false, loading: Loading }),
  "curl-parser": dynamic(() => import("@/components/engines/curl-parser"), { ssr: false, loading: Loading }),
  "calculator": dynamic(() => import("@/components/engines/calculator"), { ssr: false, loading: Loading }),
  "percentage": dynamic(() => import("@/components/engines/percentage"), { ssr: false, loading: Loading }),
  "date-tools": dynamic(() => import("@/components/engines/date-tools"), { ssr: false, loading: Loading }),
  "time-duration": dynamic(() => import("@/components/engines/time-duration"), { ssr: false, loading: Loading }),
  "timezone": dynamic(() => import("@/components/engines/timezone"), { ssr: false, loading: Loading }),
  "world-clock": dynamic(() => import("@/components/engines/world-clock"), { ssr: false, loading: Loading }),
  "unit-converter": dynamic(() => import("@/components/engines/unit-converter"), { ssr: false, loading: Loading }),
  "number-base": dynamic(() => import("@/components/engines/number-base"), { ssr: false, loading: Loading }),
  "roman": dynamic(() => import("@/components/engines/roman"), { ssr: false, loading: Loading }),
  "fraction": dynamic(() => import("@/components/engines/fraction"), { ssr: false, loading: Loading }),
  "finance": dynamic(() => import("@/components/engines/finance"), { ssr: false, loading: Loading }),
  "randomizer": dynamic(() => import("@/components/engines/randomizer"), { ssr: false, loading: Loading }),
  "lorem": dynamic(() => import("@/components/engines/lorem"), { ssr: false, loading: Loading }),
  "stopwatch": dynamic(() => import("@/components/engines/stopwatch"), { ssr: false, loading: Loading }),
  "timer": dynamic(() => import("@/components/engines/timer"), { ssr: false, loading: Loading }),
  "calendar": dynamic(() => import("@/components/engines/calendar"), { ssr: false, loading: Loading }),
  "colour-convert": dynamic(() => import("@/components/engines/colour-convert"), { ssr: false, loading: Loading }),
  "colour-picker": dynamic(() => import("@/components/engines/colour-picker"), { ssr: false, loading: Loading }),
  "colour-harmony": dynamic(() => import("@/components/engines/colour-harmony"), { ssr: false, loading: Loading }),
  "colour-blind": dynamic(() => import("@/components/engines/colour-blind"), { ssr: false, loading: Loading }),
  "colour-name": dynamic(() => import("@/components/engines/colour-name"), { ssr: false, loading: Loading }),
  "colour-export": dynamic(() => import("@/components/engines/colour-export"), { ssr: false, loading: Loading }),
  "image-colours": dynamic(() => import("@/components/engines/image-colours"), { ssr: false, loading: Loading }),
  "image-process": dynamic(() => import("@/components/engines/image-process"), { ssr: false, loading: Loading }),
  "image-crop": dynamic(() => import("@/components/engines/image-crop"), { ssr: false, loading: Loading }),
  "image-to-pdf": dynamic(() => import("@/components/engines/image-to-pdf"), { ssr: false, loading: Loading }),
  "image-metadata": dynamic(() => import("@/components/engines/image-metadata"), { ssr: false, loading: Loading }),
  "image-inspect": dynamic(() => import("@/components/engines/image-inspect"), { ssr: false, loading: Loading }),
  "image-compare": dynamic(() => import("@/components/engines/image-compare"), { ssr: false, loading: Loading }),
  "image-picker": dynamic(() => import("@/components/engines/image-picker"), { ssr: false, loading: Loading }),
  "image-base64": dynamic(() => import("@/components/engines/image-base64"), { ssr: false, loading: Loading }),
  "base64-image": dynamic(() => import("@/components/engines/base64-image"), { ssr: false, loading: Loading }),
  "image-split": dynamic(() => import("@/components/engines/image-split"), { ssr: false, loading: Loading }),
  "contact-sheet": dynamic(() => import("@/components/engines/contact-sheet"), { ssr: false, loading: Loading }),
  "favicon": dynamic(() => import("@/components/engines/favicon"), { ssr: false, loading: Loading }),
  "svg-to-png": dynamic(() => import("@/components/engines/svg-to-png"), { ssr: false, loading: Loading }),
  "heic-convert": dynamic(() => import("@/components/engines/heic-convert"), { ssr: false, loading: Loading }),
  "pdf-merge": dynamic(() => import("@/components/engines/pdf-merge"), { ssr: false, loading: Loading }),
  "pdf-pages": dynamic(() => import("@/components/engines/pdf-pages"), { ssr: false, loading: Loading }),
  "pdf-split": dynamic(() => import("@/components/engines/pdf-split"), { ssr: false, loading: Loading }),
  "pdf-compress": dynamic(() => import("@/components/engines/pdf-compress"), { ssr: false, loading: Loading }),
  "pdf-to-image": dynamic(() => import("@/components/engines/pdf-to-image"), { ssr: false, loading: Loading }),
  "pdf-stamp": dynamic(() => import("@/components/engines/pdf-stamp"), { ssr: false, loading: Loading }),
  "pdf-protect": dynamic(() => import("@/components/engines/pdf-protect"), { ssr: false, loading: Loading }),
  "pdf-unlock": dynamic(() => import("@/components/engines/pdf-unlock"), { ssr: false, loading: Loading }),
  "pdf-metadata": dynamic(() => import("@/components/engines/pdf-metadata"), { ssr: false, loading: Loading }),
  "pdf-page-size": dynamic(() => import("@/components/engines/pdf-page-size"), { ssr: false, loading: Loading }),
  "pdf-viewer": dynamic(() => import("@/components/engines/pdf-viewer"), { ssr: false, loading: Loading }),
  "pdf-editor": dynamic(() => import("@/components/engines/pdf-editor"), { ssr: false, loading: Loading }),
  "pdf-forms": dynamic(() => import("@/components/engines/pdf-forms"), { ssr: false, loading: Loading }),
  "pdf-text": dynamic(() => import("@/components/engines/pdf-text"), { ssr: false, loading: Loading }),
  "pdf-compare": dynamic(() => import("@/components/engines/pdf-compare"), { ssr: false, loading: Loading }),
  "pdf-flatten": dynamic(() => import("@/components/engines/pdf-flatten"), { ssr: false, loading: Loading }),
  "pdf-crop": dynamic(() => import("@/components/engines/pdf-crop"), { ssr: false, loading: Loading }),
  "pdf-repair": dynamic(() => import("@/components/engines/pdf-repair"), { ssr: false, loading: Loading }),
  "pdf-analyse": dynamic(() => import("@/components/engines/pdf-analyse"), { ssr: false, loading: Loading }),
  "audio-convert": dynamic(() => import("@/components/engines/audio-convert"), { ssr: false, loading: Loading }),
  "audio-edit": dynamic(() => import("@/components/engines/audio-edit"), { ssr: false, loading: Loading }),
  "audio-merge": dynamic(() => import("@/components/engines/audio-merge"), { ssr: false, loading: Loading }),
  "audio-inspect": dynamic(() => import("@/components/engines/audio-inspect"), { ssr: false, loading: Loading }),
  "audio-waveform": dynamic(() => import("@/components/engines/audio-waveform"), { ssr: false, loading: Loading }),
  "audio-silence": dynamic(() => import("@/components/engines/audio-silence"), { ssr: false, loading: Loading }),
  "audio-player": dynamic(() => import("@/components/engines/audio-player"), { ssr: false, loading: Loading }),
  "audio-recorder": dynamic(() => import("@/components/engines/audio-recorder"), { ssr: false, loading: Loading }),
  "mic-test": dynamic(() => import("@/components/engines/mic-test"), { ssr: false, loading: Loading }),
  "zip-create": dynamic(() => import("@/components/engines/zip-create"), { ssr: false, loading: Loading }),
  "archive-extract": dynamic(() => import("@/components/engines/archive-extract"), { ssr: false, loading: Loading }),
  "archive-inspect": dynamic(() => import("@/components/engines/archive-inspect"), { ssr: false, loading: Loading }),
  "csv-tool": dynamic(() => import("@/components/engines/csv-tool"), { ssr: false, loading: Loading }),
  "spreadsheet": dynamic(() => import("@/components/engines/spreadsheet"), { ssr: false, loading: Loading }),
  "json-compare": dynamic(() => import("@/components/engines/json-compare"), { ssr: false, loading: Loading }),
  "json-schema": dynamic(() => import("@/components/engines/json-schema"), { ssr: false, loading: Loading }),
  "table-pdf": dynamic(() => import("@/components/engines/table-pdf"), { ssr: false, loading: Loading }),
  "file-hash": dynamic(() => import("@/components/engines/file-hash"), { ssr: false, loading: Loading }),
  "file-inspect": dynamic(() => import("@/components/engines/file-inspect"), { ssr: false, loading: Loading }),
  "hex-viewer": dynamic(() => import("@/components/engines/hex-viewer"), { ssr: false, loading: Loading }),
  "duplicate-files": dynamic(() => import("@/components/engines/duplicate-files"), { ssr: false, loading: Loading }),
  "batch-rename": dynamic(() => import("@/components/engines/batch-rename"), { ssr: false, loading: Loading }),
  "file-preview": dynamic(() => import("@/components/engines/file-preview"), { ssr: false, loading: Loading }),
  "password-strength": dynamic(() => import("@/components/engines/password-strength"), { ssr: false, loading: Loading }),
  "notepad": dynamic(() => import("@/components/engines/notepad"), { ssr: false, loading: Loading }),
  "todo": dynamic(() => import("@/components/engines/todo"), { ssr: false, loading: Loading }),
  "clipboard": dynamic(() => import("@/components/engines/clipboard"), { ssr: false, loading: Loading }),
  "snippets": dynamic(() => import("@/components/engines/snippets"), { ssr: false, loading: Loading }),
  "pomodoro": dynamic(() => import("@/components/engines/pomodoro"), { ssr: false, loading: Loading }),
  "habits": dynamic(() => import("@/components/engines/habits"), { ssr: false, loading: Loading }),
  "planner": dynamic(() => import("@/components/engines/planner"), { ssr: false, loading: Loading }),
  "cipher": dynamic(() => import("@/components/engines/cipher"), { ssr: false, loading: Loading }),
  "text-crypto": dynamic(() => import("@/components/engines/text-crypto"), { ssr: false, loading: Loading }),
  "typing": dynamic(() => import("@/components/engines/typing"), { ssr: false, loading: Loading }),
  "random-name": dynamic(() => import("@/components/engines/random-name"), { ssr: false, loading: Loading }),
  "office-extract": dynamic(() => import("@/components/engines/office-extract"), { ssr: false, loading: Loading }),
  "epub-reader": dynamic(() => import("@/components/engines/epub-reader"), { ssr: false, loading: Loading }),
  "doc-to-pdf": dynamic(() => import("@/components/engines/doc-to-pdf"), { ssr: false, loading: Loading }),
  "speech-synthesis": dynamic(() => import("@/components/engines/speech-synthesis"), { ssr: false, loading: Loading }),
  "speech-recognition": dynamic(() => import("@/components/engines/speech-recognition"), { ssr: false, loading: Loading }),
  "unsupported": dynamic(() => import("@/components/engines/unsupported"), { ssr: false, loading: Loading }),
};

class EngineBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return (
        <Alert tone="danger" title="This tool hit an unexpected error">
          {this.state.error.message || "Unknown error"}. Reload the page to try again. Nothing was uploaded.
        </Alert>
      );
    return this.props.children;
  }
}

export function ToolRunner({ tool }: { tool: ToolDef }) {
  const Engine = ENGINES[tool.engine];
  return (
    <EngineBoundary>
      <Engine tool={tool} />
    </EngineBoundary>
  );
}
