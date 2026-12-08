import { rgbToOklab, type RGB } from "@/lib/processors/colour/colour";

/**
 * Dominant colours via k-means++ in OKLab (deterministic seeding from the
 * most frequent colour). Transparent pixels are ignored.
 */
export function extractPalette(data: ImageData, k = 6, iterations = 12): { colour: RGB; share: number }[] {
  const pts: [number, number, number][] = [];
  const rgb: [number, number, number][] = [];
  const d = data.data;
  const step = Math.max(1, Math.floor(d.length / 4 / 40000));
  for (let i = 0; i < d.length; i += 4 * step) {
    if (d[i + 3] < 128) continue;
    const c = { r: d[i], g: d[i + 1], b: d[i + 2], a: 1 };
    const o = rgbToOklab(c);
    pts.push([o.l, o.a, o.b]);
    rgb.push([d[i], d[i + 1], d[i + 2]]);
  }
  if (!pts.length) return [];
  k = Math.min(k, pts.length);
  const dist = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // k-means++ with deterministic farthest-point choice.
  const centres: number[][] = [pts[Math.floor(pts.length / 2)].slice()];
  const minD = new Float64Array(pts.length).fill(Infinity);
  while (centres.length < k) {
    const last = centres[centres.length - 1];
    let best = 0, bestD = -1;
    for (let i = 0; i < pts.length; i++) {
      minD[i] = Math.min(minD[i], dist(pts[i], last));
      if (minD[i] > bestD) { bestD = minD[i]; best = i; }
    }
    centres.push(pts[best].slice());
  }
  const assign = new Int32Array(pts.length);
  for (let it = 0; it < iterations; it++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pts.length; i++) {
      let bi = 0, bd = Infinity;
      for (let j = 0; j < centres.length; j++) { const dd = dist(pts[i], centres[j]); if (dd < bd) { bd = dd; bi = j; } }
      assign[i] = bi;
      const s = sums[bi]; s[0] += pts[i][0]; s[1] += pts[i][1]; s[2] += pts[i][2]; s[3]++;
    }
    centres.forEach((c, j) => { const s = sums[j]; if (s[3]) { c[0] = s[0] / s[3]; c[1] = s[1] / s[3]; c[2] = s[2] / s[3]; } });
  }
  // Average actual sRGB values per cluster for display accuracy.
  const acc = centres.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < pts.length; i++) { const a = acc[assign[i]]; a[0] += rgb[i][0]; a[1] += rgb[i][1]; a[2] += rgb[i][2]; a[3]++; }
  return acc
    .filter((a) => a[3] > 0)
    .map((a) => ({ colour: { r: Math.round(a[0] / a[3]), g: Math.round(a[1] / a[3]), b: Math.round(a[2] / a[3]), a: 1 }, share: a[3] / pts.length }))
    .sort((x, y) => y.share - x.share);
}
