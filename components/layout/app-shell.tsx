"use client";
import { useEffect } from "react";
import { nativePort, postNative, saveFileNative } from "@/lib/native/bridge";

/**
 * Glue for the Android app (rendered only in the app build):
 * - tells the app the page's theme and background colour, so the system bars match;
 * - routes window.print() to Android's print service (WebView can't print a page itself);
 * - lets the app hand blob:/data: downloads it intercepts back to the page to save.
 */
export function AppShellBridge() {
  useEffect(() => {
    if (!nativePort()) return;
    const root = document.documentElement;
    const sendTheme = () => postNative({ t: "theme", dark: root.classList.contains("dark"), bg: getComputedStyle(document.body).backgroundColor });
    sendTheme();
    const mo = new MutationObserver(sendTheme);
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });

    const w = window as unknown as { print: () => void; __workbenchSaveUrl?: (url: string, name: string) => void };
    const originalPrint = w.print;
    w.print = () => { postNative({ t: "print-page", title: document.title }); };
    w.__workbenchSaveUrl = (url, name) => {
      fetch(url).then((r) => r.blob()).then((b) => saveFileNative(b, name)).catch((e: unknown) => postNative({ t: "toast", text: `Couldn't save ${name}: ${e instanceof Error ? e.message : String(e)}` }));
    };
    return () => { mo.disconnect(); w.print = originalPrint; delete w.__workbenchSaveUrl; };
  }, []);
  return null;
}
