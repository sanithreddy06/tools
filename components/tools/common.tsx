"use client";
import * as React from "react";
import { Check, Copy, Download, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Progress, Spinner } from "@/components/ui/feedback";
import { downloadBlob, downloadText } from "@/lib/files/download";
import { formatBytes, percentChange } from "@/lib/files/format";
import type { JobState } from "@/hooks/use-job";
import { cn } from "@/lib/utils/cn";

export function CopyButton({
  text,
  label = "Copy",
  size = "sm",
  variant = "outline",
  className,
}: {
  text: string | (() => string);
  label?: string;
  size?: "sm" | "md" | "icon-sm";
  variant?: "outline" | "ghost" | "secondary";
  className?: string;
}) {
  const [done, setDone] = React.useState(false);
  const copy = async () => {
    const value = typeof text === "function" ? text() : text;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback for browsers without async clipboard permission.
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1400);
  };
  return (
    <Button size={size} variant={variant} onClick={copy} className={className} aria-label={size === "icon-sm" ? label : undefined}>
      {done ? <Check /> : <Copy />}
      {size !== "icon-sm" && (done ? "Copied" : label)}
    </Button>
  );
}

export function DownloadButton({
  blob,
  text,
  filename,
  mime,
  label = "Download",
  variant = "primary",
  size = "md",
  className,
  disabled,
}: {
  blob?: Blob | null;
  text?: string;
  filename: string;
  mime?: string;
  label?: string;
  variant?: "primary" | "outline" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || (!blob && text == null)}
      onClick={() => {
        if (blob) downloadBlob(blob, filename);
        else if (text != null) downloadText(text, filename, mime);
      }}
    >
      <Download /> {label}
    </Button>
  );
}

/** Progress, error and cancellation feedback for a job started with useJob. */
export function JobStatus<T>({ state, onCancel, className }: { state: JobState<T>; onCancel?: () => void; className?: string }) {
  if (state.status === "running")
    return (
      <div className={cn("flex items-center gap-3 rounded-lg border border-border bg-surface-2 px-3.5 py-3", className)} aria-live="polite">
        <Spinner className="text-accent" />
        <Progress value={state.progress} label={state.message ?? "Processing locally…"} className="flex-1" />
        {onCancel && (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            <Square /> Cancel
          </Button>
        )}
      </div>
    );
  if (state.status === "error")
    return (
      <Alert tone="danger" title="That didn't work" className={className}>
        {state.error}
      </Alert>
    );
  if (state.status === "cancelled")
    return (
      <Alert tone="info" title="Cancelled" className={className}>
        Nothing was saved. You can change the options and try again.
      </Alert>
    );
  return null;
}

/** Standard footer row for a tool: primary action, extra actions, reset. */
export function ActionBar({
  children,
  onReset,
  className,
}: {
  children?: React.ReactNode;
  onReset?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
      {onReset && (
        <Button variant="ghost" onClick={onReset} className="ml-auto">
          <RotateCcw /> Reset
        </Button>
      )}
    </div>
  );
}

/** Shows an output file with size comparison and a download button. */
export function ResultCard({
  name,
  blob,
  originalSize,
  preview,
  extra,
}: {
  name: string;
  blob: Blob;
  originalSize?: number;
  preview?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  const change = originalSize ? percentChange(originalSize, blob.size) : null;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center">
      {preview}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={name}>{name}</p>
        <p className="text-xs text-fg-muted">
          {formatBytes(blob.size)}
          {originalSize != null && change != null && (
            <>
              {" "}· was {formatBytes(originalSize)}{" "}
              <span className={change < 0 ? "text-success" : change > 0 ? "text-warning" : ""}>
                ({change > 0 ? "+" : ""}
                {change.toFixed(1)}%)
              </span>
            </>
          )}
        </p>
        {extra}
      </div>
      <DownloadButton blob={blob} filename={name} size="sm" />
    </div>
  );
}

export function Section({ title, children, className, actions }: { title?: React.ReactNode; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <div className={cn("space-y-3", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h3 className="text-[13px] font-semibold uppercase tracking-wide text-fg-muted">{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

export function OptionsGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>{children}</div>;
}

export function EmptyHint({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-fg-muted">{children}</p>;
}
