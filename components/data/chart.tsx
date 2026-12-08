"use client";
import * as React from "react";

export interface Series { name: string; values: number[] }
export type ChartKind = "bar" | "line" | "pie";

const W = 760, H = 380, PAD = { l: 64, r: 16, t: 16, b: 72 };
const fmt = (n: number) => Math.abs(n) >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : `${+n.toFixed(2)}`;
const color = (i: number) => `var(--series-${(i % 8) + 1})`;

function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) { max = min + 1; }
  const span = max - min, step0 = span / count, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

/** Small dependency-free SVG chart: bars, lines or a donut. One y-axis only. */
export const Chart = React.forwardRef<SVGSVGElement, { kind: ChartKind; labels: string[]; series: Series[]; title?: string }>(function Chart({ kind, labels, series, title }, ref) {
  const [hover, setHover] = React.useState<number | null>(null);
  if (!labels.length || !series.length) return null;
  if (kind === "pie") {
    const vals = series[0].values.map((v) => Math.max(0, v));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    let a0 = -Math.PI / 2;
    const cx = 200, cy = H / 2, R = 150, r = 90;
    return (
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title ?? "Pie chart"} xmlns="http://www.w3.org/2000/svg">
        {vals.map((v, i) => {
          const a1 = a0 + (v / total) * Math.PI * 2;
          const big = a1 - a0 > Math.PI ? 1 : 0;
          const p = (ang: number, rad: number) => `${cx + rad * Math.cos(ang)} ${cy + rad * Math.sin(ang)}`;
          const d = v >= total ? `M ${p(0, R)} A ${R} ${R} 0 1 1 ${p(Math.PI, R)} A ${R} ${R} 0 1 1 ${p(0, R)} M ${p(0, r)} A ${r} ${r} 0 1 0 ${p(Math.PI, r)} A ${r} ${r} 0 1 0 ${p(0, r)} Z`
            : `M ${p(a0, R)} A ${R} ${R} 0 ${big} 1 ${p(a1, R)} L ${p(a1, r)} A ${r} ${r} 0 ${big} 0 ${p(a0, r)} Z`;
          a0 = a1;
          return <path key={i} d={d} fill={color(i)} stroke="var(--surface)" strokeWidth={2} opacity={hover === null || hover === i ? 1 : 0.45} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}><title>{`${labels[i]}: ${v.toLocaleString()} (${((v / total) * 100).toFixed(1)}%)`}</title></path>;
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize={22} fontWeight={600} fill="var(--fg)">{hover === null ? fmt(total) : `${((vals[hover] / total) * 100).toFixed(1)}%`}</text>
        <text x={cx} y={cy + 18} textAnchor="middle" fontSize={12} fill="var(--fg-muted)">{hover === null ? "total" : labels[hover].slice(0, 22)}</text>
        {labels.map((l, i) => (
          <g key={i} transform={`translate(400 ${30 + i * 24})`}>
            <rect width={12} height={12} rx={3} fill={color(i)} y={-10} />
            <text x={20} fontSize={13} fill="var(--fg)">{l.length > 28 ? `${l.slice(0, 27)}…` : l}</text>
            <text x={340} fontSize={13} fill="var(--fg-muted)" textAnchor="end">{((vals[i] / total) * 100).toFixed(1)}%</text>
          </g>
        ))}
      </svg>
    );
  }
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all));
  const y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + ih - ((v - y0) / (y1 - y0 || 1)) * ih;
  const band = iw / labels.length;
  const x = (i: number) => PAD.l + band * i + band / 2;
  const every = Math.ceil(labels.length / 24);
  const legend = series.length > 1;
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H + (legend ? 28 : 0)}`} className="w-full" role="img" aria-label={title ?? `${kind} chart`} xmlns="http://www.w3.org/2000/svg" onPointerLeave={() => setHover(null)}>
      {ticks.map((t) => <g key={t}><line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={t === 0 ? 1.5 : 1} /><text x={PAD.l - 8} y={y(t) + 4} fontSize={11} textAnchor="end" fill="var(--fg-muted)">{fmt(t)}</text></g>)}
      {labels.map((l, i) => i % every === 0 && <text key={i} transform={`translate(${x(i)} ${H - PAD.b + 14}) rotate(${labels.length > 8 ? -35 : 0})`} fontSize={11} textAnchor={labels.length > 8 ? "end" : "middle"} fill="var(--fg-muted)">{l.length > 14 ? `${l.slice(0, 13)}…` : l}</text>)}
      {labels.map((_, i) => <rect key={`h${i}`} x={PAD.l + band * i} y={PAD.t} width={band} height={ih} fill={hover === i ? "var(--surface-3)" : "transparent"} opacity={0.5} onPointerEnter={() => setHover(i)} />)}
      {kind === "bar" && series.map((s, si) => {
        const bw = Math.max(1, (band * 0.72) / series.length);
        return s.values.map((v, i) => {
          const bx = PAD.l + band * i + band * 0.14 + bw * si, top = y(Math.max(0, v)), h = Math.abs(y(v) - y(0));
          return <rect key={`${si}-${i}`} x={bx + 1} y={top} width={Math.max(1, bw - 2)} height={Math.max(0, h)} rx={Math.min(4, bw / 3)} fill={color(si)} pointerEvents="none" />;
        });
      })}
      {kind === "line" && series.map((s, si) => (
        <g key={si} pointerEvents="none">
          <path d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(" ")} fill="none" stroke={color(si)} strokeWidth={2} strokeLinejoin="round" />
          {labels.length <= 40 && s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={color(si)} stroke="var(--surface)" strokeWidth={2} />)}
        </g>
      ))}
      {hover !== null && (() => {
        const lines = [labels[hover], ...series.map((s) => `${s.name}: ${s.values[hover]?.toLocaleString()}`)];
        const bx = Math.min(x(hover) + 10, W - 190), by = PAD.t + 6;
        return <g pointerEvents="none"><rect x={bx} y={by} width={180} height={lines.length * 17 + 10} rx={6} fill="var(--surface)" stroke="var(--border-strong)" />{lines.map((t, k) => <text key={k} x={bx + 10} y={by + 19 + k * 17} fontSize={12} fontWeight={k ? 400 : 600} fill="var(--fg)">{t.length > 26 ? `${t.slice(0, 25)}…` : t}</text>)}</g>;
      })()}
      {legend && series.map((s, i) => <g key={i} transform={`translate(${PAD.l + i * 170} ${H + 14})`}><rect width={12} height={12} rx={3} y={-10} fill={color(i)} /><text x={18} fontSize={12} fill="var(--fg)">{s.name.slice(0, 22)}</text></g>)}
    </svg>
  );
});

/** Serialises a rendered chart with CSS variables resolved, for SVG/PNG export. */
export function chartSvgText(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const cs = getComputedStyle(svg);
  const resolve = (v: string) => v.replace(/var\((--[\w-]+)\)/g, (_, n) => cs.getPropertyValue(n).trim() || "#888");
  clone.querySelectorAll("*").forEach((el) => {
    for (const a of ["fill", "stroke"]) { const v = el.getAttribute(a); if (v?.includes("var(")) el.setAttribute(a, resolve(v)); }
  });
  clone.setAttribute("font-family", "system-ui, sans-serif");
  const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bg.setAttribute("width", "100%"); bg.setAttribute("height", "100%"); bg.setAttribute("fill", resolve("var(--surface)"));
  clone.insertBefore(bg, clone.firstChild);
  return new XMLSerializer().serializeToString(clone);
}

export async function chartPng(svg: SVGSVGElement, scale = 2): Promise<Blob> {
  const text = chartSvgText(svg);
  const vb = svg.viewBox.baseVal;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = vb.width * scale; c.height = vb.height * scale;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("PNG export failed"))), "image/png"));
}
