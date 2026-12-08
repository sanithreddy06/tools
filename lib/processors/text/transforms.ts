/**
 * Registry of text → text transforms used by the shared "text-transform"
 * engine. Each transform declares its options so one UI can render them all.
 * Implementations live in shared modules (basic, encoding, data, code), so a
 * conversion such as JSON → CSV exists exactly once.
 */
import * as B from "./basic";
import * as E from "./encoding";

export type Opt =
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[]; default: string }
  | { key: string; label: string; type: "checkbox"; default: boolean }
  | { key: string; label: string; type: "number"; default: number; min?: number; max?: number }
  | { key: string; label: string; type: "text"; default: string; placeholder?: string };

export type OptValues = Record<string, string | number | boolean>;

export interface TransformResult {
  output: string;
  /** Extra info such as "3 duplicates removed" or validation success. */
  info?: string;
  /** For validators: true/false verdict shown prominently. */
  valid?: boolean;
}

export interface Transform {
  inputLabel: string;
  outputLabel: string;
  outputExt: string;
  outputMime?: string;
  sample: string;
  options?: Opt[];
  /** Validators show a verdict instead of (or as well as) an output box. */
  validator?: boolean;
  /** Async transforms (lazy-loaded engines) debounce more. */
  heavy?: boolean;
  run: (input: string, o: OptValues) => TransformResult | Promise<TransformResult>;
}

const indentOpt: Opt = { key: "indent", label: "Indent", type: "select", default: "2", options: [{ value: "2", label: "2 spaces" }, { value: "4", label: "4 spaces" }, { value: "tab", label: "Tabs" }] };
const ind = (o: OptValues) => (o.indent === "tab" ? "tab" : Number(o.indent ?? 2)) as number | "tab";
const indN = (o: OptValues) => (o.indent === "tab" ? 2 : Number(o.indent ?? 2));
const spacesOpt: Opt = { key: "indent", label: "Indent", type: "select", default: "2", options: [{ value: "2", label: "2 spaces" }, { value: "4", label: "4 spaces" }] };
const delimOpt: Opt = { key: "delimiter", label: "Delimiter", type: "select", default: "", options: [{ value: "", label: "Auto-detect" }, { value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }, { value: "|", label: "Pipe" }] };
const outDelimOpt: Opt = { key: "delimiter", label: "Delimiter", type: "select", default: ",", options: [{ value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }, { value: "|", label: "Pipe" }] };

const JSON_SAMPLE = `{"name":"Saisanith Tools","version":1,"private":true,"tags":["pdf","image","audio"],"owner":{"city":"Hyderabad","country":"IN"}}`;
const JSON_ARRAY_SAMPLE = `[{"id":1,"name":"Asha","city":"Pune","skills":["sql","python"]},{"id":2,"name":"Ravi","city":"Chennai","skills":["design"]},{"id":3,"name":"Meera","city":"Kochi","manager":{"id":1}}]`;
const CSV_SAMPLE = `id,name,city,joined\n1,Asha,Pune,2023-04-01\n2,Ravi,Chennai,2024-01-15\n3,Meera,Kochi,2022-11-30`;
const XML_SAMPLE = `<?xml version="1.0"?><catalog><book id="b1"><title>Malgudi Days</title><author>R. K. Narayan</author><year>1943</year></book><book id="b2"><title>The Guide</title><author>R. K. Narayan</author><year>1958</year></book></catalog>`;
const YAML_SAMPLE = `name: Saisanith Tools\nversion: 1\nfeatures:\n  - pdf\n  - image\nowner:\n  city: Hyderabad\n  country: IN\n`;
const HTML_SAMPLE = `<!doctype html><html><head><title>Demo</title></head><body><!-- nav --><main><h1>Hello</h1><p>This is <strong>formatted</strong>   text with   extra spaces.</p><ul><li>One</li><li>Two</li></ul></main></body></html>`;
const CSS_SAMPLE = `.card{display:flex;padding:16px 24px;border:1px solid #ddd}.card:hover{border-color:#aaa}\n@media (max-width:600px){.card{padding:12px}}`;
const JS_SAMPLE = `const greet=(name)=>{ if(!name){return 'Hello, stranger'} return \`Hello, \${name}!\` }\nfunction sum(a,b){return a+b}\nconsole.log(greet('Sanith'), sum(2,3))`;
const SQL_SAMPLE = `select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = 1 -- active only\ngroup by u.id, u.name having count(o.id) > 2 order by orders desc limit 10;`;
const MD_SAMPLE = `# Release notes\n\nThis release adds **three** new tools and fixes a few bugs.\n\n- Merge PDF\n- Compress image\n- JSON formatter\n\n> Everything runs in your browser.\n\n\`\`\`js\nconsole.log("hello");\n\`\`\``;
const PROSE = `the quick brown fox jumps over the lazy dog. pack my box with five dozen liquor jugs!\nhow vexingly quick daft zebras jump.`;

