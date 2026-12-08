"use client";
import * as React from "react";
import { Mic, MicOff, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Label, Select } from "@/components/ui/field";
import { KeyValue } from "@/components/ui/panel";
import { LevelMeter } from "./audio-recorder";
import type { EngineProps } from "./types";

export default function MicTestEngine(_: EngineProps) {
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = React.useState("");
  const [loop, setLoop] = React.useState(false);
  const [err, setErr] = React.useState("");
  const audio = React.useRef<HTMLAudioElement>(null);
  const start = async (id = device) => {
    setErr("");
    stream?.getTracks().forEach((t) => t.stop());
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id } } : true });
      setStream(s);
      const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
      setDevices(list); setDevice(s.getAudioTracks()[0]?.getSettings().deviceId ?? id);
    } catch (e) { setErr((e as Error).name === "NotAllowedError" ? "Permission denied. Allow microphone access for this site in your browser settings." : (e as Error).name === "NotFoundError" ? "No microphone was found." : (e as Error).message); }
  };
  const stop = () => { stream?.getTracks().forEach((t) => t.stop()); setStream(null); setLoop(false); };
  React.useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  React.useEffect(() => { if (audio.current) audio.current.srcObject = loop ? stream : null; }, [loop, stream]);
  const s = stream?.getAudioTracks()[0]?.getSettings();
  return (
    <div className="mx-auto max-w-xl space-y-4">
      {err && <Alert tone="danger">{err}</Alert>}
      <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
        {!stream ? <Button size="lg" variant="primary" onClick={() => start()}><Mic /> Start microphone test</Button> : (
          <>
            <LevelMeter stream={stream} />
            <p className="text-sm text-fg-muted">Speak normally: the bar should move into the green-amber range. If it stays empty, check the input device and your system&apos;s mute settings.</p>
            {devices.length > 1 && <div className="space-y-1.5"><Label htmlFor="mt-d">Input device</Label><Select id="mt-d" value={device} onChange={(e) => { setDevice(e.target.value); void start(e.target.value); }}>{devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}</Select></div>}
            <div className="flex flex-wrap gap-2">
              <Button variant={loop ? "primary" : "outline"} onClick={() => setLoop((l) => !l)}><Headphones /> {loop ? "Stop listening" : "Hear yourself"}</Button>
              <Button variant="ghost" onClick={stop}><MicOff /> Stop</Button>
            </div>
            {loop && <p className="text-xs text-warning">Use headphones to avoid feedback.</p>}
            {s && <KeyValue rows={[["Sample rate", s.sampleRate ? `${s.sampleRate} Hz` : "—"], ["Channels", String(s.channelCount ?? "—")], ["Echo cancellation", String(s.echoCancellation ?? "—")], ["Noise suppression", String(s.noiseSuppression ?? "—")]]} />}
          </>
        )}
        <audio ref={audio} autoPlay />
      </div>
      <p className="text-xs text-fg-muted">Audio is analysed locally and never recorded or sent anywhere.</p>
    </div>
  );
}
