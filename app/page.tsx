import Link from "next/link";
import { ArrowRight, Cpu, EyeOff, ShieldCheck, WifiOff } from "lucide-react";
import { CATEGORIES, TOOLS, popularTools, toolsInCategory, summarize } from "@/data/registry";
import { ToolIcon } from "@/components/icons";
import { InlineSearch } from "@/components/layout/search";
import { ToolGrid } from "@/components/tools/tool-card";
import { FrequentTools, HomeLocalSections } from "@/components/tools/local-lists";
import { SITE } from "@/lib/site";

const QUICK = [
  { label: "Merge PDF", slug: "merge-pdf" },
  { label: "Compress image", slug: "compress-image" },
  { label: "JPG to PDF", slug: "jpg-to-pdf" },
  { label: "JSON formatter", slug: "json-formatter" },
  { label: "Remove EXIF", slug: "remove-exif" },
  { label: "GST calculator", slug: "gst-calculator" },
];

const STARTER = ["merge-pdf", "compress-image", "json-formatter", "word-counter", "pdf-to-jpg", "qr-code-generator", "unix-timestamp", "password-generator"];

export default function Home() {
  const available = TOOLS.filter((t) => t.status !== "unsupported").length;
  const popular = popularTools().slice(0, 12).map(summarize);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    potentialAction: { "@type": "SearchAction", target: `${SITE.url}/tools?q={search_term_string}`, "query-input": "required name=search_term_string" },
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="grid gap-10 pb-14 pt-12 sm:pt-20 lg:grid-cols-[1fr_380px] lg:gap-16">
        <div className="max-w-2xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-fg-muted">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden /> Free · No sign-up · Runs in your browser
          </p>
          <h1 className="text-balance text-[2.15rem] font-semibold leading-[1.1] tracking-[-0.025em] text-fg sm:text-[2.9rem]">
            Everything you need.
            <br />
            <span className="text-fg-muted">Nothing you don&apos;t.</span>
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-[15.5px] leading-relaxed text-fg-muted">
            {available} practical tools for PDFs, images, audio, data, documents and code. Your files are processed on your own
            device and never uploaded anywhere.
          </p>
          <div className="mt-8 max-w-xl">
            <InlineSearch />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <Link
                  key={q.slug}
                  href={`/tools/${q.slug}`}
                  className="rounded-full border border-border bg-surface px-3 py-1 text-[12.5px] text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                >
                  {q.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <aside className="hidden self-end lg:block" aria-label="At a glance">
          <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-surface">
            {[
              [String(available), "working tools"],
              ["12", "studios"],
              ["0", "files uploaded"],
              ["0", "accounts needed"],
            ].map(([v, l], i) => (
              <div key={l} className={`p-5 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t" : ""} border-border`}>
                <dt className="sr-only">{l}</dt>
                <dd>
                  <span className="block font-mono text-2xl font-medium tracking-tight text-fg">{v}</span>
                  <span className="text-xs text-fg-muted">{l}</span>
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      </section>

      <div className="space-y-16">
        <section aria-labelledby="frequent-h" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="frequent-h" className="text-lg font-semibold tracking-tight">Frequently used</h2>
            <span className="text-xs text-fg-subtle">Adapts to what you use on this device</span>
          </div>
          <FrequentTools fallback={STARTER} />
        </section>

        <HomeLocalSections />

        <section aria-labelledby="cat-h" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="cat-h" className="text-lg font-semibold tracking-tight">Browse by category</h2>
            <Link href="/categories" className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
              All categories <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((c) => {
              const tools = toolsInCategory(c.id);
              return (
                <Link key={c.id} href={`/categories/${c.slug}`} className="group flex flex-col gap-3 bg-surface p-5 transition-colors hover:bg-surface-2">
                  <div className="flex items-center justify-between">
                    <ToolIcon name={c.icon} className="size-5 text-fg-muted transition-colors group-hover:text-accent" />
                    <span className="font-mono text-xs text-fg-subtle">{tools.length}</span>
                  </div>
                  <div>
                    <h3 className="text-[14.5px] font-medium text-fg">{c.name}</h3>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-fg-muted">
                      {tools.length ? tools.slice(0, 4).map((t) => t.name).join(" · ") : "Ready for future QR and barcode tools"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="popular-h" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="popular-h" className="text-lg font-semibold tracking-tight">Popular tools</h2>
            <Link href="/tools" className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
              All {TOOLS.length} tools <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <ToolGrid tools={popular} />
        </section>

        <section aria-labelledby="privacy-h" className="rounded-xl border border-border bg-surface p-6 sm:p-10">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <ShieldCheck className="mb-4 size-6 text-accent" aria-hidden />
              <h2 id="privacy-h" className="text-xl font-semibold tracking-tight">Private by design, not by promise</h2>
              <p className="mt-3 text-[14.5px] leading-relaxed text-fg-muted">
                Most tools here never talk to a server after the page loads. The processing code runs in your browser, so your PDFs,
                photos and recordings stay on your device. There is no advertising, and the only statistics are cookieless page-view counts.
              </p>
              <Link href="/privacy" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                How privacy works here <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <ul className="grid gap-5 sm:grid-cols-2">
              {[
                { icon: Cpu, t: "Processed locally", d: "Conversions use WebAssembly, Canvas, Web Audio and Web Crypto in your own browser." },
                { icon: EyeOff, t: "No uploads, no storage", d: "There is no file server. Nothing you open here is stored anywhere except your own browser." },
                { icon: WifiOff, t: "Works offline once loaded", d: "Static assets are cached, so many tools keep working without a connection." },
                { icon: ShieldCheck, t: "Honest limits", d: "When a browser can't do something properly, the tool says so instead of faking it." },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="space-y-1.5">
                  <Icon className="size-4 text-fg-muted" aria-hidden />
                  <h3 className="text-sm font-medium">{t}</h3>
                  <p className="text-[13px] leading-relaxed text-fg-muted">{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
