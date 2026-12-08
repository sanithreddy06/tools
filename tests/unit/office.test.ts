import { describe, expect, it } from "vitest";
import { drawingText } from "@/lib/processors/document/office";

describe("office text", () => {
  it("extracts DrawingML paragraphs", () => {
    const xml = `<p:sp><a:p><a:r><a:t>Hello </a:t></a:r><a:r><a:t xml:space="preserve">World &amp; co</a:t></a:r></a:p><a:p><a:endParaRPr/></a:p><a:p><a:r><a:t>Line</a:t></a:r><a:br/><a:r><a:t>two</a:t></a:r></a:p></p:sp>`;
    expect(drawingText(xml)).toEqual(["Hello World & co", "Line\ntwo"]);
  });
});
