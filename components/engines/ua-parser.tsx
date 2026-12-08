"use client";
import * as React from "react";
import { Field, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/panel";
import type { EngineProps } from "./types";

type Result = { browser: { name?: string; version?: string }; engine: { name?: string; version?: string }; os: { name?: string; version?: string }; device: { vendor?: string; model?: string; type?: string }; cpu: { architecture?: string } };

export default function UaParserEngine(_: EngineProps) {
  const [ua, setUa] = React.useState("");
  const [r, setR] = React.useState<Result | null>(null);
  React.useEffect(() => setUa(navigator.userAgent), []);
  React.useEffect(() => {
    let alive = true;
    import("ua-parser-js").then((m) => {
      const UAParser = (m as unknown as { UAParser: new (ua: string) => { getResult(): Result } }).UAParser ?? (m.default as unknown as new (ua: string) => { getResult(): Result });
      if (alive) setR(ua.trim() ? new UAParser(ua).getResult() : null);
    });
    return () => {
      alive = false;
    };
  }, [ua]);
  const bot = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless/i.test(ua);
  return (
    <div className="space-y-4">
      <Field label="User-agent string"><Textarea value={ua} onChange={(e) => setUa(e.target.value)} rows={3} /></Field>
      <Button size="sm" variant="outline" onClick={() => setUa(navigator.userAgent)}>Use my browser&apos;s user agent</Button>
      {r && (
        <KeyValue rows={[
          ["Browser", [r.browser.name, r.browser.version].filter(Boolean).join(" ") || "Unknown"],
          ["Rendering engine", [r.engine.name, r.engine.version].filter(Boolean).join(" ") || "Unknown"],
          ["Operating system", [r.os.name, r.os.version].filter(Boolean).join(" ") || "Unknown"],
          ["Device", [r.device.vendor, r.device.model].filter(Boolean).join(" ") || "—"],
          ["Device type", r.device.type ?? "desktop (or unknown)"],
          ["CPU architecture", r.cpu.architecture ?? "—"],
          ["Looks like a bot", bot ? "Yes" : "No"],
        ]} />
      )}
      <p className="text-xs text-fg-muted">User-agent strings are easy to fake and modern browsers reduce the detail they include (for example macOS versions are frozen at 10.15.7), so treat results as hints.</p>
    </div>
  );
}
