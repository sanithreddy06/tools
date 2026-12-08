import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <p className="font-mono text-sm text-fg-muted">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="text-fg-muted">The link may be old, or the tool may have a new name. Search for it from the home page or browse every tool.</p>
      <div className="flex gap-2"><Link className={buttonClass("primary")} href="/tools">All tools</Link><Link className={buttonClass("outline")} href="/">Home</Link></div>
    </div>
  );
}
