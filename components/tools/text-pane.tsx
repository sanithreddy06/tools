"use client";
import * as React from "react";
import { ClipboardPaste, FileUp, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { CopyButton, DownloadButton } from "./common";
import { cn } from "@/lib/utils/cn";
import { formatBytes } from "@/lib/files/format";

/** Text input pane with sample, open-file, paste and clear actions. */
export function TextInputPane({
  label,
  value,
  onChange,
  sample,
  accept = ".txt,.json,.csv,.tsv,.xml,.yaml,.yml,.md,.html,.htm,.css,.js,.ts,.sql,.log,text/*",
  placeholder,
  className,
  rows,
  mono = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  sample?: string;
  accept?: string;
  placeholder?: string;
  className?: string;
  rows?: number;
  mono?: boolean;
}) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const id = React.useId();
  const [note, setNote] = React.useState<string | null>(null);
  return (
    <div className={cn("flex min-w-0 flex-col rounded-lg border border-border bg-surface", className)}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <label htmlFor={id} className="text-[13px] font-semibold">{label}</label>
        <div className="flex flex-wrap items-center gap-1">
          {sample != null && (
            <Button size="sm" variant="ghost" onClick={() => onChange(sample)}>
              <Sparkles /> Sample
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
            <FileUp /> Open
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              try {
                onChange(await navigator.clipboard.readText());
              } catch {
                setNote("Clipboard access was blocked. Use Ctrl/⌘+V in the box instead.");
              }
            }}
          >
            <ClipboardPaste /> Paste
          </Button>
          {value && (
            <Button size="icon-sm" variant="ghost" onClick={() => onChange("")} aria-label="Clear input">
              <X />
            </Button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={accept}
          className="sr-only"
          aria-label={`Open a file for ${label}`}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > 50 * 1024 * 1024) {
              setNote(`${f.name} is ${formatBytes(f.size)}. Text boxes become slow above a few MB; consider a file-based tool.`);
            } else setNote(null);
            onChange(await f.text());
          }}
        />
      </div>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? `Paste or type ${label.toLowerCase()} here`}
        rows={rows ?? 14}
        className={cn("flex-1 rounded-none rounded-b-lg border-0 focus:ring-0", !mono && "font-sans text-sm")}
      />
      {note && <p className="border-t border-border px-3 py-2 text-xs text-warning">{note}</p>}
    </div>
  );
}

export function TextOutputPane({
  label,
  value,
  filename,
  mime,
  className,
  rows,
  busy,
  error,
  mono = true,
  extra,
}: {
  label: string;
  value: string;
  filename: string;
  mime?: string;
  className?: string;
  rows?: number;
  busy?: boolean;
  error?: string | null;
  mono?: boolean;
  extra?: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <div className={cn("flex min-w-0 flex-col rounded-lg border border-border bg-surface", className)}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <label htmlFor={id} className="flex items-center gap-2 text-[13px] font-semibold">
          {label}
          {busy && <span className="text-xs font-normal text-fg-muted">working…</span>}
        </label>
        <div className="flex items-center gap-1">
          {extra}
          <CopyButton text={value} variant="ghost" />
          <DownloadButton text={value} filename={filename} mime={mime} variant="outline" size="sm" disabled={!value} />
        </div>
      </div>
      {error ? (
        <div role="alert" className="flex-1 whitespace-pre-wrap break-words px-3 py-3 font-mono text-[13px] text-danger">{error}</div>
      ) : (
        <Textarea
          id={id}
          value={value}
          readOnly
          rows={rows ?? 14}
          className={cn("flex-1 rounded-none rounded-b-lg border-0 bg-surface-2/50 focus:ring-0", !mono && "font-sans text-sm")}
        />
      )}
    </div>
  );
}

/** Debounced effect for live tools. */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
