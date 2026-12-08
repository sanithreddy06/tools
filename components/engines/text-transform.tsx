"use client";
import * as React from "react";
import { useAsync } from "@/hooks/use-async";
import { TRANSFORMS, defaultOptions, type OptValues, type TransformResult } from "@/lib/processors/text/transforms";
import { TextInputPane, TextOutputPane, useDebounced } from "@/components/tools/text-pane";
import { OptionsForm } from "@/components/tools/options-form";
import { Alert } from "@/components/ui/feedback";
import { useLocalStore } from "@/hooks/use-local-store";
import { errorMessage } from "@/hooks/use-job";
import { cfg, type EngineProps } from "./types";

export default function TextTransformEngine({ tool }: EngineProps) {
  const op = cfg(tool, "op", "");
  const t = TRANSFORMS[op];
  const [input, setInput] = React.useState("");
  const [opts, setOpts] = useLocalStore<OptValues>(`opts:${tool.id}`, t ? defaultOptions(t) : {});
  const merged = React.useMemo(() => ({ ...(t ? defaultOptions(t) : {}), ...opts }), [t, opts]);
  const debounced = useDebounced(input, t?.heavy ? 350 : 120);

  const run = useAsync(t && debounced ? async (): Promise<TransformResult> => t.run(debounced, merged) : null, [debounced, merged, t], undefined, { keepPrevious: true });
  const result = run.value ?? null, busy = run.loading;
  const error = run.error ? errorMessage(run.error) : null;

  if (!t) return <Alert tone="danger">This tool is misconfigured (unknown transform “{op}”).</Alert>;

  const base = tool.slug.replace(/-/g, "_");
  return (
    <div className="space-y-4">
      {t.options && <OptionsForm options={t.options} values={merged} onChange={setOpts} />}
      {t.validator ? (
        <div className="space-y-3">
          <TextInputPane label={t.inputLabel} value={input} onChange={setInput} sample={t.sample} rows={16} />
          {input.trim() && result && (
            <Alert tone={result.valid ? "success" : "danger"} title={result.valid ? "Valid" : "Invalid"}>
              {result.info}
            </Alert>
          )}
          {error && <Alert tone="danger">{error}</Alert>}
        </div>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <TextInputPane label={t.inputLabel} value={input} onChange={setInput} sample={t.sample} />
            <TextOutputPane
              label={t.outputLabel}
              value={result?.output ?? ""}
              filename={`${base}.${t.outputExt}`}
              mime={t.outputMime}
              busy={busy}
              error={input.trim() ? error : null}
            />
          </div>
          {result?.info && !error && <p className="text-[13px] text-fg-muted" aria-live="polite">{result.info}</p>}
        </>
      )}
    </div>
  );
}
