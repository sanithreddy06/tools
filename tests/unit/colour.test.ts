import { describe, expect, it } from "vitest";
import * as C from "@/lib/processors/colour/colour";

const p = (s: string) => C.parseColour(s)!;

describe("colour parsing and conversion", () => {
  it("parses many formats", () => {
    expect(p("#1e90ff")).toEqual({ r: 30, g: 144, b: 255, a: 1 });
    expect(p("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(p("rgb(30, 144, 255)")).toEqual({ r: 30, g: 144, b: 255, a: 1 });
    expect(p("rgb(30 144 255 / 50%)").a).toBe(0.5);
    expect(p("dodgerblue")).toEqual({ r: 30, g: 144, b: 255, a: 1 });
    expect(C.rgbToHex(p("hsl(0, 100%, 50%)"))).toBe("#ff0000");
    expect(p("30, 144, 255")).toEqual({ r: 30, g: 144, b: 255, a: 1 });
    expect(C.parseColour("nope")).toBeNull();
  });
  it("round-trips hex ↔ hsl", () => {
    for (const hex of ["#000000", "#ffffff", "#ff0000", "#1f6f5c", "#808080", "#c71585"]) {
      expect(C.rgbToHex(C.hslToRgb(C.rgbToHsl(p(hex))))).toBe(hex);
    }
  });
  it("round-trips oklch within 1 unit", () => {
    const c = p("#1f6f5c");
    const back = C.oklchToRgb(C.rgbToOklch(c));
    expect(Math.abs(back.r - c.r) + Math.abs(back.g - c.g) + Math.abs(back.b - c.b)).toBeLessThanOrEqual(2);
  });
  it("cmyk", () => expect(C.rgbToCmyk(p("#ff0000"))).toEqual({ c: 0, m: 100, y: 100, k: 0 }));
});

describe("contrast", () => {
  it("black on white is 21:1", () => expect(C.contrastRatio(p("#000"), p("#fff"))).toBeCloseTo(21, 5));
  it("matches WebAIM reference for #777 on white (4.48)", () => expect(C.contrastRatio(p("#777777"), p("#ffffff"))).toBeCloseTo(4.48, 2));
  it("levels", () => expect(C.wcagLevels(4.6)).toMatchObject({ aaNormal: true, aaaNormal: false }));
  it("suggests a passing colour", () => {
    const s = C.suggestContrast(p("#999999"), p("#ffffff"), 4.5)!;
    expect(C.contrastRatio(s, p("#ffffff"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("harmony and names", () => {
  it("complement of red is cyan", () => expect(C.rgbToHex(C.harmony(p("red"), "complementary")[1])).toBe("#00ffff"));
  it("nearest named colour", () => expect(C.nearestNamed(p("#1e90fe"), 1)[0].name).toBe("dodgerblue"));
  it("achromatopsia gives grey", () => {
    const g = C.simulateCvd(p("#ff0000"), "achromatopsia");
    expect(g.r).toBe(g.g);
    expect(g.g).toBe(g.b);
  });
  it("shades start with the colour and darken", () => {
    const s = C.shades(p("#ff8800"), 5);
    expect(C.rgbToHex(s[0])).toBe("#ff8800");
    expect(C.luminance(s[4])).toBeLessThan(C.luminance(s[0]));
  });
});
