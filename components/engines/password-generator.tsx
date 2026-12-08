"use client";
import * as React from "react";
import { RefreshCw } from "lucide-react";
import { generatePassphrase, generatePassword, passphraseEntropy, passwordEntropy, type PasswordOptions } from "@/lib/processors/crypto/password";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, NumberInput, Segmented, Select, Slider } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import { useLocalStore } from "@/hooks/use-local-store";
import type { EngineProps } from "./types";

function strengthLabel(bits: number) {
  if (bits < 40) return ["Weak", "bg-danger"];
  if (bits < 60) return ["Fair", "bg-warning"];
  if (bits < 80) return ["Strong", "bg-success"];
  return ["Very strong", "bg-success"];
}

export default function PasswordGeneratorEngine(_: EngineProps) {
  const [mode, setMode] = useLocalStore<"password" | "passphrase">("pw:mode", "password");
  const [o, setO] = useLocalStore<PasswordOptions>("pw:opts", { length: 20, lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false });
  const [words, setWords] = useLocalStore<number>("pw:words", 5);
  const [sep, setSep] = useLocalStore<string>("pw:sep", "-");
  const [cap, setCap] = useLocalStore<boolean>("pw:cap", true);
  const [num, setNum] = useLocalStore<boolean>("pw:num", true);
  const [count, setCount] = React.useState<number | "">(5);
  // Bumping the nonce generates a fresh batch; options changes also regenerate.
  const [nonce, setNonce] = React.useState(0);
  const gen = () => setNonce((n) => n + 1);
  const { list, error } = React.useMemo(() => {
    void nonce; // a new nonce means a new random batch
    try {
      const n = Math.min(100, Math.max(1, Number(count) || 1));
      return { list: Array.from({ length: n }, () => (mode === "password" ? generatePassword(o) : generatePassphrase(words, sep, cap, num))), error: null as string | null };
    } catch (e) {
      return { list: [] as string[], error: (e as Error).message };
    }
  }, [mode, o, words, sep, cap, num, count, nonce]);

  const bits = mode === "password" ? passwordEntropy(o) : passphraseEntropy(words, num);
  const [label, color] = strengthLabel(bits);

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
        <Segmented value={mode} onChange={setMode} label="Type" options={[{ value: "password", label: "Password" }, { value: "passphrase", label: "Passphrase" }]} />
        {mode === "password" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Slider label="Length" value={o.length} min={4} max={128} onChange={(v) => setO({ ...o, length: v })} />
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Checkbox label="a–z" checked={o.lower} onChange={(v) => setO({ ...o, lower: v })} />
              <Checkbox label="A–Z" checked={o.upper} onChange={(v) => setO({ ...o, upper: v })} />
              <Checkbox label="0–9" checked={o.digits} onChange={(v) => setO({ ...o, digits: v })} />
              <Checkbox label="!@#$" checked={o.symbols} onChange={(v) => setO({ ...o, symbols: v })} />
              <Checkbox label="Avoid look-alikes (Il1O0)" checked={o.excludeAmbiguous} onChange={(v) => setO({ ...o, excludeAmbiguous: v })} />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <Slider label="Words" value={words} min={3} max={12} onChange={setWords} />
            <Field label="Separator"><Select value={sep} onChange={(e) => setSep(e.target.value)}><option value="-">Hyphen</option><option value=" ">Space</option><option value=".">Dot</option><option value="_">Underscore</option><option value="">None</option></Select></Field>
            <div className="flex flex-col gap-2 pt-5"><Checkbox label="Capitalise" checked={cap} onChange={setCap} /><Checkbox label="Add a number" checked={num} onChange={setNum} /></div>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-4">
          <Field label="How many" className="w-24"><NumberInput value={count} min={1} max={100} onChange={setCount} /></Field>
          <div className="min-w-48 flex-1 space-y-1">
            <div className="flex justify-between text-xs"><span className="text-fg-muted">Strength</span><span>{label} · {Math.round(bits)} bits</span></div>
            <div className="h-1.5 rounded bg-surface-3"><div className={`h-1.5 rounded ${color}`} style={{ width: `${Math.min(100, (bits / 128) * 100)}%` }} /></div>
          </div>
          <Button variant="primary" onClick={gen}><RefreshCw /> Generate</Button>
        </div>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {list.map((p, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-2.5">
            <code className="min-w-0 flex-1 break-all font-mono text-[14px]">{p}</code>
            <CopyButton text={p} size="icon-sm" variant="ghost" />
          </li>
        ))}
      </ul>
      <p className="text-xs text-fg-muted">Generated with crypto.getRandomValues and unbiased sampling. Passphrases use the EFF large wordlist (7,776 words, ≈12.9 bits per word). Nothing is stored or sent.</p>
    </div>
  );
}
