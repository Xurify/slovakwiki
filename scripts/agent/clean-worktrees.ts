/**
 * Lists and safely removes merged or temporary agent worktrees left behind by T3 / Claude / gh.
 *
 * Usage:
 *   bun run worktrees:clean           # dry run (prints status of every worktree)
 *   bun run worktrees:clean --apply   # remove clean worktrees already merged into origin/master
 *
 * A branch counts as merged only when it was pushed to its own remote branch. A worktree that
 * T3 just created from origin/master has no commits of its own, so it is an ancestor of
 * origin/master too, and would otherwise look merged while its thread is still starting.
 */
import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ROOT } from "../lib/paths";

export interface WorktreeEntry {
  branch: string | null;
  detached: boolean;
  head: string;
  path: string;
}

export type WorktreeDisposition =
  | "keep-main"
  | "keep-current"
  | "keep-dirty"
  | "keep-unmerged"
  | "keep-unpushed"
  | "prune-merged"
  | "prune-temp-scratchpad";

export function parseWorktreePorcelain(output: string): WorktreeEntry[] {
  const entries: WorktreeEntry[] = [];
  const blocks = output.trim().split(/\r?\n\r?\n+/);
  for (const block of blocks) {
    if (!block.trim()) continue;
    let worktreePath = "";
    let head = "";
    let branch: string | null = null;
    let detached = false;
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("worktree "))
        worktreePath = line.slice("worktree ".length).trim();
      else if (line.startsWith("HEAD ")) head = line.slice("HEAD ".length).trim();
      else if (line.startsWith("branch ")) {
        branch = line
          .slice("branch ".length)
          .trim()
          .replace(/^refs\/heads\//, "");
      } else if (line.trim() === "detached") {
        detached = true;
      }
    }
    if (worktreePath) entries.push({ branch, detached, head, path: worktreePath });
  }
  return entries;
}

export function isTempScratchpadPath(worktreePath: string): boolean {
  const normalized = worktreePath.replace(/\\/g, "/").toLowerCase();
  return normalized.includes("/temp/claude/") && normalized.includes("/scratchpad/");
}

export function classifyWorktree(options: {
  currentRoot: string;
  dirty: boolean;
  entry: WorktreeEntry;
  mainRoot: string;
  mergedIntoBase: boolean;
  pushed: boolean;
}): WorktreeDisposition {
  const target = path.resolve(options.entry.path).toLowerCase();
  if (target === path.resolve(options.mainRoot).toLowerCase()) return "keep-main";
  if (target === path.resolve(options.currentRoot).toLowerCase()) return "keep-current";
  if (options.dirty) return "keep-dirty";
  if (options.entry.detached && isTempScratchpadPath(options.entry.path)) {
    return "prune-temp-scratchpad";
  }
  if (!options.mergedIntoBase) return "keep-unmerged";
  if (!options.pushed) return "keep-unpushed";
  return "prune-merged";
}

function git(args: string[], cwd: string): { code: number; stdout: string } {
  try {
    const stdout = execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, stdout };
  } catch {
    return { code: 1, stdout: "" };
  }
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
}

if (isMain()) {
  const apply = process.argv.includes("--apply");
  const baseRef = "origin/master";
  const listed = git(["worktree", "list", "--porcelain"], ROOT);
  if (listed.code !== 0) {
    console.error("worktrees:clean: git worktree list failed");
    process.exit(1);
  }

  const entries = parseWorktreePorcelain(listed.stdout);
  if (entries.length === 0) {
    console.log("worktrees:clean: no worktrees found");
    process.exit(0);
  }

  const mainRoot = entries[0].path;
  let prunable = 0;
  let removed = 0;

  for (const entry of entries) {
    const exists = existsSync(entry.path);
    const dirty = exists
      ? git(["status", "--porcelain"], entry.path).stdout.trim().length > 0
      : false;
    const mergedIntoBase =
      entry.head.length > 0 &&
      git(["merge-base", "--is-ancestor", entry.head, baseRef], ROOT).code === 0;

    const upstream = entry.branch
      ? git(
          ["for-each-ref", "--format=%(upstream:short)", `refs/heads/${entry.branch}`],
          ROOT,
        ).stdout.trim()
      : "";
    const pushed = upstream.length > 0 && !/^origin\/(?:master|main)$/.test(upstream);

    const disposition = classifyWorktree({
      currentRoot: ROOT,
      dirty,
      entry,
      mainRoot,
      mergedIntoBase,
      pushed,
    });

    const label = entry.branch ?? (entry.detached ? "(detached)" : "(unknown)");
    console.log(`${disposition.padEnd(22)} ${label.padEnd(36)} ${entry.path}`);

    if (disposition === "prune-merged" || disposition === "prune-temp-scratchpad") {
      prunable += 1;
      if (apply) {
        const result = git(["worktree", "remove", "--force", entry.path], ROOT);
        if (result.code === 0) {
          removed += 1;
        } else if (existsSync(entry.path)) {
          rmSync(entry.path, { force: true, recursive: true });
          git(["worktree", "prune"], ROOT);
          removed += 1;
        }
      }
    }
  }

  if (apply) {
    git(["worktree", "prune"], ROOT);
    console.log(
      `worktrees:clean: removed ${removed} of ${prunable} prunable worktree(s)`,
    );
  } else {
    console.log(
      `worktrees:clean: ${prunable} prunable worktree(s) found (re-run with --apply to remove)`,
    );
  }
}
