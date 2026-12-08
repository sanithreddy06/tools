/** Pixel filters implemented in JS so they work in every browser (canvas `filter` isn't universal). */
export interface FilterValues {
  brightness: number; // 100 = unchanged
  contrast: number; // 100
  saturate: number; // 100
  hue: number; // degrees
  sepia: number; // 0–100
  grayscale: number; // 0–100
  invert: number; // 0–100
  blur: number; // px radius
}
export const NEUTRAL: FilterValues = { brightness: 100, contrast: 100, saturate: 100, hue: 0, sepia: 0, grayscale: 0, invert: 0, blur: 0 };

type M = number[]; // 4x5 row-major (r,g,b,a,offset), offsets in 0–255
const I: M = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
function mul(a: M, b: M): M {
  // returns a∘b (apply b first, then a)
  const r: M = new Array(20).fill(0);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 5; j++) {
      let s = j === 4 ? a[i * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) s += a[i * 5 + k] * b[k * 5 + j];
      r[i * 5 + j] = s;
    }
  }
  return r;
}
const lerpM = (a: M, b: M, t: number): M => a.map((v, i) => v + (b[i] - v) * t);
function saturateM(s: number): M {
  return [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0, 0, 0, 0, 0, 1, 0];
}
function hueM(deg: number): M {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0,
    0, 0, 0, 1, 0,
  ];
}
const SEPIA: M = [0.393, 0.769, 0.189, 0, 0, 0.349, 0.686, 0.168, 0, 0, 0.272, 0.534, 0.131, 0, 0, 0, 0, 0, 1, 0];

export function filterMatrix(f: FilterValues): M {
  let m = I;
  const b = f.brightness / 100;
  m = mul([b, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, 1, 0], m);
  const c = f.contrast / 100, o = 127.5 * (1 - c);
  m = mul([c, 0, 0, 0, o, 0, c, 0, 0, o, 0, 0, c, 0, o, 0, 0, 0, 1, 0], m);
  m = mul(saturateM(f.saturate / 100), m);
  if (f.hue) m = mul(hueM(f.hue), m);
  if (f.grayscale) m = mul(lerpM(I, saturateM(0), f.grayscale / 100), m);
  if (f.sepia) m = mul(lerpM(I, SEPIA, f.sepia / 100), m);
  if (f.invert) { const t = f.invert / 100; m = mul([1 - 2 * t, 0, 0, 0, 255 * t, 0, 1 - 2 * t, 0, 0, 255 * t, 0, 0, 1 - 2 * t, 0, 255 * t, 0, 0, 0, 1, 0], m); }
  return m;
}

export function applyMatrix(d: ImageData, m: M) {
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2], a = p[i + 3];
    p[i] = m[0] * r + m[1] * g + m[2] * b + m[3] * a + m[4];
    p[i + 1] = m[5] * r + m[6] * g + m[7] * b + m[8] * a + m[9];
    p[i + 2] = m[10] * r + m[11] * g + m[12] * b + m[13] * a + m[14];
  }
}

/** Approximate Gaussian blur: three box-blur passes (premultiplied to avoid dark fringes). */
export function blurImageData(d: ImageData, radius: number) {
  if (radius < 0.5) return;
  const { width: w, height: h, data } = d;
  const n = 3;
  const wIdeal = Math.sqrt((12 * radius * radius) / n + 1);
  let wl = Math.floor(wIdeal); if (wl % 2 === 0) wl--;
  const m = Math.round((12 * radius * radius - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
  const sizes = Array.from({ length: n }, (_, i) => (i < m ? wl : wl + 2));
  const ch = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)];
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    const a = data[i + 3] / 255;
    ch[0][j] = data[i] * a; ch[1][j] = data[i + 1] * a; ch[2][j] = data[i + 2] * a; ch[3][j] = data[i + 3];
  }
  const tmp = new Float32Array(w * h);
  for (const size of sizes) {
    const r = (size - 1) / 2;
    for (const c of ch) { boxH(c, tmp, w, h, r); boxV(tmp, c, w, h, r); }
  }
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    const a = ch[3][j];
    const k = a > 0 ? 255 / a : 0;
    data[i] = ch[0][j] * k; data[i + 1] = ch[1][j] * k; data[i + 2] = ch[2][j] * k; data[i + 3] = a;
  }
}
function boxH(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const iarr = 1 / (r + r + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = src[row] * (r + 1);
    for (let x = 0; x < r; x++) acc += src[row + Math.min(w - 1, x)];
    for (let x = 0; x < w; x++) {
      acc += src[row + Math.min(w - 1, x + r)] - src[row + Math.max(0, x - r - 1)];
      dst[row + x] = acc * iarr;
    }
  }
}
function boxV(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const iarr = 1 / (r + r + 1);
  for (let x = 0; x < w; x++) {
    let acc = src[x] * (r + 1);
    for (let y = 0; y < r; y++) acc += src[Math.min(h - 1, y) * w + x];
    for (let y = 0; y < h; y++) {
      acc += src[Math.min(h - 1, y + r) * w + x] - src[Math.max(0, y - r - 1) * w + x];
      dst[y * w + x] = acc * iarr;
    }
  }
}

export const PRESETS: Record<string, Partial<FilterValues>> = {
  None: {},
  Vivid: { saturate: 140, contrast: 110 },
  Vintage: { sepia: 45, contrast: 90, brightness: 105, saturate: 80 },
  Noir: { grayscale: 100, contrast: 135 },
  Fade: { contrast: 80, brightness: 110, saturate: 70 },
  Cool: { hue: 15, saturate: 90 },
  Warm: { sepia: 20, saturate: 120, hue: -8 },
  Invert: { invert: 100 },
};
