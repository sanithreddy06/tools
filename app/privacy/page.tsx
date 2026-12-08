import type { Metadata } from "next";
import { ProsePage } from "@/components/layout/prose-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy", description: "Saisanith Tools processes files in your browser. Nothing is uploaded, and there are no cookies, ads or accounts. Anonymous page-view counts only.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <ProsePage title="Privacy" description="Short version: your files stay on your device.">
      <h2>Your files</h2>
      <p>Files you open in a tool are read by your browser and processed on your device. They are not uploaded to this site or to anyone else, and they are not stored after you close the tab. The offline cache keeps only the site&apos;s own code and static assets, never your files or results.</p>
      <h2>What is stored in your browser</h2>
      <p>Some tools keep data in your browser&apos;s local storage so it&apos;s there next time: favourites, recently used tools, theme, notes, to-dos, snippets, habits and planner entries, and tool preferences. This data never leaves your device. Clear it at any time with your browser&apos;s &ldquo;clear site data&rdquo; option, or the clear buttons in each tool.</p>
      <h2>Page-view statistics</h2>
      <p>The site uses Vercel Web Analytics to count page views. It sets no cookies and does not store your IP address. When a page loads, it records the page address (without any query string), the referring site, your country, and your browser, operating system and device type. Visitors are counted using a short-lived anonymous identifier that resets every day. It never receives your files, file names, text you type or tool results. The data is sent to this site&apos;s own address and kept by Vercel, the host. Browser content blockers usually block it, and that doesn&apos;t affect any tool.</p>
      <h2>No other tracking</h2>
      <p>There is no advertising, no tracking pixel, no other third-party script and no cookie. The site has no accounts and no database.</p>
      <h2>Exceptions you choose</h2>
      <ul>
        <li><b>Speech to text.</b> Some browsers can only transcribe speech by sending microphone audio to their maker&apos;s online service (for example Google for Chrome). The tool tells you when that is the case and asks before starting. This site never receives the audio.</li>
        <li><b>Online voices for text to speech.</b> Voices marked &ldquo;online&rdquo; are provided by your browser maker and receive the text being spoken. On-device voices are the default.</li>
        <li><b>Tools that fetch a URL you enter</b> (the API request tester) make the request directly from your browser to the address you typed.</li>
      </ul>
      <h2>Hosting</h2>
      <p>The site is served as static files by its hosting provider, which may keep standard server logs (such as IP address and requested page) for security and reliability. Those logs never contain your files.</p>
      <h2>Contact</h2>
      <p>Questions or concerns: open an issue on <a href={SITE.issues} target="_blank" rel="noreferrer noopener">GitHub</a>.</p>
    </ProsePage>
  );
}
