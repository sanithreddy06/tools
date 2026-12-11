/**
 * Bridge to the Workbench Android app.
 *
 * The app serves this same static site from inside the APK and injects a
 * `WorkbenchNative` message port (androidx.webkit addWebMessageListener), which
 * only pages from the app's own origin can see. On the website it is absent and
 * every helper here falls back to the normal browser behaviour.
 *
 * Messages are JSON strings. Saving a file streams it in base64 chunks and waits
 * for the app to acknowledge each one, so large files don't pile up in memory.
 */

export const IS_ANDROID_APP = process.env.NEXT_PUBLIC_APP_SHELL === "android";

interface NativePort {
  postMessage(message: string): void;
  addEventListener(type: "message", listener: (event: { data: string }) => void): void;
}

type Reply = { t: string; id?: string; ok?: boolean; error?: string };

const waiters = new Map<string, (r: Reply) => void>();
let listening = false;

export function nativePort(): NativePort | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { WorkbenchNative?: NativePort }).WorkbenchNative ?? null;
}

function listen(port: NativePort) {
  if (listening) return;
  listening = true;
  port.addEventListener("message", (e) => {
    let r: Reply;
    try { r = JSON.parse(e.data) as Reply; } catch { return; }
    const key = `${r.t}:${r.id ?? ""}`;
    const w = waiters.get(key);
    if (w) { waiters.delete(key); w(r); }
  });
}

export function postNative(msg: Record<string, unknown>): boolean {
  const port = nativePort();
  if (!port) return false;
  listen(port);
  port.postMessage(JSON.stringify(msg));
  return true;
}

function request(msg: Record<string, unknown> & { t: string; id: string }, replyType: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const key = `${replyType}:${msg.id}`;
    const timer = setTimeout(() => { waiters.delete(key); reject(new Error("The app didn't respond.")); }, 60_000);
    waiters.set(key, (r) => { clearTimeout(timer); if (r.ok === false) reject(new Error(r.error || "The app couldn't save the file.")); else resolve(r); });
    if (!postNative(msg)) { clearTimeout(timer); waiters.delete(key); reject(new Error("Not running in the app.")); }
  });
}

// 768 KiB: a multiple of 3, so each chunk base64-encodes without padding in the middle.
const CHUNK = 3 * 256 * 1024;

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => { const s = String(r.result); resolve(s.slice(s.indexOf(",") + 1)); };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Saves a file to the device's Downloads folder through the app. */
export async function saveFileNative(blob: Blob, filename: string): Promise<void> {
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  await request({ t: "save-begin", id, name: filename, mime: blob.type || "application/octet-stream", size: blob.size }, "ack");
  for (let off = 0; off < blob.size; off += CHUNK) {
    await request({ t: "save-chunk", id, data: await toBase64(blob.slice(off, off + CHUNK)) }, "ack");
  }
  await request({ t: "save-end", id }, "saved");
}

/** Prints a complete HTML document with Android's print service ("Save as PDF" included). */
export function printHtmlNative(html: string, title: string): boolean {
  return postNative({ t: "print-html", html, title });
}
