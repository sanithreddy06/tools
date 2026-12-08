import { base64ToBytes, bytesToBase64 } from "../text/encoding";
import { randomBytes } from "./random";

/**
 * Passphrase-based text encryption.
 * Format (Base64): "ST1" magic (3 bytes) | salt (16) | iv (12) | AES-256-GCM ciphertext+tag
 * Key: PBKDF2-HMAC-SHA-256, 600,000 iterations (OWASP 2023 recommendation).
 */
const MAGIC = new TextEncoder().encode("ST1");
export const PBKDF2_ITERATIONS = 600_000;

async function deriveKey(pass: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptText(plain: string, pass: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  if (!pass) throw new Error("Enter a passphrase.");
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(pass, salt, iterations);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, new TextEncoder().encode(plain)));
  const out = new Uint8Array(3 + 16 + 12 + ct.length);
  out.set(MAGIC, 0);
  out.set(salt, 3);
  out.set(iv, 19);
  out.set(ct, 31);
  return bytesToBase64(out);
}

export async function decryptText(b64: string, pass: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  let data: Uint8Array;
  try {
    data = base64ToBytes(b64.trim());
  } catch {
    throw new Error("The encrypted text is not valid Base64.");
  }
  if (data.length < 31 + 16 || String.fromCharCode(...data.subarray(0, 3)) !== "ST1") throw new Error("This doesn't look like text encrypted with this tool.");
  const key = await deriveKey(pass, data.subarray(3, 19), iterations);
  try {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.subarray(19, 31) as BufferSource }, key, data.subarray(31) as BufferSource);
    return new TextDecoder().decode(pt);
  } catch {
    throw new Error("Wrong passphrase, or the encrypted text was altered.");
  }
}
