"use client";
import type { Opt, OptValues } from "@/lib/processors/text/transforms";
import { Checkbox, Field, Input, NumberInput, Select } from "@/components/ui/field";

export function OptionsForm({ options, values, onChange }: { options: Opt[]; values: OptValues; onChange: (v: OptValues) => void }) {
  if (!options.length) return null;
  const set = (k: string, v: string | number | boolean) => onChange({ ...values, [k]: v });
  return (
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border border-border bg-surface px-4 py-3">
      {options.map((o) => {
        if (o.type === "checkbox") return <Checkbox key={o.key} label={o.label} checked={!!values[o.key]} onChange={(v) => set(o.key, v)} className="h-9" />;
        if (o.type === "select")
          return (
            <Field key={o.key} label={o.label} className="min-w-40">
              <Select value={String(values[o.key])} onChange={(e) => set(o.key, e.target.value)}>
                {o.options.map((x) => (
                  <option key={x.value} value={x.value}>{x.label}</option>
                ))}
              </Select>
            </Field>
          );
        if (o.type === "number")
          return (
            <Field key={o.key} label={o.label} className="w-40">
              <NumberInput value={Number(values[o.key])} min={o.min} max={o.max} onChange={(v) => set(o.key, v === "" ? 0 : v)} />
            </Field>
          );
        return (
          <Field key={o.key} label={o.label} className="w-48">
            <Input value={String(values[o.key])} placeholder={o.placeholder} onChange={(e) => set(o.key, e.target.value)} />
          </Field>
        );
      })}
    </div>
  );
}
