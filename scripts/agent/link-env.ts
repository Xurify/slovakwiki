/**
 * A linked worktree starts without the gitignored .env, so an agent working in one could not
 * reach R2, ElevenLabs or the public audio host, and reported them as blocked.
 * Runs cross-platform (Windows PowerShell, Git Bash, macOS, Linux) during `bun install`.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

import { ROOT } from "../lib/paths";

const targetEnv = path.join(ROOT, ".env");
if (existsSync(targetEnv)) process.exit(0);

let commonGitDir: string;
try {
  commonGitDir = execFileSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  ).trim();
} catch {
  process.exit(0);
}

const mainCheckout = path.dirname(commonGitDir);
const sourceEnv = path.join(mainCheckout, ".env");

if (path.resolve(mainCheckout) !== path.resolve(ROOT) && existsSync(sourceEnv)) {
  copyFileSync(sourceEnv, targetEnv);
  console.log(`link-env: copied .env from ${mainCheckout}`);
}
