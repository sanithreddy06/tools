"use client";
import * as React from "react";
import { Lock, Eye, EyeOff } from "lucide-react";
import { loadPdf } from "@/lib/processors/pdf/core";
import { protectPdf } from "@/lib/processors/pdf/ops";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfProtectEngine(_: EngineProps) {
  const job = useJob<Blob>();
  const { file, pdf, input, ready } = usePdfInput(job.reset);
  const [pw, setPw] = React.useState(""); const [pw2, setPw2] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [perm, setPerm] = React.useState({ printing: true, copying: false, modifying: false, annotating: false });
  const mismatch = pw2 && pw !== pw2;
  const weak = pw && pw.length < 8;
  const run = () => job.run(async () => protectPdf(await loadPdf(file!, { password: pdf.password }), pw, owner, perm));
  return (
    <div className="space-y-4">
      {input}
      {ready && (
        <div className="max-w-xl space-y-4 rounded-lg border border-border bg-surface p-4">
          {pdf.password && <Alert tone="info">This file was already protected. It will be re-encrypted with the new password.</Alert>}
          <div className="space-y-1.5"><Label htmlFor="pp1">Password to open the PDF</Label>
            <div className="flex gap-2"><Input id="pp1" type={show ? "text" : "password"} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /><Button variant="outline" size="icon" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff /> : <Eye />}</Button></div>
            {weak && <p className="text-xs text-warning">Short passwords can be guessed. Use at least 12 characters or a passphrase.</p>}</div>
          <div className="space-y-1.5"><Label htmlFor="pp2">Confirm password</Label><Input id="pp2" type={show ? "text" : "password"} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />{mismatch && <p className="text-xs text-danger">Passwords don&apos;t match.</p>}</div>
          <details className="rounded-md border border-border p-3 text-sm"><summary className="cursor-pointer font-medium">Permissions (optional)</summary>
            <div className="mt-3 space-y-2">
              <div className="space-y-1.5"><Label htmlFor="pp3">Owner password (to change permissions)</Label><Input id="pp3" type={show ? "text" : "password"} autoComplete="new-password" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Defaults to the open password" /></div>
              <Checkbox label="Allow printing" checked={perm.printing} onChange={(v) => setPerm({ ...perm, printing: v })} />
              <Checkbox label="Allow copying text" checked={perm.copying} onChange={(v) => setPerm({ ...perm, copying: v })} />
              <Checkbox label="Allow editing" checked={perm.modifying} onChange={(v) => setPerm({ ...perm, modifying: v })} />
              <Checkbox label="Allow comments and form filling" checked={perm.annotating} onChange={(v) => setPerm({ ...perm, annotating: v })} />
              <p className="text-xs text-fg-muted">Permission flags are honoured by well-behaved readers but are not strong protection. The open password is what actually encrypts the content.</p>
            </div></details>
          <Button variant="primary" onClick={run} disabled={!pw || pw !== pw2 || job.running}><Lock /> Encrypt with AES-256</Button>
          <JobStatus state={job.state} />
        </div>
      )}
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-protected.pdf`} blob={job.state.result} originalSize={file.size} />}
    </div>
  );
}
