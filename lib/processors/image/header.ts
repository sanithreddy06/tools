/** Reads structural details from image headers without decoding pixels. */
export interface ImageHeader { width?: number; height?: number; details: [string, string][]; structure: string[] }

const PNG_COLOUR: Record<number, string> = { 0: "Greyscale", 2: "Truecolour (RGB)", 3: "Indexed (palette)", 4: "Greyscale + alpha", 6: "Truecolour + alpha (RGBA)" };

export function parseImageHeader(b: Uint8Array, id: string): ImageHeader {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: ImageHeader = { details: [], structure: [] };
  try {
    if (id === "png") {
      let p = 8;
      const chunks: Record<string, number> = {};
      while (p + 8 <= b.length) {
        const len = dv.getUint32(p), type = String.fromCharCode(...b.subarray(p + 4, p + 8));
        chunks[type] = (chunks[type] ?? 0) + 1;
        if (type === "IHDR") {
          out.width = dv.getUint32(p + 8); out.height = dv.getUint32(p + 12);
          out.details.push(["Bit depth", String(b[p + 16])], ["Colour type", PNG_COLOUR[b[p + 17]] ?? String(b[p + 17])], ["Interlaced", b[p + 20] ? "Adam7" : "No"]);
        }
        if (type === "acTL") out.details.push(["Animated (APNG)", `${dv.getUint32(p + 8)} frames`]);
        if (type === "pHYs" && b[p + 16] === 1) out.details.push(["Pixel density", `${Math.round(dv.getUint32(p + 8) * 0.0254)} DPI`]);
        if (type === "IEND") break;
        p += 12 + len;
      }
      out.structure = Object.entries(chunks).map(([k, v]) => `${k}${v > 1 ? ` ×${v}` : ""}`);
      if (chunks.eXIf || chunks.iTXt || chunks.tEXt || chunks.zTXt) out.details.push(["Text/EXIF metadata", "Present"]);
      if (chunks.iCCP) out.details.push(["ICC profile", "Embedded"]);
    } else if (id === "jpeg") {
      let p = 2;
      const markers: string[] = [];
      const names: Record<number, string> = { 0xe0: "APP0 (JFIF)", 0xe1: "APP1 (EXIF/XMP)", 0xe2: "APP2 (ICC)", 0xed: "APP13 (IPTC)", 0xee: "APP14 (Adobe)", 0xdb: "DQT", 0xc4: "DHT", 0xdd: "DRI", 0xfe: "COM", 0xda: "SOS" };
      while (p + 4 <= b.length && b[p] === 0xff) {
        const m = b[p + 1];
        if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }
        const len = dv.getUint16(p + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          out.height = dv.getUint16(p + 5); out.width = dv.getUint16(p + 7);
          const comps = b[p + 9];
          out.details.push(["Encoding", m === 0xc2 ? "Progressive" : m === 0xc0 ? "Baseline" : `SOF${m - 0xc0}`], ["Bit depth", String(b[p + 4])], ["Components", comps === 1 ? "1 (greyscale)" : comps === 3 ? "3 (YCbCr)" : comps === 4 ? "4 (CMYK)" : String(comps)]);
          if (comps === 3) {
            const h = b[p + 11] >> 4, v = b[p + 11] & 15;
            out.details.push(["Chroma subsampling", h === 2 && v === 2 ? "4:2:0" : h === 2 && v === 1 ? "4:2:2" : h === 1 && v === 1 ? "4:4:4" : `${h}x${v}`]);
          }
          markers.push(`SOF${m - 0xc0}`);
        } else markers.push(names[m] ?? `0x${m.toString(16).toUpperCase()}`);
        if (m === 0xda) break;
        p += 2 + len;
      }
      out.structure = markers;
    } else if (id === "gif") {
      out.width = dv.getUint16(6, true); out.height = dv.getUint16(8, true);
      out.details.push(["Version", String.fromCharCode(...b.subarray(3, 6))], ["Global palette", b[10] & 0x80 ? `${2 ** ((b[10] & 7) + 1)} colours` : "None"]);
      let frames = 0;
      for (let i = 13; i < b.length - 1; i++) if (b[i] === 0x21 && b[i + 1] === 0xf9) frames++;
      out.details.push(["Frames (approx.)", String(Math.max(1, frames))]);
    } else if (id === "webp") {
      const fourcc = String.fromCharCode(...b.subarray(12, 16));
      out.details.push(["Encoding", fourcc === "VP8 " ? "Lossy (VP8)" : fourcc === "VP8L" ? "Lossless (VP8L)" : "Extended (VP8X)"]);
      if (fourcc === "VP8 ") { out.width = dv.getUint16(26, true) & 0x3fff; out.height = dv.getUint16(28, true) & 0x3fff; }
      else if (fourcc === "VP8L") { const v = dv.getUint32(21, true); out.width = (v & 0x3fff) + 1; out.height = ((v >> 14) & 0x3fff) + 1; }
      else if (fourcc === "VP8X") {
        const f = b[20];
        out.width = 1 + (b[24] | (b[25] << 8) | (b[26] << 16)); out.height = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
        out.details.push(["Alpha", f & 0x10 ? "Yes" : "No"], ["Animated", f & 0x02 ? "Yes" : "No"], ["EXIF", f & 0x08 ? "Yes" : "No"], ["ICC profile", f & 0x20 ? "Yes" : "No"]);
      }
    } else if (id === "bmp") {
      out.width = dv.getInt32(18, true); out.height = Math.abs(dv.getInt32(22, true));
      out.details.push(["Bits per pixel", String(dv.getUint16(28, true))]);
    }
  } catch { /* truncated header: show what we have */ }
  return out;
}
