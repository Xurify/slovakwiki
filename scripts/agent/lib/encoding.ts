/**
 * Text that went through the wrong encoding. 9d336bec claimed to fix corrupted
 * diacritics in words.json; 612 Latin-1 mojibake sequences stayed for nine
 * more commits because nothing looked for them.
 */

/**
 * UTF-8 for á, š, ž, č or a curly quote read as Windows-1252: a lead byte shown as
 * U+00C2–U+00C5 or U+00E2, then a continuation byte shown as a Latin-1 or cp1252
 * symbol (á becomes U+00C3 U+00A1). Written as escapes so this file passes itself.
 */
const MOJIBAKE =
  /[\u00C2-\u00C5][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201A\u201C-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u2122]|\u00E2(?:\u20AC|[\u0080-\u00BF])/gu;

/** A character a decoder could not read. */
const REPLACEMENT = /\uFFFD/gu;

/** "Kto vyhral z?pas": a diacritic written out as "?" by a non-UTF-8 tool. */
const QUESTION_IN_WORD = /\p{L}\?\p{L}/u;

export type EncodingProblem = "mojibake" | "question-mark" | "replacement";

export interface EncodingHit {
  kind: EncodingProblem;
  line: number;
  text: string;
}

function hits(text: string, pattern: RegExp, kind: EncodingProblem): EncodingHit[] {
  const found: EncodingHit[] = [];
  for (const [index, line] of text.split("\n").entries()) {
    pattern.lastIndex = 0;
    if (!pattern.test(line)) continue;
    pattern.lastIndex = 0;
    const match = pattern.exec(line);
    const start = Math.max(0, (match?.index ?? 0) - 20);
    found.push({ kind, line: index + 1, text: line.slice(start, start + 60).trim() });
  }
  return found;
}

/** Mojibake and replacement characters, line by line. */
export function encodingProblems(text: string): EncodingHit[] {
  return [...hits(text, MOJIBAKE, "mojibake"), ...hits(text, REPLACEMENT, "replacement")];
}

export function countMojibake(text: string): number {
  return (text.match(MOJIBAKE)?.length ?? 0) + (text.match(REPLACEMENT)?.length ?? 0);
}

function stringsIn(value: unknown, out: string[]): void {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const item of value) stringsIn(item, out);
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      stringsIn(item, out);
    }
  }
}

/**
 * "letter?letter" inside JSON string values. Only content JSON is checked:
 * code and prose use "?" next to letters on purpose (URLs, `a?.b`, regexes).
 */
export function questionMarkWords(json: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  const strings: string[] = [];
  stringsIn(parsed, strings);
  return strings.filter(
    (value) =>
      !/^[a-z]+:\/\//i.test(value) &&
      !value.includes("://") &&
      QUESTION_IN_WORD.test(value),
  );
}
