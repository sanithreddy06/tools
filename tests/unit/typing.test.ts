import { describe, expect, it } from "vitest";
import { scoreTyping, randomWords } from "@/lib/processors/productivity/typing";

describe("typing", () => {
  it("scores wpm and accuracy", () => {
    const s = scoreTyping("hello world", "hello wxrld", 60000);
    expect(s.correct).toBe(10);
    expect(s.errors).toBe(1);
    expect(s.wpm).toBe(2);
    expect(s.accuracy).toBe(90.9);
  });
  it("generates words", () => { expect(randomWords(5).split(" ")).toHaveLength(5); });
});
