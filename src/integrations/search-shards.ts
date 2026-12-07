import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";

import { buildDictionaryIndexSidecar } from "../lib/catalog/dictionary/browse";
import { buildSearchDocuments } from "../lib/catalog/search/documents";
import { buildSearchShards, type BuiltSearchShards } from "../lib/catalog/search/shards";

export const DEV_SEARCH_SHARD_BASE = "/_search-shards";

function computeShardSetHash(built: BuiltSearchShards): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(built.seed));
  for (const key of [...built.shards.keys()].sort()) {
    hash.update(key);
    hash.update(JSON.stringify(built.shards.get(key)));
  }
  return hash.digest("hex").slice(0, 12);
}

/**
 * Build: writes compact content-hashed prefix shards under `/_astro/search-shards/<hash>/`
 * and injects a small instant seed (all non-word topics + top lemmas per letter) into the
 * search client bundle. Dev: serves shards directly from memory.
 */
export function searchShards(): AstroIntegration {
  let built: BuiltSearchShards | undefined;
  let shardHash = "";

  const ensureBuilt = (): BuiltSearchShards => {
    if (!built) {
      built = buildSearchShards(buildDictionaryIndexSidecar(), buildSearchDocuments());
    }
    return built;
  };

  return {
    name: "search-shards",
    hooks: {
      "astro:config:setup": ({ command, logger, updateConfig }) => {
        const data = ensureBuilt();
        let shardBase = DEV_SEARCH_SHARD_BASE;

        if (command === "build") {
          shardHash = computeShardSetHash(data);
          shardBase = `/_astro/search-shards/${shardHash}`;
          logger.info(
            `Search shards prepared: ${data.shards.size} shards, ${data.seed.words.length} seed words, ${data.seed.topics.length} topics → ${shardBase}`,
          );
        }

        updateConfig({
          vite: {
            define: {
              __SEARCH_SHARD_BASE__: JSON.stringify(shardBase),
              __SEARCH_SEED__: JSON.stringify(data.seed),
            },
          },
        });
      },
      "astro:server:setup": ({ server }) => {
        const prefix = `${DEV_SEARCH_SHARD_BASE}/`;
        const serializedCache = new Map<string, string>();

        server.middlewares.use((request, response, next) => {
          const urlPath = request.url?.split("?")[0];
          if (!urlPath?.startsWith(prefix) || !urlPath.endsWith(".json")) {
            next();
            return;
          }

          const shardKey = urlPath.slice(prefix.length, -".json".length);
          if (!/^[a-z]{2,3}$/u.test(shardKey)) {
            response.statusCode = 404;
            response.end("[]");
            return;
          }

          const data = ensureBuilt();
          const rows = data.shards.get(shardKey);
          if (!rows) {
            response.statusCode = 404;
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end("[]");
            return;
          }

          let json = serializedCache.get(shardKey);
          if (!json) {
            json = JSON.stringify(rows);
            serializedCache.set(shardKey, json);
          }

          response.statusCode = 200;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.setHeader("Cache-Control", "no-cache");
          response.end(json);
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        if (!built || !shardHash) {
          return;
        }

        const outDir = path.join(
          fileURLToPath(dir),
          "_astro",
          "search-shards",
          shardHash,
        );
        await mkdir(outDir, { recursive: true });

        const entries = [...built.shards.entries()];
        const batchSize = 64;
        let totalBytes = 0;

        for (let offset = 0; offset < entries.length; offset += batchSize) {
          const batch = entries.slice(offset, offset + batchSize);
          await Promise.all(
            batch.map(async ([shardKey, rows]) => {
              const json = JSON.stringify(rows);
              totalBytes += Buffer.byteLength(json, "utf8");
              await writeFile(path.join(outDir, `${shardKey}.json`), json, "utf8");
            }),
          );
        }

        logger.info(
          `Search shards wrote ${entries.length} files (${(totalBytes / 1024).toFixed(1)} KB raw) → ${path.relative(process.cwd(), outDir)}`,
        );
      },
    },
  };
}
