"use client";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";
import { SITE } from "@/lib/site";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-fg-muted">The page hit an unexpected error. Your files were never uploaded, so nothing has left your device. Try again, or reload the page.</p>
      {error.digest && <p className="font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" onClick={reset}>Try again</Button>
        <Link className={buttonClass("outline")} href="/">Home</Link>
        <a className={buttonClass("ghost")} href={`${SITE.issues}/new`} target="_blank" rel="noreferrer noopener">Report a problem</a>
      </div>
    </div>
  );
}
