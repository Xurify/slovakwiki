import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

import { ROOT } from "../lib/paths";

const VERCEL_OUTPUT_DIR = path.join(ROOT, ".vercel", "output");
const STATIC_DIR = path.join(VERCEL_OUTPUT_DIR, "static");
const FUNCTIONS_DIR = path.join(VERCEL_OUTPUT_DIR, "functions");

/** Local-only directories (gitignored, served from R2 in production). */
const EXCLUDED_STATIC_TOP_DIRS = new Set(["audio", "images"]);

const SAMPLE_ROUTES: ReadonlyArray<{ label: string; route: string }> = [
  { label: "Home", route: "/" },
  { label: "Dictionary (dobrý)", route: "/dictionary/dobry" },
  { label: "Longest verb (prichádzať)", route: "/dictionary/prichadzat" },
  { label: "Shortest particle (tobôž)", route: "/dictionary/toboz" },
];

/** Non-static HTML routes that should be considered for heaviest routes too. */
const SSR_HTML_ROUTES: readonly string[] = ["/dictionary"];

export interface DirectorySummary {
  bytes: number;
  files: number;
}

export interface RouteMeasurement {
  gzipBytes: number;
  label?: string;
  rawBytes: number;
  route: string;
  source: "ssr" | "static";
}

export interface DeploySizeReport {
  functions: DirectorySummary & {
    byFunction: Record<string, DirectorySummary>;
  };
  heaviestRoutes: RouteMeasurement[];
  samples: RouteMeasurement[];
  sitemapUrls: number;
  static: DirectorySummary & {
    byTopLevel: Record<string, DirectorySummary>;
    dictionaryHtmlFiles: number;
    htmlFiles: number;
  };
  total: DirectorySummary;
}

interface WalkedFile {
  bytes: number;
  fullPath: string;
  relativePath: string;
}

type RenderApp = {
  fetch: (request: Request) => Promise<Response>;
};

let cachedRenderApp: RenderApp | undefined;

function walkDirectory(
  rootDirectory: string,
  excludedTopDirs: ReadonlySet<string> = new Set(),
): WalkedFile[] {
  if (!existsSync(rootDirectory)) return [];

  const files: WalkedFile[] = [];

  function visit(currentDirectory: string, depth: number): void {
    const entries = readdirSync(currentDirectory, { withFileTypes: true });
    for (const entry of entries) {
      if (depth === 0 && excludedTopDirs.has(entry.name)) continue;

      const fullPath = path.join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        visit(fullPath, depth + 1);
      } else {
        const stats = lstatSync(fullPath);
        const relativePath = path.relative(rootDirectory, fullPath).replaceAll("\\", "/");
        files.push({ bytes: stats.size, fullPath, relativePath });
      }
    }
  }

  visit(rootDirectory, 0);
  return files;
}

function staticRelativePathForRoute(route: string): string {
  if (route === "/") return "index.html";
  const trimmed = route.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.endsWith(".html")) return trimmed;
  return `${trimmed}/index.html`;
}

function routeForStaticHtml(relativePath: string): string {
  if (relativePath === "index.html") return "/";
  if (relativePath.endsWith("/index.html")) {
    return `/${relativePath.slice(0, -"/index.html".length)}`;
  }
  return `/${relativePath}`;
}

function renderEntryCandidates(): string[] {
  const candidates: string[] = [];
  if (!existsSync(FUNCTIONS_DIR)) return candidates;

  const functionEntries = readdirSync(FUNCTIONS_DIR, { withFileTypes: true });
  for (const entry of functionEntries) {
    if (!entry.isDirectory() || !entry.name.endsWith(".func")) continue;

    const functionDir = path.join(FUNCTIONS_DIR, entry.name);
    const vcConfigPath = path.join(functionDir, ".vc-config.json");

    if (existsSync(vcConfigPath)) {
      const parsed = JSON.parse(readFileSync(vcConfigPath, "utf8")) as {
        handler?: unknown;
      };
      if (typeof parsed.handler === "string" && parsed.handler.length > 0) {
        candidates.push(path.join(functionDir, parsed.handler));
      }
    }

    candidates.push(path.join(functionDir, "dist", "server", "entry.mjs"));
  }

  candidates.push(path.join(VERCEL_OUTPUT_DIR, "server", "entry.mjs"));
  return candidates;
}

async function getRenderApp(): Promise<RenderApp> {
  if (cachedRenderApp) return cachedRenderApp;

  const candidates = renderEntryCandidates();
  for (const candidatePath of candidates) {
    if (!existsSync(candidatePath)) continue;

    const loadedModule = (await import(pathToFileURL(candidatePath).href)) as {
      default?: RenderApp;
    };
    if (typeof loadedModule.default?.fetch === "function") {
      cachedRenderApp = loadedModule.default;
      return cachedRenderApp;
    }
  }

  const looked = [...new Set(candidates)];
  throw new Error(
    "Missing Vercel render entry with fetch(). Looked for:\n" +
      looked.map((candidatePath) => `  - ${candidatePath}`).join("\n") +
      "\nRun `bun run build` first.",
  );
}

