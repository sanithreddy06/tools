/** Parses a cURL command line into a request description. */
export interface ParsedCurl {
  method: string;
  url: string;
  headers: [string, string][];
  body?: string;
  form?: [string, string][];
  user?: string;
  insecure?: boolean;
  compressed?: boolean;
  followRedirects?: boolean;
  warnings: string[];
}

/** Shell-like tokenizer supporting '…', "…", $'…', backslash escapes and line continuations. */
export function shellSplit(input: string): string[] {
  const s = input.replace(/\\\r?\n/g, " ").replace(/\^\r?\n/g, " ");
  const out: string[] = [];
  let cur = "";
  let has = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/\s/.test(c)) {
      if (has) out.push(cur);
      cur = "";
      has = false;
      continue;
    }
    has = true;
    if (c === "'") {
      const j = s.indexOf("'", i + 1);
      if (j < 0) throw new Error("Unclosed single quote.");
      cur += s.slice(i + 1, j);
      i = j;
    } else if (c === "$" && s[i + 1] === "'") {
      let j = i + 2;
      for (; j < s.length && s[j] !== "'"; j++) {
        if (s[j] === "\\") {
          const n = s[++j];
          cur += n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n;
        } else cur += s[j];
      }
      i = j;
    } else if (c === '"') {
      let j = i + 1;
      for (; j < s.length && s[j] !== '"'; j++) {
        if (s[j] === "\\" && /["\\$`]/.test(s[j + 1])) cur += s[++j];
        else cur += s[j];
      }
      if (j >= s.length) throw new Error("Unclosed double quote.");
      i = j;
    } else if (c === "\\") {
      cur += s[++i] ?? "";
    } else cur += c;
  }
  if (has) out.push(cur);
  return out;
}

export function parseCurl(cmd: string): ParsedCurl {
  const t = shellSplit(cmd.trim());
  if (!t.length || !/^curl(\.exe)?$/i.test(t[0])) throw new Error("The command should start with curl.");
  const r: ParsedCurl = { method: "", url: "", headers: [], warnings: [] };
  const data: string[] = [];
  let getMode = false;
  for (let i = 1; i < t.length; i++) {
    let a = t[i];
    let val: string | undefined;
    const eq = a.startsWith("--") ? a.indexOf("=") : -1;
    if (eq > 0) {
      val = a.slice(eq + 1);
      a = a.slice(0, eq);
    }
    const next = () => val ?? t[++i] ?? "";
    switch (a) {
      case "-X": case "--request": r.method = next().toUpperCase(); break;
      case "-H": case "--header": {
        const h = next();
        const k = h.indexOf(":");
        if (k > 0) r.headers.push([h.slice(0, k).trim(), h.slice(k + 1).trim()]);
        break;
      }
      case "-d": case "--data": case "--data-ascii": case "--data-binary": case "--data-raw": case "--data-urlencode": case "--json": {
        const v = next();
        if (v.startsWith("@") && a !== "--data-raw") r.warnings.push(`Body is read from file ${v.slice(1)}; paste its contents instead.`);
        data.push(a === "--data-urlencode" ? encodeURIComponent(v.includes("=") ? v.split("=")[1] : v).replace(/^/, v.includes("=") ? v.split("=")[0] + "=" : "") : v);
        if (a === "--json") {
          r.headers.push(["Content-Type", "application/json"], ["Accept", "application/json"]);
        }
        break;
      }
      case "-F": case "--form": {
        const v = next();
        const k = v.indexOf("=");
        (r.form ??= []).push([v.slice(0, k), v.slice(k + 1)]);
        break;
      }
      case "-u": case "--user": r.user = next(); break;
      case "-A": case "--user-agent": r.headers.push(["User-Agent", next()]); break;
      case "-e": case "--referer": r.headers.push(["Referer", next()]); break;
      case "-b": case "--cookie": r.headers.push(["Cookie", next()]); break;
      case "-k": case "--insecure": r.insecure = true; break;
      case "-L": case "--location": r.followRedirects = true; break;
      case "--compressed": r.compressed = true; break;
      case "-G": case "--get": getMode = true; break;
      case "-I": case "--head": r.method = "HEAD"; break;
      case "--url": r.url = next(); break;
      case "-o": case "--output": case "-w": case "--write-out": case "--connect-timeout": case "-m": case "--max-time": case "--retry": next(); break;
      default:
        if (a.startsWith("-")) {
          if (!["-s", "--silent", "-S", "--show-error", "-v", "--verbose", "-i", "--include", "-f", "--fail", "-#", "--progress-bar", "-sS", "-fsSL", "-sL"].includes(a)) r.warnings.push(`Option ${a} was ignored.`);
        } else if (!r.url) r.url = a;
    }
  }
  if (!r.url) throw new Error("No URL found in the command.");
  if (!/^[a-z]+:\/\//i.test(r.url)) r.url = "http://" + r.url;
  if (data.length) {
    if (getMode) {
      r.url += (r.url.includes("?") ? "&" : "?") + data.join("&");
    } else {
      r.body = data.join("&");
      if (!r.headers.some(([k]) => k.toLowerCase() === "content-type")) r.headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
    }
  }
  if (r.user) r.headers.push(["Authorization", `Basic ${btoa(r.user)}`]);
  r.method ||= r.body || r.form ? "POST" : "GET";
  return r;
}

const q = (s: string) => JSON.stringify(s);

export function toFetch(r: ParsedCurl): string {
  const opts: string[] = [`  method: ${q(r.method)}`];
  if (r.headers.length) opts.push(`  headers: {\n${r.headers.map(([k, v]) => `    ${q(k)}: ${q(v)}`).join(",\n")}\n  }`);
  if (r.form) return `const form = new FormData();\n${r.form.map(([k, v]) => `form.append(${q(k)}, ${q(v)});`).join("\n")}\n\nconst res = await fetch(${q(r.url)}, {\n${[...opts, "  body: form"].join(",\n")}\n});\nconsole.log(res.status, await res.text());`;
  if (r.body !== undefined) opts.push(`  body: ${q(r.body)}`);
  return `const res = await fetch(${q(r.url)}, {\n${opts.join(",\n")}\n});\nconsole.log(res.status, await res.text());`;
}

export function toPython(r: ParsedCurl): string {
  const lines = ["import requests", ""];
  if (r.headers.length) lines.push(`headers = {\n${r.headers.map(([k, v]) => `    ${q(k)}: ${q(v)},`).join("\n")}\n}`);
  const args = [q(r.url)];
  if (r.headers.length) args.push("headers=headers");
  if (r.form) args.push(`files={${r.form.map(([k, v]) => `${q(k)}: (None, ${q(v)})`).join(", ")}}`);
  else if (r.body !== undefined) args.push(`data=${q(r.body)}`);
  if (r.insecure) args.push("verify=False");
  lines.push(`response = requests.request(${q(r.method)}, ${args.join(", ")})`, "print(response.status_code)", "print(response.text)");
  return lines.join("\n");
}
