"use client";
import * as React from "react";
import { Validator, type SchemaDraft } from "@cfworker/json-schema";
import { JsonBox, useJsonText } from "@/components/data/json-input";
import { Field, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/hooks/use-job";
import type { EngineProps } from "./types";

const SAMPLE_SCHEMA = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["name", "email"],
  "properties": {
    "name": { "type": "string", "minLength": 1 },
    "email": { "type": "string", "format": "email" },
    "age": { "type": "integer", "minimum": 0 }
  },
  "additionalProperties": false
}`;
const SAMPLE_DATA = `{ "name": "Asha", "email": "not-an-email", "age": -1, "extra": true }`;

function draftFrom(schema: unknown): SchemaDraft {
  const s = schema && typeof schema === "object" ? String((schema as Record<string, unknown>).$schema ?? "") : "";
  if (s.includes("draft-04")) return "4";
  if (s.includes("draft-06") || s.includes("draft-07")) return "7";
  if (s.includes("2019-09")) return "2019-09";
  return "2020-12";
}

export default function JsonSchemaEngine(_: EngineProps) {
  const schema = useJsonText(), data = useJsonText();
  const [draft, setDraft] = React.useState<"auto" | SchemaDraft>("auto");
  let result: { valid: boolean; errors: { path: string; msg: string; keyword: string; at: string }[] } | null = null, err = "";
  if (schema.ok && data.ok) {
    try {
      if (typeof schema.value !== "object" && typeof schema.value !== "boolean") throw new Error("A schema must be an object or boolean.");
      const v = new Validator(schema.value as object, draft === "auto" ? draftFrom(schema.value) : draft, false);
      const r = v.validate(data.value);
      // Keep the most specific messages; drop the generic "properties/items failed" wrappers.
      const hasAdditional = r.errors.some((e) => e.keyword === "additionalProperties");
      const errors = r.errors.filter((e) => !(hasAdditional && e.keyword === "false")).filter((e) => !/^(properties|items|allOf|\$ref|prefixItems)$/.test(e.keyword) || r.errors.every((o) => o === e || !o.instanceLocation.startsWith(e.instanceLocation + "/")))
        .map((e) => ({ path: e.instanceLocation.replace(/^#/, "$").replace(/\//g, ".") || "$", msg: e.error, keyword: e.keyword, at: e.keywordLocation }));
      result = { valid: r.valid, errors };
    } catch (e) { err = errorMessage(e); }
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <JsonBox label="JSON Schema" state={schema} />
        <JsonBox label="JSON data" state={data} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Draft"><Select value={draft} onChange={(e) => setDraft(e.target.value as typeof draft)}><option value="auto">Detect from $schema</option><option value="2020-12">2020-12</option><option value="2019-09">2019-09</option><option value="7">Draft 7 (and 6)</option><option value="4">Draft 4</option></Select></Field>
        <Button variant="ghost" onClick={() => { schema.setText(SAMPLE_SCHEMA); data.setText(SAMPLE_DATA); }}>Load example</Button>
      </div>
      <p className="text-xs text-fg-muted">Remote $ref URLs are not fetched; only references inside this schema resolve. Formats such as email and date are checked.</p>
      {err && <Alert tone="danger">{err}</Alert>}
      {result && (result.valid ? <Alert tone="success">Valid. The data matches the schema.</Alert> : (
        <div className="space-y-2">
          <Alert tone="danger">Invalid: {result.errors.length} problem{result.errors.length === 1 ? "" : "s"}.</Alert>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface text-sm">
            {result.errors.slice(0, 500).map((e, i) => <li key={i} className="p-3"><code className="font-mono text-xs text-accent">{e.path}</code> <span>{e.msg}</span><div className="mt-0.5 font-mono text-[11px] text-fg-subtle">{e.at}</div></li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}
