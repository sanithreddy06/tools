"use client";
import * as React from "react";
import { ColourInput } from "@/components/tools/colour-input";
import { Field, Input, Select, Slider, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { DownloadButton } from "@/components/tools/common";
import { contrastRatio, parseColour } from "@/lib/processors/colour/colour";
import { base64ToBytes } from "@/lib/processors/text/encoding";
import type { EngineProps } from "./types";

type Kind = "text" | "url" | "wifi" | "email" | "phone" | "sms" | "vcard" | "upi";
const esc = (s: string) => s.replace(/([\;,:"])/g, "\\$1");

export default function QrGeneratorEngine(_: EngineProps) {
  const [kind, setKind] = React.useState<Kind>("url");
  const [f, setF] = React.useState<Record<string, string>>({ url: "https://tools.saisanith.in", text: "", ssid: "", password: "", security: "WPA", hidden: "", email: "", subject: "", body: "", phone: "", message: "", name: "", org: "", title: "", vphone: "", vemail: "", website: "", upi: "", payee: "", amount: "" });
  const [ecl, setEcl] = React.useState<"L" | "M" | "Q" | "H">("M");
  const [size, setSize] = React.useState(512);
  const [margin, setMargin] = React.useState(4);
  const [fg, setFg] = React.useState("#111111");
  const [bg, setBg] = React.useState("#ffffff");
  const [png, setPng] = React.useState<Blob | null>(null);
  const [svg, setSvg] = React.useState("");
  const [dataUrl, setDataUrl] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const payload = React.useMemo(() => {
    switch (kind) {
      case "text": return f.text;
      case "url": return f.url;
      case "wifi": return f.ssid ? `WIFI:T:${f.security};S:${esc(f.ssid)};${f.security !== "nopass" ? `P:${esc(f.password)};` : ""}${f.hidden ? "H:true;" : ""};` : "";
      case "email": return f.email ? `mailto:${f.email}${f.subject || f.body ? `?${new URLSearchParams({ ...(f.subject && { subject: f.subject }), ...(f.body && { body: f.body }) }).toString().replace(/\+/g, "%20")}` : ""}` : "";
      case "phone": return f.phone ? `tel:${f.phone.replace(/[^\d+]/g, "")}` : "";
      case "sms": return f.phone ? `SMSTO:${f.phone.replace(/[^\d+]/g, "")}:${f.message}` : "";
      case "vcard": return f.name ? ["BEGIN:VCARD", "VERSION:3.0", `FN:${f.name}`, `N:${f.name.split(" ").reverse().join(";")}`, f.org && `ORG:${f.org}`, f.title && `TITLE:${f.title}`, f.vphone && `TEL;TYPE=CELL:${f.vphone}`, f.vemail && `EMAIL:${f.vemail}`, f.website && `URL:${f.website}`, "END:VCARD"].filter(Boolean).join("\n") : "";
      case "upi": return f.upi ? `upi://pay?${new URLSearchParams({ pa: f.upi, ...(f.payee && { pn: f.payee }), ...(f.amount && { am: f.amount }), cu: "INR" }).toString()}` : "";
    }
  }, [kind, f]);

  React.useEffect(() => {
    let alive = true;
    if (!payload) {
      setPng(null);
      setSvg("");
      setDataUrl("");
      return;
    }
    (async () => {
      try {
        const QR = await import("qrcode");
        const color = { dark: fg, light: bg };
        const opts = { errorCorrectionLevel: ecl, margin, width: size, color };
        const url = await QR.toDataURL(payload, opts);
        const s = await QR.toString(payload, { ...opts, type: "svg" });
        const blob = new Blob([base64ToBytes(url) as BlobPart], { type: "image/png" });
        if (!alive) return;
        setDataUrl(url);
        setPng(blob);
        setSvg(s);
        setError(null);
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [payload, ecl, size, margin, fg, bg]);

  const F = parseColour(fg), B = parseColour(bg);
  const lowContrast = F && B && contrastRatio(F, B) < 3;
  const inverted = F && B && contrastRatio(F, { r: 0, g: 0, b: 0, a: 1 }) > contrastRatio(B, { r: 0, g: 0, b: 0, a: 1 });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <Field label="Content type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              <option value="url">Website URL</option><option value="text">Plain text</option><option value="wifi">Wi-Fi network</option><option value="email">Email</option>
              <option value="phone">Phone call</option><option value="sms">SMS</option><option value="vcard">Contact card (vCard)</option><option value="upi">UPI payment request</option>
            </Select>
          </Field>
          {kind === "url" && <Field label="URL"><Input value={f.url} onChange={set("url")} placeholder="https://" /></Field>}
          {kind === "text" && <Field label="Text"><Textarea value={f.text} onChange={set("text")} rows={4} className="font-sans text-sm" /></Field>}
          {kind === "wifi" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Network name (SSID)"><Input value={f.ssid} onChange={set("ssid")} /></Field>
              <Field label="Security"><Select value={f.security} onChange={set("security")}><option value="WPA">WPA/WPA2/WPA3</option><option value="WEP">WEP</option><option value="nopass">None</option></Select></Field>
              {f.security !== "nopass" && <Field label="Password"><Input value={f.password} onChange={set("password")} /></Field>}
              <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={!!f.hidden} onChange={(e) => setF({ ...f, hidden: e.target.checked ? "1" : "" })} /> Hidden network</label>
            </div>
          )}
          {kind === "email" && (
            <div className="grid gap-3"><Field label="To"><Input type="email" value={f.email} onChange={set("email")} /></Field><Field label="Subject"><Input value={f.subject} onChange={set("subject")} /></Field><Field label="Message"><Textarea value={f.body} onChange={set("body")} rows={3} className="font-sans text-sm" /></Field></div>
          )}
          {(kind === "phone" || kind === "sms") && (
            <div className="grid gap-3"><Field label="Phone number"><Input type="tel" value={f.phone} onChange={set("phone")} placeholder="+91 98765 43210" /></Field>{kind === "sms" && <Field label="Message"><Textarea value={f.message} onChange={set("message")} rows={3} className="font-sans text-sm" /></Field>}</div>
          )}
          {kind === "vcard" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><Input value={f.name} onChange={set("name")} /></Field><Field label="Organisation"><Input value={f.org} onChange={set("org")} /></Field>
              <Field label="Job title"><Input value={f.title} onChange={set("title")} /></Field><Field label="Phone"><Input value={f.vphone} onChange={set("vphone")} /></Field>
              <Field label="Email"><Input value={f.vemail} onChange={set("vemail")} /></Field><Field label="Website"><Input value={f.website} onChange={set("website")} /></Field>
            </div>
          )}
          {kind === "upi" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="UPI ID (VPA)"><Input value={f.upi} onChange={set("upi")} placeholder="name@bank" /></Field>
              <Field label="Payee name"><Input value={f.payee} onChange={set("payee")} /></Field>
              <Field label="Amount (₹, optional)"><Input inputMode="decimal" value={f.amount} onChange={set("amount")} /></Field>
            </div>
          )}
        </div>
        <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
          <Field label="Error correction" hint="Higher levels survive damage or a logo overlay but make denser codes.">
            <Select value={ecl} onChange={(e) => setEcl(e.target.value as "M")}><option value="L">Low (7%)</option><option value="M">Medium (15%)</option><option value="Q">Quartile (25%)</option><option value="H">High (30%)</option></Select>
          </Field>
          <Slider label="Size" value={size} min={128} max={2048} step={32} onChange={setSize} format={(v) => `${v}px`} />
          <ColourInput label="Foreground" value={fg} onChange={setFg} />
          <ColourInput label="Background" value={bg} onChange={setBg} />
          <Slider label="Quiet zone (modules)" value={margin} min={0} max={10} onChange={setMargin} />
        </div>
        {(lowContrast || inverted) && <Alert tone="warning">{lowContrast ? "Low contrast between colours may make the code unreadable." : "Light-on-dark codes are not supported by every scanner."}</Alert>}
        {margin < 2 && <Alert tone="warning">Scanners need a quiet zone; 4 modules is the standard.</Alert>}
      </div>
      <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <div className="flex aspect-square items-center justify-center rounded-lg border border-border bg-surface p-4">
          {error ? <p className="text-sm text-danger">{error}</p> : dataUrl ? <img src={dataUrl} alt="Generated QR code" className="h-full w-full object-contain [image-rendering:pixelated]" /> : <p className="text-sm text-fg-muted">Fill in the details to create a code.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <DownloadButton blob={png} filename="qr-code.png" label="PNG" />
          <DownloadButton blob={svg ? new Blob([svg], { type: "image/svg+xml" }) : null} filename="qr-code.svg" label="SVG" variant="outline" />
        </div>
        {payload && <p className="break-all text-xs text-fg-muted">Encodes {new TextEncoder().encode(payload).length} bytes: <code className="font-mono">{payload.slice(0, 160)}{payload.length > 160 ? "…" : ""}</code></p>}
      </div>
    </div>
  );
}
