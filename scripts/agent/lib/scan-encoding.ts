import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  countMojibake,
  encodingProblems,
  questionMarkWords,
  type EncodingProblem,
} from "./encoding";
import { run } from "./run";

const SCANNED = ["content/", "src/", "docs/", ".agents/", "scripts/", ".github/"];
const TEXT = /\.(astro|cjs|css|html|js|json|md|mjs|svelte|ts|tsx|txt|ya?ml)$/;

export interface EncodingFinding {
  file: string;
  kind: EncodingProblem;
  line: number;
  text: string;
}

export async function scanTrackedText(
  root: string,
): Promise<{ files: number; findings: EncodingFinding[]; sequences: number }> {
  const listed = await run("git", ["ls-files", "-z"], { cwd: root });
  if (listed.code !== 0)
    throw new Error(`git ls-files failed in ${root}: ${listed.stderr}`);
  const files = listed.stdout
    .split("\0")
    .filter(
      (file) =>
        TEXT.test(file) &&
        (SCANNED.some((dir) => file.startsWith(dir)) || !file.includes("/")),
    );

  const findings: EncodingFinding[] = [];
  let sequences = 0;
  for (const file of files) {
    let text: string;
    try {
      text = await readFile(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    const broken = countMojibake(text);
    if (broken) {
      sequences += broken;
      for (const hit of encodingProblems(text).slice(0, 3))
        findings.push({ ...hit, file });
    }
    if (file.startsWith("content/") && file.endsWith(".json")) {
      const words = questionMarkWords(text);
      sequences += words.length;
      for (const value of words.slice(0, 3)) {
        findings.push({ file, kind: "question-mark", line: 0, text: value.slice(0, 60) });
      }
    }
  }
  return { files: files.length, findings, sequences };
}
