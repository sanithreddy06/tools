import { sanitizeFilename } from "./format";
import { nativePort, postNative, saveFileNative } from "@/lib/native/bridge";

/**
 * Triggers a browser download for a Blob and releases the object URL afterwards.
 * In the Android app the file is handed to the app, which saves it to Downloads.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  if (nativePort()) {
    const name = sanitizeFilename(filename);
    saveFileNative(blob, name).catch((e: unknown) => postNative({ t: "toast", text: `Couldn't save ${name}: ${e instanceof Error ? e.message : String(e)}` }));
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = sanitizeFilename(filename);
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser time to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function downloadText(text: string, filename: string, mime = "text/plain;charset=utf-8"): void {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

export interface NamedBlob {
  name: string;
  blob: Blob;
}

/** Packages several outputs into a ZIP (lazy-loads the ZIP engine) and downloads it. */
export async function downloadAsZip(files: NamedBlob[], zipName: string): Promise<void> {
  const { createZip } = await import("@/lib/processors/archive/zip");
  const blob = await createZip(files.map((f) => ({ path: f.name, data: f.blob })), { level: 6 });
  downloadBlob(blob, zipName.endsWith(".zip") ? zipName : `${zipName}.zip`);
}

export function readAsText(file: Blob): Promise<string> {
  return file.text();
}

export async function readAsBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