export const TRANSFORMS: Record<string, Transform> = {
  "json-format": {
    inputLabel: "JSON", outputLabel: "Formatted JSON", outputExt: "json", outputMime: "application/json", sample: JSON_SAMPLE,
    options: [indentOpt, { key: "sort", label: "Sort keys", type: "checkbox", default: false }],
    run: async (i, o) => ({ output: (await import("../data/structured")).formatJson(i, ind(o), !!o.sort) }),
  },
  "json-validate": {
    inputLabel: "JSON", outputLabel: "Result", outputExt: "txt", sample: `{"valid": true, "items": [1, 2, 3,]}`, validator: true,
    run: async (i) => {
      const { parseJson } = await import("../data/structured");
      if (!i.trim()) return { output: "", valid: false, info: "Input is empty." };
      try {
        const v = parseJson(i);
        const kind = Array.isArray(v) ? `array with ${v.length} items` : v === null ? "null" : typeof v === "object" ? `object with ${Object.keys(v as object).length} keys` : typeof v;
        return { output: "", valid: true, info: `Valid JSON: ${kind}.` };
      } catch (e) {
        return { output: "", valid: false, info: (e as Error).message };
      }
    },
  },
  "json-minify": {
    inputLabel: "JSON", outputLabel: "Minified JSON", outputExt: "json", outputMime: "application/json", sample: JSON.stringify(JSON.parse(JSON_SAMPLE), null, 2),
    run: async (i) => {
      const out = (await import("../data/structured")).minifyJson(i);
      return { output: out, info: `${i.length.toLocaleString()} → ${out.length.toLocaleString()} characters` };
    },
  },
  "json-to-csv": {
    inputLabel: "JSON", outputLabel: "CSV", outputExt: "csv", outputMime: "text/csv", sample: JSON_ARRAY_SAMPLE,
    options: [outDelimOpt, { key: "flatten", label: "Flatten nested objects", type: "checkbox", default: true }, { key: "guard", label: "Protect against formula injection", type: "checkbox", default: true }],
    run: async (i, o) => ({ output: (await import("../data/csv")).jsonToCsv(i, { delimiter: String(o.delimiter), flatten: !!o.flatten, guard: !!o.guard }) }),
  },
  "json-to-yaml": {
    inputLabel: "JSON", outputLabel: "YAML", outputExt: "yaml", outputMime: "application/yaml", sample: JSON_SAMPLE, options: [spacesOpt],
    run: async (i, o) => ({ output: (await import("../data/structured")).jsonToYaml(i, indN(o)) }),
  },
  "yaml-to-json": {
    inputLabel: "YAML", outputLabel: "JSON", outputExt: "json", outputMime: "application/json", sample: YAML_SAMPLE, options: [indentOpt],
    run: async (i, o) => ({ output: (await import("../data/structured")).yamlToJson(i, o.indent === "tab" ? 2 : Number(o.indent)) }),
  },
  "yaml-format": {
    inputLabel: "YAML", outputLabel: "Formatted YAML", outputExt: "yaml", outputMime: "application/yaml", sample: `name:   demo\nlist: [a, b,   c]\nnested: {x: 1, y: {z: true}}`,
    options: [spacesOpt],
    run: async (i, o) => ({ output: (await import("../data/structured")).formatYaml(i, Number(o.indent)), info: "Valid YAML." }),
  },
  "xml-format": {
    inputLabel: "XML", outputLabel: "Formatted XML", outputExt: "xml", outputMime: "application/xml", sample: XML_SAMPLE,
    options: [spacesOpt],
    run: async (i, o) => ({ output: (await import("../data/structured")).formatXml(i, Number(o.indent)) }),
  },
  "xml-validate": {
    inputLabel: "XML", outputLabel: "Result", outputExt: "txt", sample: `<note><to>Asha</to><from>Ravi</from><body>Lunch?</note>`, validator: true,
    run: async (i) => {
      const r = (await import("../data/structured")).validateXml(i);
      return r.valid ? { output: "", valid: true, info: "Well-formed XML." } : { output: "", valid: false, info: `Line ${r.line}, column ${r.col}: ${r.message}` };
    },
  },
  "xml-to-json": {
    inputLabel: "XML", outputLabel: "JSON", outputExt: "json", outputMime: "application/json", sample: XML_SAMPLE, options: [indentOpt],
    run: async (i, o) => ({ output: (await import("../data/structured")).xmlToJson(i, indN(o)) }),
  },
  "json-to-xml": {
    inputLabel: "JSON", outputLabel: "XML", outputExt: "xml", outputMime: "application/xml", sample: JSON_SAMPLE,
    options: [{ key: "root", label: "Root element", type: "text", default: "root" }],
    run: async (i, o) => ({ output: (await import("../data/structured")).jsonToXml(i, String(o.root || "root")) }),
  },
  "csv-to-json": {
    inputLabel: "CSV", outputLabel: "JSON", outputExt: "json", outputMime: "application/json", sample: CSV_SAMPLE,
    options: [delimOpt, { key: "types", label: "Detect numbers and booleans", type: "checkbox", default: true }, { key: "header", label: "First row is header", type: "checkbox", default: true }],
    run: async (i, o) => ({ output: (await import("../data/csv")).csvToJson(i, { delimiter: String(o.delimiter), types: !!o.types, header: !!o.header }) }),
  },
  "csv-to-markdown": {
    inputLabel: "CSV", outputLabel: "Markdown table", outputExt: "md", outputMime: "text/markdown", sample: CSV_SAMPLE,
    options: [delimOpt, { key: "align", label: "Alignment", type: "select", default: "none", options: [{ value: "none", label: "Default" }, { value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }] }],
    run: async (i, o) => {
      const c = await import("../data/csv");
      return { output: c.tableToMarkdown(c.parseCsv(i, { delimiter: String(o.delimiter) }), o.align as "none") };
    },
  },
  "base64-encode": {
    inputLabel: "Text", outputLabel: "Base64", outputExt: "txt", sample: "Saisanith Tools — free & private ✓",
    options: [{ key: "urlsafe", label: "URL-safe alphabet (no padding)", type: "checkbox", default: false }, { key: "wrap", label: "Wrap at 76 characters (MIME)", type: "checkbox", default: false }],
    run: (i, o) => ({ output: E.base64Encode(i, !!o.urlsafe, o.wrap ? 76 : 0) }),
  },
  "base64-decode": {
    inputLabel: "Base64", outputLabel: "Text", outputExt: "txt", sample: "U2Fpc2FuaXRoIFRvb2xzIOKAlCBmcmVlICYgcHJpdmF0ZSDinJM=",
    run: (i) => ({ output: i.trim() ? E.base64Decode(i) : "" }),
  },
  "url-encode": {
    inputLabel: "Text", outputLabel: "Encoded", outputExt: "txt", sample: "https://example.com/search?q=chai & samosa&city=Hyderabad",
    options: [{ key: "mode", label: "Mode", type: "select", default: "component", options: [{ value: "component", label: "Component (encodeURIComponent)" }, { value: "uri", label: "Full URI (encodeURI)" }, { value: "form", label: "Form (spaces as +)" }] }],
    run: (i, o) => ({ output: E.urlEncode(i, o.mode as "component") }),
  },
  "url-decode": {
    inputLabel: "Encoded", outputLabel: "Text", outputExt: "txt", sample: "q%3Dchai%20%26%20samosa%26city%3DHyderabad",
    options: [{ key: "plus", label: "Treat + as space", type: "checkbox", default: true }],
    run: (i, o) => ({ output: E.urlDecode(i, !!o.plus) }),
  },
  "html-entity-encode": {
    inputLabel: "Text", outputLabel: "Encoded HTML", outputExt: "txt", sample: `<p class="note">Fish & chips — £5 © 2026</p>`,
    options: [{ key: "mode", label: "Encode", type: "select", default: "minimal", options: [{ value: "minimal", label: "Only & < > \" '" }, { value: "named", label: "Also named entities (©, —…)" }, { value: "all-non-ascii", label: "All non-ASCII as numeric" }] }],
    run: (i, o) => ({ output: E.htmlEncode(i, o.mode as "minimal") }),
  },
  "html-entity-decode": {
    inputLabel: "Encoded HTML", outputLabel: "Text", outputExt: "txt", sample: "&lt;p&gt;Fish &amp; chips &mdash; &pound;5 &copy; 2026 &#x2713;&lt;/p&gt;",
    run: (i) => ({ output: E.htmlDecode(i) }),
  },
  "html-format": {
    inputLabel: "HTML", outputLabel: "Formatted HTML", outputExt: "html", outputMime: "text/html", sample: HTML_SAMPLE, heavy: true, options: [indentOpt],
    run: async (i, o) => ({ output: await (await import("../code/format")).prettierFormat(i, "html", { tabWidth: indN(o), useTabs: o.indent === "tab" }) }),
  },
  "css-format": {
    inputLabel: "CSS", outputLabel: "Formatted CSS", outputExt: "css", outputMime: "text/css", sample: CSS_SAMPLE, heavy: true,
    options: [indentOpt, { key: "lang", label: "Syntax", type: "select", default: "css", options: [{ value: "css", label: "CSS" }, { value: "scss", label: "SCSS" }, { value: "less", label: "Less" }] }],
    run: async (i, o) => ({ output: await (await import("../code/format")).prettierFormat(i, o.lang as "css", { tabWidth: indN(o), useTabs: o.indent === "tab" }) }),
  },
  "js-format": {
    inputLabel: "JavaScript", outputLabel: "Formatted code", outputExt: "js", outputMime: "text/javascript", sample: JS_SAMPLE, heavy: true,
    options: [
      indentOpt,
      { key: "lang", label: "Language", type: "select", default: "babel", options: [{ value: "babel", label: "JavaScript / JSX" }, { value: "typescript", label: "TypeScript" }] },
      { key: "single", label: "Single quotes", type: "checkbox", default: false },
      { key: "semi", label: "Semicolons", type: "checkbox", default: true },
    ],
    run: async (i, o) => ({ output: await (await import("../code/format")).prettierFormat(i, o.lang as "babel", { tabWidth: indN(o), useTabs: o.indent === "tab", singleQuote: !!o.single, semi: !!o.semi }) }),
  },
  "html-minify": {
    inputLabel: "HTML", outputLabel: "Minified HTML", outputExt: "html", outputMime: "text/html", sample: HTML_SAMPLE,
    options: [{ key: "comments", label: "Remove comments", type: "checkbox", default: true }],
    run: async (i, o) => {
      const out = (await import("../code/format")).minifyHtml(i, { removeComments: !!o.comments });
      return { output: out, info: `${i.length.toLocaleString()} → ${out.length.toLocaleString()} characters` };
    },
  },
  "css-minify": {
    inputLabel: "CSS", outputLabel: "Minified CSS", outputExt: "css", outputMime: "text/css", sample: CSS_SAMPLE, heavy: true,
    options: [{ key: "restructure", label: "Structural optimisation", type: "checkbox", default: true }],
    run: async (i, o) => {
      const out = await (await import("../code/format")).minifyCss(i, !!o.restructure);
      return { output: out, info: `${i.length.toLocaleString()} → ${out.length.toLocaleString()} characters` };
    },
  },
  "js-minify": {
    inputLabel: "JavaScript", outputLabel: "Minified JavaScript", outputExt: "js", outputMime: "text/javascript", sample: JS_SAMPLE, heavy: true,
    options: [{ key: "mangle", label: "Shorten variable names", type: "checkbox", default: true }, { key: "module", label: "ES module", type: "checkbox", default: false }],
    run: async (i, o) => {
      const out = await (await import("../code/format")).minifyJs(i, { mangle: !!o.mangle, module: !!o.module });
      return { output: out, info: `${i.length.toLocaleString()} → ${out.length.toLocaleString()} characters` };
    },
  },
  "sql-format": {
    inputLabel: "SQL", outputLabel: "Formatted SQL", outputExt: "sql", sample: SQL_SAMPLE, heavy: true,
    options: [
      { key: "lang", label: "Dialect", type: "select", default: "sql", options: ["sql", "sqlite", "postgresql", "mysql", "mariadb", "tsql", "plsql", "bigquery", "snowflake", "redshift", "spark"].map((v) => ({ value: v, label: v === "sql" ? "Standard SQL" : v })) },
      { key: "case", label: "Keywords", type: "select", default: "upper", options: [{ value: "upper", label: "UPPER" }, { value: "lower", label: "lower" }, { value: "preserve", label: "Preserve" }] },
    ],
    run: async (i, o) => ({ output: await (await import("../code/format")).formatSql(i, { language: String(o.lang), keywordCase: o.case as "upper" }) }),
  },
  "sql-minify": {
    inputLabel: "SQL", outputLabel: "Minified SQL", outputExt: "sql", sample: SQL_SAMPLE,
    run: async (i) => ({ output: (await import("../code/format")).minifySql(i) }),
  },
  "markdown-to-html": {
    inputLabel: "Markdown", outputLabel: "HTML", outputExt: "html", outputMime: "text/html", sample: MD_SAMPLE,
    options: [{ key: "gfm", label: "GitHub-flavoured", type: "checkbox", default: true }, { key: "breaks", label: "Line breaks as <br>", type: "checkbox", default: false }, { key: "sanitize", label: "Sanitise output", type: "checkbox", default: true }],
    run: async (i, o) => {
      const s = await import("../code/sanitize");
      const html = await s.markdownToHtml(i, { gfm: !!o.gfm, breaks: !!o.breaks });
      return { output: o.sanitize ? s.sanitizeHtml(html) : html };
    },
  },
  "html-to-markdown": {
    inputLabel: "HTML", outputLabel: "Markdown", outputExt: "md", outputMime: "text/markdown", sample: `<h2>Shopping list</h2><p>Remember the <strong>basics</strong> and <a href="https://example.com">compare prices</a>.</p><ul><li>Rice</li><li>Dal</li></ul><pre><code>total = 420</code></pre>`,
    options: [{ key: "bullet", label: "Bullet", type: "select", default: "-", options: [{ value: "-", label: "-" }, { value: "*", label: "*" }, { value: "+", label: "+" }] }],
    run: async (i, o) => ({ output: await (await import("../code/sanitize")).htmlToMarkdown(i, { bullet: o.bullet as "-" }) }),
  },
  "html-to-text": {
    inputLabel: "HTML", outputLabel: "Text", outputExt: "txt", sample: `<h1>Notice</h1><p>The office is closed on <b>Friday</b>.</p><ul><li>Email us</li><li>Call us</li></ul><p>See <a href="https://example.com">details</a>.</p>`,
    options: [{ key: "links", label: "Keep link URLs", type: "checkbox", default: false }],
    run: async (i, o) => ({ output: (await import("../code/sanitize")).htmlToText(i, { links: !!o.links }) }),
  },
  case: {
    inputLabel: "Text", outputLabel: "Converted", outputExt: "txt", sample: PROSE,
    options: [{ key: "mode", label: "Case", type: "select", default: "title", options: [
      { value: "upper", label: "UPPER CASE" }, { value: "lower", label: "lower case" }, { value: "title", label: "Title Case" }, { value: "sentence", label: "Sentence case" },
      { value: "camel", label: "camelCase" }, { value: "pascal", label: "PascalCase" }, { value: "snake", label: "snake_case" }, { value: "kebab", label: "kebab-case" },
      { value: "constant", label: "CONSTANT_CASE" }, { value: "dot", label: "dot.case" }, { value: "alternating", label: "aLtErNaTiNg" }, { value: "inverse", label: "iNVERSE" },
    ] }],
    run: (i, o) => ({ output: B.convertCase(i, o.mode as B.CaseMode) }),
  },
  "sentence-case": {
    inputLabel: "Text", outputLabel: "Sentence case", outputExt: "txt", sample: "THIS WAS TYPED WITH CAPS LOCK ON. sorry about that! IT HAPPENS.",
    run: (i) => ({ output: B.sentenceCase(i) }),
  },
  "dedupe-lines": {
    inputLabel: "Lines", outputLabel: "Unique lines", outputExt: "txt", sample: "apple\nbanana\nApple\nbanana\ncherry\n  cherry",
    options: [{ key: "ignoreCase", label: "Ignore case", type: "checkbox", default: false }, { key: "trim", label: "Ignore surrounding spaces", type: "checkbox", default: true }, { key: "keepEmpty", label: "Keep blank lines", type: "checkbox", default: false }],
    run: (i, o) => {
      const r = B.dedupeLines(i, { ignoreCase: !!o.ignoreCase, trim: !!o.trim, keepEmpty: !!o.keepEmpty });
      return { output: r.text, info: `${r.removed} duplicate line${r.removed === 1 ? "" : "s"} removed` };
    },
  },
  "remove-spaces": {
    inputLabel: "Text", outputLabel: "Cleaned", outputExt: "txt", sample: "This   has    too many     spaces.   \n\n\n\n   And   blank lines.  ",
    options: [{ key: "trim", label: "Trim each line", type: "checkbox", default: true }, { key: "collapse", label: "Collapse blank lines", type: "checkbox", default: true }, { key: "removeBlank", label: "Remove all blank lines", type: "checkbox", default: false }, { key: "tabs", label: "Convert tabs to spaces", type: "checkbox", default: true }],
    run: (i, o) => ({ output: B.removeExtraSpaces(i, { trimLines: !!o.trim, collapseBlank: !!o.collapse, removeBlank: !!o.removeBlank, tabs: !!o.tabs }) }),
  },
  "sort-lines": {
    inputLabel: "Lines", outputLabel: "Sorted", outputExt: "txt", sample: "file10.txt\nfile2.txt\nApple\nbanana\nfile1.txt",
    options: [
      { key: "mode", label: "Sort", type: "select", default: "natural", options: [{ value: "alpha", label: "Alphabetical" }, { value: "natural", label: "Natural (file2 < file10)" }, { value: "numeric", label: "Numeric" }, { value: "length", label: "By length" }, { value: "random", label: "Shuffle" }] },
      { key: "reverse", label: "Reverse", type: "checkbox", default: false },
      { key: "ignoreCase", label: "Ignore case", type: "checkbox", default: true },
    ],
    run: (i, o) => ({ output: B.sortLines(i, o.mode as B.SortMode, { reverse: !!o.reverse, ignoreCase: !!o.ignoreCase }) }),
  },
  reverse: {
    inputLabel: "Text", outputLabel: "Reversed", outputExt: "txt", sample: "Was it a car or a cat I saw?\nSecond line 🙂",
    options: [{ key: "mode", label: "Reverse", type: "select", default: "chars", options: [{ value: "chars", label: "Characters" }, { value: "words", label: "Word order" }, { value: "lines", label: "Line order" }, { value: "each-line", label: "Each line's characters" }] }],
    run: (i, o) => ({ output: B.reverseText(i, o.mode as "chars") }),
  },
  clean: {
    inputLabel: "Messy text", outputLabel: "Clean text", outputExt: "txt", sample: "“Smart quotes” — and​ hidden characters…\nA line broken\nmid-sentence by a PDF.\n\n\n• Bullet point",
    options: [
      { key: "invisible", label: "Remove invisible characters", type: "checkbox", default: true },
      { key: "quotes", label: "Straighten quotes", type: "checkbox", default: true },
      { key: "dashes", label: "Plain dashes and ellipses", type: "checkbox", default: false },
      { key: "bullets", label: "Normalise bullets", type: "checkbox", default: true },
      { key: "joinLines", label: "Join broken lines", type: "checkbox", default: false },
      { key: "spaces", label: "Tidy whitespace", type: "checkbox", default: true },
    ],
    run: (i, o) => ({ output: B.cleanText(i, o as Record<string, boolean>) }),
  },
  slug: {
    inputLabel: "Title", outputLabel: "Slug", outputExt: "txt", sample: "10 Best Café Spots in Hyderabad — 2026 Edition!",
    options: [{ key: "sep", label: "Separator", type: "select", default: "-", options: [{ value: "-", label: "Hyphen" }, { value: "_", label: "Underscore" }, { value: ".", label: "Dot" }] }, { key: "lower", label: "Lower case", type: "checkbox", default: true }, { key: "max", label: "Max length (0 = none)", type: "number", default: 0, min: 0, max: 200 }],
    run: (i, o) => ({ output: i.split("\n").map((l) => B.slugify(l, { separator: String(o.sep), lower: !!o.lower, maxLength: Number(o.max) || undefined })).join("\n") }),
  },
  "text-to-ascii": {
    inputLabel: "Text", outputLabel: "Character codes", outputExt: "txt", sample: "Hello, नमस्ते!",
    options: [{ key: "base", label: "Format", type: "select", default: "10", options: [{ value: "10", label: "Decimal (72 101 …)" }, { value: "16", label: "Unicode (U+0048 …)" }] }, { key: "sep", label: "Separator", type: "select", default: " ", options: [{ value: " ", label: "Space" }, { value: ",", label: "Comma" }, { value: "\n", label: "New line" }] }],
    run: (i, o) => ({ output: E.textToCodes(i, String(o.sep), Number(o.base) as 10) }),
  },
  "ascii-to-text": {
    inputLabel: "Character codes", outputLabel: "Text", outputExt: "txt", sample: "72 101 108 108 111 44 32 2344 2350 2360 2381 2340 2375 33",
    run: (i) => ({ output: E.codesToText(i) }),
  },
  morse: {
    inputLabel: "Text or Morse", outputLabel: "Converted", outputExt: "txt", sample: "SOS help is on the way",
    options: [{ key: "dir", label: "Direction", type: "select", default: "auto", options: [{ value: "auto", label: "Auto-detect" }, { value: "to", label: "Text → Morse" }, { value: "from", label: "Morse → Text" }] }],
    run: (i, o) => {
      const from = o.dir === "from" || (o.dir === "auto" && E.isMorse(i));
      if (from) return { output: E.fromMorse(i), info: "Decoded Morse code" };
      const r = E.toMorse(i);
      return { output: r.text, info: r.unknown.length ? `Skipped characters with no Morse code: ${r.unknown.join(" ")}` : "Encoded as Morse code (/ separates words)" };
    },
  },
  nato: {
    inputLabel: "Text", outputLabel: "NATO phonetic", outputExt: "txt", sample: "Booking ref KX4 9TQ",
    options: [{ key: "dir", label: "Direction", type: "select", default: "to", options: [{ value: "to", label: "Text → NATO" }, { value: "from", label: "NATO → Text" }] }],
    run: (i, o) => ({ output: o.dir === "from" ? E.fromNato(i) : E.toNato(i) }),
  },
  "text-to-binary": {
    inputLabel: "Text", outputLabel: "Binary", outputExt: "txt", sample: "Hi ✓",
    options: [{ key: "sep", label: "Separator", type: "select", default: " ", options: [{ value: " ", label: "Space" }, { value: "", label: "None" }, { value: "\n", label: "New line" }] }],
    run: (i, o) => ({ output: E.textToBinary(i, String(o.sep)) }),
  },
  "binary-to-text": {
    inputLabel: "Binary", outputLabel: "Text", outputExt: "txt", sample: "01001000 01101001 00100000 11100010 10011100 10010011",
    run: (i) => ({ output: E.binaryToText(i) }),
  },
  "text-to-hex": {
    inputLabel: "Text", outputLabel: "Hexadecimal", outputExt: "txt", sample: "Hello ₹",
    options: [{ key: "sep", label: "Separator", type: "select", default: " ", options: [{ value: " ", label: "Space" }, { value: "", label: "None" }, { value: ":", label: "Colon" }] }, { key: "upper", label: "Upper case", type: "checkbox", default: false }],
    run: (i, o) => ({ output: E.textToHex(i, String(o.sep), !!o.upper) }),
  },
  "hex-to-text": {
    inputLabel: "Hexadecimal", outputLabel: "Text", outputExt: "txt", sample: "48 65 6c 6c 6f 20 e2 82 b9",
    run: (i) => ({ output: E.hexToText(i) }),
  },
};

export function defaultOptions(t: Transform): OptValues {
  return Object.fromEntries((t.options ?? []).map((o) => [o.key, o.default]));
}
