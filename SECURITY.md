# Security policy

## Reporting a vulnerability

Please report security problems privately through GitHub's
[private vulnerability reporting](https://github.com/sanithreddy06/tools/security/advisories/new)
rather than in a public issue. Include the tool, the browser, steps to reproduce
and, if possible, a sample file. You should get a reply within a week. There is
no bug bounty: this is a free, volunteer-run project.

## Design

Saisanith Tools is a static site. There is no backend, database, account system
or API route. Every tool runs in the visitor's browser. The only statistics are
cookieless page-view counts from Vercel Web Analytics, sent to this site's own
origin with query strings removed and no custom events.

- **Files stay on the device.** Files are read with the File API and processed in
  the page, in Web Workers or in WebAssembly. They are never uploaded. The
  service worker caches only the site's own pages and static assets, never user
  files or generated output (checked by an end-to-end test).
- **Network use is explicit.** Three tools can talk to other servers, and each
  says so on the page: the API request builder (sends the request you type),
  speech to text (the browser may use its maker's speech service, and the tool
  asks first) and text to speech (some browser voices are online). The test suite
  opens every tool page and fails if any page contacts another origin on its own.
- **No third-party code at runtime.** Workers, WebAssembly and fonts are served
  from this site. See [docs/LICENSES.md](docs/LICENSES.md).

## Defences in place

- **Content Security Policy** and other headers are set in `next.config.ts`:
  `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`,
  `base-uri 'self'`, `form-action 'self'`, plus `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, `Cross-Origin-Opener-Policy`, HSTS and a
  restrictive `Permissions-Policy`. Known gaps: `script-src` allows
  `'unsafe-inline'` because statically generated pages can't carry per-request
  nonces, and `connect-src` allows any https/http origin so the API request
  builder can work.
- **HTML sanitising.** All HTML produced from user content (Markdown, DOCX, EPUB,
  HTML tools) passes through DOMPurify before rendering. EPUB and DOCX images are
  only re-attached after sanitising.
- **JavaScript playground.** Code runs in an iframe with `sandbox="allow-scripts"`
  and an opaque origin, so it can't reach the page, its storage or cookies. It
  can be stopped, and runaway loops are cut off.
- **Regular expressions** run in a worker with a timeout, so a catastrophic
  pattern can't freeze the page.
- **Archives.** Extraction checks entry paths for traversal (`../`, absolute
  paths, drive letters) and caps total and per-entry size and compression ratio
  to stop ZIP and GZIP bombs. Office and EPUB files get the same checks.
- **File handling.** Inputs are checked by content signature, not just
  extension. Output file names are sanitised. Large files trigger a warning
  before processing.
- **Randomness** for passwords, passphrases, UUIDs and keys comes from
  `crypto.getRandomValues` with unbiased sampling.
- **Stored data** (notes, to-dos and other productivity tools) lives only in the
  browser's localStorage. Imported backups are shape-checked before use and
  rejected if they don't match.
- **No secrets** are needed or committed. There are no environment variables.

## What this project does not claim

It has not had an external security audit and holds no certifications. Tools
that use the browser's own features (speech, HEIC decoding, AVIF encoding) depend
on the browser's implementation.
