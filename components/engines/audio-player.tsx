"use client";
import * as React from "react";
import { Repeat } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Checkbox, Slider } from "@/components/ui/field";
import { useObjectUrl } from "@/hooks/use-object-url";
import { fmtTime } from "@/lib/processors/audio/core";
import type { EngineProps } from "./types";

export default function AudioPlayerEngine({ tool }: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const url = useObjectUrl(files[0]);
  const ref = React.useRef<HTMLAudioElement>(null);
  const [rate, setRate] = React.useState(1);
  const [keepPitch, setKeepPitch] = React.useState(true);
  const [a, setA] = React.useState<number | null>(null); const [b, setB] = React.useState<number | null>(null);
  React.useEffect(() => { const el = ref.current; if (!el) return; el.playbackRate = rate; el.preservesPitch = keepPitch; }, [rate, keepPitch, url]);
  React.useEffect(() => {
    const el = ref.current; if (!el || a == null || b == null) return;
    const t = () => { if (el.currentTime >= b) el.currentTime = a; };
    el.addEventListener("timeupdate", t); return () => el.removeEventListener("timeupdate", t);
  }, [a, b]);
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea")) return; if (e.key === "[") setRate((r) => Math.max(0.25, +(r - 0.25).toFixed(2))); if (e.key === "]") setRate((r) => Math.min(4, +(r + 0.25).toFixed(2))); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  void tool;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); setA(null); setB(null); }} kinds={["audio"]} accept="audio/*" label="an audio file" />
      {url && (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <audio ref={ref} src={url} controls className="w-full" />
          <Slider label="Playback speed" value={rate} min={0.25} max={4} step={0.05} onChange={setRate} format={(v) => `${v.toFixed(2)}×`} />
          <div className="flex flex-wrap gap-1">{[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3].map((r) => <Button key={r} size="sm" variant={rate === r ? "primary" : "outline"} onClick={() => setRate(r)}>{r}×</Button>)}</div>
          <Checkbox label="Preserve pitch (no chipmunk effect)" checked={keepPitch} onChange={setKeepPitch} />
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Repeat className="size-4 text-fg-muted" />
            <Button size="sm" variant="outline" onClick={() => setA(ref.current?.currentTime ?? 0)}>Set A{a != null && ` (${fmtTime(a, false)})`}</Button>
            <Button size="sm" variant="outline" onClick={() => { const t = ref.current?.currentTime ?? 0; if (a != null && t > a) setB(t); }}>Set B{b != null && ` (${fmtTime(b, false)})`}</Button>
            {(a != null || b != null) && <Button size="sm" variant="ghost" onClick={() => { setA(null); setB(null); }}>Clear loop</Button>}
            <span className="text-xs text-fg-muted">{a != null && b != null ? "Looping A–B" : "Set A and B to loop a section."} Keys: [ slower, ] faster.</span>
          </div>
        </div>
      )}
    </div>
  );
}
