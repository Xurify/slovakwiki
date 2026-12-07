import { execFile } from "node:child_process";

import { ROOT } from "../../lib/paths";

export interface RunResult {
  /** 127 when the program is not installed. */
  code: number;
  stderr: string;
  stdout: string;
}

/** Runs a program without a shell and never throws: callers read `code`. */
export function run(
  command: string,
  args: string[],
  options: { cwd?: string; timeoutMs?: number } = {},
): Promise<RunResult> {
  return new Promise((resolve) => {
    execFile(
      command,
      args,
      {
        cwd: options.cwd ?? ROOT,
        maxBuffer: 256 * 1024 * 1024,
        timeout: options.timeoutMs ?? 30_000,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        let code = 0;
        if (error) {
          const raw = (error as NodeJS.ErrnoException).code;
          code = typeof raw === "number" ? raw : raw === "ENOENT" ? 127 : 1;
        }
        resolve({ code, stderr: String(stderr), stdout: String(stdout) });
      },
    );
  });
}

/** Files changed on this branch since it left `base`, plus uncommitted ones. */
export async function changedFiles(
  base = "origin/master",
  cwd = ROOT,
): Promise<string[]> {
  const mergeBase = await run("git", ["merge-base", "HEAD", base], { cwd });
  const from = mergeBase.code === 0 ? mergeBase.stdout.trim() : "HEAD";
  const [committed, working, untracked] = await Promise.all([
    run("git", ["diff", "--name-only", from, "HEAD"], { cwd }),
    run("git", ["diff", "--name-only", "HEAD"], { cwd }),
    run("git", ["ls-files", "--others", "--exclude-standard"], { cwd }),
  ]);
  const files = [committed, working, untracked].flatMap((result) =>
    result.stdout.split(/\r?\n/).filter(Boolean),
  );
  return [...new Set(files)].sort();
}
