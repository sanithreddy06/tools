# Tool status

Generated from the registry in `data/tools/`. Do not edit by hand; see the note at the top of `tests/unit/tool-status-doc.test.ts`.

**315 tools:** 303 available, 11 limited, 1 unsupported.

- **available**: works fully in current browsers, entirely on your device.
- **limited**: works, with a stated limitation (browser support, layout fidelity, or a browser service).
- **unsupported**: listed so people can find it, but not implemented. The page says so plainly.

Video tools are intentionally out of scope.

## Limited and unsupported tools

| Tool | Status | Why |
|---|---|---|
| [Compress PDF](/tools/compress-pdf) | limited | Lossless mode rewrites the file with compressed object streams; savings depend on how the PDF was made and can be zero. Image mode re-renders every page as a JPEG, which shrinks scans but removes selectable text. The real output size is always measured and shown. |
| [Fill PDF forms](/tools/fill-pdf-forms) | limited | Supports standard AcroForm fields. Dynamic XFA forms (some government PDFs) cannot be filled in a browser. |
| [Repair PDF](/tools/repair-pdf) | limited | Rebuilds the cross-reference table and re-saves what can be parsed. Badly damaged files may not be recoverable, and nothing is guaranteed. |
| [OCR for scanned PDFs](/tools/ocr-pdf) | unsupported | Not available yet. Good in-browser OCR needs Tesseract with 10–20 MB of language data per language. Shipping that from this site is planned; it will not use a third-party OCR service. |
| [AVIF converter](/tools/avif-converter) | limited | AVIF decoding works in all current major browsers. AVIF encoding depends on your browser's canvas encoder; when it is missing the tool tells you and offers WebP or PNG instead. |
| [HEIC/HEIF to JPG/PNG](/tools/heic-to-jpg) | limited | HEIC is decoded by your browser. Safari supports it; most Chrome, Edge and Firefox builds do not. The tool checks first and tells you clearly if your browser can't decode it. |
| [API request builder](/tools/api-request-builder) | limited | Requests are sent directly from your browser, so normal CORS rules apply. APIs that don't allow cross-origin requests will fail; there is deliberately no proxy. |
| [HTML to PDF](/tools/html-to-pdf) | limited | Layout is simplified: structure and text are kept, but CSS styling, images and complex tables are not reproduced. The print option keeps more styling. |
| [DOCX to HTML](/tools/docx-to-html) | limited | Converts document structure, not exact visual layout: fonts, columns, headers/footers and precise spacing are not reproduced. |
| [DOCX to PDF](/tools/docx-to-pdf) | limited | Recreates the document's structure (headings, paragraphs, lists, table text) rather than its exact layout. Fonts, images and page design are not reproduced. |
| [Text to speech](/tools/text-to-speech) | limited | Voices come from your browser and operating system. Some browsers offer online voices that send text to their vendor; voices marked as local stay on your device. Exporting speech as an audio file is not possible with this browser API. |
| [Speech to text](/tools/speech-to-text) | limited | Works only in browsers that implement the Web Speech API (Chrome, Edge, Safari). Unless your browser offers on-device recognition for the language (the tool checks when you ask), audio goes to the browser maker's speech service, so the tool asks for your consent first. This site never receives the audio. Firefox does not support it. |

## PDF Studio (36)

