import { Md5, md5 } from "./md5";
import { bytesToBase64 } from "../text/encoding";

export type HashAlgo = "MD5" | "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";
export const HASH_ALGOS: HashAlgo[] = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"];

export const toHex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

export async function hashBytes(algo: HashAlgo, data: Uint8Array): Promise<Uint8Array> {
  if (algo === "MD5") return new Md5().update(data).digest();
  return new Uint8Array(await crypto.subtle.digest(algo, data as BufferSource));
}

export async function hashText(algo: HashAlgo, text: string, encoding: "hex" | "base64" = "hex"): Promise<string> {
  const d = await hashBytes(algo, new TextEncoder().encode(text));
  return encoding === "hex" ? toHex(d) : bytesToBase64(d);
}

/** HMAC: Web Crypto for SHA family; RFC 2104 construction over MD5. */
export async function hmac(algo: HashAlgo, key: string, text: string, encoding: "hex" | "base64" = "hex"): Promise<string> {
  const k = new TextEncoder().encode(key);
  const m = new TextEncoder().encode(text);
  let out: Uint8Array;
  if (algo === "MD5") {
    let kk = k.length > 64 ? new Md5().update(k).digest() : k;
    const pad = new Uint8Array(64);
    pad.set(kk);
    kk = pad;
    const ipad = kk.map((b) => b ^ 0x36);
    const opad = kk.map((b) => b ^ 0x5c);
    const inner = new Md5().update(ipad).update(m).digest();
    out = new Md5().update(opad).update(inner).digest();
  } else {
    const ck = await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: algo }, false, ["sign"]);
    out = new Uint8Array(await crypto.subtle.sign("HMAC", ck, m));
  }
  return encoding === "hex" ? toHex(out) : bytesToBase64(out);
}

/** Guesses an algorithm from a hex checksum's length. */
export function algoFromChecksum(hex: string): HashAlgo | null {
  const n = hex.trim().replace(/^.*?([0-9a-f]+).*$/i, "$1").length;
  return ({ 32: "MD5", 40: "SHA-1", 64: "SHA-256", 96: "SHA-384", 128: "SHA-512" } as Record<number, HashAlgo>)[n] ?? null;
}

export { md5 };
