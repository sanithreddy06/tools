"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Highlighter, ImagePlus, MousePointer2, PenLine, Signature, Square, Trash2, Type, Undo2 } from "lucide-react";
import type { PageViewport } from "pdfjs-dist";
import { loadPdf, pdfLib, renderPage, savePdf } from "@/lib/processors/pdf/core";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Input, Label, Segmented, Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { ColourInput } from "@/components/tools/colour-input";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { parseColour } from "@/lib/processors/colour/colour";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

type Tool = "select" | "text" | "note" | "highlight" | "draw" | "image" | "signature";
type Item =
  | { id: number; page: number; kind: "text"; x: number; y: number; text: string; size: number; colour: string }
  | { id: number; page: number; kind: "rect"; x: number; y: number; w: number; h: number; colour: string; fill: boolean; opacity: number; width: number }
  | { id: number; page: number; kind: "path"; pts: [number, number][]; colour: string; width: number }
  | { id: number; page: number; kind: "image"; x: number; y: number; w: number; h: number; url: string; bytes: Uint8Array; png: boolean };

let nextId = 1;
const TOOL_OF: Record<string, Tool> = { note: "note", highlight: "highlight", text: "text", image: "image", signature: "signature", draw: "draw" };

function SignaturePad({ onDone }: { onDone: (png: Uint8Array, url: string, w: number, h: number) => void }) {
  const [mode, setMode] = React.useState<"draw" | "type">("draw");
  const [name, setName] = React.useState("");
  const [colour, setColour] = React.useState("#1a2b6d");
  const ref = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  const [dirty, setDirty] = React.useState(false);
  const switchMode = (m: "draw" | "type") => { const c = ref.current; c?.getContext("2d")?.clearRect(0, 0, c.width, c.height); setDirty(false); setMode(m); };
  const pt = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 200] as const; };
  const finish = async () => {
    const src = ref.current!;
    let c = src;
    if (mode === "type") {
      c = document.createElement("canvas"); c.width = 900; c.height = 220;
      const x = c.getContext("2d")!; x.fillStyle = colour; x.font = `italic 110px "Segoe Script", "Brush Script MT", "Snell Roundhand", cursive`; x.textBaseline = "middle"; x.fillText(name, 20, 110);
    }
    // Trim transparent edges.
    const x = c.getContext("2d")!; const d = x.getImageData(0, 0, c.width, c.height).data;
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
    for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 8) { minX = Math.min(minX, xx); maxX = Math.max(maxX, xx); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    if (maxX <= minX) return;
    const t = document.createElement("canvas"); t.width = maxX - minX + 8; t.height = maxY - minY + 8;
    t.getContext("2d")!.drawImage(c, minX - 4, minY - 4, t.width, t.height, 0, 0, t.width, t.height);
    const blob = await new Promise<Blob>((r) => t.toBlob((b) => r(b!), "image/png"));
    onDone(new Uint8Array(await blob.arrayBuffer()), URL.createObjectURL(blob), t.width, t.height);
  };
  return (
    <div className="space-y-3 rounded-lg border border-border bg-surface p-3">
      <div className="flex flex-wrap items-end gap-3"><Segmented label="Signature type" value={mode} onChange={switchMode} options={[{ value: "draw", label: "Draw" }, { value: "type", label: "Type" }]} /><ColourInput label="Ink" value={colour} onChange={setColour} className="w-40" /></div>
      {mode === "draw" ? (
        <canvas ref={ref} width={600} height={200} className="h-36 w-full touch-none rounded-md border border-dashed border-border-strong bg-white"
          onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); const x = e.currentTarget.getContext("2d")!; const [a, b] = pt(e); x.beginPath(); x.moveTo(a, b); x.strokeStyle = colour; x.lineWidth = 3; x.lineCap = "round"; x.lineJoin = "round"; }}
          onPointerMove={(e) => { if (!drawing.current) return; const x = e.currentTarget.getContext("2d")!; const [a, b] = pt(e); x.lineTo(a, b); x.stroke(); setDirty(true); }}
          onPointerUp={() => (drawing.current = false)} aria-label="Draw your signature" />
      ) : <><canvas ref={ref} width={600} height={200} className="hidden" /><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Type your name" aria-label="Your name" /><p className="text-3xl" style={{ color: colour, fontFamily: `"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive`, fontStyle: "italic" }}>{name || "Your signature"}</p></>}
      <div className="flex gap-2"><Button variant="primary" size="sm" onClick={finish} disabled={mode === "draw" ? !dirty : !name.trim()}>Use this signature</Button>{mode === "draw" && <Button size="sm" variant="ghost" onClick={() => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, 600, 200); setDirty(false); }}>Clear</Button>}</div>
      <p className="text-xs text-fg-muted">Then click on the page where it should go. This is a visual signature, not a certificate-based digital signature.</p>
    </div>
  );
}

export default function PdfEditorEngine({ tool: def }: EngineProps) {
  const job = useJob<Blob>();
  const [items, setItems] = React.useState<Item[]>([]);
  const { file, pdf, input } = usePdfInput(() => { job.reset(); setItems([]); });
  const doc = pdf.doc;
  const [tool, setTool] = React.useState<Tool>(TOOL_OF[cfg(def, "tool", "text")] ?? "text");
  const [pageN, setPageN] = React.useState(1);
  const [vp, setVp] = React.useState<PageViewport | null>(null);
  const [bg, setBg] = React.useState<string | null>(null);
  const [sel, setSel] = React.useState<number | null>(null);
  const [colour, setColour] = React.useState("#c0392b");
  const [size, setSize] = React.useState(14);
  const [stroke, setStroke] = React.useState(2);
  const [text, setText] = React.useState("Your text");
  const [pending, setPending] = React.useState<{ bytes: Uint8Array; url: string; w: number; h: number; png: boolean } | null>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const drag = React.useRef<{ mode: "move" | "rect" | "path"; id: number; sx: number; sy: number; orig?: Item } | null>(null);

  React.useEffect(() => {
    if (!doc) return;
    let live = true;
    doc.getPage(pageN).then(async (p) => {
      const v = p.getViewport({ scale: 1 });
      const c = await renderPage(p, 2);
      if (live) { setVp(v); setBg(c.toDataURL("image/jpeg", 0.9)); }
    });
    return () => { live = false; };
  }, [doc, pageN]);

  const toPage = (e: React.PointerEvent | React.MouseEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * vp!.width, ((e.clientY - r.top) / r.height) * vp!.height];
  };
  type NewItem = Item extends infer T ? (T extends Item ? Omit<T, "id" | "page"> : never) : never;
  const add = (it: NewItem) => { const id = nextId++; setItems((xs) => [...xs, { ...it, id, page: pageN } as Item]); setSel(id); return id; };
  const update = (id: number, patch: Partial<Item>) => setItems((xs) => xs.map((x) => (x.id === id ? ({ ...x, ...patch } as Item) : x)));

  const onDown = (e: React.PointerEvent) => {
    if (!vp) return;
    const [x, y] = toPage(e);
    svg.current!.setPointerCapture(e.pointerId);
    if (tool === "text") { add({ kind: "text", x, y, text: text || "Text", size, colour }); setTool("select"); }
    else if (tool === "image" || tool === "signature") {
      if (!pending) return;
      const w = Math.min(tool === "signature" ? 160 : 200, pending.w), h = (w * pending.h) / pending.w;
      add({ kind: "image", x: x - w / 2, y: y - h / 2, w, h, url: pending.url, bytes: pending.bytes, png: pending.png });
      setTool("select");
    } else if (tool === "highlight" || tool === "note") {
      const id = add({ kind: "rect", x, y, w: 0, h: 0, colour: tool === "highlight" ? "#ffe14d" : colour, fill: tool === "highlight", opacity: tool === "highlight" ? 0.4 : 1, width: stroke });
      drag.current = { mode: "rect", id, sx: x, sy: y };
    } else if (tool === "draw") {
      const id = add({ kind: "path", pts: [[x, y]], colour, width: stroke });
      drag.current = { mode: "path", id, sx: x, sy: y };
    } else setSel(null);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || !vp) return;
    const [x, y] = toPage(e);
    if (d.mode === "rect") update(d.id, { x: Math.min(d.sx, x), y: Math.min(d.sy, y), w: Math.abs(x - d.sx), h: Math.abs(y - d.sy) } as Partial<Item>);
    else if (d.mode === "path") setItems((xs) => xs.map((it) => (it.id === d.id && it.kind === "path" ? { ...it, pts: [...it.pts, [x, y]] } : it)));
    else if (d.mode === "move" && d.orig) {
      const dx = x - d.sx, dy = y - d.sy, o = d.orig;
      if (o.kind === "path") update(d.id, { pts: o.pts.map(([a, b]) => [a + dx, b + dy]) } as Partial<Item>);
      else update(d.id, { x: o.x + dx, y: o.y + dy } as Partial<Item>);
    }
  };
  const onUp = () => {
    const d = drag.current; drag.current = null;
    if (d?.mode === "rect") setItems((xs) => xs.filter((x) => !(x.id === d.id && x.kind === "rect" && (x.w < 3 || x.h < 3))));
  };
  const startMove = (e: React.PointerEvent, it: Item) => {
    if (tool !== "select") return;
    e.stopPropagation(); setSel(it.id);
    const [x, y] = toPage(e); svg.current!.setPointerCapture(e.pointerId);
    drag.current = { mode: "move", id: it.id, sx: x, sy: y, orig: it };
  };
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.key === "Delete" || e.key === "Backspace") && sel && !(e.target as HTMLElement).closest("input,textarea")) setItems((xs) => xs.filter((x) => x.id !== sel)); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [sel]);

  const pickImage = async (f: File | undefined) => {
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    const png = bytes[0] === 0x89 && bytes[1] === 0x50, jpg = bytes[0] === 0xff && bytes[1] === 0xd8;
    if (!png && !jpg) return alertMsg("Use a PNG or JPG image.");
    const url = URL.createObjectURL(f);
    const img = new Image(); img.src = url; await img.decode();
    setPending({ bytes, url, w: img.naturalWidth, h: img.naturalHeight, png });
  };
  const [msg, alertMsg] = React.useState("");

  const save = () => job.run(async () => {
    const lib = await pdfLib();
    const d = await loadPdf(file!, { password: pdf.password });
    const font = await d.embedFont(lib.StandardFonts.Helvetica);
    const cache = new Map<string, Awaited<ReturnType<typeof d.embedPng>>>();
    for (const n of [...new Set(items.map((i) => i.page))]) {
      const page = d.getPage(n - 1);
      const v = (await doc!.getPage(n)).getViewport({ scale: 1 });
      const rot = lib.degrees(page.getRotation().angle);
      const P = (x: number, y: number) => { const [a, b] = v.convertToPdfPoint(x, y); return { x: a, y: b }; };
      const rgb = (c: string) => { const p = parseColour(c) ?? { r: 0, g: 0, b: 0, a: 1 }; return lib.rgb(p.r / 255, p.g / 255, p.b / 255); };
      for (const it of items.filter((i) => i.page === n)) {
        if (it.kind === "text") {
          const safe = [...it.text].map((ch) => { try { font.encodeText(ch); return ch; } catch { return "?"; } }).join("");
          safe.split("\n").forEach((line, li) => page.drawText(line, { ...P(it.x, it.y + it.size * 0.8 + li * it.size * 1.2), size: it.size, font, color: rgb(it.colour), rotate: rot }));
        } else if (it.kind === "rect") {
          page.drawRectangle({ ...P(it.x, it.y + it.h), width: it.w, height: it.h, rotate: rot, ...(it.fill ? { color: rgb(it.colour), opacity: it.opacity, blendMode: lib.BlendMode.Multiply } : { borderColor: rgb(it.colour), borderWidth: it.width, borderOpacity: it.opacity }) });
        } else if (it.kind === "path") {
          for (let k = 1; k < it.pts.length; k++) page.drawLine({ start: P(...it.pts[k - 1]), end: P(...it.pts[k]), thickness: it.width, color: rgb(it.colour), lineCap: lib.LineCapStyle.Round });
        } else {
          const key = it.url;
          let img = cache.get(key);
          if (!img) { img = it.png ? await d.embedPng(it.bytes) : await d.embedJpg(it.bytes); cache.set(key, img); }
          page.drawImage(img, { ...P(it.x, it.y + it.h), width: it.w, height: it.h, rotate: rot });
        }
      }
    }
    return savePdf(d);
  });
  const selected = items.find((i) => i.id === sel);
  const TOOLS: { id: Tool; label: string; icon: React.ReactNode }[] = [
    { id: "select", label: "Select / move", icon: <MousePointer2 /> }, { id: "text", label: "Text", icon: <Type /> }, { id: "note", label: "Box", icon: <Square /> },
    { id: "highlight", label: "Highlight", icon: <Highlighter /> }, { id: "draw", label: "Draw", icon: <PenLine /> }, { id: "image", label: "Image", icon: <ImagePlus /> }, { id: "signature", label: "Signature", icon: <Signature /> },
  ];
  return (
    <div className="space-y-4">
      {input}
      {msg && <Alert tone="warning">{msg}</Alert>}
      {doc && vp && bg && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1.5">
              {TOOLS.map((t) => <Button key={t.id} size="sm" variant={tool === t.id ? "primary" : "ghost"} onClick={() => setTool(t.id)} aria-pressed={tool === t.id}>{t.icon}<span className="hidden sm:inline">{t.label}</span></Button>)}
              <span className="ml-auto flex items-center gap-1">
                <Button size="icon-sm" variant="ghost" aria-label="Undo" onClick={() => setItems((x) => x.slice(0, -1))} disabled={!items.length}><Undo2 /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Previous page" disabled={pageN <= 1} onClick={() => setPageN((p) => p - 1)}><ChevronLeft /></Button>
                <span className="text-xs tabular-nums">{pageN}/{doc.numPages}</span>
                <Button size="icon-sm" variant="ghost" aria-label="Next page" disabled={pageN >= doc.numPages} onClick={() => setPageN((p) => p + 1)}><ChevronRight /></Button>
              </span>
            </div>
            <div className="overflow-auto rounded-lg border border-border bg-surface-3 p-3">
              <div className="relative mx-auto max-w-3xl shadow-md" style={{ aspectRatio: `${vp.width}/${vp.height}` }}>
                <img src={bg} alt={`Page ${pageN}`} className="absolute inset-0 h-full w-full select-none" draggable={false} />
                <svg ref={svg} viewBox={`0 0 ${vp.width} ${vp.height}`} className={cn("absolute inset-0 h-full w-full touch-none", tool === "select" ? "cursor-default" : "cursor-crosshair")} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
                  {items.filter((i) => i.page === pageN).map((it) => {
                    const on = it.id === sel;
                    const common = { onPointerDown: (e: React.PointerEvent) => startMove(e, it), style: { cursor: tool === "select" ? "move" : undefined } };
                    if (it.kind === "text") return <text key={it.id} {...common} x={it.x} y={it.y + it.size * 0.8} fontSize={it.size} fill={it.colour} fontFamily="Helvetica, Arial, sans-serif" className={on ? "outline-dashed" : ""} style={{ ...common.style, whiteSpace: "pre" }}>{it.text.split("\n").map((l, i) => <tspan key={i} x={it.x} dy={i ? it.size * 1.2 : 0}>{l}</tspan>)}</text>;
                    if (it.kind === "rect") return <rect key={it.id} {...common} x={it.x} y={it.y} width={it.w} height={it.h} fill={it.fill ? it.colour : "transparent"} fillOpacity={it.fill ? it.opacity : 0} stroke={it.fill ? (on ? "#000" : "none") : it.colour} strokeWidth={it.fill ? 0.5 : it.width} strokeDasharray={on && it.fill ? "3 2" : undefined} style={{ ...common.style, mixBlendMode: it.fill ? "multiply" : undefined }} />;
                    if (it.kind === "path") return <polyline key={it.id} {...common} points={it.pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={it.colour} strokeWidth={it.width} strokeLinecap="round" strokeLinejoin="round" opacity={on ? 0.7 : 1} />;
                    return <g key={it.id} {...common}><image href={it.url} x={it.x} y={it.y} width={it.w} height={it.h} preserveAspectRatio="none" />{on && <rect x={it.x} y={it.y} width={it.w} height={it.h} fill="none" stroke="#1f7a5c" strokeDasharray="4 3" />}</g>;
                  })}
                </svg>
              </div>
            </div>
          </div>
          <aside className="space-y-3">
            {(tool === "text" || selected?.kind === "text") && <div className="space-y-1.5"><Label htmlFor="ed-t">Text</Label><textarea id="ed-t" rows={3} className="w-full rounded-md border border-border-strong bg-surface p-2 text-sm" value={selected?.kind === "text" ? selected.text : text} onChange={(e) => (selected?.kind === "text" ? update(selected.id, { text: e.target.value } as Partial<Item>) : setText(e.target.value))} /></div>}
            {(tool === "text" || selected?.kind === "text") && <Slider label="Font size" value={selected?.kind === "text" ? selected.size : size} min={6} max={72} onChange={(v) => (selected?.kind === "text" ? update(selected.id, { size: v } as Partial<Item>) : setSize(v))} format={(v) => `${v} pt`} />}
            {(["text", "note", "draw"].includes(tool) || (selected && selected.kind !== "image")) && <ColourInput label="Colour" value={selected && "colour" in selected ? selected.colour : colour} onChange={(v) => (selected && "colour" in selected ? update(selected.id, { colour: v } as Partial<Item>) : setColour(v))} />}
            {(tool === "draw" || tool === "note") && <Slider label="Line width" value={stroke} min={0.5} max={12} step={0.5} onChange={setStroke} format={(v) => `${v} pt`} />}
            {selected?.kind === "image" && <Slider label="Image width" value={Math.round(selected.w)} min={10} max={Math.round(vp.width)} onChange={(w) => update(selected.id, { w, h: (w * selected.h) / selected.w } as Partial<Item>)} format={(v) => `${v} pt`} />}
            {tool === "image" && <div className="space-y-1.5"><Label htmlFor="ed-img">Image (PNG or JPG)</Label><Input id="ed-img" type="file" accept="image/png,image/jpeg" onChange={(e) => pickImage(e.target.files?.[0])} />{pending && <p className="text-xs text-fg-muted">Now click on the page to place it.</p>}</div>}
            {tool === "signature" && <SignaturePad onDone={(bytes, url, w, h) => setPending({ bytes, url, w, h, png: true })} />}
            {selected && <Button size="sm" variant="outline" onClick={() => setItems((x) => x.filter((i) => i.id !== selected.id))}><Trash2 /> Delete selected</Button>}
            <p className="text-xs text-fg-muted">{tool === "select" ? "Drag items to move them. Delete removes the selected item." : tool === "highlight" || tool === "note" ? "Drag on the page to draw a rectangle." : tool === "draw" ? "Draw freehand on the page." : "Click on the page to place."}</p>
            <div className="border-t border-border pt-3"><Button variant="primary" className="w-full" onClick={save} disabled={!items.length || job.running}>Save PDF ({items.length} change{items.length === 1 ? "" : "s"})</Button></div>
            <JobStatus state={job.state} />
            {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-edited.pdf`} blob={job.state.result} originalSize={file.size} />}
            <p className="text-xs text-fg-muted">Additions are drawn into the page content so they look the same everywhere. Text uses Helvetica (Latin characters only; others become “?”).</p>
          </aside>
        </div>
      )}
    </div>
  );
}
