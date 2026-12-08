import { randomInt, shuffle } from "./random";
import { WORDLIST } from "./wordlist";

export const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>/?~",
};
const AMBIGUOUS = /[Il1O0o`'"|]/g;

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

/** Generates a password guaranteed to contain at least one character from each chosen set. */
export function generatePassword(o: PasswordOptions): string {
  const sets = (["lower", "upper", "digits", "symbols"] as const).filter((k) => o[k]).map((k) => (o.excludeAmbiguous ? SETS[k].replace(AMBIGUOUS, "") : SETS[k]));
  if (!sets.length) throw new Error("Choose at least one character type.");
  const all = sets.join("");
  const len = Math.max(o.length, sets.length);
  const chars = sets.map((s) => s[randomInt(s.length)]);
  while (chars.length < len) chars.push(all[randomInt(all.length)]);
  return shuffle(chars).join("");
}

export function passwordEntropy(o: PasswordOptions): number {
  const pool = (["lower", "upper", "digits", "symbols"] as const).filter((k) => o[k]).map((k) => (o.excludeAmbiguous ? SETS[k].replace(AMBIGUOUS, "") : SETS[k])).join("").length;
  return pool ? o.length * Math.log2(pool) : 0;
}

export function generatePassphrase(words: number, sep = "-", capitalize = true, addNumber = false): string {
  const list = Array.from({ length: words }, () => WORDLIST[randomInt(WORDLIST.length)]).map((w) => (capitalize ? w[0].toUpperCase() + w.slice(1) : w));
  if (addNumber) list.push(String(randomInt(100)));
  return list.join(sep);
}

export function passphraseEntropy(words: number, addNumber = false): number {
  return words * Math.log2(WORDLIST.length) + (addNumber ? Math.log2(100) : 0);
}

const COMMON = new Set(["password", "123456", "123456789", "12345678", "qwerty", "abc123", "password1", "111111", "123123", "iloveyou", "admin", "welcome", "letmein", "monkey", "dragon", "football", "sunshine", "princess", "qwerty123", "1q2w3e4r", "000000", "india123", "india@123", "pass@123", "password@123", "admin@123", "asdfgh", "zxcvbn", "master", "shadow", "trustno1", "baseball", "superman", "login", "starwars", "hello123", "freedom", "whatever", "qazwsx", "passw0rd", "p@ssw0rd", "1234", "12345", "1234567", "1234567890"]);

export interface StrengthReport {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  entropy: number;
  crackTime: string;
  warnings: string[];
  suggestions: string[];
}

function humanTime(seconds: number): string {
  if (seconds < 1) return "instantly";
  const units: [number, string][] = [[60, "seconds"], [60, "minutes"], [24, "hours"], [365, "days"], [100, "years"], [1e6, "centuries"]];
  let v = seconds;
  for (const [n, name] of units) {
    if (v < n) return `${Math.round(v)} ${name}`;
    v /= n;
  }
  return "longer than the age of the universe";
}

/**
 * Offline strength estimate: character-pool entropy, reduced for detected
 * patterns (dictionary words, sequences, repeats, dates, keyboard walks).
 * Assumes 10^10 guesses/second (fast offline attack on a weak hash).
 */
export function checkStrength(pw: string): StrengthReport {
  const warnings: string[] = [];
  const suggestions: string[] = [];
  if (!pw) return { score: 0, label: "Empty", entropy: 0, crackTime: "—", warnings, suggestions: ["Type a password to check it."] };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/\d/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 33;
  let entropy = Array.from(pw).length * Math.log2(Math.max(pool, 2));
  const lower = pw.toLowerCase();
  const deleet = lower.replace(/@/g, "a").replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/\$/g, "s").replace(/5/g, "s").replace(/7/g, "t");
  if (COMMON.has(lower) || COMMON.has(deleet)) {
    warnings.push("This is one of the most common passwords.");
    entropy = Math.min(entropy, 10);
  }
  const words = WORDLIST.filter((w) => w.length >= 4 && deleet.includes(w));
  if (words.length) {
    warnings.push(`Contains dictionary word${words.length > 1 ? "s" : ""}: ${words.slice(0, 3).join(", ")}.`);
    entropy -= words.reduce((a, w) => a + w.length * 2.5, 0);
  }
  if (/(.)\1{2,}/.test(pw)) {
    warnings.push("Repeated characters (like “aaa”) are easy to guess.");
    entropy -= 8;
  }
  const seqs = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiop", "asdfghjkl", "zxcvbnm", "1qaz2wsx"];
  if (seqs.some((s) => { for (let i = 0; i + 4 <= s.length; i++) if (lower.includes(s.slice(i, i + 4)) || lower.includes([...s.slice(i, i + 4)].reverse().join(""))) return true; return false; })) {
    warnings.push("Contains a sequence or keyboard pattern.");
    entropy -= 10;
  }
  if (/(19|20)\d{2}/.test(pw)) {
    warnings.push("Contains what looks like a year; dates are easy to guess.");
    entropy -= 6;
  }
  if (pw.length < 12) suggestions.push("Use at least 12 characters; 16+ is better.");
  if (pool < 60) suggestions.push("Mix upper and lower case, numbers and symbols, or use a long passphrase.");
  if (warnings.length) suggestions.push("Avoid words, names, dates and patterns. A generated passphrase is easier to remember and stronger.");
  entropy = Math.max(0, entropy);
  const seconds = 2 ** entropy / 2 / 1e10;
  const score = (entropy < 28 ? 0 : entropy < 40 ? 1 : entropy < 60 ? 2 : entropy < 80 ? 3 : 4) as StrengthReport["score"];
  const label = ["Very weak", "Weak", "Fair", "Strong", "Very strong"][score];
  return { score, label, entropy, crackTime: humanTime(seconds), warnings, suggestions };
}
