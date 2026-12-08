"use client";
import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { checkStrength } from "@/lib/processors/crypto/password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Stat } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import Link from "next/link";
import type { EngineProps } from "./types";

export default function PasswordStrengthEngine(_: EngineProps) {
  const [pw, setPw] = React.useState("");
  const [show, setShow] = React.useState(false);
  const r = React.useMemo(() => checkStrength(pw), [pw]);
  const colors = ["bg-danger", "bg-danger", "bg-warning", "bg-success", "bg-success"];
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-4">
        <label htmlFor="pw" className="mb-1.5 block text-[13px] font-medium">Password to check</label>
        <div className="flex gap-2">
          <Input id="pw" type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} className="h-11 font-mono text-base" />
          <Button variant="outline" size="icon" className="h-11 w-11" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff /> : <Eye />}</Button>
        </div>
        <div className="mt-3 grid grid-cols-5 gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className={cn("h-1.5 rounded", pw && i <= r.score ? colors[r.score] : "bg-surface-3")} />)}
        </div>
      </div>
      {pw && (
        <>
          <div className="grid grid-cols-3 gap-2.5" aria-live="polite">
            <Stat label="Rating" value={r.label} />
            <Stat label="Estimated entropy" value={`${Math.round(r.entropy)} bits`} />
            <Stat label="Offline crack time" value={r.crackTime} hint="at 10 billion guesses/s" />
          </div>
          {r.warnings.length > 0 && <Alert tone="warning" title="Problems found"><ul className="list-disc pl-4">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Alert>}
          {r.suggestions.length > 0 && <Alert title="Suggestions"><ul className="list-disc pl-4">{r.suggestions.map((w) => <li key={w}>{w}</li>)}</ul></Alert>}
        </>
      )}
      <p className="text-xs text-fg-muted">The check runs entirely in this page and nothing is saved. Estimates are a guide only; a unique password from the <Link className="underline" href="/tools/password-generator">password generator</Link> stored in a password manager is best.</p>
    </div>
  );
}
