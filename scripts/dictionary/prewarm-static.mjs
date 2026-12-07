import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [entryPath, outDir, siteOrigin] = process.argv.slice(2);

if (!entryPath || !outDir || !siteOrigin) {
  console.error("Usage: prewarm-static.mjs <entryPath> <outDir> <siteOrigin>");
  process.exit(1);
}

/** @type {string[]} */
const slugs = JSON.parse(readFileSync(0, "utf8"));

/** @type {{ default?: { fetch?: (request: Request) => Promise<Response> } }} */
const loadedModule = await import(pathToFileURL(entryPath).href);
const app = loadedModule.default;

if (typeof app?.fetch !== "function") {
  console.error(`Render entry missing fetch(): ${entryPath}`);
  process.exit(1);
}

const renderFetch = app.fetch.bind(app);
const CONCURRENCY = 16;
let written = 0;
let totalBytes = 0;
let cursor = 0;

async function worker() {
  while (cursor < slugs.length) {
    const slug = slugs[cursor];
    cursor += 1;
    if (!slug) continue;

    const response = await renderFetch(new Request(`${siteOrigin}/dictionary/${slug}`));
    if (!response.ok) {
      throw new Error(
        `Dictionary prewarm failed for /dictionary/${slug}: HTTP ${response.status}`,
      );
    }

    const html = await response.text();
    const targetPath = path.join(outDir, "dictionary", slug, "index.html");
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, html, "utf8");
    written += 1;
    totalBytes += Buffer.byteLength(html, "utf8");
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
console.log(JSON.stringify({ written, totalBytes }));
