"use client";
import * as React from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/files/download";

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);

/** Backup/restore for tools that keep data in localStorage. Validates shape before importing. */
export function LocalBackup<T>({ data, onImport, name, validate }: { data: T; onImport: (d: T) => void; name: string; validate: (d: unknown) => d is T }) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [msg, setMsg] = React.useState("");
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
      <span>Saved only in this browser.</span>
      <Button size="sm" variant="ghost" onClick={() => downloadText(JSON.stringify({ app: "saisanith-tools", kind: name, version: 1, data }, null, 2), `${name}-backup.json`, "application/json")}><Download /> Back up</Button>
      <Button size="sm" variant="ghost" onClick={() => ref.current?.click()}><Upload /> Restore</Button>
      <input ref={ref} type="file" accept=".json,application/json" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        try {
          if (f.size > 20 * 1024 * 1024) throw new Error("Backup file is too large.");
          const j = JSON.parse(await f.text());
          const d = j?.kind === name ? j.data : j;
          if (!validate(d)) throw new Error("This isn't a backup for this tool.");
          onImport(d); setMsg("Restored.");
        } catch (err) { setMsg((err as Error).message); }
      }} />
      {msg && <span role="status">{msg}</span>}
    </div>
  );
}

export const isArrayOf = (d: unknown, keys: string[]): boolean => Array.isArray(d) && d.every((x) => x && typeof x === "object" && keys.every((k) => k in x));
