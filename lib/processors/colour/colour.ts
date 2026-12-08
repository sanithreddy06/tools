import { CSS_NAMED } from "./names";

/** sRGB colour, channels 0–255 (r,g,b) and alpha 0–1. */
export interface RGB {
  r: number;
  g: number;
  b: number;
  a: number;
}
export interface HSL {
  h: number;
  s: number;
  l: number;
  a: number;
}

const clamp = (v: number, lo = 0, hi = 255) => Math.min(hi, Math.max(lo, v));
const round = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;

export function parseColour(input: string): RGB | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  if (CSS_NAMED[s]) return parseColour(CSS_NAMED[s]);
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  let m = s.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? round(parseInt(h.slice(6, 8), 16) / 255, 3) : 1 };
  }
  const num = (v: string, max: number) => (v.endsWith("%") ? (parseFloat(v) / 100) * max : parseFloat(v));
  const alpha = (v?: string) => (v === undefined ? 1 : clamp(v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v), 0, 1));
  m = s.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { r: clamp(Math.round(num(m[1], 255))), g: clamp(Math.round(num(m[2], 255))), b: clamp(Math.round(num(m[3], 255))), a: alpha(m[4]) };
  m = s.match(/^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { ...hslToRgb({ h: parseFloat(m[1]), s: parseFloat(m[2]), l: parseFloat(m[3]), a: 1 }), a: alpha(m[4]) };
  // Bare "r, g, b" or "r g b"
  m = s.match(/^(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})$/);
  if (m) return { r: clamp(+m[1]), g: clamp(+m[2]), b: clamp(+m[3]), a: 1 };
  // Bare "h, s%, l%"
  m = s.match(/^(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%$/);
  if (m) return hslToRgb({ h: +m[1], s: +m[2], l: +m[3], a: 1 });
  m = s.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+(-?[\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const L = m[1].endsWith("%") ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    return { ...oklchToRgb({ l: L, c: parseFloat(m[2]), h: parseFloat(m[3]) }), a: alpha(m[4]) };
  }
  return null;
}

export function rgbToHex({ r, g, b, a }: RGB, withAlpha = a < 1): string {
  const h = (v: number) => Math.round(clamp(v)).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}${withAlpha ? h(a * 255) : ""}`;
}

export function rgbToHsl({ r, g, b, a }: RGB): HSL {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h *= 60;
  }
  return { h: round(h, 1), s: round(s * 100, 1), l: round(l * 100, 1), a };
}

export function hslToRgb({ h, s, l, a }: HSL): RGB {
  const S = clamp(s, 0, 100) / 100, L = clamp(l, 0, 100) / 100;
  const k = (n: number) => (n + (((h % 360) + 360) % 360) / 30) % 12;
  const f = (n: number) => L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255), a };
}

export function rgbToHsv({ r, g, b }: RGB): { h: number; s: number; v: number } {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) h = (max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4) * 60;
  return { h: round(h, 1), s: round(max ? (d / max) * 100 : 0, 1), v: round(max * 100, 1) };
}

export function rgbToCmyk({ r, g, b }: RGB): { c: number; m: number; y: number; k: number } {
  const R = r / 255, G = g / 255, B = b / 255;
  const k = 1 - Math.max(R, G, B);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  return { c: round(((1 - R - k) / (1 - k)) * 100), m: round(((1 - G - k) / (1 - k)) * 100), y: round(((1 - B - k) / (1 - k)) * 100), k: round(k * 100) };
}

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number) => clamp(Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255));

export function rgbToOklab({ r, g, b }: RGB): { l: number; a: number; b: number } {
  const R = toLinear(r), G = toLinear(g), B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s };
}

export function oklabToRgb(L: number, A: number, B: number): RGB {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: 1,
  };
}

export function rgbToOklch(c: RGB): { l: number; c: number; h: number } {
  const { l, a, b } = rgbToOklab(c);
  const ch = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: round(l, 4), c: round(ch, 4), h: round(ch < 1e-4 ? 0 : h, 2) };
}

export function oklchToRgb({ l, c, h }: { l: number; c: number; h: number }): RGB {
  const r = (h * Math.PI) / 180;
  return oklabToRgb(l, c * Math.cos(r), c * Math.sin(r));
}

/** WCAG 2.x relative luminance. */
export function luminance({ r, g, b }: RGB): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** Composites a translucent colour over an opaque background. */
export function over(fg: RGB, bg: RGB): RGB {
  return { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 };
}

export function contrastRatio(fg: RGB, bg: RGB): number {
  const f = fg.a < 1 ? over(fg, bg) : fg;
  const L1 = luminance(f), L2 = luminance(bg);
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
}

export function wcagLevels(ratio: number) {
  return { aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5, ui: ratio >= 3 };
}

/** Adjusts lightness (in OKLCH) until the colour reaches a target contrast against bg. */
export function suggestContrast(fg: RGB, bg: RGB, target = 4.5): RGB | null {
  const o = rgbToOklch(fg);
  const bgLight = luminance(bg) > 0.18;
  for (let i = 0; i <= 100; i++) {
    const l = bgLight ? o.l - i * 0.01 : o.l + i * 0.01;
    if (l < 0 || l > 1) break;
    const c = oklchToRgb({ ...o, l });
    if (contrastRatio(c, bg) >= target) return c;
  }
  return null;
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return { r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t), a: a.a + (b.a - a.a) * t };
}

export function interpolate(a: RGB, b: RGB, t: number, space: "srgb" | "oklch" | "hsl" | "oklab" = "oklab"): RGB {
  if (space === "srgb") return mix(a, b, t);
  if (space === "hsl") {
    const A = rgbToHsl(a), B = rgbToHsl(b);
    let dh = B.h - A.h;
    if (Math.abs(dh) > 180) dh -= Math.sign(dh) * 360;
    return hslToRgb({ h: A.h + dh * t, s: A.s + (B.s - A.s) * t, l: A.l + (B.l - A.l) * t, a: 1 });
  }
  if (space === "oklch") {
    const A = rgbToOklch(a), B = rgbToOklch(b);
    let dh = B.h - A.h;
    if (Math.abs(dh) > 180) dh -= Math.sign(dh) * 360;
    return oklchToRgb({ l: A.l + (B.l - A.l) * t, c: A.c + (B.c - A.c) * t, h: A.h + dh * t });
  }
  const A = rgbToOklab(a), B = rgbToOklab(b);
  return oklabToRgb(A.l + (B.l - A.l) * t, A.a + (B.a - A.a) * t, A.b + (B.b - A.b) * t);
}

export function rotateHue(c: RGB, deg: number): RGB {
  const h = rgbToHsl(c);
  return hslToRgb({ ...h, h: (h.h + deg + 360) % 360 });
}

export type Harmony = "complementary" | "split" | "analogous" | "triadic" | "tetradic" | "square";
export function harmony(c: RGB, kind: Harmony): RGB[] {
  const offsets: Record<Harmony, number[]> = {
    complementary: [0, 180],
    split: [0, 150, 210],
    analogous: [-30, 0, 30],
    triadic: [0, 120, 240],
    tetradic: [0, 60, 180, 240],
    square: [0, 90, 180, 270],
  };
  return offsets[kind].map((o) => rotateHue(c, o));
}

export function shades(c: RGB, n = 10): RGB[] {
  return Array.from({ length: n }, (_, i) => mix(c, { r: 0, g: 0, b: 0, a: 1 }, i / n));
}
export function tints(c: RGB, n = 10): RGB[] {
  return Array.from({ length: n }, (_, i) => mix(c, { r: 255, g: 255, b: 255, a: 1 }, i / n));
}

/** Perceptual distance (Euclidean in OKLab). */
export function deltaE(a: RGB, b: RGB): number {
  const A = rgbToOklab(a), B = rgbToOklab(b);
  return Math.hypot(A.l - B.l, A.a - B.a, A.b - B.b);
}

export function nearestNamed(c: RGB, n = 5): { name: string; hex: string; distance: number }[] {
  const seen = new Set<string>();
  return Object.entries(CSS_NAMED)
    .filter(([name, hex]) => !(name.includes("grey") && CSS_NAMED[name.replace("grey", "gray")] === hex))
    .map(([name, hex]) => ({ name, hex, distance: deltaE(c, parseColour(hex)!) }))
    .sort((a, b) => a.distance - b.distance)
    .filter((x) => (seen.has(x.hex) ? false : (seen.add(x.hex), true)))
    .slice(0, n);
}

/**
 * Colour-vision-deficiency simulation (Machado, Oliveira & Fernandes 2009,
 * severity 1.0), applied in linear RGB. Achromatopsia uses luminance.
 */
export const CVD: Record<string, number[] | null> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  achromatopsia: null,
};

export function simulateCvd(c: RGB, kind: keyof typeof CVD): RGB {
  const R = toLinear(c.r), G = toLinear(c.g), B = toLinear(c.b);
  const m = CVD[kind];
  if (!m) {
    const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    return { r: fromLinear(y), g: fromLinear(y), b: fromLinear(y), a: c.a };
  }
  const f = (v: number) => fromLinear(Math.min(1, Math.max(0, v)));
  return { r: f(m[0] * R + m[1] * G + m[2] * B), g: f(m[3] * R + m[4] * G + m[5] * B), b: f(m[6] * R + m[7] * G + m[8] * B), a: c.a };
}

/** Lookup tables for fast per-pixel CVD simulation on images. */
export function cvdLut(): { toLin: Float32Array; fromLin: (v: number) => number } {
  const toLin = new Float32Array(256);
  for (let i = 0; i < 256; i++) toLin[i] = toLinear(i);
  return { toLin, fromLin: (v: number) => fromLinear(Math.min(1, Math.max(0, v))) };
}

export const fmt = {
  hex: (c: RGB) => rgbToHex(c),
  rgb: (c: RGB) => (c.a < 1 ? `rgb(${c.r} ${c.g} ${c.b} / ${round(c.a, 2)})` : `rgb(${c.r}, ${c.g}, ${c.b})`),
  hsl: (c: RGB) => {
    const h = rgbToHsl(c);
    return c.a < 1 ? `hsl(${round(h.h)} ${round(h.s)}% ${round(h.l)}% / ${round(c.a, 2)})` : `hsl(${round(h.h)}, ${round(h.s)}%, ${round(h.l)}%)`;
  },
  hsv: (c: RGB) => {
    const h = rgbToHsv(c);
    return `hsv(${round(h.h)}, ${round(h.s)}%, ${round(h.v)}%)`;
  },
  cmyk: (c: RGB) => {
    const k = rgbToCmyk(c);
    return `cmyk(${k.c}%, ${k.m}%, ${k.y}%, ${k.k}%)`;
  },
  oklch: (c: RGB) => {
    const o = rgbToOklch(c);
    return `oklch(${round(o.l * 100, 1)}% ${round(o.c, 3)} ${round(o.h, 1)})`;
  },
};

/** Readable text colour (black or white) for a background. */
export function textOn(bg: RGB): "#000000" | "#ffffff" {
  return contrastRatio({ r: 0, g: 0, b: 0, a: 1 }, bg) >= contrastRatio({ r: 255, g: 255, b: 255, a: 1 }, bg) ? "#000000" : "#ffffff";
}