| Tool | Status | Runs with |
|---|---|---|
| [Merge PDF](/tools/merge-pdf) | available | wasm |
| [Split PDF](/tools/split-pdf) | available | wasm |
| [Compress PDF](/tools/compress-pdf) | limited | wasm |
| [PDF to JPG](/tools/pdf-to-jpg) | available | wasm |
| [PDF to PNG](/tools/pdf-to-png) | available | wasm |
| [JPG to PDF](/tools/jpg-to-pdf) | available | wasm |
| [PNG to PDF](/tools/png-to-pdf) | available | wasm |
| [Rotate PDF](/tools/rotate-pdf) | available | wasm |
| [Reorder PDF pages](/tools/reorder-pdf-pages) | available | wasm |
| [Delete PDF pages](/tools/delete-pdf-pages) | available | wasm |
| [Extract PDF pages](/tools/extract-pdf-pages) | available | wasm |
| [Add page numbers](/tools/add-page-numbers) | available | wasm |
| [Add watermark to PDF](/tools/watermark-pdf) | available | wasm |
| [Add password to PDF](/tools/protect-pdf) | available | wasm |
| [Remove PDF password](/tools/unlock-pdf) | available | wasm |
| [Edit PDF metadata](/tools/edit-pdf-metadata) | available | wasm |
| [Change PDF page size](/tools/change-pdf-page-size) | available | wasm |
| [PDF viewer](/tools/pdf-viewer) | available | wasm |
| [PDF annotations](/tools/annotate-pdf) | available | wasm |
| [Highlight PDF text](/tools/highlight-pdf) | available | wasm |
| [Add text to PDF](/tools/add-text-to-pdf) | available | wasm |
| [Add images to PDF](/tools/add-image-to-pdf) | available | wasm |
| [Add signature to PDF](/tools/sign-pdf) | available | wasm |
| [Draw on PDF](/tools/draw-on-pdf) | available | wasm |
| [Fill PDF forms](/tools/fill-pdf-forms) | limited | wasm |
| [Extract text from PDF](/tools/pdf-to-text) | available | wasm |
| [Search PDF text](/tools/search-pdf) | available | wasm |
| [Compare two PDFs](/tools/compare-pdf) | available | wasm |
| [Flatten PDF](/tools/flatten-pdf) | available | wasm |
| [Crop PDF pages](/tools/crop-pdf) | available | wasm |
| [Add blank pages](/tools/add-blank-pages) | available | wasm |
| [Duplicate PDF pages](/tools/duplicate-pdf-pages) | available | wasm |
| [Repair PDF](/tools/repair-pdf) | limited | wasm |
| [OCR for scanned PDFs](/tools/ocr-pdf) | unsupported | wasm |
| [PDF page-size analyser](/tools/pdf-page-size-analyser) | available | wasm |
| [PDF file-size analyser](/tools/pdf-file-size-analyser) | available | wasm |

## Image Studio (40)

| Tool | Status | Runs with |
|---|---|---|
| [JPG to PNG](/tools/jpg-to-png) | available | canvas |
| [PNG to JPG](/tools/png-to-jpg) | available | canvas |
| [JPG to WebP](/tools/jpg-to-webp) | available | canvas |
| [PNG to WebP](/tools/png-to-webp) | available | canvas |
| [WebP to JPG](/tools/webp-to-jpg) | available | canvas |
| [WebP to PNG](/tools/webp-to-png) | available | canvas |
| [AVIF converter](/tools/avif-converter) | limited | canvas |
| [Compress image](/tools/compress-image) | available | canvas |
| [Resize image](/tools/resize-image) | available | canvas |
| [Crop image](/tools/crop-image) | available | canvas |
| [Rotate image](/tools/rotate-image) | available | canvas |
| [Flip image](/tools/flip-image) | available | canvas |
| [Image to PDF](/tools/image-to-pdf) | available | wasm |
| [Image watermark](/tools/watermark-image) | available | canvas |
| [Image metadata viewer](/tools/image-metadata-viewer) | available | canvas |
| [EXIF remover](/tools/remove-exif) | available | canvas |
| [Batch image conversion](/tools/batch-image-converter) | available | canvas |
| [Image colour picker](/tools/image-colour-picker) | available | canvas |
| [Image format inspector](/tools/image-format-inspector) | available | canvas |
| [Image dimensions analyser](/tools/image-dimensions) | available | canvas |
| [Image quality comparison](/tools/image-quality-comparison) | available | canvas |
| [Image border generator](/tools/image-border) | available | canvas |
| [Rounded corners](/tools/rounded-corners) | available | canvas |
| [Image background colour changer](/tools/image-background-colour) | available | canvas |
| [Image blur](/tools/blur-image) | available | canvas |
| [Image pixelation](/tools/pixelate-image) | available | canvas |
| [Image grayscale](/tools/grayscale-image) | available | canvas |
| [Image brightness adjustment](/tools/image-brightness) | available | canvas |
| [Image contrast adjustment](/tools/image-contrast) | available | canvas |
| [Image saturation adjustment](/tools/image-saturation) | available | canvas |
| [Image filters](/tools/image-filters) | available | canvas |
| [Image to Base64](/tools/image-to-base64) | available | canvas |
| [Base64 to image](/tools/base64-to-image) | available | canvas |
| [Image splitter](/tools/image-splitter) | available | canvas |
| [Image contact sheet](/tools/contact-sheet) | available | canvas |
| [Favicon generator](/tools/favicon-generator) | available | canvas |
| [Favicon package generator](/tools/favicon-package) | available | canvas |
| [Social media image resizer](/tools/social-media-resizer) | available | canvas |
| [HEIC/HEIF to JPG/PNG](/tools/heic-to-jpg) | limited | canvas |
| [SVG to PNG](/tools/svg-to-png) | available | canvas |

