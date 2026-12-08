"use client";
import * as React from "react";
import { Lock, LockOpen } from "lucide-react";
import { decryptText, encryptText } from "@/lib/processors/crypto/aes";
import { TextInputPane, TextOutputPane } from "@/components/tools/text-pane";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/field";
import { JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import type { EngineProps } from "./types";

export default function TextCryptoEngine(_: EngineProps) {
  const [mode, setMode] = React.useState<"encrypt" | "decrypt">("encrypt");
  const [input, setInput] = React.useState("");
  const [pass, setPass] = React.useState("");
  const [pass2, setPass2] = React.useState("");
  const job = useJob<string>();
  const out = job.state.status === "done" ? job.state.result : "";
  const mismatch = mode === "encrypt" && pass2 && pass !== pass2;
  const go = () => job.run(async () => (mode === "encrypt" ? encryptText(input, pass) : decryptText(input, pass)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface px-4 py-3">
        <Segmented value={mode} onChange={(m) => { setMode(m); job.reset(); }} label="Mode" options={[{ value: "encrypt", label: "Encrypt" }, { value: "decrypt", label: "Decrypt" }]} />
        <Field label="Passphrase" className="min-w-56 flex-1"><Input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" /></Field>
        {mode === "encrypt" && <Field label="Confirm passphrase" className="min-w-56 flex-1"><Input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" aria-invalid={!!mismatch} /></Field>}
        <Button variant="primary" onClick={go} disabled={!input || !pass || !!mismatch || (mode === "encrypt" && !pass2) || job.running}>
          {mode === "encrypt" ? <Lock /> : <LockOpen />} {mode === "encrypt" ? "Encrypt" : "Decrypt"}
        </Button>
      </div>
      {mismatch && <p className="text-sm text-danger">Passphrases don&apos;t match.</p>}
      <JobStatus state={job.state} />
      <div className="grid gap-4 xl:grid-cols-2">
        <TextInputPane label={mode === "encrypt" ? "Plain text" : "Encrypted text (Base64)"} value={input} onChange={setInput} mono={mode === "decrypt"} />
        <TextOutputPane label={mode === "encrypt" ? "Encrypted (Base64)" : "Decrypted text"} value={out} filename={mode === "encrypt" ? "encrypted.txt" : "decrypted.txt"} mono={mode === "encrypt"} />
      </div>
      <p className="text-xs text-fg-muted">AES-256-GCM with a key derived by PBKDF2-SHA-256 (600,000 iterations), a random 16-byte salt and 12-byte IV per message. The output is self-contained; you only need the passphrase to decrypt it here. Forgotten passphrases cannot be recovered.</p>
    </div>
  );
}
