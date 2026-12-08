"use client";
import * as React from "react";
import { Mic, Square, Pause, Play } from "lucide-react";
import { decodeAudio, encodeWav } from "@/lib/processors/audio/core";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { ResultCard } from "@/components/tools/common";
import { useObjectUrl } from "@/hooks/use-object-url";
import { fmtTime } from "@/lib/processors/audio/core";
import type { EngineProps } from "./types";

export function LevelMeter({ stream }: { stream: MediaStream | null }) {
  const [lvl, setLvl] = React.useState(0);
  React.useEffect(() => {
    if (!stream) return;
    const ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const d = new Float32Array(an.fftSize); let raf = 0;
    const loop = () => { an.getFloatTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); setLvl((l) => Math.max(m, l * 0.9)); raf = requestAnimationFrame(loop); };
    loop();
    return () => { cancelAnimationFrame(raf); void ctx.close(); };
  }, [stream]);
  const dbv = lvl > 0 ? 20 * Math.log10(lvl) : -100;
  const pct = Math.max(0, Math.min(100, ((dbv + 60) / 60) * 100));
  return (
    <div className="space-y-1" aria-label="Input level">
      <div className="h-3 overflow-hidden rounded-full bg-surface-3"><div className="h-full transition-[width] duration-75" style={{ width: `${pct}%`, background: dbv > -3 ? "var(--danger)" : dbv > -12 ? "var(--warning)" : "var(--accent)" }} /></div>
      <p className="text-xs tabular-nums text-fg-muted">{dbv <= -99 ? "Silence" : `${dbv.toFixed(1)} dBFS`}{dbv > -1 && " · clipping!"}</p>
    </div>
  );
}

export default function AudioRecorderEngine(_: EngineProps) {
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const rec = React.useRef<MediaRecorder | null>(null);
  const chunks = React.useRef<Blob[]>([]);
  const [state, setState] = React.useState<"idle" | "recording" | "paused">("idle");
  const [blob, setBlob] = React.useState<Blob | null>(null);
  const [wav, setWav] = React.useState<Blob | null>(null);
  const [err, setErr] = React.useState("");
  const [t0, setT0] = React.useState(0); const [elapsed, setElapsed] = React.useState(0);
  const url = useObjectUrl(blob);
  React.useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  React.useEffect(() => { if (state !== "recording") return; const i = setInterval(() => setElapsed(Date.now() - t0), 200); return () => clearInterval(i); }, [state, t0]);
  const start = async () => {
    setErr(""); setBlob(null); setWav(null);
    try {
      const s = stream ?? (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }));
      setStream(s);
      const mime = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => setBlob(new Blob(chunks.current, { type: r.mimeType || "audio/webm" }));
      r.start(250); rec.current = r; setState("recording"); setT0(Date.now()); setElapsed(0);
    } catch (e) {
      setErr((e as Error).name === "NotAllowedError" ? "Microphone permission was denied. Allow it in your browser's site settings and try again." : `Couldn't start recording: ${(e as Error).message}`);
    }
  };
  const stop = () => { rec.current?.stop(); setState("idle"); stream?.getTracks().forEach((t) => t.stop()); setStream(null); };
  const ext = blob?.type.includes("ogg") ? "ogg" : blob?.type.includes("mp4") ? "m4a" : "webm";
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Alert tone="info">Recording happens entirely in your browser. Nothing is uploaded, and the microphone turns off when you stop.</Alert>
      {err && <Alert tone="danger">{err}</Alert>}
      <div className="space-y-3 rounded-lg border border-border bg-surface p-5 text-center">
        <div className="font-mono text-5xl font-semibold tabular-nums">{fmtTime(elapsed / 1000, false)}</div>
        {stream && <LevelMeter stream={stream} />}
        <div className="flex justify-center gap-2">
          {state === "idle" && <Button size="lg" variant="primary" onClick={start}><Mic /> Record</Button>}
          {state === "recording" && <><Button size="lg" variant="outline" onClick={() => { rec.current?.pause(); setState("paused"); }}><Pause /> Pause</Button><Button size="lg" variant="danger" onClick={stop}><Square /> Stop</Button></>}
          {state === "paused" && <><Button size="lg" variant="outline" onClick={() => { rec.current?.resume(); setState("recording"); setT0(Date.now() - elapsed); }}><Play /> Resume</Button><Button size="lg" variant="danger" onClick={stop}><Square /> Stop</Button></>}
        </div>
      </div>
      {blob && url && (
        <div className="space-y-3">
          <audio src={url} controls className="w-full" />
          <ResultCard name={`recording.${ext}`} blob={blob} />
          {wav ? <ResultCard name="recording.wav" blob={wav} /> : <Button variant="outline" onClick={async () => { try { setWav(encodeWav(await decodeAudio(blob))); } catch (e) { setErr((e as Error).message); } }}>Also convert to WAV</Button>}
        </div>
      )}
    </div>
  );
}
