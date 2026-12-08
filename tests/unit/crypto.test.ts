import { describe, expect, it } from "vitest";
import { md5 } from "@/lib/processors/crypto/md5";
import { hashText, hmac, algoFromChecksum } from "@/lib/processors/crypto/hash";
import { uuidV4, uuidV7, parseUuid, randomInt, randomString } from "@/lib/processors/crypto/random";
import { decodeJwt, signJwt, verifyHmacJwt } from "@/lib/processors/crypto/jwt";
import { encryptText, decryptText } from "@/lib/processors/crypto/aes";
import { generatePassword, checkStrength, generatePassphrase } from "@/lib/processors/crypto/password";
import { WORDLIST } from "@/lib/processors/crypto/wordlist";

describe("hashing", () => {
  it("md5 test vectors (RFC 1321)", () => {
    expect(md5("")).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5("abc")).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(md5("The quick brown fox jumps over the lazy dog")).toBe("9e107d9d372bb6826bd81d3542a419d6");
    expect(md5("a".repeat(1000))).toBe("cabe45dcc9ae5b66ba86600cca6b8ba8");
  });
  it("sha via Web Crypto", async () => {
    expect(await hashText("SHA-256", "abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await hashText("SHA-1", "abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
  });
  it("hmac (RFC 2202 / 4231)", async () => {
    expect(await hmac("MD5", "key", "The quick brown fox jumps over the lazy dog")).toBe("80070713463e7749b90c2dc24911e275");
    expect(await hmac("SHA-256", "key", "The quick brown fox jumps over the lazy dog")).toBe("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
  });
  it("detects algorithm by checksum length", () => {
    expect(algoFromChecksum("d41d8cd98f00b204e9800998ecf8427e")).toBe("MD5");
    expect(algoFromChecksum("a".repeat(64))).toBe("SHA-256");
    expect(algoFromChecksum("abc")).toBeNull();
  });
});

describe("randomness", () => {
  it("uuid v4 and v7 are valid", () => {
    expect(parseUuid(uuidV4())).toMatchObject({ valid: true, version: 4, variant: "RFC 9562" });
    const t = Date.UTC(2026, 0, 1);
    const p = parseUuid(uuidV7(t));
    expect(p.version).toBe(7);
    expect(p.timestamp?.getTime()).toBe(t);
    expect(parseUuid("not-a-uuid").valid).toBe(false);
  });
  it("randomInt stays in range and covers it", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = randomInt(6);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });
  it("randomString uses only the alphabet", () => expect(randomString(200, "ab")).toMatch(/^[ab]{200}$/));
});

describe("passwords", () => {
  it("includes every chosen set", () => {
    for (let i = 0; i < 50; i++) {
      const p = generatePassword({ length: 8, lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: true });
      expect(p).toHaveLength(8);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/\d/);
      expect(p).toMatch(/[^A-Za-z0-9]/);
      expect(p).not.toMatch(/[Il1O0o]/);
    }
  });
  it("passphrases use the wordlist", () => {
    expect(WORDLIST.length).toBe(7776);
    const p = generatePassphrase(5, "-", false);
    expect(p.split("-").every((w) => WORDLIST.includes(w))).toBe(true);
  });
  it("rates common passwords as weak and random ones as strong", () => {
    expect(checkStrength("password").score).toBe(0);
    expect(checkStrength("P@ssw0rd").score).toBeLessThanOrEqual(1);
    expect(checkStrength("q7#Vt9!mZ2$kLw8@xR4p").score).toBe(4);
  });
});

describe("jwt", () => {
  it("signs and verifies HS256, decodes claims", async () => {
    const token = await signJwt({}, { sub: "123", iat: 1700000000 }, "HS256", "secret");
    const d = decodeJwt(token);
    expect(d.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(d.payload).toEqual({ sub: "123", iat: 1700000000 });
    expect(await verifyHmacJwt(token, "secret")).toBe(true);
    expect(await verifyHmacJwt(token, "wrong")).toBe(false);
  });
  it("matches the jwt.io reference HS256 signature", async () => {
    const t = await signJwt({}, { sub: "1234567890", name: "John Doe", iat: 1516239022 }, "HS256", "your-256-bit-secret");
    expect(t.split(".")[2]).toBe("SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c");
  });
  it("rejects malformed tokens", () => {
    expect(() => decodeJwt("abc")).toThrow(/3 dot-separated parts/);
    expect(() => decodeJwt("a.b.c")).toThrow();
  });
});

describe("aes text encryption", () => {
  it("round-trips and rejects wrong passphrase", async () => {
    const enc = await encryptText("secret message ✓", "correct horse", 1000);
    expect(await decryptText(enc, "correct horse", 1000)).toBe("secret message ✓");
    await expect(decryptText(enc, "wrong", 1000)).rejects.toThrow(/Wrong passphrase/);
  });
  it("uses a fresh salt/iv each time", async () => {
    const a = await encryptText("x", "p", 1000);
    const b = await encryptText("x", "p", 1000);
    expect(a).not.toBe(b);
  });
});
