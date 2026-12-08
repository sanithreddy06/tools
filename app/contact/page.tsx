import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", description: "Report a bug, suggest a tool or ask a question about Saisanith Tools.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <ProsePage title="Contact" description="The project is run in the open on GitHub.">
      <ul>
        <li><b>Found a bug?</b> <a href={`${SITE.issues}/new`} target="_blank" rel="noreferrer noopener">Open an issue</a> with the tool name, your browser and steps to reproduce. Please don&apos;t attach private files.</li>
        <li><b>Want a new tool?</b> Open an issue describing what it should do. Tools must work in the browser without uploading files.</li>
        <li><b>Security problem?</b> See SECURITY.md in the repository for how to report it privately.</li>
        <li><b>Want to contribute?</b> Read CONTRIBUTING.md and send a pull request to <a href={SITE.github} target="_blank" rel="noreferrer noopener">{SITE.github.replace("https://", "")}</a>.</li>
      </ul>
    </ProsePage>
  );
}
