"use client";
import * as React from "react";
import { FileIcon, FolderOpen, Trash2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatBytes } from "@/lib/files/format";
import { validateFiles, type FileKind } from "@/lib/validators/files";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";

export interface FileDropProps {
  files: File[];
  onChange: (files: File[]) => void;
  /** Kinds accepted (validated by file signature, not extension). */
  kinds: FileKind[];
  /** Value for the <input accept> attribute. */
  accept?: string;
  multiple?: boolean;
  /** Allow choosing a whole folder (keeps relative paths in file.webkitRelativePath). */
  directory?: boolean;
  /** Short label of what's accepted, e.g. "PDF files". */
  label?: string;
  /** Show a performance notice above this total size (bytes). */
  warnAbove?: number;
  compact?: boolean;
  className?: string;
  /** Hide the list (the tool renders its own). */
  hideList?: boolean;
}

/**
 * Shared upload control: drag-and-drop, browse, signature-based validation,
 * file list with remove/clear, and memory warnings. Files never leave the
 * browser — this component only hands File objects to the tool.
 */
export function FileDrop({
  files, onChange, kinds, accept, multiple = false, directory = false, label, warnAbove = 250 * 1024 * 1024,
  compact = false, className, hideList = false,
}: FileDropProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const dirRef = React.useRef<HTMLInputElement>(null);
  const [drag, setDrag] = React.useState(false);
  const [errors, setErrors] = React.useState<string[]>([]);
  const [checking, setChecking] = React.useState(false);
  const inputId = React.useId();

  const add = async (list: FileList | File[] | null) => {
    if (!list || list.length === 0) return;
    setChecking(true);
    const incoming = Array.from(list);
    const results = await validateFiles(incoming, kinds);
    setChecking(false);
    const ok = results.filter((r) => !r.error).map((r) => r.file);
    setErrors(results.filter((r) => r.error).map((r) => `${r.file.name}: ${r.error}`));
    if (!ok.length) return;
    onChange(multiple ? [...files, ...ok] : [ok[0]]);
  };

  const total = files.reduce((s, f) => s + f.size, 0);

  return (
    <div className={cn("space-y-3", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void add(e.dataTransfer.files);
        }}
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center transition-colors",
          compact ? "px-4 py-5" : "px-6 py-10",
          drag ? "border-accent bg-accent-soft" : "border-border-strong bg-surface-2 hover:bg-surface-3/60",
        )}
      >
        {!compact && (
          <span className="flex size-10 items-center justify-center rounded-full border border-border bg-surface text-fg-muted">
            <Upload className="size-4.5" aria-hidden />
          </span>
        )}
        <div className="space-y-1">
          <p className="text-sm font-medium text-fg">
            {drag ? "Drop to add" : multiple ? "Drop files here" : "Drop a file here"}
            <span className="font-normal text-fg-muted"> or</span>
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              <FileIcon /> Choose {multiple ? "files" : "file"}
            </Button>
            {directory && (
              <Button variant="outline" size="sm" onClick={() => dirRef.current?.click()}>
                <FolderOpen /> Choose folder
              </Button>
            )}
          </div>
          {label ? <p className="pt-1 text-xs text-fg-muted">{label}</p> : null}
        </div>
        <label htmlFor={inputId} className="sr-only">
          Choose {multiple ? "files" : "a file"}
        </label>
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = "";
          }}
        />
        {directory && (
          <input
            ref={dirRef}
            type="file"
            className="sr-only"
            aria-label="Choose folder"
            // @ts-expect-error non-standard but widely supported attribute
            webkitdirectory=""
            multiple
            onChange={(e) => {
              void add(e.target.files);
              e.target.value = "";
            }}
          />
        )}
        {checking && <p className="text-xs text-fg-muted">Checking file contents…</p>}
      </div>

      {errors.length > 0 && (
        <Alert tone="danger" title={errors.length === 1 ? "File not accepted" : `${errors.length} files not accepted`}>
          <ul className="list-disc space-y-0.5 pl-4">
            {errors.slice(0, 6).map((e, i) => (
              <li key={i} className="break-words">{e}</li>
            ))}
            {errors.length > 6 && <li>…and {errors.length - 6} more</li>}
          </ul>
        </Alert>
      )}

      {total > warnAbove && (
        <Alert tone="warning" title="Large input">
          {formatBytes(total)} will be processed in your browser&apos;s memory. This depends on your device: close other tabs if
          things slow down, and expect phones to struggle with very large files.
        </Alert>
      )}

      {!hideList && files.length > 0 && (
        <FileList files={files} onRemove={(i) => onChange(files.filter((_, j) => j !== i))} onClear={() => onChange([])} />
      )}
    </div>
  );
}

export function FileList({
  files,
  onRemove,
  onClear,
  extra,
}: {
  files: File[];
  onRemove?: (index: number) => void;
  onClear?: () => void;
  extra?: (file: File, index: number) => React.ReactNode;
}) {
  const total = files.reduce((s, f) => s + f.size, 0);
  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs text-fg-muted">
        <span>
          {files.length} {files.length === 1 ? "file" : "files"} · {formatBytes(total)}
        </span>
        {onClear && files.length > 1 && (
          <Button variant="ghost" size="sm" onClick={onClear} className="h-7">
            <Trash2 /> Clear all
          </Button>
        )}
      </div>
      <ul className="max-h-72 divide-y divide-border overflow-auto">
        {files.map((f, i) => (
          <li key={`${f.name}-${i}-${f.size}`} className="flex items-center gap-3 px-3 py-2 text-sm">
            <FileIcon className="size-4 shrink-0 text-fg-subtle" aria-hidden />
            <span className="min-w-0 flex-1 truncate" title={f.webkitRelativePath || f.name}>
              {f.webkitRelativePath || f.name}
            </span>
            {extra?.(f, i)}
            <span className="shrink-0 font-mono text-xs tabular-nums text-fg-muted">{formatBytes(f.size)}</span>
            {onRemove && (
              <Button variant="ghost" size="icon-sm" onClick={() => onRemove(i)} aria-label={`Remove ${f.name}`}>
                <X />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
