import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";

export const metadata: Metadata = { title: "Contact", description: "Report a bug or suggest a tool for Saisanith Tools.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <ProsePage title="Contact" description="Bug reports and tool ideas are welcome.">
      <ul>
        <li><b>Found a bug?</b> Include the tool name, your browser and the steps to reproduce it. Please don&apos;t send private files.</li>
        <li><b>Want a new tool?</b> Describe what it should do. Tools must work in the browser without uploading files.</li>
      </ul>
    </ProsePage>
  );
}
