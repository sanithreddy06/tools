"use client";
import * as React from "react";
import { Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select, Slider, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import type { EngineProps } from "./types";

/** Splits long text into sentence-sized chunks; some engines stop after ~15 s per utterance. */
function chunks(text: string): string[] {
  const parts = text.replace(/\s+/g, " ").match(/[^.!?।\n]+[.!?।]*\s*/g) ?? [];
  const out: string[] = [];
  for (const p of parts) { if (out.length && (out[out.length - 1] + p).length < 220) out[out.length - 1] += p; else out.push(p); }
  return out.map((s) => s.trim()).filter(Boolean);
}

export default function SpeechSynthesisEngine(_: EngineProps) {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = React.useState("");
  const [localOnly, setLocalOnly] = React.useState(true);
  const [text, setText] = React.useState("");
  const [rate, setRate] = React.useState(1);
  const [pitch, setPitch] = React.useState(1);
  const [state, setState] = React.useState<"idle" | "speaking" | "paused">("idle");
  const [pos, setPos] = React.useState(0);
  const [parts, setParts] = React.useState(0);
  const queue = React.useRef<string[]>([]);
  React.useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => { speechSynthesis.removeEventListener("voiceschanged", load); speechSynthesis.cancel(); };
  }, [supported]);
  const list = voices.filter((v) => !localOnly || v.localService).sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  const voice = list.find((v) => v.voiceURI === voiceURI) ?? list.find((v) => v.default) ?? list.find((v) => v.lang.startsWith(navigator.language.slice(0, 2))) ?? list[0];
  const speakFrom = (i: number) => {
    if (i >= queue.current.length) { setState("idle"); return; }
    const u = new SpeechSynthesisUtterance(queue.current[i]);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = rate; u.pitch = pitch;
    u.onend = () => { setPos(i + 1); speakFrom(i + 1); };
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") setState("idle"); };
    speechSynthesis.speak(u);
  };
  const play = () => { speechSynthesis.cancel(); queue.current = chunks(text); setParts(queue.current.length); setPos(0); setState("speaking"); speakFrom(0); };
  if (!supported) return <Alert tone="warning">This browser doesn&apos;t support speech synthesis. Try a recent Chrome, Edge, Safari or Firefox.</Alert>;
  return (
    <div className="space-y-4">
      <Textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text to read aloud." aria-label="Text to speak" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={`Voice (${list.length} available)`}><Select value={voice?.voiceURI ?? ""} onChange={(e) => setVoiceURI(e.target.value)}>{list.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}{v.localService ? "" : " · online"}</option>)}</Select></Field>
        <Slider label="Speed" value={rate} min={0.5} max={2} step={0.1} onChange={setRate} format={(v) => `${v.toFixed(1)}×`} />
        <Slider label="Pitch" value={pitch} min={0.5} max={2} step={0.1} onChange={setPitch} format={(v) => v.toFixed(1)} />
      </div>
      <Checkbox label="Only show voices that run on this device" checked={localOnly} onChange={setLocalOnly} />
      {!localOnly && <Alert tone="info">Voices marked “online” are provided by your browser maker and send the text to their servers to be spoken. On-device voices keep the text on your device.</Alert>}
      {localOnly && voices.length > 0 && !list.length && <Alert tone="warning">No on-device voices were found. Install a voice in your operating system&apos;s speech settings, or allow online voices.</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {state === "speaking" ? <Button variant="primary" onClick={() => { speechSynthesis.pause(); setState("paused"); }}><Pause /> Pause</Button>
          : state === "paused" ? <Button variant="primary" onClick={() => { speechSynthesis.resume(); setState("speaking"); }}><Play /> Resume</Button>
          : <Button variant="primary" onClick={play} disabled={!text.trim() || !voice}><Play /> Speak</Button>}
        <Button variant="outline" onClick={() => { speechSynthesis.cancel(); setState("idle"); }} disabled={state === "idle"}><Square /> Stop</Button>
        {state !== "idle" && <span className="text-sm text-fg-muted">Part {Math.min(pos + 1, parts)} of {parts}</span>}
      </div>
      <p className="text-xs text-fg-muted">Browsers don&apos;t let web pages record their built-in voices, so audio can be played here but not downloaded.</p>
    </div>
  );
}
