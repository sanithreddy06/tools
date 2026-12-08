"use client";
import * as React from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Segmented } from "@/components/ui/field";
import { NumField, num } from "@/components/tools/calc-bits";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { randomInt } from "@/lib/processors/crypto/random";
import type { EngineProps } from "./types";

const WORDS = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis et commodo pharetra est eros bibendum elit nec luctus magna felis sollicitudin mauris integer in mauris eu nibh euismod gravida duis ac tellus et risus vulputate vehicula donec lobortis risus a elit etiam tempor ut ullamcorper ligula eu tempor congue eros est euismod turpis id tincidunt sapien risus a quam maecenas fermentum consequat mi donec fermentum pellentesque malesuada nulla a mi duis sapien sem aliquet nec commodo eget consequat quis neque aliquam faucibus".split(" ");
const LEAD = "Lorem ipsum dolor sit amet, consectetur adipiscing elit";
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const words = (n: number) => Array.from({ length: n }, () => WORDS[randomInt(WORDS.length)]);
function sentence() {
  const w = words(6 + randomInt(10));
  if (w.length > 8 && randomInt(2)) w[3 + randomInt(3)] += ",";
  return cap(w.join(" ")) + ".";
}
const para = () => Array.from({ length: 3 + randomInt(4) }, sentence).join(" ");

export default function LoremEngine(_: EngineProps) {
  const [unit, setUnit] = React.useState<"paragraphs" | "sentences" | "words" | "list">("paragraphs");
  const [count, setCount] = React.useState("3");
  const [lead, setLead] = React.useState(true);
  const [html, setHtml] = React.useState(false);
  const [seed, setSeed] = React.useState(0);
  const items = React.useMemo(() => {
    const n = Math.min(500, Math.max(1, Math.floor(num(count) || 1)));
    let out: string[];
    if (unit === "words") { const w = words(n); out = [cap(w.join(" ")) + "."]; }
    else if (unit === "sentences") out = [Array.from({ length: n }, sentence).join(" ")];
    else if (unit === "list") out = Array.from({ length: n }, () => cap(words(2 + randomInt(5)).join(" ")));
    else out = Array.from({ length: n }, para);
    if (lead && unit !== "list") { const first = out[0]; const rest = first.replace(/^[^.]*\./, ""); out[0] = unit === "words" ? `${LEAD.split(" ").slice(0, n).join(" ").replace(/,$/, "")}.` : `${LEAD}.${rest}`; }
    return out;
  }, [unit, count, lead, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = html
    ? unit === "list" ? `<ul>\n${items.map((i) => `  <li>${i}</li>`).join("\n")}\n</ul>` : items.map((p) => `<p>${p}</p>`).join("\n\n")
    : unit === "list" ? items.map((i) => `• ${i}`).join("\n") : items.join("\n\n");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface p-4">
        <Segmented label="Unit" value={unit} onChange={setUnit} options={[{ value: "paragraphs", label: "Paragraphs" }, { value: "sentences", label: "Sentences" }, { value: "words", label: "Words" }, { value: "list", label: "List items" }]} />
        <NumField className="w-28" label="Count" value={count} onChange={setCount} />
        <Checkbox label="Start with “Lorem ipsum…”" checked={lead} onChange={setLead} />
        <Checkbox label="HTML tags" checked={html} onChange={setHtml} />
        <Button variant="outline" onClick={() => setSeed((s) => s + 1)}><RefreshCw /> Regenerate</Button>
      </div>
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex justify-end gap-2 border-b border-border px-3 py-2"><CopyButton text={text} /><DownloadButton size="sm" variant="outline" text={text} filename={html ? "lorem.html" : "lorem.txt"} /></div>
        <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap p-4 font-sans text-[15px] leading-relaxed">{text}</pre>
      </div>
    </div>
  );
}