async function readRouteHtml(
  route: string,
): Promise<{ html: Buffer; source: "ssr" | "static" }> {
  const staticPath = path.join(STATIC_DIR, staticRelativePathForRoute(route));
  if (existsSync(staticPath)) {
    return { html: readFileSync(staticPath), source: "static" };
  }

  const app = await getRenderApp();
  const response = await app.fetch(new Request(`http://localhost${route}`));
  if (!response.ok) {
    throw new Error(`SSR ${route} returned HTTP ${response.status}`);
  }

  return {
    html: Buffer.from(await response.arrayBuffer()),
    source: "ssr",
  };
}

function countSitemapUrls(): number {
  if (!existsSync(STATIC_DIR)) return 0;

  let total = 0;
  for (const entry of readdirSync(STATIC_DIR, { withFileTypes: true })) {
    if (
      !entry.isFile() ||
      !entry.name.startsWith("sitemap-") ||
      !entry.name.endsWith(".xml") ||
      entry.name === "sitemap-index.xml"
    ) {
      continue;
    }

    const xml = readFileSync(path.join(STATIC_DIR, entry.name), "utf8");
    const matches = xml.match(/<loc>/g);
    total += matches ? matches.length : 0;
  }

  return total;
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatKilobytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDelta(before: number, after: number): string {
  if (before === 0) return "n/a";
  const percent = ((after - before) / before) * 100;
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(1)}%`;
}

export async function measureDeploySize(): Promise<DeploySizeReport> {
  if (!existsSync(STATIC_DIR)) {
    throw new Error(`Missing ${STATIC_DIR}. Run \`bun run build\` first.`);
  }

  const staticFiles = walkDirectory(STATIC_DIR, EXCLUDED_STATIC_TOP_DIRS);
  const functionFiles = walkDirectory(FUNCTIONS_DIR);

  const staticByTopLevel: Record<string, DirectorySummary> = {};
  let staticBytes = 0;
  let htmlFiles = 0;
  let dictionaryHtmlFiles = 0;

  const staticHtmlEntries: Array<{ fullPath: string; route: string; bytes: number }> = [];

  for (const file of staticFiles) {
    staticBytes += file.bytes;
    const slashIndex = file.relativePath.indexOf("/");
    const topLevel =
      slashIndex === -1 ? "(root)" : file.relativePath.slice(0, slashIndex);
    const bucket = (staticByTopLevel[topLevel] ??= { bytes: 0, files: 0 });
    bucket.files += 1;
    bucket.bytes += file.bytes;

    if (file.relativePath.endsWith(".html")) {
      htmlFiles += 1;
      const route = routeForStaticHtml(file.relativePath);
      if (
        route.startsWith("/dictionary/") &&
        !route.startsWith("/dictionary/common") &&
        route !== "/dictionary"
      ) {
        dictionaryHtmlFiles += 1;
      }
      staticHtmlEntries.push({
        fullPath: file.fullPath,
        route,
        bytes: file.bytes,
      });
    }
  }

  const byFunction: Record<string, DirectorySummary> = {};
  let functionBytes = 0;
  for (const file of functionFiles) {
    functionBytes += file.bytes;
    const slashIndex = file.relativePath.indexOf("/");
    const functionName =
      slashIndex === -1 ? file.relativePath : file.relativePath.slice(0, slashIndex);
    const bucket = (byFunction[functionName] ??= { bytes: 0, files: 0 });
    bucket.files += 1;
    bucket.bytes += file.bytes;
  }

  const sortedStaticByTopLevel = Object.fromEntries(
    Object.entries(staticByTopLevel).sort(
      (left, right) => right[1].bytes - left[1].bytes,
    ),
  );

  const sortedByFunction = Object.fromEntries(
    Object.entries(byFunction).sort((left, right) => right[1].bytes - left[1].bytes),
  );

  const routeCandidates: RouteMeasurement[] = [];

  staticHtmlEntries.sort((left, right) => right.bytes - left.bytes);
  for (const entry of staticHtmlEntries.slice(0, 30)) {
    const html = readFileSync(entry.fullPath);
    routeCandidates.push({
      route: entry.route,
      source: "static",
      rawBytes: html.byteLength,
      gzipBytes: gzipSync(html).byteLength,
    });
  }

  for (const ssrRoute of SSR_HTML_ROUTES) {
    const staticPath = path.join(STATIC_DIR, staticRelativePathForRoute(ssrRoute));
    if (existsSync(staticPath)) continue;

    const { html, source } = await readRouteHtml(ssrRoute);
    routeCandidates.push({
      route: ssrRoute,
      source,
      rawBytes: html.byteLength,
      gzipBytes: gzipSync(html).byteLength,
    });
  }

  routeCandidates.sort((left, right) => right.rawBytes - left.rawBytes);
  const heaviestRoutes = routeCandidates.slice(0, 20);

  const samples: RouteMeasurement[] = [];
  for (const sample of SAMPLE_ROUTES) {
    const { html, source } = await readRouteHtml(sample.route);
    samples.push({
      label: sample.label,
      route: sample.route,
      source,
      rawBytes: html.byteLength,
      gzipBytes: gzipSync(html).byteLength,
    });
  }

  return {
    static: {
      files: staticFiles.length,
      bytes: staticBytes,
      htmlFiles,
      dictionaryHtmlFiles,
      byTopLevel: sortedStaticByTopLevel,
    },
    functions: {
      files: functionFiles.length,
      bytes: functionBytes,
      byFunction: sortedByFunction,
    },
    total: {
      files: staticFiles.length + functionFiles.length,
      bytes: staticBytes + functionBytes,
    },
    heaviestRoutes,
    samples,
    sitemapUrls: countSitemapUrls(),
  };
}

