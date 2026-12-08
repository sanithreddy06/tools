/** Minimal, defensive parsers for audio container headers and tags. */
export interface AudioInfo { format: string; details: [string, string][]; tags: [string, string][]; cover?: { mime: string; data: Uint8Array } }

const ID3_NAMES: Record<string, string> = { TIT2: "Title", TPE1: "Artist", TPE2: "Album artist", TALB: "Album", TYER: "Year", TDRC: "Recorded", TRCK: "Track", TPOS: "Disc", TCON: "Genre", COMM: "Comment", TCOM: "Composer", TBPM: "BPM", TKEY: "Key", TENC: "Encoded by", TSSE: "Encoder settings", USLT: "Lyrics", TCOP: "Copyright", TPUB: "Publisher", TLAN: "Language", TLEN: "Length (ms)", WXXX: "URL", TXXX: "Custom" };

function decodeText(b: Uint8Array, enc: number): string {
  try {
    if (enc === 1 || enc === 2) return new TextDecoder(enc === 2 ? "utf-16be" : "utf-16").decode(b).replace(/\0+$/g, "").replace(/\0/g, " / ");
    if (enc === 3) return new TextDecoder("utf-8").decode(b).replace(/\0+$/g, "").replace(/\0/g, " / ");
    return new TextDecoder("latin1").decode(b).replace(/\0+$/g, "").replace(/\0/g, " / ");
  } catch { return ""; }
}
const syncsafe = (b: Uint8Array, o: number) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];

export function parseId3v2(b: Uint8Array, info: AudioInfo): number {
  if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0;
  const ver = b[3], size = syncsafe(b, 6) + 10;
  info.details.push(["Tag", `ID3v2.${ver}`]);
  let p = 10;
  if (b[5] & 0x40) p += ver === 4 ? syncsafe(b, 10) : ((b[10] << 24) | (b[11] << 16) | (b[12] << 8) | b[13]) + 4;
  while (p + 10 < Math.min(size, b.length)) {
    const id = String.fromCharCode(...b.subarray(p, p + (ver === 2 ? 3 : 4)));
    if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
    const len = ver === 2 ? (b[p + 3] << 16) | (b[p + 4] << 8) | b[p + 5] : ver === 4 ? syncsafe(b, p + 4) : (b[p + 4] << 24) | (b[p + 5] << 16) | (b[p + 6] << 8) | b[p + 7];
    const hdr = ver === 2 ? 6 : 10;
    if (len <= 0 || p + hdr + len > b.length) break;
    const body = b.subarray(p + hdr, p + hdr + len);
    if (id === "APIC" || id === "PIC") {
      const enc = body[0];
      let q = 1;
      let mime = "image/jpeg";
      if (id === "APIC") { const e = body.indexOf(0, q); mime = new TextDecoder("latin1").decode(body.subarray(q, e)) || "image/jpeg"; q = e + 1; } else q = 4;
      q++; // picture type
      if (enc === 1 || enc === 2) { while (q + 1 < body.length && !(body[q] === 0 && body[q + 1] === 0)) q += 2; q += 2; } else { while (q < body.length && body[q] !== 0) q++; q++; }
      if (!info.cover) info.cover = { mime: mime.includes("/") ? mime : `image/${mime.toLowerCase()}`, data: body.slice(q) };
    } else if (id[0] === "T" || id === "COMM" || id === "USLT" || id === "WXXX") {
      let text: string;
      if (id === "COMM" || id === "USLT") { const enc = body[0]; const rest = body.subarray(4); const parts = decodeText(rest, enc).split(" / "); text = parts.slice(1).join(" / ") || parts[0]; }
      else text = decodeText(body.subarray(1), body[0]);
      if (text.trim()) info.tags.push([ID3_NAMES[id] ?? id, text.trim().slice(0, 500)]);
    }
    p += hdr + len;
  }
  return size;
}

