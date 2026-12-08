import { describe, expect, it } from "vitest";
import { parseCurl, shellSplit, toFetch } from "@/lib/processors/code/curl";

describe("curl parser", () => {
  it("splits shell words", () => expect(shellSplit(`curl 'a b' "c \\"d\\"" e\\ f`)).toEqual(["curl", "a b", 'c "d"', "e f"]));
  it("parses method, headers and body", () => {
    const r = parseCurl(`curl -X POST https://api.example.com/v1/items \\\n -H 'Content-Type: application/json' -H "Authorization: Bearer x" -d '{"a":1}'`);
    expect(r.method).toBe("POST");
    expect(r.url).toBe("https://api.example.com/v1/items");
    expect(r.headers).toContainEqual(["Authorization", "Bearer x"]);
    expect(r.body).toBe('{"a":1}');
  });
  it("defaults to POST with data and GET otherwise", () => {
    expect(parseCurl("curl example.com -d x=1").method).toBe("POST");
    expect(parseCurl("curl https://example.com").method).toBe("GET");
  });
  it("supports -G and -u", () => {
    const r = parseCurl("curl -G https://x.io/s -d q=1 -u user:pass");
    expect(r.url).toBe("https://x.io/s?q=1");
    expect(r.headers).toContainEqual(["Authorization", `Basic ${btoa("user:pass")}`]);
  });
  it("produces fetch code", () => expect(toFetch(parseCurl("curl https://x.io"))).toContain('fetch("https://x.io"'));
  it("rejects non-curl", () => expect(() => parseCurl("wget x")).toThrow());
});
