# Dependency and licence inventory

Saisanith Tools is MIT-licensed. Every runtime dependency below is free and open
source, and all of them run in the visitor's browser. Nothing is loaded from a
third-party CDN: workers, WebAssembly and fonts are served from this site.

Versions are the ones installed from `package-lock.json` when this list was last
updated. Re-check with `npm ls --omit=dev` after upgrading.

## Runtime dependencies (shipped to the browser)

| Package | Version | Licence | Used for |
|---|---|---|---|
| next | 16.5.1 | MIT | Framework, static generation |
| react, react-dom | 19.3.1 | MIT | UI |
| @cantoo/pdf-lib | 2.11.1 | MIT | Creating and editing PDFs (fork of pdf-lib with encryption) |
| pdfjs-dist | 6.5.438 | Apache-2.0 | Rendering and reading PDFs |
| @zip.js/zip.js | 2.25.1 | BSD-3-Clause | ZIP reading/writing, AES-encrypted ZIPs |
| fflate | 0.8.4 | MIT | Deflate/gzip, XLSX/DOCX containers |
| mammoth | 1.13.1 | BSD-2-Clause | DOCX to HTML/text |
| dompurify | 3.5.1 | MPL-2.0 OR Apache-2.0 | Sanitising all rendered HTML (used under Apache-2.0) |
| marked | 18.4.1 | MIT | Markdown to HTML |
| turndown | 7.2.5 | MIT | HTML to Markdown |
| papaparse | 5.7.1 | MIT | CSV parsing |
| fast-xml-parser | 5.12.1 | MIT | XML parsing, XLSX/PPTX/EPUB XML |
| js-yaml | 5.5.1 | MIT | YAML |
| @cfworker/json-schema | 4.1.8 | MIT | JSON Schema validation (no `eval`) |
| sql.js | 1.17.0 | MIT | SQLite compiled to WebAssembly (SQL playground) |
| sql-formatter | 15.10.0 | MIT | SQL formatting |
| prettier | 3.10.2 | MIT | HTML/CSS/JS formatting |
| terser | 5.51.4 | BSD-2-Clause | JavaScript minifying |
| csso | 5.0.5 | MIT | CSS minifying |
| diff | 9.0.0 | BSD-3-Clause | Text and JSON diffs |
| exifr | 7.1.3 | MIT | Reading image metadata |
| qrcode | 1.5.4 | MIT | QR code generation |
| wasm-media-encoders | 0.7.0 | MIT (package) | MP3 and Ogg Vorbis encoders in WebAssembly (see below) |
| cron-parser | 5.10.7 | MIT | Cron next-run times |
| cronstrue | 3.66.0 | MIT | Cron to plain English |
| ua-parser-js | 1.0.42 | MIT | User-agent parsing (1.x is MIT; 2.x changed licence, so stay on 1.x) |
| lucide-react | 1.89.0 | ISC | Icons |
| @vercel/analytics | 2.0.1 | MIT | Cookieless page-view counts (Vercel Web Analytics) |
| clsx | 2.1.1 | MIT | Class names |
| tailwind-merge | 3.7.3 | MIT | Class names |
| @fontsource-variable/instrument-sans | 5.3.1 | OFL-1.1 | UI typeface (self-hosted) |
| @fontsource-variable/jetbrains-mono | 5.3.1 | OFL-1.1 | Monospace typeface (self-hosted) |

## Bundled components with their own licences

| Component | Licence | Where | Notes |
|---|---|---|---|
| LAME MP3 encoder (inside `wasm-media-encoders`, served as `/vendor/encoders/mp3.wasm`) | LGPL-2.0-or-later | MP3 conversion tools | Loaded as a separate, unmodified WebAssembly file, so it can be replaced independently. Source: https://lame.sourceforge.io |
| libvorbis / libogg (inside `wasm-media-encoders`, served as `/vendor/encoders/ogg.wasm`) | BSD-3-Clause | Ogg conversion tools | |
| EFF Large Wordlist (`lib/processors/crypto/wordlist.ts`) | CC BY 3.0 US | Passphrase generator | © Electronic Frontier Foundation, https://www.eff.org/dice. Attribution is shown in the tool. |
| pdf.js character maps, standard fonts and decoders (`/vendor/pdfjs/`) | Apache-2.0 (fonts: see `pdfjs-dist` notices) | PDF viewing | Copied from `pdfjs-dist` at install time. |

## Development-only dependencies (not shipped)

TypeScript (Apache-2.0), ESLint and eslint-config-next (MIT), Tailwind CSS (MIT),
Vitest (MIT), Playwright (Apache-2.0), Testing Library (MIT), jsdom (MIT) and
the `@types/*` packages (MIT).

## What is deliberately not used

- No paid or commercial AI APIs, ad or tracking scripts. The only analytics is
  Vercel Web Analytics (cookieless page views).
- No video libraries (for example ffmpeg.wasm). The project excludes video entirely.
- No GPL-only code in the browser bundle.
