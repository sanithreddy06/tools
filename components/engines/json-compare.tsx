"use client";
import * as React from "react";
import { ArrowLeftRight } from "lucide-react";
import { JsonBox, useJsonText } from "@/components/data/json-input";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Alert, Badge } from "@/components/ui/feedback";
import { Stat } from "@/components/ui/panel";
import { CopyButton } from "@/components/tools/common";
import { diffJson, type DiffKind } from "@/lib/processors/data/json-diff";
import { errorMessage } from "@/hooks/use-job";
import type { EngineProps } from "./types";

const show = (v: unknown) => { const s = JSON.stringify(v); return s === undefined ? "undefined" : s.length > 160 ? `${s.slice(0, 157)}…` : s; };
const TONE: Record<DiffKind, "success" | "danger" | "warning" | "accent"> = { added: "success", removed: "danger", changed: "warning", type: "accent" };

export default function JsonCompareEngine(_: EngineProps) {
  const a = useJsonText(), b = useJsonText();
  const [ignoreOrder, setIgnoreOrder] = React.useState(false);
  const [ignoreCase, setIgnoreCase] = React.useState(false);
  const [tol, setTol] = React.useState("");
  const [ignoreKeys, setIgnoreKeys] = React.useState("");
  let changes: ReturnType<typeof diffJson> | null = null, err = "";
  if (a.ok && b.ok) {
    try { changes = diffJson(a.value, b.value, { ignoreOrder, ignoreCase, numericTolerance: Number(tol) || 0, ignoreKeys: ignoreKeys.split(",").map((s) => s.trim()).filter(Boolean) }); }
    catch (e) { err = errorMessage(e); }
  }
  const count = (k: DiffKind) => changes?.filter((c) => c.kind === k).length ?? 0;
  const report = changes?.map((c) => `${c.kind.toUpperCase()} ${c.path}${c.kind !== "added" ? ` ${show(c.before)}` : ""}${c.kind !== "removed" ? ` → ${show(c.after)}` : ""}`).join("\n") ?? "";
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <JsonBox label="Original JSON" state={a} placeholder='{"name":"Asha","tags":["a"]}' />
        <JsonBox label="Changed JSON" state={b} placeholder='{"name":"Asha R","tags":["a","b"]}' />
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Button variant="ghost" size="sm" onClick={() => { const t = a.text; a.setText(b.text); b.setText(t); }}><ArrowLeftRight /> Swap</Button>
        <Checkbox label="Ignore array order" checked={ignoreOrder} onChange={setIgnoreOrder} />
        <Checkbox label="Ignore string case" checked={ignoreCase} onChange={setIgnoreCase} />
        <Field label="Number tolerance"><Input className="w-28" inputMode="decimal" value={tol} onChange={(e) => setTol(e.target.value)} placeholder="0" /></Field>
        <Field label="Ignore keys (comma-separated)"><Input className="w-56" value={ignoreKeys} onChange={(e) => setIgnoreKeys(e.target.value)} placeholder="updatedAt, id" /></Field>
      </div>
      {err && <Alert tone="danger">{err}</Alert>}
      {changes && (changes.length === 0 ? <Alert tone="success">The two documents are equivalent with these options.</Alert> : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Added" value={count("added")} /><Stat label="Removed" value={count("removed")} /><Stat label="Changed" value={count("changed")} /><Stat label="Type changed" value={count("type")} />
          </div>
          <div className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-surface">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-fg-muted"><tr><th className="p-2">Change</th><th className="p-2">Path</th><th className="p-2">Before</th><th className="p-2">After</th></tr></thead>
              <tbody>{changes.slice(0, 3000).map((c, i) => (
                <tr key={i} className="border-t border-border align-top">
                  <td className="p-2"><Badge tone={TONE[c.kind]}>{c.kind}</Badge></td>
                  <td className="break-all p-2 font-mono text-xs">{c.path}</td>
                  <td className="break-all p-2 font-mono text-xs text-fg-muted">{c.kind === "added" ? "" : show(c.before)}</td>
                  <td className="break-all p-2 font-mono text-xs">{c.kind === "removed" ? "" : show(c.after)}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
          <CopyButton text={report} label="Copy report" />
        </div>
      ))}
    </div>
  );
}
