import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/layout/prose-page";
import { TOOLS, CATEGORIES } from "@/data/registry";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "About", description: "Why Saisanith Tools exists and how it works: free, open-source utilities that run in your browser.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <ProsePage title="About" description={SITE.tagline}>
      <p>Saisanith Tools is a collection of {TOOLS.length} everyday utilities across {CATEGORIES.length} categories: PDF, images, audio, development, documents, data and more. Every tool is free, with no accounts, no adverts and no usage limits.</p>
      <h2>How it works</h2>
      <p>The tools are web pages that do their work with your browser&apos;s own capabilities (JavaScript, WebAssembly, Canvas, Web Audio and Web Crypto). When you choose a file, it is read and processed on your device. There is no upload server, no database and no analytics.</p>
      <p>A few tools depend on features that only some browsers have, such as HEIC decoding or on-device speech recognition. Each tool says so plainly, and the <Link href="/status">tool status page</Link> lists every limitation.</p>
      <h2>Open source</h2>
      <p>The code is MIT-licensed and public on <a href={SITE.github} target="_blank" rel="noreferrer noopener">GitHub</a>. Third-party libraries and their licences are listed in the repository. Bug reports and contributions are welcome.</p>
      <h2>What it won&apos;t do</h2>
      <ul><li>Ask you to sign up or pay.</li><li>Show adverts or track you.</li><li>Send your files to a server or an AI service.</li></ul>
    </ProsePage>
  );
}
