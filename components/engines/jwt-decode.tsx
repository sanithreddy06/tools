"use client";
import * as React from "react";
import Link from "next/link";
import { decodeJwt } from "@/lib/processors/crypto/jwt";
import { TextInputPane } from "@/components/tools/text-pane";
import { Alert } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import { KeyValue } from "@/components/ui/panel";
import { useNow } from "@/hooks/use-now";
import type { EngineProps } from "./types";

const SAMPLE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFzaGEgUmFvIiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzY0NTQ3MjAwLCJleHAiOjE3OTYwODMyMDB9.mI2yAfC0f4V7BH8tOx5PPgoJ0Kd7nkNPChRfgVb9WkA";

const CLAIMS: Record<string, string> = { iss: "Issuer", sub: "Subject", aud: "Audience", exp: "Expires", nbf: "Not before", iat: "Issued at", jti: "Token ID" };

export default function JwtDecodeEngine(_: EngineProps) {
  const [token, setToken] = React.useState("");
  const res = React.useMemo(() => {
    if (!token.trim()) return null;
    try {
      return { ok: true as const, d: decodeJwt(token) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [token]);
  const now = useNow(1000) / 1000;
  const payload = res?.ok && res.d.payload && typeof res.d.payload === "object" ? (res.d.payload as Record<string, unknown>) : null;

  return (
    <div className="space-y-4">
      <Alert tone="warning" title="Decoding is not verification">
        Anyone can create a token with any contents. This tool shows what a token claims; it does not prove the signature is valid.
        Use <Link href="/tools/jwt-generator">JWT generator</Link> to sign test tokens.
      </Alert>
      <TextInputPane label="Encoded token" value={token} onChange={setToken} sample={SAMPLE} rows={5} />
      {res && !res.ok && <Alert tone="danger" title="Can't decode this token">{res.error}</Alert>}
      {res?.ok && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {(["header", "payload"] as const).map((k) => {
              const json = JSON.stringify(res.d[k], null, 2);
              return (
                <div key={k} className="rounded-lg border border-border bg-surface">
                  <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
                    <span className="text-[13px] font-semibold capitalize">{k}</span>
                    <CopyButton text={json} variant="ghost" />
                  </div>
                  <pre className="overflow-auto p-3 font-mono text-[12.5px] leading-relaxed">{json}</pre>
                </div>
              );
            })}
          </div>
          {payload && (
            <KeyValue
              rows={[
                ["Algorithm", String(res.d.header.alg ?? "—") + (res.d.header.alg === "none" ? " (unsigned — never accept this)" : "")],
                ...Object.entries(CLAIMS)
                  .filter(([c]) => payload[c] !== undefined)
                  .map(([c, label]): [string, string] => {
                    const v = payload[c];
                    if (["exp", "nbf", "iat"].includes(c) && typeof v === "number") {
                      const d = new Date(v * 1000);
                      let note = "";
                      if (c === "exp") note = v < now ? " · expired" : " · still valid";
                      if (c === "nbf" && v > now) note = " · not yet valid";
                      return [`${label} (${c})`, `${d.toLocaleString()} (${v})${note}`];
                    }
                    return [`${label} (${c})`, Array.isArray(v) ? v.join(", ") : String(v)];
                  }),
                ["Signature", res.d.signature ? `${res.d.signature.slice(0, 24)}… (${res.d.signature.length} chars, not verified)` : "none"],
              ]}
            />
          )}
        </>
      )}
    </div>
  );
}
