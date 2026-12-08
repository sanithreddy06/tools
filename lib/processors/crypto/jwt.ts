import { base64ToBytes, bytesToBase64 } from "../text/encoding";

const b64url = (b: Uint8Array) => bytesToBase64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (s: string) => b64url(new TextEncoder().encode(s));

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: unknown;
  signature: string;
  parts: string[];
}

export function decodeJwt(token: string): DecodedJwt {
  const t = token.trim().replace(/^Bearer\s+/i, "");
  const parts = t.split(".");
  if (parts.length === 5) throw new Error("This looks like an encrypted JWE (5 parts). JWE payloads cannot be read without the decryption key.");
  if (parts.length !== 3) throw new Error(`A JWT has 3 dot-separated parts; this has ${parts.length}.`);
  const dec = (p: string, what: string) => {
    try {
      return JSON.parse(new TextDecoder().decode(base64ToBytes(p)));
    } catch {
      throw new Error(`The ${what} is not valid Base64URL-encoded JSON.`);
    }
  };
  return { header: dec(parts[0], "header"), payload: dec(parts[1], "payload"), signature: parts[2], parts };
}

export type JwtAlg = "HS256" | "HS384" | "HS512" | "RS256" | "RS384" | "RS512" | "ES256" | "ES384" | "PS256";

const HASH: Record<string, string> = { "256": "SHA-256", "384": "SHA-384", "512": "SHA-512" };

function pemToDer(pem: string, label: string): Uint8Array {
  const m = pem.match(new RegExp(`-----BEGIN ${label}-----([\\s\\S]+?)-----END ${label}-----`));
  if (!m) throw new Error(`Expected a PEM block "-----BEGIN ${label}-----".`);
  return base64ToBytes(m[1]);
}

async function importSigningKey(alg: JwtAlg, secret: string): Promise<CryptoKey> {
  const hash = HASH[alg.slice(2)];
  if (alg.startsWith("HS")) return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash }, false, ["sign", "verify"]);
  const der = pemToDer(secret, "PRIVATE KEY");
  if (alg.startsWith("RS")) return crypto.subtle.importKey("pkcs8", der as BufferSource, { name: "RSASSA-PKCS1-v1_5", hash }, false, ["sign"]);
  if (alg.startsWith("PS")) return crypto.subtle.importKey("pkcs8", der as BufferSource, { name: "RSA-PSS", hash }, false, ["sign"]);
  return crypto.subtle.importKey("pkcs8", der as BufferSource, { name: "ECDSA", namedCurve: alg === "ES256" ? "P-256" : "P-384" }, false, ["sign"]);
}

function signParams(alg: JwtAlg): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  if (alg.startsWith("HS")) return "HMAC";
  if (alg.startsWith("RS")) return "RSASSA-PKCS1-v1_5";
  if (alg.startsWith("PS")) return { name: "RSA-PSS", saltLength: 32 };
  return { name: "ECDSA", hash: HASH[alg.slice(2)] };
}

export async function signJwt(header: Record<string, unknown>, payload: unknown, alg: JwtAlg, secret: string): Promise<string> {
  const h = { ...header, alg, typ: header.typ ?? "JWT" };
  const input = `${b64urlText(JSON.stringify(h))}.${b64urlText(JSON.stringify(payload))}`;
  const key = await importSigningKey(alg, secret);
  const sig = new Uint8Array(await crypto.subtle.sign(signParams(alg), key, new TextEncoder().encode(input)));
  return `${input}.${b64url(sig)}`;
}

/** Verifies an HMAC-signed JWT with a shared secret (used to prove our own output). */
export async function verifyHmacJwt(token: string, secret: string): Promise<boolean> {
  const [h, p, s] = token.split(".");
  const { alg } = JSON.parse(new TextDecoder().decode(base64ToBytes(h)));
  if (!String(alg).startsWith("HS")) throw new Error("Only HS* tokens can be verified with a shared secret here.");
  const key = await importSigningKey(alg, secret);
  return crypto.subtle.verify("HMAC", key, base64ToBytes(s) as BufferSource, new TextEncoder().encode(`${h}.${p}`));
}

/** Generates a key pair and returns the private key as PKCS#8 PEM, for trying RS/ES algorithms. */
export async function generatePem(alg: JwtAlg): Promise<{ privatePem: string; publicPem: string }> {
  const hash = HASH[alg.slice(2)];
  const params =
    alg.startsWith("ES")
      ? { name: "ECDSA", namedCurve: alg === "ES256" ? "P-256" : "P-384" }
      : { name: alg.startsWith("PS") ? "RSA-PSS" : "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash };
  const kp = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair;
  const pem = (der: ArrayBuffer, label: string) => `-----BEGIN ${label}-----\n${bytesToBase64(new Uint8Array(der)).match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----`;
  return {
    privatePem: pem(await crypto.subtle.exportKey("pkcs8", kp.privateKey), "PRIVATE KEY"),
    publicPem: pem(await crypto.subtle.exportKey("spki", kp.publicKey), "PUBLIC KEY"),
  };
}
