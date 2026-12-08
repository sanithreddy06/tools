import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { createHasher, STREAM_ALGOS } from "@/lib/processors/crypto/stream-hash";
import { toHex } from "@/lib/processors/crypto/hash";

const nodeName: Record<string, string> = { MD5: "md5", "SHA-1": "sha1", "SHA-256": "sha256", "SHA-384": "sha384", "SHA-512": "sha512" };
const sizes = [0, 1, 55, 56, 63, 64, 111, 112, 127, 128, 129, 1000, 70000];

describe("stream hashes match Node's crypto", () => {
  for (const a of STREAM_ALGOS.filter((x) => x !== "CRC32")) {
    it(a, () => {
      for (const n of sizes) {
        const data = new Uint8Array(n).map((_, i) => (i * 31 + 7) & 255);
        const h = createHasher(a);
        // feed in irregular chunks
        for (let i = 0; i < n; i += 37) h.update(data.subarray(i, Math.min(n, i + 37)));
        expect(toHex(h.digest()), `${a} n=${n}`).toBe(createHash(nodeName[a]).update(data).digest("hex"));
      }
    });
  }
  it("CRC32", () => {
    expect(toHex(createHasher("CRC32").update(new TextEncoder().encode("123456789")).digest())).toBe("cbf43926");
  });
});
