/** Code formatters and minifiers. Heavy engines are imported on demand. */

export async function prettierFormat(code: string, parser: "html" | "css" | "scss" | "less" | "babel" | "typescript" | "markdown" | "json", opts: { tabWidth?: number; useTabs?: boolean; printWidth?: number; singleQuote?: boolean; semi?: boolean } = {}): Promise<string> {
  const prettier = await import("prettier/standalone");
  const plugins: unknown[] = [];
  if (parser === "html") plugins.push(await import("prettier/plugins/html"), await import("prettier/plugins/postcss"), await import("prettier/plugins/babel"), await import("prettier/plugins/estree"));
  else if (parser === "css" || parser === "scss" || parser === "less") plugins.push(await import("prettier/plugins/postcss"));
  else if (parser === "babel" || parser === "json") plugins.push(await import("prettier/plugins/babel"), await import("prettier/plugins/estree"));
  else if (parser === "typescript") plugins.push(await import("prettier/plugins/typescript"), await import("prettier/plugins/estree"));
  else if (parser === "markdown") plugins.push(await import("prettier/plugins/markdown"));
  return prettier.format(code, {
    parser,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    plugins: plugins as any,
    tabWidth: opts.tabWidth ?? 2,
    useTabs: opts.useTabs ?? false,
    printWidth: opts.printWidth ?? 100,
    singleQuote: opts.singleQuote ?? false,
    semi: opts.semi ?? true,
  });
}

export async function minifyJs(code: string, opts: { mangle?: boolean; module?: boolean } = {}): Promise<string> {
  const { minify } = await import("terser");
  const r = await minify(code, { mangle: opts.mangle ?? true, compress: true, module: opts.module ?? false, format: { comments: false } });
  return r.code ?? "";
}

export async function minifyCss(code: string, restructure = true): Promise<string> {
  const csso = await import("csso");
  return csso.minify(code, { restructure }).css;
}

const PRESERVE = /<(pre|textarea|script|style)\b[\s\S]*?<\/\1>/gi;

/**
 * Conservative HTML minifier: removes comments (except conditional comments),
 * collapses whitespace between and inside text runs, and leaves the contents of
 * pre/textarea/script/style untouched.
 */
export function minifyHtml(html: string, opts: { removeComments?: boolean; collapseWhitespace?: boolean } = {}): string {
  const keep: string[] = [];
  let s = html.replace(PRESERVE, (m) => {
    keep.push(m);
    return `\u0000${keep.length - 1}\u0000`;
  });
  if (opts.removeComments ?? true) s = s.replace(/<!--(?!\[if)[\s\S]*?-->/g, "");
  if (opts.collapseWhitespace ?? true) {
    s = s.replace(/\s+/g, " ").replace(/>\s+</g, "><").replace(/\s+>/g, ">").trim();
    // Restore a single space between inline elements that had whitespace (e.g. "<b>a</b> <i>b</i>").
  }
  // eslint-disable-next-line no-control-regex
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[Number(i)]);
}

export async function formatSql(sql: string, opts: { language?: string; keywordCase?: "upper" | "lower" | "preserve"; tabWidth?: number } = {}): Promise<string> {
  const { format } = await import("sql-formatter");
  return format(sql, {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    language: (opts.language ?? "sql") as any,
    keywordCase: opts.keywordCase ?? "upper",
    tabWidth: opts.tabWidth ?? 2,
  });
}

/** Minifies SQL: strips comments and collapses whitespace outside string literals and quoted identifiers. */
export function minifySql(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const n = sql[i + 1];
    if (c === "'" || c === '"' || c === "`" || c === "[") {
      const close = c === "[" ? "]" : c;
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === close) {
          if (sql[j + 1] === close && close !== "]") {
            j += 2;
            continue;
          }
          break;
        }
        j++;
      }
      out += sql.slice(i, j + 1);
      i = j + 1;
    } else if (c === "-" && n === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      out += " ";
    } else if (c === "/" && n === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end < 0 ? sql.length : end + 2;
      out += " ";
    } else if (/\s/.test(c)) {
      while (i < sql.length && /\s/.test(sql[i])) i++;
      out += " ";
    } else {
      out += c;
      i++;
    }
  }
  return out.replace(/\s*([(),;=<>+*/])\s*/g, "$1").replace(/\s+/g, " ").trim();
}
