/**
 * Checks a PR body against docs/agents/pull-requests.md before a reviewer has to.
 *
 *   bun run pr:lint --pr 151                 # an open or merged PR, via gh
 *   bun run pr:lint --body body.md           # a draft, against this branch's diff
 *   bun run pr:lint --body body.md --files files.txt --branch fix/x --root <dir>
 *   bun run pr:lint --pr 151 --rule qa-coverage
 *
 * `files.txt` holds one path per line, optionally "status<TAB>path" with
 * GitHub's statuses (added, modified, removed, renamed). Exits 1 on any problem.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { ROOT } from "../lib/paths";
import { buildImportGraph } from "./lib/import-graph";
import { PR_RULES, lintPr, type PrFile, type PrRule } from "./lib/pr-rules";
import { run } from "./lib/run";

const args = process.argv.slice(2);
function flag(name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}
const rules = args
  .flatMap((arg, index) => (args[index - 1] === "--rule" ? [arg] : []))
  .filter((rule): rule is PrRule => {
    if ((PR_RULES as readonly string[]).includes(rule)) return true;
    console.error(`unknown rule ${rule}; rules: ${PR_RULES.join(", ")}`);
    process.exit(2);
  });
const root = flag("--root") ? path.resolve(flag("--root") as string) : ROOT;

function json<T>(text: string): T {
  return JSON.parse(text) as T;
}

let body: string;
let branch: string;
let files: PrFile[];
let number: number | undefined;

const pr = flag("--pr");
if (pr) {
  const view = await run("gh", ["pr", "view", pr, "--json", "body,headRefName,number"], {
    timeoutMs: 20_000,
  });
  if (view.code !== 0) {
    console.error(`gh pr view ${pr} failed: ${view.stderr.trim()}`);
    process.exit(2);
  }
  const data = json<{ body: string; headRefName: string; number: number }>(view.stdout);
  const listed = await run(
    "gh",
    [
      "api",
      `repos/{owner}/{repo}/pulls/${data.number}/files?per_page=100`,
      "--paginate",
      "--jq",
      '.[] | "\\(.status)\\t\\(.filename)"',
    ],
    { timeoutMs: 20_000 },
  );
  body = data.body;
  branch = data.headRefName;
  number = data.number;
  files = parseFiles(listed.stdout);
} else {
  const bodyFile = flag("--body");
  if (!bodyFile) {
    console.error("pass --pr <number> or --body <file>");
    process.exit(2);
  }
  body = readFileSync(bodyFile, "utf8");
  branch =
    flag("--branch") ??
    (await run("git", ["branch", "--show-current"], { cwd: root })).stdout.trim();
  number = flag("--number") ? Number(flag("--number")) : undefined;
  const filesFile = flag("--files");
  if (filesFile) files = parseFiles(readFileSync(filesFile, "utf8"));
  else {
    const base = await run("git", ["merge-base", "HEAD", "origin/master"], { cwd: root });
    const diff = await run(
      "git",
      ["diff", "--name-status", base.stdout.trim() || "HEAD~1", "HEAD"],
      { cwd: root },
    );
    files = parseFiles(diff.stdout);
  }
}

function parseFiles(text: string): PrFile[] {
  const statuses: Record<string, string> = {
    A: "added",
    D: "removed",
    M: "modified",
    R: "renamed",
  };
  return text
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("\t");
      if (parts.length === 1) return { path: parts[0], status: "modified" };
      const status = statuses[parts[0][0]] ?? parts[0];
      return { path: parts.at(-1) as string, status };
    });
}

const problems = lintPr(
  { body, branch, files, graph: buildImportGraph(root), number },
  rules,
);
for (const problem of problems) console.log(`${problem.rule}: ${problem.message}`);
console.log(
  problems.length
    ? `pr:lint: ${problems.length} problem(s) in ${pr ? `#${pr}` : "the body"}`
    : `pr:lint: clean (${rules.length ? rules.join(", ") : "all rules"})`,
);
process.exit(problems.length ? 1 : 0);