## Audio Studio (22)

| Tool | Status | Runs with |
|---|---|---|
| [MP3 to WAV](/tools/mp3-to-wav) | available | web-audio |
| [WAV to MP3](/tools/wav-to-mp3) | available | wasm |
| [MP3 to OGG](/tools/mp3-to-ogg) | available | wasm |
| [WAV to OGG](/tools/wav-to-ogg) | available | wasm |
| [Audio format converter](/tools/audio-converter) | available | wasm |
| [Audio compression](/tools/compress-audio) | available | wasm |
| [Audio trimming](/tools/trim-audio) | available | web-audio |
| [Audio merging](/tools/merge-audio) | available | web-audio |
| [Audio volume adjustment](/tools/audio-volume) | available | web-audio |
| [Audio speed changer](/tools/audio-speed) | available | web-audio |
| [Audio pitch changer](/tools/audio-pitch) | available | web-audio |
| [Audio metadata viewer](/tools/audio-metadata) | available | web-audio |
| [Audio waveform viewer](/tools/audio-waveform) | available | web-audio |
| [Audio silence detection](/tools/audio-silence-detection) | available | web-audio |
| [Audio channel converter](/tools/audio-channels) | available | web-audio |
| [Audio normalisation](/tools/normalize-audio) | available | web-audio |
| [Audio playback speed controller](/tools/audio-playback-speed) | available | web-audio |
| [Audio fade in/out](/tools/audio-fade) | available | web-audio |
| [Audio reverse](/tools/reverse-audio) | available | web-audio |
| [Audio recorder](/tools/audio-recorder) | available | browser-api |
| [Microphone tester](/tools/microphone-test) | available | browser-api |
| [Audio file inspector](/tools/audio-file-inspector) | available | web-audio |

## Developer Toolkit (51)

| Tool | Status | Runs with |
|---|---|---|
| [JSON formatter](/tools/json-formatter) | available | browser |
| [JSON validator](/tools/json-validator) | available | browser |
| [JSON minifier](/tools/json-minifier) | available | browser |
| [JSON to CSV](/tools/json-to-csv) | available | browser |
| [JSON to YAML](/tools/json-to-yaml) | available | browser |
| [XML formatter](/tools/xml-formatter) | available | browser |
| [XML validator](/tools/xml-validator) | available | browser |
| [YAML formatter](/tools/yaml-formatter) | available | browser |
| [YAML to JSON](/tools/yaml-to-json) | available | browser |
| [Base64 encoder](/tools/base64-encoder) | available | browser |
| [Base64 decoder](/tools/base64-decoder) | available | browser |
| [URL encoder](/tools/url-encoder) | available | browser |
| [URL decoder](/tools/url-decoder) | available | browser |
| [UUID generator](/tools/uuid-generator) | available | web-crypto |
| [Hash generator](/tools/hash-generator) | available | web-crypto |
| [JWT decoder](/tools/jwt-decoder) | available | browser |
| [Regex tester](/tools/regex-tester) | available | worker |
| [Unix timestamp converter](/tools/unix-timestamp) | available | browser |
| [Cron expression parser](/tools/cron-parser) | available | browser |
| [HTML formatter](/tools/html-formatter) | available | browser |
| [CSS formatter](/tools/css-formatter) | available | browser |
| [JavaScript formatter](/tools/javascript-formatter) | available | browser |
| [HTML minifier](/tools/html-minifier) | available | browser |
| [CSS minifier](/tools/css-minifier) | available | browser |
| [JavaScript minifier](/tools/javascript-minifier) | available | browser |
| [Text diff checker](/tools/text-diff) | available | browser |
| [Markdown editor](/tools/markdown-editor) | available | browser |
| [Markdown previewer](/tools/markdown-previewer) | available | browser |
| [Markdown to HTML](/tools/markdown-to-html) | available | browser |
| [HTML to Markdown](/tools/html-to-markdown) | available | browser |
| [HTML entity encoder](/tools/html-entity-encoder) | available | browser |
| [HTML entity decoder](/tools/html-entity-decoder) | available | browser |
| [SQL formatter](/tools/sql-formatter) | available | browser |
| [SQL minifier](/tools/sql-minifier) | available | browser |
| [SQL playground](/tools/sql-playground) | available | wasm |
| [CSS gradient generator](/tools/css-gradient-generator) | available | browser |
| [CSS box-shadow generator](/tools/box-shadow-generator) | available | browser |
| [Colour contrast checker](/tools/contrast-checker) | available | browser |
| [URL parser](/tools/url-parser) | available | browser |
| [User-agent parser](/tools/user-agent-parser) | available | browser |
| [HTTP status code reference](/tools/http-status-codes) | available | reference |
| [MIME type lookup](/tools/mime-type-lookup) | available | reference |
| [JWT generator](/tools/jwt-generator) | available | web-crypto |
| [Password generator](/tools/password-generator) | available | web-crypto |
| [Random string generator](/tools/random-string-generator) | available | web-crypto |
| [QR code generator](/tools/qr-code-generator) | available | browser |
| [JavaScript playground](/tools/javascript-playground) | available | browser |
| [JSON tree viewer](/tools/json-tree-viewer) | available | browser |
| [API request builder](/tools/api-request-builder) | limited | browser-api |
| [cURL command parser](/tools/curl-parser) | available | browser |
| [Regular expression reference](/tools/regex-reference) | available | reference |