function parseId3v1(b: Uint8Array, info: AudioInfo) {
  if (b.length < 128) return;
  const t = b.subarray(b.length - 128);
  if (t[0] !== 0x54 || t[1] !== 0x41 || t[2] !== 0x47) return;
  const s = (a: number, z: number) => new TextDecoder("latin1").decode(t.subarray(a, z)).replace(/\0.*$/, "").trim();
  info.details.push(["Tag", "ID3v1"]);
  [["Title", s(3, 33)], ["Artist", s(33, 63)], ["Album", s(63, 93)], ["Year", s(93, 97)]].forEach(([k, v]) => { if (v && !info.tags.some(([x]) => x === k)) info.tags.push([k, v]); });
}

function vorbisComments(b: Uint8Array, o: number, info: AudioInfo) {
  const dv = new DataView(b.buffer, b.byteOffset);
  const vl = dv.getUint32(o, true); o += 4;
  info.details.push(["Vendor", new TextDecoder().decode(b.subarray(o, o + vl)).slice(0, 80)]); o += vl;
  const n = dv.getUint32(o, true); o += 4;
  for (let i = 0; i < n && o + 4 <= b.length && i < 200; i++) {
    const l = dv.getUint32(o, true); o += 4;
    const s = new TextDecoder().decode(b.subarray(o, o + l)); o += l;
    const eq = s.indexOf("=");
    if (eq > 0 && !s.startsWith("METADATA_BLOCK_PICTURE")) info.tags.push([s.slice(0, eq).toUpperCase(), s.slice(eq + 1).slice(0, 500)]);
  }
}

const MP3_BR = [[0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448], [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384], [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]];
const MP3_BR2 = [[0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256], [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]];

