import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../..");

function filesUnder(dir: string, extensions: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((dirent) => {
    const full = path.join(dir, dirent.name);
    if (dirent.isDirectory()) return filesUnder(full, extensions);
    return extensions.test(dirent.name) ? [path.relative(ROOT, full)] : [];
  });
}

function firstDifference(a: string, b: string): number {
  let index = 0;
  while (index < a.length && a[index] === b[index]) index++;
  return index;
}

const files = [
  ...filesUnder(path.join(ROOT, "content"), /\.(json|md|mdx)$/),
  // Curated seeds and lessons in src hold Slovak text too.
  ...filesUnder(path.join(ROOT, "src"), /\.(ts|svelte|astro)$/),
];

// "č" pasted as "c" + U+030C renders the same but fails exact string lookups,
// such as related-cluster and aspect-pair spellings matched against words.json.
describe("Slovak text Unicode form", () => {
  it.each(files)("%s is NFC", (file) => {
    const raw = readFileSync(path.join(ROOT, file), "utf8");
    // JSON can hide decomposed text in \u escapes, so check the parsed strings.
    const text = file.endsWith(".json") ? JSON.stringify(JSON.parse(raw)) : raw;
    const normalized = text.normalize("NFC");
    if (text === normalized) return;
    const at = firstDifference(text, normalized);
    expect.fail(
      `decomposed text at index ${at}: "${text.slice(Math.max(0, at - 20), at + 20)}"`,
    );
  });
});
