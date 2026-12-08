"use client";
import * as React from "react";
import Link from "next/link";
import { MapPin, ShieldAlert } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Alert, Spinner } from "@/components/ui/feedback";
import { KeyValue } from "@/components/ui/panel";
import { CopyButton, DownloadButton, Section } from "@/components/tools/common";
import { useObjectUrl } from "@/hooks/use-object-url";
import { baseName, formatBytes } from "@/lib/files/format";
import { buttonClass } from "@/components/ui/button";
import type { EngineProps } from "./types";

type Meta = Record<string, Record<string, unknown>>;
const show = (v: unknown): string => {
  if (v instanceof Date) return isNaN(v.getTime()) ? String(v) : v.toISOString().replace("T", " ").replace(".000Z", " UTC");
  if (v instanceof Uint8Array || ArrayBuffer.isView(v)) return `[${(v as Uint8Array).byteLength} bytes]`;
  if (Array.isArray(v)) return v.length > 16 ? `[${v.slice(0, 16).map(show).join(", ")}, …]` : v.map(show).join(", ");
  if (v && typeof v === "object") return JSON.stringify(v).slice(0, 300);
  return String(v);
};

export default function ImageMetadataEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [meta, setMeta] = React.useState<Meta | null>(null);
  const [gps, setGps] = React.useState<{ latitude: number; longitude: number } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const url = useObjectUrl(files[0]);
  React.useEffect(() => {
    setMeta(null); setGps(null); setErr("");
    if (!files[0]) return;
    let live = true; setBusy(true);
    (async () => {
      const exifr = (await import("exifr")).default;
      const raw = (await exifr.parse(files[0], { tiff: true, exif: true, gps: true, interop: true, ifd1: true, xmp: true, iptc: true, icc: true, jfif: true, ihdr: true, mergeOutput: false, translateValues: true, reviveValues: true, sanitize: true })) as Meta | undefined;
      const g = await exifr.gps(files[0]).catch(() => null);
      if (!live) return;
      setMeta(raw ?? {});
      if (g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude)) setGps(g);
    })().catch((e) => live && setErr(`Couldn't read metadata: ${(e as Error).message}`)).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [files]);
  const groups = meta ? Object.entries(meta).filter(([, v]) => v && typeof v === "object" && Object.keys(v).length) : [];
  const count = groups.reduce((s, [, v]) => s + Object.keys(v).length, 0);
  const sensitive = meta ? ["Make", "Model", "SerialNumber", "BodySerialNumber", "LensSerialNumber", "OwnerName", "Artist", "Copyright", "DateTimeOriginal", "Software", "CameraOwnerName", "HostComputer"].filter((k) => groups.some(([, v]) => k in v)) : [];
  const json = JSON.stringify(meta, (k, v) => (v instanceof Uint8Array ? `[${v.byteLength} bytes]` : v), 2);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["image"]} accept="image/*,.heic,.heif,.tif,.tiff" label="a photo" />
      {busy && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Reading metadata…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {meta && files[0] && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="space-y-3">
            {url && <img src={url} alt="" className="w-full rounded-lg border border-border object-contain checker" />}
            <KeyValue rows={[["File", files[0].name], ["Size", formatBytes(files[0].size)], ["Type", files[0].type || "unknown"], ["Metadata fields", String(count)]]} />
            {(gps || sensitive.length > 0) && (
              <Alert tone="warning" title="This photo contains personal details">
                {gps && <p>It records where it was taken.</p>}{sensitive.length > 0 && <p>Also: {sensitive.join(", ")}.</p>}
                <Link href="/tools/remove-exif" className={buttonClass("outline", "sm", "mt-2 no-underline")}><ShieldAlert /> Remove metadata</Link>
              </Alert>
            )}
            {gps && (
              <div className="rounded-lg border border-border bg-surface p-3 text-sm">
                <p className="flex items-center gap-1.5 font-medium"><MapPin className="size-4" /> GPS location</p>
                <p className="mt-1 font-mono">{gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}</p>
                <div className="mt-2 flex gap-2"><CopyButton text={`${gps.latitude}, ${gps.longitude}`} />
                  <a className={buttonClass("outline", "sm")} href={`https://www.openstreetmap.org/?mlat=${gps.latitude}&mlon=${gps.longitude}#map=15/${gps.latitude}/${gps.longitude}`} target="_blank" rel="noopener noreferrer">Open map</a></div>
                <p className="mt-2 text-xs text-fg-muted">The map opens OpenStreetMap in a new tab only if you click; the coordinates are sent to that site in the link.</p>
              </div>
            )}
            {count > 0 && <DownloadButton variant="outline" size="sm" text={json} filename={`${baseName(files[0].name)}-metadata.json`} mime="application/json" label="Download JSON" />}
          </div>
          <div className="space-y-4">
            {groups.length === 0 ? <Alert>No EXIF, XMP, IPTC or ICC metadata was found in this image.</Alert> : groups.map(([g, v]) => (
              <Section key={g} title={g.toUpperCase()}><KeyValue rows={Object.entries(v).filter(([k]) => k !== "errors").map(([k, x]) => [k, show(x)])} /></Section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
