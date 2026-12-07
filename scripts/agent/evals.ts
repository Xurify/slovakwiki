/**
 * Replays past agent failures. Each eval in scripts/agent/evals/<id>.json names the commit that
 * shipped the mistake (`bad`), the commit that fixed it (`fix`) and a check command. The check
 * must fail on the bad tree and pass on the fixed one; an eval that cannot tell them apart fails.
 *
 *   bun run evals                  # all
 *   bun run evals mojibake         # one
 *   bun run evals --keep           # leave the checked-out trees for a look
 *
 * Trees are detached worktrees under the OS temp folder. Placeholders in `check`:
 * {repo} this checkout, {tree} the tree under test, {eval} scripts/agent/evals, {args} the side's args.
 */
import { spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  symlinkSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

import { ROOT } from "../lib/paths";
import { run } from "./lib/run";

interface Side {
  args?: string;
  sha: string;
}

interface EvalSpec {
  bad: Side;
  check: string;
  copy?: Array<{ from: string; to: string }>;
  fix: Side;
  id: string;
  needsNodeModules?: boolean;
  request: string;
  sources: string[];
  title: string;
}

const EVALS = path.join(ROOT, "scripts", "agent", "evals");
const TREES = path.join(os.tmpdir(), "slovakwiki-evals");
const slash = (p: string) => p.split(path.sep).join("/");

const argv = process.argv.slice(2);
const keep = argv.includes("--keep");
const wanted = argv.filter((arg) => !arg.startsWith("--"));

const specs: EvalSpec[] = readdirSync(EVALS)
  .filter((name) => name.endsWith(".json"))
  .map((name) => JSON.parse(readFileSync(path.join(EVALS, name), "utf8")) as EvalSpec)
  .filter((spec) => !wanted.length || wanted.includes(spec.id));
if (!specs.length) {
  console.error(`evals: no eval named ${wanted.join(", ")}`);
  process.exit(2);
}

function shell(command: string, cwd: string): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(command, { cwd, shell: true, windowsHide: true });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("close", (code) => resolve({ code: code ?? 1, output }));
    child.on("error", (error) => resolve({ code: 127, output: error.message }));
  });
}

async function checkout(sha: string): Promise<string> {
  const tree = path.join(TREES, sha.slice(0, 12));
  if (!existsSync(tree)) {
    mkdirSync(TREES, { recursive: true });
    const added = await run("git", ["worktree", "add", "--detach", tree, sha], {
      timeoutMs: 300_000,
    });
    if (added.code !== 0)
      throw new Error(`git worktree add ${sha}: ${added.stderr.trim()}`);
  }
  return tree;
}

function linkNodeModules(tree: string) {
  const target = path.join(tree, "node_modules");
  if (!existsSync(target))
    symlinkSync(path.join(ROOT, "node_modules"), target, "junction");
}

async function remove(tree: string) {
  const modules = path.join(tree, "node_modules");
  // Unlink the junction first: removing the tree must not walk into this checkout's node_modules.
  if (existsSync(modules) && lstatSync(modules).isSymbolicLink()) rmdirSync(modules);
  await run("git", ["worktree", "remove", "--force", tree], { timeoutMs: 120_000 });
}

async function runSide(spec: EvalSpec, side: Side) {
  const tree = await checkout(side.sha);
  if (spec.needsNodeModules) linkNodeModules(tree);
  for (const file of spec.copy ?? []) {
    mkdirSync(path.dirname(path.join(tree, file.to)), { recursive: true });
    copyFileSync(path.join(EVALS, file.from), path.join(tree, file.to));
  }
  const fill = (text: string) =>
    text
      .replaceAll("{args}", side.args ?? "")
      .replaceAll("{repo}", slash(ROOT))
      .replaceAll("{tree}", slash(tree))
      .replaceAll("{eval}", slash(EVALS));
  const result = await shell(fill(spec.check), tree);
  return { ...result, tree };
}

let failed = 0;
for (const spec of specs) {
  const started = Date.now();
  const bad = await runSide(spec, spec.bad);
  const fix = await runSide(spec, spec.fix);
  const ok = bad.code !== 0 && fix.code === 0;
  if (!ok) failed++;
  const seconds = ((Date.now() - started) / 1000).toFixed(0);
  console.log(
    `${ok ? "PASS" : "FAIL"} ${spec.id} (${seconds}s): bad ${spec.bad.sha.slice(0, 8)} exit ${bad.code}, fix ${spec.fix.sha.slice(0, 8)} exit ${fix.code}`,
  );
  console.log(`     ${spec.title}`);
  if (!ok) {
    const wrong = bad.code === 0 ? ["bad tree passed", bad] : ["fixed tree failed", fix];
    const [what, side] = wrong as [string, { output: string }];
    console.log(
      `     ${what}:\n${side.output.trim().split(/\r?\n/).slice(-15).join("\n")}`,
    );
  }
  if (!keep) {
    await remove(bad.tree);
    if (fix.tree !== bad.tree) await remove(fix.tree);
  }
}
if (keep)
  console.log(`evals: trees kept under ${TREES}; remove them with git worktree remove`);
console.log(
  `evals: ${specs.length - failed} of ${specs.length} replay the failure and the fix`,
);
process.exit(failed ? 1 : 0);
