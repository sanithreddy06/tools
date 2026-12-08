/** Text ⇄ encoding conversions (UTF-8 aware). */

const enc = new TextEncoder();
const decStrict = new TextDecoder("utf-8", { fatal: true });

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  let s = b64.replace(/^data:[^,]*,/, "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error("Input contains characters that are not valid Base64.");
  const pad = s.length % 4;
  if (pad === 1) throw new Error("Base64 length is invalid (one character too many or too few).");
  if (pad) s += "=".repeat(4 - pad);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function base64Encode(text: string, urlSafe = false, wrap = 0): string {
  let b = bytesToBase64(enc.encode(text));
  if (urlSafe) b = b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (wrap > 0) b = b.match(new RegExp(`.{1,${wrap}}`, "g"))?.join("\n") ?? b;
  return b;
}

export function base64Decode(b64: string): string {
  const bytes = base64ToBytes(b64);
  try {
    return decStrict.decode(bytes);
  } catch {
    throw new Error("Decoded bytes are not valid UTF-8 text. The input may be binary data such as an image; try Base64 to image.");
  }
}

export function urlEncode(s: string, mode: "component" | "uri" | "form" = "component"): string {
  if (mode === "uri") return encodeURI(s);
  const e = encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return mode === "form" ? e.replace(/%20/g, "+") : e;
}

export function urlDecode(s: string, plusAsSpace = true): string {
  try {
    return decodeURIComponent(plusAsSpace ? s.replace(/\+/g, " ") : s);
  } catch {
    throw new Error("The input contains a malformed percent-escape (for example a lone % or an invalid UTF-8 sequence).");
  }
}

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", hellip: "…",
  mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•", middot: "·", deg: "°", plusmn: "±",
  times: "×", divide: "÷", euro: "€", pound: "£", yen: "¥", cent: "¢", sect: "§", para: "¶", laquo: "«", raquo: "»",
  frac12: "½", frac14: "¼", frac34: "¾", sup2: "²", sup3: "³", micro: "µ", larr: "←", rarr: "→", uarr: "↑", darr: "↓",
  harr: "↔", hearts: "♥", infin: "∞", ne: "≠", le: "≤", ge: "≥", alpha: "α", beta: "β", gamma: "γ", delta: "δ", pi: "π",
  sigma: "σ", omega: "ω", Omega: "Ω", iexcl: "¡", iquest: "¿", shy: "­", eacute: "é", egrave: "è", agrave: "à",
  aacute: "á", ccedil: "ç", ntilde: "ñ", ouml: "ö", uuml: "ü", auml: "ä", szlig: "ß", rupee: "₹",
};
const REVERSE_NAMED: Record<string, string> = { "&": "amp", "<": "lt", ">": "gt", '"': "quot", "'": "#39" };

export function htmlEncode(s: string, mode: "minimal" | "named" | "all-non-ascii" = "minimal"): string {
  let out = s.replace(/[&<>"']/g, (c) => `&${REVERSE_NAMED[c]};`);
  if (mode === "named") {
    const inv = Object.fromEntries(Object.entries(NAMED).filter(([k]) => !["amp", "lt", "gt", "quot", "apos"].includes(k)).map(([k, v]) => [v, k]));
    out = out.replace(/[^\x00-\x7F]/gu, (c) => (inv[c] ? `&${inv[c]};` : c));
  } else if (mode === "all-non-ascii") {
    out = out.replace(/[^\x00-\x7F]/gu, (c) => `&#${c.codePointAt(0)};`);
  }
  return out;
}

export function htmlDecode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const cp = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return NAMED[e] ?? NAMED[e.toLowerCase()] ?? m;
  });
}

const MORSE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..",
  M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-",
  Y: "-.--", Z: "--..", "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....", "6": "-....",
  "7": "--...", "8": "---..", "9": "----.", ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.", "!": "-.-.--",
  "/": "-..-.", "(": "-.--.", ")": "-.--.-", "&": ".-...", ":": "---...", ";": "-.-.-.", "=": "-...-", "+": ".-.-.",
  "-": "-....-", _: "..--.-", '"': ".-..-.", $: "...-..-", "@": ".--.-.",
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

export function isMorse(s: string): boolean {
  return /^[\s.\-/|·•—_]+$/.test(s.trim()) && /[.\-·•]/.test(s);
}

