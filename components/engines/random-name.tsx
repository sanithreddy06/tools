"use client";
import * as React from "react";
import { Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { randomName, type Gender, type NameRegion } from "@/lib/processors/productivity/names";
import { randomInt } from "@/lib/processors/crypto/random";
import type { EngineProps } from "./types";

export default function RandomNameEngine(_: EngineProps) {
  const [region, setRegion] = React.useState<NameRegion | "mixed">("indian");
  const [gender, setGender] = React.useState<Gender>("any");
  const [count, setCount] = React.useState("10");
  const [lastName, setLastName] = React.useState(true);
  const [email, setEmail] = React.useState(false);
  const [list, setList] = React.useState<string[]>([]);
  const gen = React.useCallback(() => {
    const n = Math.max(1, Math.min(1000, Math.floor(Number(count)) || 1));
    setList(Array.from({ length: n }, () => {
      const p = randomName(region, gender, randomInt);
      const full = lastName ? `${p.first} ${p.last}` : p.first;
      // example.com is reserved for documentation (RFC 2606), so these never reach a real inbox.
      return email ? `${full}, ${p.first.toLowerCase()}.${p.last.toLowerCase()}${randomInt(100)}@example.com` : full;
    }));
  }, [region, gender, count, lastName, email]);
  React.useEffect(() => { gen(); }, [gen]);
  const text = list.join("\n");
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Names from"><Select value={region} onChange={(e) => setRegion(e.target.value as typeof region)}><option value="indian">India</option><option value="english">United Kingdom</option><option value="international">International</option><option value="mixed">Mixed</option></Select></Field>
        <Field label="Gender"><Select value={gender} onChange={(e) => setGender(e.target.value as Gender)}><option value="any">Any</option><option value="f">Female</option><option value="m">Male</option></Select></Field>
        <Field label="How many (max 1,000)"><Input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} /></Field>
      </div>
      <div className="flex flex-wrap gap-4"><Checkbox label="Include surname" checked={lastName} onChange={setLastName} /><Checkbox label="Add a placeholder email (example.com)" checked={email} onChange={setEmail} /></div>
      <Button variant="primary" onClick={gen}><Shuffle /> Generate again</Button>
      <ol className="columns-1 gap-6 rounded-lg border border-border bg-surface p-4 text-sm sm:columns-2 lg:columns-3">{list.slice(0, 300).map((n, i) => <li key={i} className="break-inside-avoid py-0.5">{n}</li>)}</ol>
      {list.length > 300 && <p className="text-sm text-fg-muted">Showing 300 of {list.length}. Copy or download for all.</p>}
      <div className="flex gap-2"><CopyButton text={text} /><DownloadButton text={text} filename="names.txt" variant="outline" /></div>
      <p className="text-xs text-fg-muted">Names are randomly combined from common first names and surnames, so any match with a real person is coincidence.</p>
    </div>
  );
}
