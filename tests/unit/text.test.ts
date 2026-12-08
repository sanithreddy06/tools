import { describe, expect, it } from "vitest";
import * as T from "@/lib/processors/text/basic";
import * as E from "@/lib/processors/text/encoding";

describe("text stats", () => {
  it("counts words, sentences, paragraphs and lines", () => {
    const s = "Hello world. This is a test!\n\nSecond paragraph here?";
    const st = T.textStats(s);
    expect(st.words).toBe(9);
    expect(st.sentences).toBe(3);
    expect(st.paragraphs).toBe(2);
    expect(st.lines).toBe(3);
    expect(st.blankLines).toBe(1);
  });
  it("handles empty input", () => {
    const st = T.textStats("");
    expect(st.words).toBe(0);
    expect(st.lines).toBe(0);
    expect(st.sentences).toBe(0);
  });
  it("counts graphemes separately from UTF-16 units", () => {
    const st = T.textStats("👍🏽a");
    expect(st.graphemes).toBe(2);
    expect(st.characters).toBe(5);
  });
});

describe("case conversion", () => {
  it("converts identifiers", () => {
    expect(T.convertCase("hello world-again", "camel")).toBe("helloWorldAgain");
    expect(T.convertCase("helloWorld", "snake")).toBe("hello_world");
    expect(T.convertCase("XMLHttpRequest", "kebab")).toBe("xml-http-request");
    expect(T.convertCase("a b", "constant")).toBe("A_B");
  });
  it("title case keeps small words lower", () => expect(T.convertCase("the lord of the rings", "title")).toBe("The Lord of the Rings"));
  it("sentence case", () => expect(T.sentenceCase("HELLO. HOW ARE YOU? fine")).toBe("Hello. How are you? Fine"));
});

describe("line tools", () => {
  it("dedupes", () => expect(T.dedupeLines("a\nb\nA\na", { ignoreCase: true })).toEqual({ text: "a\nb", removed: 2 }));
  it("sorts naturally", () => expect(T.sortLines("a10\na2\na1", "natural")).toBe("a1\na2\na10"));
  it("sorts numerically", () => expect(T.sortLines("10\n9\n-1", "numeric")).toBe("-1\n9\n10"));
  it("reverses graphemes safely", () => expect(T.reverseText("ab👍🏽", "chars")).toBe("👍🏽ba"));
  it("collapses spaces", () => expect(T.removeExtraSpaces("a   b  \n\n\n c", { trimLines: true, collapseBlank: true })).toBe("a b\n\nc"));
  it("slugifies", () => expect(T.slugify("Héllo, Wörld & Friends!")).toBe("hello-world-and-friends"));
});

describe("encodings", () => {
  it("round-trips base64 with unicode", () => {
    const s = "नमस्ते ✓";
    expect(E.base64Decode(E.base64Encode(s))).toBe(s);
    expect(E.base64Encode("hi?>", true)).toBe("aGk_Pg");
    expect(E.base64Decode("aGk_Pg")).toBe("hi?>");
  });
  it("rejects invalid base64", () => expect(() => E.base64Decode("@@@")).toThrow());
  it("url encodes", () => {
    expect(E.urlEncode("a b&c/é")).toBe("a%20b%26c%2F%C3%A9");
    expect(E.urlDecode("a+b%20c")).toBe("a b c");
    expect(() => E.urlDecode("%E0%A4%A")).toThrow();
  });
  it("html entities", () => {
    expect(E.htmlEncode(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
    expect(E.htmlDecode("&lt;&#x41;&#66;&copy;&unknown;")).toBe("<AB©&unknown;");
  });
  it("morse round trip", () => {
    expect(E.toMorse("SOS hi").text).toBe("... --- ... / .... ..");
    expect(E.fromMorse("... --- ... / .... ..")).toBe("SOS HI");
  });
  it("nato", () => {
    expect(E.toNato("ab 1")).toBe("Alfa Bravo  ·  One");
    expect(E.fromNato("Alfa Bravo  ·  One")).toBe("AB 1");
  });
  it("binary and hex", () => {
    expect(E.textToBinary("A")).toBe("01000001");
    expect(E.binaryToText("01000001 01000010")).toBe("AB");
    expect(() => E.binaryToText("0101")).toThrow();
    expect(E.textToHex("é")).toBe("c3 a9");
    expect(E.hexToText("c3a9")).toBe("é");
  });
  it("char codes", () => {
    expect(E.textToCodes("Hi")).toBe("72 105");
    expect(E.codesToText("72 105 U+1F600")).toBe("Hi😀");
  });
  it("caesar and rot13", () => {
    expect(E.caesar("Hello, World", 3)).toBe("Khoor, Zruog");
    expect(E.caesar("Khoor", -3)).toBe("Hello");
    expect(E.rot13(E.rot13("Test"))).toBe("Test");
  });
});

describe("frequency and summary", () => {
  it("counts word frequency with stop words removed", () => {
    const f = T.wordFrequency("the cat and the hat and the cat", { stopWords: true });
    expect(f[0]).toEqual({ term: "cat", count: 2 });
  });
  it("summarises extractively in original order", () => {
    const text = "Solar power is growing fast. Many countries invest in solar power. Cats are cute. Solar power reduces emissions significantly. The weather was nice.";
    const { summary } = T.summarize(text, 2);
    expect(summary).toHaveLength(2);
    expect(summary.every((s) => /solar/i.test(s))).toBe(true);
  });
});