## QR & Barcode Studio (0)

| Tool | Status | Runs with |
|---|---|---|

## Document Studio (28)

| Tool | Status | Runs with |
|---|---|---|
| [Word counter](/tools/word-counter) | available | browser |
| [Character counter](/tools/character-counter) | available | browser |
| [Sentence counter](/tools/sentence-counter) | available | browser |
| [Paragraph counter](/tools/paragraph-counter) | available | browser |
| [Case converter](/tools/case-converter) | available | browser |
| [Remove duplicate lines](/tools/remove-duplicate-lines) | available | browser |
| [Remove extra spaces](/tools/remove-extra-spaces) | available | browser |
| [Text sorter](/tools/text-sorter) | available | browser |
| [Text reversal](/tools/reverse-text) | available | browser |
| [Markdown to PDF](/tools/markdown-to-pdf) | available | browser |
| [HTML to PDF](/tools/html-to-pdf) | limited | browser |
| [CSV to JSON](/tools/csv-to-json) | available | browser |
| [DOCX text extraction](/tools/docx-to-text) | available | browser |
| [DOCX to HTML](/tools/docx-to-html) | limited | browser |
| [Excel to CSV](/tools/excel-to-csv) | available | browser |
| [CSV to Excel](/tools/csv-to-excel) | available | browser |
| [XLSX viewer](/tools/xlsx-viewer) | available | browser |
| [PPTX text extraction](/tools/pptx-to-text) | available | browser |
| [EPUB reader](/tools/epub-reader) | available | browser |
| [Find and replace text](/tools/find-and-replace) | available | browser |
| [Text cleaner](/tools/text-cleaner) | available | browser |
| [Line counter](/tools/line-counter) | available | browser |
| [Reading time calculator](/tools/reading-time) | available | browser |
| [HTML to text](/tools/html-to-text) | available | browser |
| [Text to PDF](/tools/text-to-pdf) | available | browser |
| [DOCX to PDF](/tools/docx-to-pdf) | limited | browser |
| [Text to speech](/tools/text-to-speech) | limited | browser-api |
| [Speech to text](/tools/speech-to-text) | limited | browser-api |

## Everyday Utilities (43)

