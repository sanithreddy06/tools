"use client";
import Link from "next/link";
import { Alert } from "@/components/ui/feedback";
import type { EngineProps } from "./types";

export default function UnsupportedEngine({ tool }: EngineProps) {
  return (
    <div className="space-y-4">
      <Alert tone="warning" title="This tool is not available yet">
        {tool.statusNote ?? "It cannot currently be implemented honestly in the browser."}
      </Alert>
      <p className="text-sm text-fg-muted">
        Rather than showing a page that pretends to work, this entry explains the gap. See the{" "}
        <Link className="text-accent underline" href="/status">tool status page</Link> for everything that is limited or planned.
      </p>
    </div>
  );
}
