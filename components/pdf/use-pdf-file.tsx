"use client";
import * as React from "react";
import { FileDrop } from "@/components/upload/file-drop";
import { PdfLoadState, usePdfjs } from "@/components/pdf/pdf-bits";

/** Single-PDF input with password handling; returns the file, pdf.js doc and password. */
export function usePdfInput(onChange?: () => void) {
  const [files, setFiles] = React.useState<File[]>([]);
  const pdf = usePdfjs(files[0]);
  const input = (
    <>
      <FileDrop files={files} onChange={(f) => { setFiles(f); onChange?.(); }} kinds={["pdf"]} accept="application/pdf,.pdf" label="a PDF" />
      <PdfLoadState state={pdf} />
    </>
  );
  return { file: files[0], pdf, input, ready: !!pdf.doc };
}