| Tool | Status | Runs with |
|---|---|---|
| [Scientific calculator](/tools/scientific-calculator) | available | browser |
| [Standard calculator](/tools/calculator) | available | browser |
| [Percentage calculator](/tools/percentage-calculator) | available | browser |
| [Age calculator](/tools/age-calculator) | available | browser |
| [Date difference calculator](/tools/date-difference) | available | browser |
| [Date addition calculator](/tools/add-to-date) | available | browser |
| [Date subtraction calculator](/tools/subtract-from-date) | available | browser |
| [Time duration calculator](/tools/time-duration) | available | browser |
| [Time zone converter](/tools/time-zone-converter) | available | browser-api |
| [Unit converter](/tools/unit-converter) | available | browser |
| [Length converter](/tools/length-converter) | available | browser |
| [Weight converter](/tools/weight-converter) | available | browser |
| [Temperature converter](/tools/temperature-converter) | available | browser |
| [Speed converter](/tools/speed-converter) | available | browser |
| [Area converter](/tools/area-converter) | available | browser |
| [Volume converter](/tools/volume-converter) | available | browser |
| [Data storage converter](/tools/data-storage-converter) | available | browser |
| [Number base converter](/tools/number-base-converter) | available | browser |
| [Roman numeral converter](/tools/roman-numerals) | available | browser |
| [Fraction calculator](/tools/fraction-calculator) | available | browser |
| [GST calculator](/tools/gst-calculator) | available | browser |
| [Discount calculator](/tools/discount-calculator) | available | browser |
| [EMI calculator](/tools/emi-calculator) | available | browser |
| [Simple interest calculator](/tools/simple-interest) | available | browser |
| [Compound interest calculator](/tools/compound-interest) | available | browser |
| [Loan calculator](/tools/loan-calculator) | available | browser |
| [BMI calculator](/tools/bmi-calculator) | available | browser |
| [Fuel cost calculator](/tools/fuel-cost-calculator) | available | browser |
| [Electricity bill calculator](/tools/electricity-bill-calculator) | available | browser |
| [Tip calculator](/tools/tip-calculator) | available | browser |
| [Random number generator](/tools/random-number-generator) | available | web-crypto |
| [Dice roller](/tools/dice-roller) | available | web-crypto |
| [Coin toss](/tools/coin-toss) | available | web-crypto |
| [Lorem Ipsum generator](/tools/lorem-ipsum-generator) | available | browser |
| [Stopwatch](/tools/stopwatch) | available | browser |
| [Timer](/tools/timer) | available | browser |
| [World clock](/tools/world-clock) | available | browser-api |
| [Calendar](/tools/calendar) | available | browser |
| [Countdown calculator](/tools/countdown) | available | browser |
| [Week number calculator](/tools/week-number) | available | browser |
| [Business days calculator](/tools/business-days) | available | browser |
| [Leap year checker](/tools/leap-year-checker) | available | browser |
| [Age in days calculator](/tools/age-in-days) | available | browser |

## Colour Studio (18)

| Tool | Status | Runs with |
|---|---|---|
| [HEX to RGB](/tools/hex-to-rgb) | available | browser |
| [RGB to HEX](/tools/rgb-to-hex) | available | browser |
| [RGB to HSL](/tools/rgb-to-hsl) | available | browser |
| [HSL to RGB](/tools/hsl-to-rgb) | available | browser |
| [HEX to HSL](/tools/hex-to-hsl) | available | browser |
| [Colour picker](/tools/colour-picker) | available | browser |
| [Colour palette generator](/tools/palette-generator) | available | browser |
| [Gradient generator](/tools/gradient-generator) | available | browser |
| [Colour blindness simulator](/tools/colour-blindness-simulator) | available | browser |
| [Complementary colour finder](/tools/complementary-colours) | available | browser |
| [Analogous colour finder](/tools/analogous-colours) | available | browser |
| [Triadic colour generator](/tools/triadic-colours) | available | browser |
| [Colour shade generator](/tools/colour-shades) | available | browser |
| [Colour tint generator](/tools/colour-tints) | available | browser |
| [Colour name finder](/tools/colour-name-finder) | available | browser |
| [Random colour generator](/tools/random-colour) | available | browser |
| [CSS colour exporter](/tools/css-colour-exporter) | available | browser |
| [Image colour extractor](/tools/image-colour-extractor) | available | canvas |

## Archive Studio (11)

| Tool | Status | Runs with |
|---|---|---|
| [ZIP creator](/tools/zip-creator) | available | wasm |
| [ZIP extractor](/tools/zip-extractor) | available | wasm |
| [TAR extractor](/tools/tar-extractor) | available | wasm |
| [GZIP extractor](/tools/gzip-extractor) | available | wasm |
| [Archive contents viewer](/tools/archive-viewer) | available | wasm |
| [Extract selected files](/tools/extract-selected-files) | available | wasm |
| [Batch file packaging](/tools/batch-file-packager) | available | wasm |
| [ZIP password protection](/tools/zip-password-protect) | available | wasm |
| [Extract password-protected ZIP](/tools/zip-password-extract) | available | wasm |
| [File/folder compression](/tools/folder-compressor) | available | wasm |
| [Archive format inspector](/tools/archive-inspector) | available | wasm |

## Data Studio (20)

