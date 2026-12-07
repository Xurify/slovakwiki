import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";

import { canonicalWordSlug } from "../lib/catalog/dictionary/lemma-senses";
import { words } from "../lib/catalog/entries";
import { SITE_ORIGIN } from "../lib/seo/site";

const DEFAULT_PREWARM_LIMIT = 500;
const WORKER_SCRIPT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../scripts/dictionary/prewarm-static.mjs",
);

/** Curated essentials first, then highest-frequency canonical dictionary lemmas. */
export function selectTopDictionarySlugs(limit: number): string[] {
  const canonicalEntries: Array<{
    curated: boolean;
    rank: number;
    slug: string;
  }> = [];
  const seen = new Set<string>();

  for (const word of words) {
    if (word.kind !== "word") continue;
    const canonical = canonicalWordSlug(word, words);
    if (word.slug !== canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    canonicalEntries.push({
      slug: canonical,
      curated: word.origin === "curated",
      rank: word.frequency?.rank ?? Number.POSITIVE_INFINITY,
    });
  }

  canonicalEntries.sort((left, right) => {
    if (left.curated !== right.curated) return left.curated ? -1 : 1;
    if (left.rank !== right.rank) return left.rank - right.rank;
    return left.slug.localeCompare(right.slug, "en");
  });

  return canonicalEntries.slice(0, limit).map((entry) => entry.slug);
}

function renderEntryPath(projectRoot: string): string | undefined {
  const functionDir = path.join(
    projectRoot,
    ".vercel",
    "output",
    "functions",
    "_render.func",
  );
  const vcConfigPath = path.join(functionDir, ".vc-config.json");
  const candidates: string[] = [];

  if (existsSync(vcConfigPath)) {
    const parsed = JSON.parse(readFileSync(vcConfigPath, "utf8")) as {
      handler?: unknown;
    };
    if (typeof parsed.handler === "string" && parsed.handler.length > 0) {
      candidates.push(path.join(functionDir, parsed.handler));
    }
  }

  candidates.push(path.join(functionDir, "dist", "server", "entry.mjs"));
  return candidates.find((candidate) => existsSync(candidate));
}

function runPrewarmWorker(
  entryPath: string,
  outDir: string,
  slugs: readonly string[],
): Promise<{ totalBytes: number; written: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [WORKER_SCRIPT, entryPath, outDir, SITE_ORIGIN],
      { stdio: ["pipe", "pipe", "pipe"] },
    );

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `Dictionary prewarm worker exited with code ${code}: ${stderr.trim()}`,
          ),
        );
        return;
      }
      const lastLine = stdout.trim().split("\n").pop() ?? "";
      resolve(JSON.parse(lastLine) as { totalBytes: number; written: number });
    });

    child.stdin.end(JSON.stringify(slugs));
  });
}

/**
 * Pre-render the top N dictionary entries as static HTML into `dist/client` so
 * Vercel serves them from the CDN immediately, while the long tail of ~9.7k
 * rarer words is rendered once on demand and cached via Vercel ISR.
 */
export function dictionaryPrewarm(limit = DEFAULT_PREWARM_LIMIT): AstroIntegration {
  return {
    name: "dictionary-prewarm",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        if (limit <= 0) return;

        const outDir = fileURLToPath(dir);
        const entryPath = renderEntryPath(process.cwd());
        if (!entryPath) {
          logger.warn("Skipping dictionary prewarm: Vercel render entry not found.");
          return;
        }

        const slugs = selectTopDictionarySlugs(limit);
        const { written, totalBytes } = await runPrewarmWorker(entryPath, outDir, slugs);

        logger.info(
          `Prewarmed ${written} top dictionary pages (${(totalBytes / 1024 / 1024).toFixed(2)} MB); remaining words served via Vercel ISR.`,
        );
      },
    },
  };
}
