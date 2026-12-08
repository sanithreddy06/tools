import { describe, expect, it } from "vitest";
import { detectType } from "@/lib/files/signature";
import { sanitizeFilename, withExtension, uniqueNames, formatBytes } from "@/lib/files/format";

const b = (...xs: number[]) => new Uint8Array(xs);
const s = (str: string) => new TextEncoder().encode(str);

describe("file signature detection", () => {
  it("detects PNG", () => expect(detectType(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0))?.id).toBe("png"));
  it("detects JPEG", () => expect(detectType(b(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))?.id).toBe("jpeg"));
  it("detects PDF", () => expect(detectType(s("%PDF-1.7\n%âãÏÓ"))?.id).toBe("pdf"));
  it("detects WebP vs WAV inside RIFF", () => {
    expect(detectType(s("RIFF\0\0\0\0WEBPVP8 "))?.id).toBe("webp");
    expect(detectType(s("RIFF\0\0\0\0WAVEfmt "))?.id).toBe("wav");
  });
  it("detects gzip and 7z", () => {
    expect(detectType(b(0x1f, 0x8b, 8, 0))?.id).toBe("gzip");
    expect(detectType(b(0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c))?.id).toBe("7z");
  });
  it("detects AVIF/HEIC by ftyp brand", () => {
    const ftyp = (brand: string) => new Uint8Array([0, 0, 0, 0x18, ...s("ftyp"), ...s(brand), 0, 0, 0, 0, ...s("mif1")]);
    expect(detectType(ftyp("avif"))?.id).toBe("avif");
    expect(detectType(ftyp("heic"))?.id).toBe("heic");
  });
  it("detects JSON and SVG text", () => {
    expect(detectType(s('{"a":1}'))?.id).toBe("json");
    expect(detectType(s('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))?.id).toBe("svg");
  });
  it("detects TAR at offset 257", () => {
    const buf = new Uint8Array(512);
    buf.set(s("ustar"), 257);
    expect(detectType(buf)?.id).toBe("tar");
  });
  it("returns null for random binary", () => expect(detectType(b(1, 2, 3, 0, 250, 1, 7)))?.toBeNull());
});

describe("file name helpers", () => {
  it("removes path traversal and reserved characters", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("_.._etc_passwd");
    expect(sanitizeFilename('a<b>:c"d|e?f*.txt')).toBe("abcdef.txt");
    expect(sanitizeFilename("CON.txt")).toBe("_CON.txt");
    expect(sanitizeFilename("   ")).toBe("file");
  });
  it("changes extensions", () => expect(withExtension("photo.final.jpeg", "png", "-small")).toBe("photo.final-small.png"));
  it("makes names unique", () => expect(uniqueNames(["a.txt", "A.txt", "b"])).toEqual(["a.txt", "A (2).txt", "b"]));
  it("formats bytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