| Tool | Status | Runs with |
|---|---|---|
| [CSV viewer](/tools/csv-viewer) | available | browser |
| [Duplicate row finder](/tools/duplicate-rows) | available | browser |
| [CSV column filter](/tools/csv-column-filter) | available | browser |
| [CSV column selector](/tools/csv-column-selector) | available | browser |
| [CSV sorting](/tools/csv-sort) | available | browser |
| [CSV filtering](/tools/csv-filter) | available | browser |
| [CSV merging](/tools/csv-merge) | available | browser |
| [CSV splitting](/tools/csv-split) | available | browser |
| [CSV cleaning](/tools/csv-cleaner) | available | browser |
| [CSV statistics](/tools/csv-statistics) | available | browser |
| [CSV chart generator](/tools/csv-chart) | available | browser |
| [JSON comparison](/tools/json-compare) | available | browser |
| [JSON schema validator](/tools/json-schema-validator) | available | browser |
| [JSON to XML](/tools/json-to-xml) | available | browser |
| [XML to JSON](/tools/xml-to-json) | available | browser |
| [Data table editor](/tools/data-table-editor) | available | browser |
| [CSV to Markdown table](/tools/csv-to-markdown) | available | browser |
| [Excel to JSON](/tools/excel-to-json) | available | browser |
| [JSON to Excel](/tools/json-to-excel) | available | browser |
| [CSV to PDF](/tools/csv-to-pdf) | available | browser |

## Privacy & File Tools (17)

| Tool | Status | Runs with |
|---|---|---|
| [File hash checker](/tools/file-hash) | available | worker |
| [File signature inspector](/tools/file-signature) | available | browser |
| [File metadata viewer](/tools/file-metadata) | available | browser |
| [File size analyser](/tools/file-size-analyser) | available | browser |
| [Duplicate file detector](/tools/duplicate-file-finder) | available | worker |
| [File type detector](/tools/file-type-detector) | available | browser |
| [MIME type detector](/tools/mime-type-detector) | available | browser |
| [File extension checker](/tools/file-extension-checker) | available | browser |
| [Hexadecimal file viewer](/tools/hex-viewer) | available | browser |
| [Binary file viewer](/tools/binary-file-viewer) | available | browser |
| [Secure random generator](/tools/secure-random-generator) | available | web-crypto |
| [Password strength checker](/tools/password-strength) | available | browser |
| [Local file previewer](/tools/file-previewer) | available | browser |
| [File checksum verifier](/tools/checksum-verifier) | available | worker |
| [File name batch renamer](/tools/batch-file-renamer) | available | browser |
| [File timestamp viewer](/tools/file-timestamp) | available | browser |
| [PDF metadata inspector](/tools/pdf-metadata-inspector) | available | browser |

## Productivity & Text (29)

| Tool | Status | Runs with |
|---|---|---|
| [Online notepad](/tools/notepad) | available | browser |
| [Markdown notes](/tools/markdown-notes) | available | browser |
| [To-do list](/tools/todo-list) | available | browser |
| [Clipboard manager](/tools/clipboard-manager) | available | browser |
| [Text snippets manager](/tools/snippets) | available | browser |
| [Pomodoro timer](/tools/pomodoro-timer) | available | browser |
| [Focus timer](/tools/focus-timer) | available | browser |
| [Habit tracker](/tools/habit-tracker) | available | browser |
| [Daily planner](/tools/daily-planner) | available | browser |
| [Word frequency analyser](/tools/word-frequency) | available | browser |
| [Keyword density checker](/tools/keyword-density) | available | browser |
| [Text summariser (local rules)](/tools/text-summarizer) | available | browser |
| [Sentence case formatter](/tools/sentence-case) | available | browser |
| [Text to ASCII converter](/tools/text-to-ascii) | available | browser |
| [ASCII to text converter](/tools/ascii-to-text) | available | browser |
| [Morse code converter](/tools/morse-code) | available | browser |
| [NATO phonetic alphabet converter](/tools/nato-alphabet) | available | browser |
| [Text to binary](/tools/text-to-binary) | available | browser |
| [Binary to text](/tools/binary-to-text) | available | browser |
| [Text to hexadecimal](/tools/text-to-hex) | available | browser |
| [Hexadecimal to text](/tools/hex-to-text) | available | browser |
| [Character frequency analyser](/tools/character-frequency) | available | browser |
| [Text encryption and decryption](/tools/text-encryption) | available | web-crypto |
| [ROT13 converter](/tools/rot13) | available | browser |
| [Caesar cipher tool](/tools/caesar-cipher) | available | browser |
| [URL slug generator](/tools/slug-generator) | available | browser |
| [Typing speed tester](/tools/typing-speed-test) | available | browser |
| [Typing practice](/tools/typing-practice) | available | browser |
| [Random name generator](/tools/random-name-generator) | available | browser |