export function parseAudio(b: Uint8Array, fileSize: number): AudioInfo {
  const info: AudioInfo = { format: "Unknown", details: [], tags: [] };
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const str = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
  try {
    if (str(0, 4) === "RIFF" && str(8, 4) === "WAVE") {
      info.format = "WAV (RIFF)";
      let p = 12;
      while (p + 8 < b.length) {
        const id = str(p, 4), len = dv.getUint32(p + 4, true);
        if (id === "fmt ") {
          const fmt = dv.getUint16(p + 8, true);
          info.details.push(["Codec", fmt === 1 ? "PCM" : fmt === 3 ? "IEEE float" : fmt === 0xfffe ? "PCM (extensible)" : fmt === 6 ? "A-law" : fmt === 7 ? "µ-law" : `0x${fmt.toString(16)}`], ["Channels", String(dv.getUint16(p + 10, true))], ["Sample rate", `${dv.getUint32(p + 12, true)} Hz`], ["Bit depth", `${dv.getUint16(p + 22, true)}-bit`]);
        }
        if (id === "LIST" && str(p + 8, 4) === "INFO") {
          let q = p + 12;
          while (q + 8 < p + 8 + len) { const k = str(q, 4), l = dv.getUint32(q + 4, true); info.tags.push([k, new TextDecoder().decode(b.subarray(q + 8, q + 8 + l)).replace(/\0+$/, "")]); q += 8 + l + (l & 1); }
        }
        p += 8 + len + (len & 1);
      }
      return info;
    }
    if (str(0, 4) === "fLaC") {
      info.format = "FLAC";
      let p = 4;
      for (;;) {
        const hdr = b[p], type = hdr & 0x7f, len = (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3];
        if (type === 0) {
          const sr = (b[p + 14] << 12) | (b[p + 15] << 4) | (b[p + 16] >> 4), ch = ((b[p + 16] >> 1) & 7) + 1, bps = (((b[p + 16] & 1) << 4) | (b[p + 17] >> 4)) + 1;
          const total = (b[p + 17] & 15) * 2 ** 32 + dv.getUint32(p + 18);
          info.details.push(["Sample rate", `${sr} Hz`], ["Channels", String(ch)], ["Bit depth", `${bps}-bit`], ["Duration", total && sr ? `${(total / sr).toFixed(2)} s` : "unknown"]);
        }
        if (type === 4) vorbisComments(b, p + 4, info);
        if (type === 6 && !info.cover) {
          let q = p + 8; const ml = dv.getUint32(q); const mime = str(q + 4, ml); q += 4 + ml; const dl = dv.getUint32(q); q += 4 + dl + 16; const pl = dv.getUint32(q); q += 4;
          info.cover = { mime, data: b.slice(q, q + pl) };
        }
        p += 4 + len;
        if (hdr & 0x80 || p >= b.length) break;
      }
      return info;
    }
    if (str(0, 4) === "OggS") {
      const seg = b[26], body = 27 + seg;
      const head = str(body + 1, 6);
      if (head === "vorbis") { info.format = "Ogg Vorbis"; info.details.push(["Channels", String(b[body + 11])], ["Sample rate", `${dv.getUint32(body + 12, true)} Hz`], ["Nominal bitrate", `${Math.round(dv.getInt32(body + 20, true) / 1000)} kbps`]); }
      else if (str(body, 8) === "OpusHead") { info.format = "Ogg Opus"; info.details.push(["Channels", String(b[body + 9])], ["Input sample rate", `${dv.getUint32(body + 12, true)} Hz`]); }
      else if (str(body, 5) === "\x7fFLAC") info.format = "Ogg FLAC";
      else info.format = "Ogg";
      // Find the comment header.
      for (let i = body; i < Math.min(b.length - 8, 200000); i++) {
        if (b[i] === 3 && str(i + 1, 6) === "vorbis") { vorbisComments(b, i + 7, info); break; }
        if (str(i, 8) === "OpusTags") { vorbisComments(b, i + 8, info); break; }
      }
      return info;
    }
    if (str(4, 4) === "ftyp") {
      info.format = `MPEG-4 audio (${str(8, 4).trim()})`;
      info.details.push(["Note", "Tags in MP4/M4A files (iTunes atoms) are not parsed by this tool."]);
      return info;
    }
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) { info.format = "WebM / Matroska audio"; return info; }
    const start = parseId3v2(b, info);
    parseId3v1(b, info);
    // MPEG audio frame header.
    for (let i = start; i < Math.min(b.length - 4, start + 65536); i++) {
      if (b[i] === 0xff && (b[i + 1] & 0xe0) === 0xe0) {
        const verBits = (b[i + 1] >> 3) & 3, layerBits = (b[i + 1] >> 1) & 3, brI = b[i + 2] >> 4, srI = (b[i + 2] >> 2) & 3, chMode = b[i + 3] >> 6;
        if (verBits === 1 || layerBits === 0 || brI === 0 || brI === 15 || srI === 3) continue;
        if ((b[i + 1] & 0xf6) === 0xf0) { info.format = "AAC (ADTS)"; break; }
        const v1 = verBits === 3, layer = 4 - layerBits;
        const br = v1 ? MP3_BR[layer - 1][brI] : MP3_BR2[layer === 1 ? 0 : 1][brI];
        const sr = [[11025, 12000, 8000], [0, 0, 0], [22050, 24000, 16000], [44100, 48000, 32000]][verBits][srI];
        const xing = str(i + (v1 ? (chMode === 3 ? 21 : 36) : chMode === 3 ? 13 : 21), 4);
        info.format = `MPEG-${verBits === 3 ? "1" : verBits === 2 ? "2" : "2.5"} Layer ${["", "I", "II", "III"][layer]}${layer === 3 ? " (MP3)" : ""}`;
        info.details.push(["Sample rate", `${sr} Hz`], ["Channel mode", ["Stereo", "Joint stereo", "Dual channel", "Mono"][chMode]], ["Bitrate", xing === "Xing" || xing === "Info" ? `VBR (first frame ${br} kbps)` : `${br} kbps`]);
        if (br && xing !== "Xing") info.details.push(["Estimated duration", `${((fileSize - start) * 8 / (br * 1000)).toFixed(1)} s`]);
        break;
      }
    }
  } catch { /* truncated or unusual file */ }
  return info;
}
