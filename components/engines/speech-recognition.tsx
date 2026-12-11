"use client";
import * as React from "react";
import { useDerivedState } from "@/hooks/use-derived-state";
import { useAsync } from "@/hooks/use-async";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select, Textarea } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { CopyButton, DownloadButton } from "@/components/tools/common";

// Minimal typing for the Web Speech API (not in TypeScript's DOM lib everywhere).
interface SRAlt { transcript: string }
interface SRResult { isFinal: boolean; 0: SRAlt; length: number }
interface SREvent { resultIndex: number; results: ArrayLike<SRResult> }
interface SR extends EventTarget { lang: string; continuous: boolean; interimResults: boolean; processLocally?: boolean; start(): void; stop(): void; onresult: ((e: SREvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
type SRCtor = { new (): SR; available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string> };

const LANGS = [["en-IN", "English (India)"], ["en-US", "English (US)"], ["en-GB", "English (UK)"], ["hi-IN", "Hindi"], ["te-IN", "Telugu"], ["ta-IN", "Tamil"], ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"], ["mr-IN", "Marathi"], ["bn-IN", "Bengali"], ["gu-IN", "Gujarati"], ["es-ES", "Spanish"], ["fr-FR", "French"], ["de-DE", "German"]];
const ERRORS: Record<string, string> = { "not-allowed": "Microphone access was blocked. Allow it in the browser's site settings and try again.", "no-speech": "No speech was heard. Check your microphone and try again.", "audio-capture": "No microphone was found.", network: "The browser's speech service couldn't be reached.", "language-not-supported": "This language isn't supported by your browser's recogniser." };

export default function SpeechRecognitionEngine() {
  const Ctor = (typeof window !== "undefined" ? ((window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: SRCtor }).webkitSpeechRecognition) : undefined);
  const [lang, setLang] = React.useState("en-IN");
  const [consent, setConsent] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [text, setText] = React.useState("");
  const [interim, setInterim] = React.useState("");
  const [err, setErr] = React.useState("");
  const rec = React.useRef<SR | null>(null);
  // Chrome can report whether a language model is installed for on-device recognition.
  // The check runs only when asked: it starts the browser's speech service, which
  // shouldn't happen just because someone opened the page.
  const [wantCheck, setWantCheck] = useDerivedState(lang, () => false);
  const avail = useAsync(Ctor?.available && wantCheck ? () => Ctor.available!({ langs: [lang], processLocally: true }) : null, [Ctor, lang, wantCheck]);
  const onDevice: "unknown" | "checking" | "yes" | "no" = !Ctor?.available ? "no" : !wantCheck ? "unknown" : avail.loading ? "checking" : avail.value === "available" ? "yes" : "no";
  React.useEffect(() => () => rec.current?.stop(), []);
  if (!Ctor) return <Alert tone="warning">This browser doesn&apos;t support speech recognition. It works in Chrome, Edge and Safari; Firefox doesn&apos;t offer it to web pages.</Alert>;
  const start = () => {
    setErr("");
    const r = new Ctor();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    if (onDevice === "yes") r.processLocally = true;
    r.onresult = (e) => {
      let fin = "", mid = "";
      for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i]; if (res.isFinal) fin += res[0].transcript; else mid += res[0].transcript; }
      if (fin) setText((t) => (t && !/\s$/.test(t) ? `${t} ` : t) + fin.trim());
      setInterim(mid);
    };
    r.onerror = (e) => { if (e.error !== "aborted") setErr(ERRORS[e.error] ?? `Recognition error: ${e.error}`); };
    r.onend = () => { setListening(false); setInterim(""); };
    rec.current = r;
    r.start();
    setListening(true);
  };
  const canStart = onDevice === "yes" || consent;
  return (
    <div className="space-y-4">
      <Field label="Language"><Select className="max-w-xs" value={lang} onChange={(e) => setLang(e.target.value)} disabled={listening}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
      {onDevice === "unknown" && (
        <Alert tone="info">
          <p>Some browsers can recognise speech on your device, so the audio never leaves it. Check whether yours can for this language before you start.</p>
          <Button className="mt-2" size="sm" variant="outline" onClick={() => setWantCheck(true)}>Check on-device support</Button>
        </Alert>
      )}
      {onDevice === "checking" && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Checking…</p>}
      {onDevice === "yes" && <Alert tone="success">Your browser can recognise this language on your device, so audio stays on this computer.</Alert>}
      {onDevice === "no" && (
        <Alert tone="warning">
          <p>Your browser doesn&apos;t offer on-device recognition for this language. To transcribe, the browser sends your microphone audio to its maker&apos;s speech service (Google for Chrome, Apple for Safari, Microsoft for Edge). This site never receives the audio.</p>
          <Checkbox className="mt-2" label="I understand, and want to use the browser's online speech service" checked={consent} onChange={setConsent} />
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {listening ? <Button variant="primary" onClick={() => rec.current?.stop()}><Square /> Stop</Button> : <Button variant="primary" onClick={start} disabled={!canStart}><Mic /> Start listening</Button>}
        {listening && <span className="flex items-center gap-2 text-sm text-danger"><span className="size-2 animate-pulse rounded-full bg-danger" /> Listening…</span>}
      </div>
      {err && <Alert tone="danger">{err}</Alert>}
      <Textarea rows={10} value={text + (interim ? (text ? " " : "") + interim : "")} onChange={(e) => setText(e.target.value)} placeholder="Your words appear here. You can edit the text." aria-label="Transcript" />
      <div className="flex flex-wrap gap-2"><CopyButton text={text} /><DownloadButton text={text} filename="transcript.txt" variant="outline" /><Button variant="ghost" onClick={() => setText("")}>Clear</Button></div>
      <p className="text-xs text-fg-muted">Say “period”, “comma” or “new line” if your browser supports spoken punctuation; support varies by browser and language.</p>
    </div>
  );
}