function printReport(report: DeploySizeReport, baseline?: DeploySizeReport): void {
  console.log("=== Vercel Deploy Output Size ===");
  console.log(
    `Static (.vercel/output/static): ${report.static.files.toLocaleString("en")} files, ${report.static.bytes.toLocaleString("en")} B (${formatMegabytes(report.static.bytes)})` +
      (baseline ? ` [${formatDelta(baseline.static.bytes, report.static.bytes)}]` : ""),
  );
  console.log(
    `  HTML pages: ${report.static.htmlFiles.toLocaleString("en")} total (${report.static.dictionaryHtmlFiles.toLocaleString("en")} prerendered dictionary)`,
  );
  console.log(
    `Functions (.vercel/output/functions): ${report.functions.files.toLocaleString("en")} files, ${report.functions.bytes.toLocaleString("en")} B (${formatMegabytes(report.functions.bytes)})` +
      (baseline
        ? ` [${formatDelta(baseline.functions.bytes, report.functions.bytes)}]`
        : ""),
  );
  console.log(
    `Total Vercel output: ${report.total.files.toLocaleString("en")} files, ${report.total.bytes.toLocaleString("en")} B (${formatMegabytes(report.total.bytes)})` +
      (baseline ? ` [${formatDelta(baseline.total.bytes, report.total.bytes)}]` : ""),
  );
  console.log(`Sitemap URLs: ${report.sitemapUrls.toLocaleString("en")}`);

  console.log("\n--- Static breakdown ---");
  for (const [directory, summary] of Object.entries(report.static.byTopLevel)) {
    console.log(
      `  ${directory.padEnd(20)} ${String(summary.files).padStart(6)} files  ${formatMegabytes(summary.bytes).padStart(10)}`,
    );
  }

  console.log("\n--- Functions breakdown ---");
  for (const [functionName, summary] of Object.entries(report.functions.byFunction)) {
    console.log(
      `  ${functionName.padEnd(28)} ${String(summary.files).padStart(6)} files  ${formatMegabytes(summary.bytes).padStart(10)}`,
    );
  }

  console.log("\n--- Sample routes (raw / gzip) ---");
  const baselineSamples = new Map(
    (baseline?.samples ?? []).map((sample) => [sample.route, sample]),
  );
  for (const sample of report.samples) {
    const previous = baselineSamples.get(sample.route);
    const delta = previous
      ? ` [raw ${formatDelta(previous.rawBytes, sample.rawBytes)}, gzip ${formatDelta(previous.gzipBytes, sample.gzipBytes)}]`
      : "";
    console.log(
      `  ${sample.route.padEnd(28)} ${formatKilobytes(sample.rawBytes).padStart(8)} (${sample.rawBytes.toLocaleString("en")} B) raw | ${formatKilobytes(sample.gzipBytes).padStart(7)} (${sample.gzipBytes.toLocaleString("en")} B) gzip  [${sample.source}]${delta}`,
    );
  }

  console.log("\n--- Top 20 heaviest routes ---");
  for (const [index, route] of report.heaviestRoutes.entries()) {
    console.log(
      `  ${String(index + 1).padStart(2)}. ${route.route.padEnd(44)} ${formatKilobytes(route.rawBytes).padStart(8)} raw | ${formatKilobytes(route.gzipBytes).padStart(7)} gzip  [${route.source}]`,
    );
  }
}

function parseArguments(argv: readonly string[]): {
  comparePath?: string;
  writePath?: string;
} {
  let comparePath: string | undefined;
  let writePath: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--write" && argv[index + 1]) {
      writePath = path.resolve(argv[index + 1]!);
      index += 1;
    } else if (argument === "--compare" && argv[index + 1]) {
      comparePath = path.resolve(argv[index + 1]!);
      index += 1;
    }
  }

  return { comparePath, writePath };
}

async function main(): Promise<void> {
  const { comparePath, writePath } = parseArguments(process.argv.slice(2));
  const report = await measureDeploySize();
  const baseline = comparePath
    ? (JSON.parse(readFileSync(comparePath, "utf8")) as DeploySizeReport)
    : undefined;

  printReport(report, baseline);

  if (writePath) {
    writeFileSync(writePath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`\nWrote report → ${path.relative(ROOT, writePath)}`);
  }
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(path.resolve(entry)).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
