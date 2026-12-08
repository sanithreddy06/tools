"use client";
import * as React from "react";
import { KeyRound } from "lucide-react";
import { generatePem, signJwt, type JwtAlg } from "@/lib/processors/crypto/jwt";
import { randomBytes } from "@/lib/processors/crypto/random";
import { bytesToBase64 } from "@/lib/processors/text/encoding";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

const ALGS: { value: JwtAlg; label: string; note: string }[] = [
  { value: "HS256", label: "HS256 — HMAC SHA-256", note: "Symmetric: the same secret signs and verifies. Use a random secret of at least 32 bytes." },
  { value: "HS384", label: "HS384 — HMAC SHA-384", note: "Symmetric, SHA-384." },
  { value: "HS512", label: "HS512 — HMAC SHA-512", note: "Symmetric, SHA-512." },
  { value: "RS256", label: "RS256 — RSA PKCS#1 v1.5", note: "Asymmetric: sign with a private key, verify with the public key. Paste a PKCS#8 PEM private key or generate a test pair." },
  { value: "PS256", label: "PS256 — RSA-PSS", note: "Asymmetric RSA with probabilistic padding." },
  { value: "ES256", label: "ES256 — ECDSA P-256", note: "Asymmetric elliptic-curve signatures; short keys and tokens." },
  { value: "ES384", label: "ES384 — ECDSA P-384", note: "Asymmetric elliptic-curve, P-384." },
];

export default function JwtSignEngine(_: EngineProps) {
  const [alg, setAlg] = React.useState<JwtAlg>("HS256");
  const [payload, setPayload] = React.useState(() => { const now = Math.floor(Date.now() / 1000); return JSON.stringify({ sub: "user-123", name: "Test User", iat: now, exp: now + 3600 }, null, 2); });
  const [headerExtra, setHeaderExtra] = React.useState('{\n  "kid": "test-key"\n}');
  const [secret, setSecret] = React.useState("");
  const [pub, setPub] = React.useState("");
  const [token, setToken] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const meta = ALGS.find((a) => a.value === alg)!;

  const sign = async () => {
    setError(null);
    try {
      const p = JSON.parse(payload);
      const h = headerExtra.trim() ? JSON.parse(headerExtra) : {};
      setToken(await signJwt(h, p, alg, secret));
    } catch (e) {
      setToken("");
      setError((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Alert tone="info" title="Keys stay in this page">
        Signing uses the Web Crypto API locally. Still, treat production secrets carefully and prefer test keys here.
      </Alert>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <Field label="Algorithm" hint={meta.note}>
            <Select value={alg} onChange={(e) => { setAlg(e.target.value as JwtAlg); setSecret(""); setPub(""); setToken(""); }}>
              {ALGS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </Select>
          </Field>
          {alg.startsWith("HS") ? (
            <Field label="Secret">
              <Input value={secret} onChange={(e) => setSecret(e.target.value)} className="font-mono" placeholder="Shared secret" />
            </Field>
          ) : (
            <Field label="Private key (PKCS#8 PEM)">
              <Textarea value={secret} onChange={(e) => setSecret(e.target.value)} rows={6} placeholder="-----BEGIN PRIVATE KEY-----" />
            </Field>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              if (alg.startsWith("HS")) setSecret(bytesToBase64(randomBytes(alg === "HS256" ? 32 : alg === "HS384" ? 48 : 64)));
              else {
                const k = await generatePem(alg);
                setSecret(k.privatePem);
                setPub(k.publicPem);
              }
            }}
          >
            <KeyRound /> Generate {alg.startsWith("HS") ? "random secret" : "test key pair"}
          </Button>
          {pub && (
            <Field label="Public key (share this for verification)">
              <Textarea readOnly value={pub} rows={5} />
            </Field>
          )}
        </div>
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <Field label="Extra header fields (JSON)" hint="alg and typ are set automatically."><Textarea value={headerExtra} onChange={(e) => setHeaderExtra(e.target.value)} rows={4} /></Field>
          <Field label="Payload (JSON)" hint="Times (iat, exp, nbf) are seconds since 1970."><Textarea value={payload} onChange={(e) => setPayload(e.target.value)} rows={8} /></Field>
        </div>
      </div>
      <Button variant="primary" onClick={sign} disabled={!secret}>Sign token</Button>
      {error && <Alert tone="danger" title="Couldn't sign">{error}</Alert>}
      {token && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="mb-2 flex items-center justify-between"><span className="text-[13px] font-semibold">Signed JWT</span><CopyButton text={token} /></div>
          <p className="break-all font-mono text-[12.5px]">
            {token.split(".").map((p, i) => (
              <span key={i} className={["text-danger", "text-accent", "text-warning"][i]}>{p}{i < 2 ? "." : ""}</span>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}
