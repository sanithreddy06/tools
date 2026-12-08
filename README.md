# Saisanith Tools

Free, private, browser-based utilities: **315 tools in 12 categories** for PDFs,
images, audio, documents, data, archives, colours, developer tasks and everyday
calculations.

**Live site:** https://tools.saisanith.in

- **Free.** No subscriptions, ads, sign-ups or usage limits.
- **Private.** Files are processed on your device, in your browser. Nothing is
  uploaded. The only statistics are cookieless page-view counts from Vercel Web
  Analytics, which never receive files or tool input.
- **Honest.** Each tool page says what it can't do. A few tools depend on your
  browser (for example HEIC decoding or speech recognition) and say so.
  The full list is in [docs/TOOL_STATUS.md](docs/TOOL_STATUS.md):
  303 available, 11 limited, 1 not yet supported (OCR for scanned PDFs).
- **No video.** Video tools are intentionally out of scope.

## Categories

| Category | Tools | Examples |
|---|---|---|
| PDF Studio | 36 | Merge, split, compress, sign, fill forms, protect, PDF to images |
| Image Studio | 40 | Convert, compress, resize, crop, remove EXIF, favicons |
| Audio Studio | 22 | Convert to MP3/WAV/Ogg, trim, merge, normalise, record |
| Developer Toolkit | 51 | JSON/XML/YAML, formatters, regex, JWT, hashing, SQL playground, QR codes |
| QR & Barcode Studio | 0 + 1 shared | QR code generator (owned by Developer Toolkit, listed in both) |
| Document Studio | 28 | Markdown/HTML/DOCX to PDF, DOCX and PPTX text, EPUB reader |
| Everyday Utilities | 43 | Calculators, unit and time-zone converters, timers |
| Colour Studio | 18 | Converters, palettes, contrast, colour-blindness simulator |
| Archive Studio | 11 | Create and extract ZIP, TAR and GZIP, encrypted ZIPs |
| Data Studio | 20 | CSV viewer, filter, sort, merge, charts, Excel and JSON conversion |
| Privacy & File Tools | 17 | File hashes, hex viewer, duplicate finder, batch rename |
| Productivity & Text | 29 | Notes, to-dos, Pomodoro, habits, typing test, text utilities |

Counts are by each tool's main category and add up to 315.

## How it works

A static [Next.js](https://nextjs.org) site. Each tool is a registry entry
(`data/tools/`) rendered by a shared engine (`components/engines/`). Engines load
lazily, and heavy libraries (pdf.js, pdf-lib, zip.js, sql.js, audio encoders) are
loaded only when a tool needs them, from this site rather than a CDN. Work runs on
the main thread, in Web Workers or in WebAssembly.

There is no backend: no API routes, database, accounts or server-side file
processing. Notes, to-dos and preferences are kept in your browser's local storage.
The site works as an installable PWA; the service worker caches pages and static
assets only, never your files.

## Development

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # typecheck, lint, unit tests, production build
npm run test:e2e   # Playwright end-to-end tests (after npm run build)
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project rules and how to add a tool.

## Deploying

Deploy to Vercel (or any host that runs `next build` / `next start`) with the
default Next.js settings. No environment variables or secrets are needed. Security
headers, including the Content Security Policy, are set in `next.config.ts`.

## Testing

- **Unit tests** (Vitest, `tests/unit/`): processors for PDF, archives, tables,
  XLSX, hashing, Office files, EPUB and more, plus a check that the tool status
  doc matches the registry.
- **End-to-end tests** (Playwright, `tests/e2e/`): open all 315 tool pages and
  fail on crashes, CSP violations or requests to other servers; push real files
  through tools (merge PDF, ZIP, image resize, hashing); check HTML sanitising,
  the JavaScript sandbox, security headers and the service-worker cache; and check
  the mobile layout.

## Security and licences

- [SECURITY.md](SECURITY.md): how to report a problem, and the defences in place.
- [docs/LICENSES.md](docs/LICENSES.md): every dependency and its licence.
- Code: [MIT](LICENSE).
