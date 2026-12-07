/**
 * Claude Code / T3 PreToolUse hook: blocks the wrong GitHub slug "Xurify/slovak.wiki"
 * before it reaches T3's PR watcher or `gh`. The local folder and domain have a dot,
 * but the GitHub repository is `Xurify/slovakwiki`.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface HookPayload {
  tool_input?: unknown;
  tool_name?: string;
}

const WRONG_SLUG_PATTERN =
  /(?:github\.com|raw\.githubusercontent\.com)\/xurify\/slovak\.wiki\b|(?:^|[\s"'=:/])xurify\/slovak\.wiki\b/i;

export function findWrongRepoSlug(payload: HookPayload): string | null {
  const toolName = payload.tool_name ?? "";
  const serialized = JSON.stringify(payload.tool_input ?? {});

  const relevantTool =
    /pull_request/i.test(toolName) ||
    (toolName === "Bash" &&
      /\b(?:gh\s+pr|github\.com|raw\.githubusercontent\.com)\b/i.test(serialized));

  if (!relevantTool) return null;

  const match = serialized.match(WRONG_SLUG_PATTERN);
  if (!match) return null;

  return `Wrong GitHub repo slug "${match[0].trim()}". This repository is "Xurify/slovakwiki" (no dot). Copy the canonical URL from gh pr create.`;
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return (
    path.resolve(entry).toLowerCase() ===
    path.resolve(fileURLToPath(import.meta.url)).toLowerCase()
  );
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer));
  }
  return Buffer.concat(chunks).toString("utf8");
}

if (isMain()) {
  const raw = await readStdin().catch(() => "");
  if (!raw.trim()) process.exit(0);

  let payload: HookPayload;
  try {
    payload = JSON.parse(raw) as HookPayload;
  } catch {
    process.exit(0);
  }

  const problem = findWrongRepoSlug(payload);
  if (problem) {
    process.stderr.write(`${problem}\n`);
    process.exit(2);
  }
}
