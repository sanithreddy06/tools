"use client";
import * as React from "react";
import { Upload } from "lucide-react";
import { Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { parseJson } from "@/lib/processors/data/structured";
import { errorMessage } from "@/hooks/use-job";

/** Text area that accepts JSON by typing, pasting or opening a file. Returns the parsed value. */
export function useJsonText(initial = "") {
  const [text, setText] = React.useState(initial);
  let value: unknown = undefined, error = "";
  if (text.trim()) { try { value = parseJson(text); } catch (e) { error = errorMessage(e); } }
  return { text, setText, value, error, ok: !!text.trim() && !error };
}

export function JsonBox({ label, state, rows = 14, placeholder }: { label: string; state: ReturnType<typeof useJsonText>; rows?: number; placeholder?: string }) {
  const id = React.useId();
  const fileRef = React.useRef<HTMLInputElement>(null);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium">{label}</label>
        <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}><Upload /> Open file</Button>
        <input ref={fileRef} type="file" accept=".json,application/json,text/plain" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) state.setText(await f.text()); e.target.value = ""; }} />
      </div>
      <Textarea id={id} rows={rows} value={state.text} onChange={(e) => state.setText(e.target.value)} spellCheck={false} placeholder={placeholder} className="font-mono text-xs" />
      {state.error && <p className="text-xs text-danger">{state.error}</p>}
    </div>
  );
}