export function toMorse(s: string): { text: string; unknown: string[] } {
  const unknown = new Set<string>();
  const text = s
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      Array.from(word)
        .map((c) => MORSE[c] ?? (unknown.add(c), ""))
        .filter(Boolean)
        .join(" "),
    )
    .join(" / ");
  return { text, unknown: [...unknown] };
}

export function fromMorse(s: string): string {
  return s
    .replace(/[·•]/g, ".")
    .replace(/[—_]/g, "-")
    .trim()
    .split(/\s*[/|]\s*|\s{3,}/)
    .map((w) =>
      w
        .split(/\s+/)
        .filter(Boolean)
        .map((c) => MORSE_REV[c] ?? "�")
        .join(""),
    )
    .join(" ");
}

const NATO: Record<string, string> = {
  A: "Alfa", B: "Bravo", C: "Charlie", D: "Delta", E: "Echo", F: "Foxtrot", G: "Golf", H: "Hotel", I: "India", J: "Juliett",
  K: "Kilo", L: "Lima", M: "Mike", N: "November", O: "Oscar", P: "Papa", Q: "Quebec", R: "Romeo", S: "Sierra", T: "Tango",
  U: "Uniform", V: "Victor", W: "Whiskey", X: "X-ray", Y: "Yankee", Z: "Zulu", "0": "Zero", "1": "One", "2": "Two",
  "3": "Three", "4": "Four", "5": "Five", "6": "Six", "7": "Seven", "8": "Eight", "9": "Nine", "-": "Dash", ".": "Stop",
};
const NATO_REV = Object.fromEntries(Object.entries(NATO).map(([k, v]) => [v.toLowerCase(), k]));
NATO_REV["alpha"] = "A";
NATO_REV["juliet"] = "J";
NATO_REV["xray"] = "X";
NATO_REV["niner"] = "9";

export function toNato(s: string): string {
  return s
    .split(/\n/)
    .map((line) =>
      line
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => Array.from(w.toUpperCase()).map((c) => NATO[c] ?? c).join(" "))
        .join("  ·  "),
    )
    .join("\n");
}

export function fromNato(s: string): string {
  return s
    .split(/\s*·\s*|\s{2,}|\n/)
    .map((w) =>
      w
        .split(/\s+/)
        .filter(Boolean)
        .map((t) => NATO_REV[t.toLowerCase().replace(/[^a-z-]/g, "")] ?? NATO_REV[t.toLowerCase().replace(/[^a-z]/g, "")] ?? t)
        .join(""),
    )
    .join(" ");
}

export function textToBinary(s: string, sep = " "): string {
  return Array.from(enc.encode(s), (b) => b.toString(2).padStart(8, "0")).join(sep);
}

export function binaryToText(s: string): string {
  const clean = s.replace(/[^01]/g, "");
  if (!clean.length) return "";
  if (clean.length % 8) throw new Error(`Binary input has ${clean.length} bits, which is not a multiple of 8.`);
  const bytes = new Uint8Array(clean.length / 8);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 2);
  return new TextDecoder().decode(bytes);
}

export function textToHex(s: string, sep = " ", upper = false): string {
  const h = Array.from(enc.encode(s), (b) => b.toString(16).padStart(2, "0")).join(sep);
  return upper ? h.toUpperCase() : h;
}

export function hexToBytes(s: string): Uint8Array {
  const clean = s.replace(/0x/gi, "").replace(/[^0-9a-f]/gi, "");
  if (clean.length % 2) throw new Error("Hex input has an odd number of digits.");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function hexToText(s: string): string {
  return new TextDecoder().decode(hexToBytes(s));
}

export function textToCodes(s: string, sep = " ", base: 10 | 16 = 10): string {
  return Array.from(s, (c) => (base === 16 ? "U+" + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0") : String(c.codePointAt(0)))).join(sep);
}

export function codesToText(s: string): string {
  const parts = s.match(/U\+[0-9a-f]+|0x[0-9a-f]+|\d+/gi) ?? [];
  return parts
    .map((p) => {
      const cp = /^U\+/i.test(p) ? parseInt(p.slice(2), 16) : /^0x/i.test(p) ? parseInt(p, 16) : parseInt(p, 10);
      if (!(cp >= 0 && cp <= 0x10ffff)) throw new Error(`"${p}" is not a valid character code.`);
      return String.fromCodePoint(cp);
    })
    .join("");
}

export function caesar(s: string, shift: number): string {
  const k = ((shift % 26) + 26) % 26;
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + k) % 26) + base);
  });
}

export const rot13 = (s: string) => caesar(s, 13);
