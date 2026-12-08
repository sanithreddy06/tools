import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** A small real PDF with `pages` pages, each labelled, built with pdf-lib. */
export async function makePdf(label: string, pages = 1) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) doc.addPage([300, 200]).drawText(`${label} page ${i + 1}`, { x: 20, y: 100, size: 14, font });
  return { name: `${label}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

/** The 192×192 app icon is a real PNG that ships with the repository. */
export async function samplePng() {
  return { name: "icon.png", mimeType: "image/png", buffer: await readFile(path.join(process.cwd(), "public", "icon-192.png")) };
}

export const textFile = (name: string, text: string) => ({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
