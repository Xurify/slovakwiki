import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { words } from "../../src/lib/catalog/entries";
import { canonicalWordSlug } from "../../src/lib/catalog/dictionary/lemma-senses";
import { ROOT } from "../lib/paths";

const VERCEL_OUTPUT_DIR = path.join(ROOT, ".vercel", "output");
const STATIC_DIR = path.join(VERCEL_OUTPUT_DIR, "static");
const FUNCTIONS_DIR = path.join(VERCEL_OUTPUT_DIR, "functions");

const EXCLUDED_STATIC_TOP_DIRS = new Set(["audio", "images"]);
const SSR_NON_DICTIONARY_ROUTES: readonly string[] = ["/dictionary"];
const TARGET_SAMPLE_COUNT = 300;

const REQUIRED_DICTIONARY_SLUGS: readonly string[] = [
  "dobry",
  "prichadzat",
  "toboz",
  "ahoj",
  "dom",
  "rodina",
  "priatel",
  "zena",
  "byt",
  "mat",
  "hovorit",
  "zasa",
  "malo",
  "domaci",
  "pravdupovediac",
  "nie",
  "ano",
];

const VOID_ELEMENTS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const BLOCK_BOUNDARY_TAGS = new Set([
  "a",
  "address",
  "article",
  "aside",
  "blockquote",
  "br",
  "button",
  "caption",
  "dd",
  "details",
  "dialog",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "label",
  "li",
  "main",
  "nav",
  "ol",
  "option",
  "p",
  "pre",
  "section",
  "summary",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "ul",
]);

const RAW_TEXT_SKIP_TAGS = new Set(["script", "style", "template", "noscript"]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  bull: "•",
  copy: "©",
  gt: ">",
  hellip: "…",
  ldquo: "“",
  lsquo: "‘",
  lt: "<",
  mdash: "—",
  middot: "·",
  nbsp: " ",
  ndash: "–",
  quot: '"',
  rdquo: "”",
  rsquo: "’",
  times: "×",
};

export interface MetaTagSnapshot {
  attributes: Record<string, string>;
}

export interface HreflangSnapshot {
  href: string;
  hreflang: string;
}

export interface PageSnapshot {
  canonical: string | null;
  hreflang: HreflangSnapshot[];
  jsonLd: unknown[];
  meta: MetaTagSnapshot[];
  route: string;
  title: string;
  visibleText: string;
}

export interface SnapshotBundle {
  dictionaryCount: number;
  nonDictionaryCount: number;
  pageCount: number;
  pages: PageSnapshot[];
  routes: string[];
}

type RenderApp = {
  fetch: (request: Request) => Promise<Response>;
};

let cachedRenderApp: RenderApp | undefined;

function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:#x([0-9a-fA-F]+)|#([0-9]+)|([a-zA-Z]+));/g,
    (
      match,
      hex: string | undefined,
      dec: string | undefined,
      named: string | undefined,
    ) => {
      if (hex) {
        const codePoint = Number.parseInt(hex, 16);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      if (dec) {
        const codePoint = Number.parseInt(dec, 10);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      if (named && Object.hasOwn(NAMED_ENTITIES, named)) {
        return NAMED_ENTITIES[named]!;
      }
      return match;
    },
  );
}

function parseAttributes(rawAttributes: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const attrRegex = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

  for (const match of rawAttributes.matchAll(attrRegex)) {
    const name = match[1]?.toLowerCase();
    if (!name) continue;
    const rawValue = match[2] ?? match[3] ?? match[4] ?? "";
    attributes[name] = decodeHtmlEntities(rawValue);
  }

  return attributes;
}

function sortedAttributes(attributes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(attributes).sort(([left], [right]) => left.localeCompare(right, "en")),
  );
}

function canonicalizeJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeJson(item));
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right, "en"))
        .map(([key, child]) => [key, canonicalizeJson(child)]),
    );
  }
  return value;
}

export function extractPageSnapshot(route: string, html: string): PageSnapshot {
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch?.[1] ?? "";

  const titleMatch = headHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? decodeHtmlEntities(titleMatch[1] ?? "")
        .replace(/\s+/g, " ")
        .trim()
    : "";

  const meta: MetaTagSnapshot[] = [];
  for (const match of headHtml.matchAll(/<meta\b([^>]*?)\/?>/gi)) {
    const attributes = sortedAttributes(parseAttributes(match[1] ?? ""));
    meta.push({ attributes });
  }
  meta.sort((left, right) =>
    JSON.stringify(left.attributes).localeCompare(JSON.stringify(right.attributes), "en"),
  );

  let canonical: string | null = null;
  const hreflang: HreflangSnapshot[] = [];

  for (const match of headHtml.matchAll(/<link\b([^>]*?)\/?>/gi)) {
    const attributes = parseAttributes(match[1] ?? "");
    const relTokens = (attributes.rel ?? "").toLowerCase().split(/\s+/).filter(Boolean);

    if (relTokens.includes("canonical") && attributes.href) {
      canonical = attributes.href;
    }

    if (relTokens.includes("alternate") && attributes.hreflang && attributes.href) {
      hreflang.push({
        hreflang: attributes.hreflang,
        href: attributes.href,
      });
    }
  }
  hreflang.sort((left, right) =>
    `${left.hreflang}:${left.href}`.localeCompare(
      `${right.hreflang}:${right.href}`,
      "en",
    ),
  );

  const jsonLd: unknown[] = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attributes = parseAttributes(match[1] ?? "");
    if ((attributes.type ?? "").toLowerCase().trim() !== "application/ld+json") {
      continue;
    }
    const rawJson = (match[2] ?? "").trim();
    if (!rawJson) continue;
    try {
      jsonLd.push(canonicalizeJson(JSON.parse(rawJson)));
    } catch {
      jsonLd.push(rawJson);
    }
  }

  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch?.[1] ?? html;
  const visibleText = extractVisibleText(bodyHtml);

  return {
    route,
    title,
    meta,
    canonical,
    hreflang,
    jsonLd,
    visibleText,
  };
}

function extractVisibleText(bodyHtml: string): string {
  const pieces: string[] = [];
  let cursor = 0;
  const length = bodyHtml.length;

  let rawSkipTag: string | null = null;
  const inertStack: string[] = [];

  while (cursor < length) {
    const openAngle = bodyHtml.indexOf("<", cursor);
    if (openAngle === -1) {
      if (!rawSkipTag && inertStack.length === 0) {
        pieces.push(decodeHtmlEntities(bodyHtml.slice(cursor)));
      }
      break;
    }

    if (openAngle > cursor && !rawSkipTag && inertStack.length === 0) {
      pieces.push(decodeHtmlEntities(bodyHtml.slice(cursor, openAngle)));
    }

    if (bodyHtml.startsWith("<!--", openAngle)) {
      const commentEnd = bodyHtml.indexOf("-->", openAngle + 4);
      cursor = commentEnd === -1 ? length : commentEnd + 3;
      continue;
    }

    const closeAngle = bodyHtml.indexOf(">", openAngle + 1);
    if (closeAngle === -1) break;

    const rawTag = bodyHtml.slice(openAngle + 1, closeAngle).trim();
    cursor = closeAngle + 1;

    if (!rawTag || rawTag.startsWith("!") || rawTag.startsWith("?")) {
      continue;
    }

    const isClosing = rawTag.startsWith("/");
    const isSelfClosing = !isClosing && rawTag.endsWith("/");
    const tagBody = isClosing
      ? rawTag.slice(1).trim()
      : isSelfClosing
        ? rawTag.slice(0, -1).trim()
        : rawTag;
    const spaceIndex = tagBody.search(/\s/);
    const tagName = (
      spaceIndex === -1 ? tagBody : tagBody.slice(0, spaceIndex)
    ).toLowerCase();

    if (!tagName) continue;

    if (rawSkipTag) {
      if (isClosing && tagName === rawSkipTag) {
        rawSkipTag = null;
      }
      continue;
    }

    if (isClosing) {
      if (inertStack.length > 0 && inertStack[inertStack.length - 1] === tagName) {
        inertStack.pop();
      } else if (BLOCK_BOUNDARY_TAGS.has(tagName) && inertStack.length === 0) {
        pieces.push(" ");
      }
      continue;
    }

    const attrText = spaceIndex === -1 ? "" : tagBody.slice(spaceIndex + 1);
    const voidOrSelfClosing = isSelfClosing || VOID_ELEMENTS.has(tagName);

    if (RAW_TEXT_SKIP_TAGS.has(tagName)) {
      if (!voidOrSelfClosing) {
        rawSkipTag = tagName;
      }
      continue;
    }

    if (inertStack.length > 0) {
      if (!voidOrSelfClosing) {
        inertStack.push(tagName);
      }
      continue;
    }

    const attributes = attrText ? parseAttributes(attrText) : {};
    if (Object.hasOwn(attributes, "inert")) {
      if (!voidOrSelfClosing) {
        inertStack.push(tagName);
      }
      continue;
    }

    if (BLOCK_BOUNDARY_TAGS.has(tagName)) {
      pieces.push(" ");
    }
  }

  return pieces.join("").replace(/\s+/g, " ").trim();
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

function discoverNonDictionaryStaticRoutes(): string[] {
  const routes: string[] = [];

  function visit(currentDirectory: string, depth: number): void {
    const entries = readdirSync(currentDirectory, { withFileTypes: true });
    for (const entry of entries) {
      if (depth === 0 && EXCLUDED_STATIC_TOP_DIRS.has(entry.name)) continue;

      const fullPath = path.join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        visit(fullPath, depth + 1);
      } else if (entry.name.endsWith(".html")) {
        const relativePath = path.relative(STATIC_DIR, fullPath).replaceAll("\\", "/");
        const route = routeForStaticHtml(relativePath);
        const isDictionaryEntry =
          route.startsWith("/dictionary/") && !route.startsWith("/dictionary/common");
        if (!isDictionaryEntry) {
          routes.push(route);
        }
      }
    }
  }

  visit(STATIC_DIR, 0);
  return routes;
}

function selectSampleRoutes(): {
  dictionaryRoutes: string[];
  nonDictionaryRoutes: string[];
} {
  const nonDictionarySet = new Set<string>([
    ...discoverNonDictionaryStaticRoutes(),
    ...SSR_NON_DICTIONARY_ROUTES,
  ]);
  const nonDictionaryRoutes = [...nonDictionarySet].sort((left, right) =>
    left.localeCompare(right, "en"),
  );

  const dictionaryTarget = Math.max(0, TARGET_SAMPLE_COUNT - nonDictionaryRoutes.length);
  const canonicalSlugs: string[] = [];
  const seenSlugs = new Set<string>();

  for (const word of words) {
    if (word.kind !== "word") continue;
    const canonical = canonicalWordSlug(word, words);
    if (word.slug !== canonical || seenSlugs.has(canonical)) continue;
    seenSlugs.add(canonical);
    canonicalSlugs.push(canonical);
  }
  canonicalSlugs.sort((left, right) => left.localeCompare(right, "en"));

  const selectedSlugs = new Set<string>();
  for (const requiredSlug of REQUIRED_DICTIONARY_SLUGS) {
    if (seenSlugs.has(requiredSlug)) {
      selectedSlugs.add(requiredSlug);
    }
  }

  // Include a deterministic spread across categories, declensions, and frequencies.
  for (const word of words) {
    if (selectedSlugs.size >= Math.min(dictionaryTarget, 60)) break;
    if (word.kind !== "word") continue;
    const canonical = canonicalWordSlug(word, words);
    if (word.slug !== canonical) continue;
    if (
      word.declension ||
      word.dialect ||
      word.register ||
      word.aspectPartner ||
      word.body.length > 0
    ) {
      selectedSlugs.add(canonical);
    }
  }

  const remainingSlots = dictionaryTarget - selectedSlugs.size;
  if (remainingSlots > 0 && canonicalSlugs.length > 0) {
    const stride = canonicalSlugs.length / remainingSlots;
    for (let slot = 0; slot < remainingSlots; slot += 1) {
      let index = Math.floor(slot * stride);
      while (index < canonicalSlugs.length && selectedSlugs.has(canonicalSlugs[index]!)) {
        index += 1;
      }
      if (index < canonicalSlugs.length) {
        selectedSlugs.add(canonicalSlugs[index]!);
      }
    }
  }

  const dictionaryRoutes = [...selectedSlugs]
    .sort((left, right) => left.localeCompare(right, "en"))
    .map((slug) => `/dictionary/${slug}`);

  return { nonDictionaryRoutes, dictionaryRoutes };
}

function renderEntryCandidates(): string[] {
  const candidates: string[] = [];
  if (!existsSync(FUNCTIONS_DIR)) return candidates;

  for (const entry of readdirSync(FUNCTIONS_DIR, { withFileTypes: true })) {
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

  throw new Error("Missing Vercel render entry with fetch(). Run `bun run build` first.");
}

async function readRouteHtml(route: string): Promise<string> {
  const staticPath = path.join(STATIC_DIR, staticRelativePathForRoute(route));
  if (existsSync(staticPath)) {
    return readFileSync(staticPath, "utf8");
  }

  const app = await getRenderApp();
  const response = await app.fetch(new Request(`http://localhost${route}`));
  if (!response.ok) {
    throw new Error(`SSR ${route} returned HTTP ${response.status}`);
  }

  return await response.text();
}

export async function captureSnapshots(
  explicitRoutes?: readonly string[],
): Promise<SnapshotBundle> {
  if (!existsSync(STATIC_DIR)) {
    throw new Error(`Missing ${STATIC_DIR}. Run \`bun run build\` first.`);
  }

  let routes: string[];
  let nonDictionaryCount: number;
  let dictionaryCount: number;

  if (explicitRoutes) {
    routes = [...explicitRoutes];
    dictionaryCount = routes.filter(
      (route) =>
        route.startsWith("/dictionary/") && !route.startsWith("/dictionary/common"),
    ).length;
    nonDictionaryCount = routes.length - dictionaryCount;
  } else {
    const selected = selectSampleRoutes();
    routes = [...selected.nonDictionaryRoutes, ...selected.dictionaryRoutes];
    nonDictionaryCount = selected.nonDictionaryRoutes.length;
    dictionaryCount = selected.dictionaryRoutes.length;
  }

  const pages: PageSnapshot[] = [];
  for (const route of routes) {
    const html = await readRouteHtml(route);
    pages.push(extractPageSnapshot(route, html));
  }

  return {
    pageCount: pages.length,
    nonDictionaryCount,
    dictionaryCount,
    routes,
    pages,
  };
}

interface PageDiff {
  differences: string[];
  route: string;
}

function firstTextDifference(before: string, after: string): string {
  const limit = Math.min(before.length, after.length);
  let index = 0;
  while (index < limit && before[index] === after[index]) {
    index += 1;
  }
  const start = Math.max(0, index - 40);
  const beforeSnippet = before.slice(start, index + 60);
  const afterSnippet = after.slice(start, index + 60);
  return `offset ${index} (before ${before.length} chars, after ${after.length} chars)\n      before: ${JSON.stringify(beforeSnippet)}\n      after : ${JSON.stringify(afterSnippet)}`;
}

export function diffSnapshots(
  baseline: SnapshotBundle,
  current: SnapshotBundle,
): PageDiff[] {
  const currentByRoute = new Map(current.pages.map((page) => [page.route, page]));
  const diffs: PageDiff[] = [];

  for (const expected of baseline.pages) {
    const actual = currentByRoute.get(expected.route);
    if (!actual) {
      diffs.push({ route: expected.route, differences: ["missing in current build"] });
      continue;
    }

    const differences: string[] = [];
    if (expected.title !== actual.title) {
      differences.push(
        `title changed: ${JSON.stringify(expected.title)} → ${JSON.stringify(actual.title)}`,
      );
    }
    if (expected.canonical !== actual.canonical) {
      differences.push(
        `canonical changed: ${JSON.stringify(expected.canonical)} → ${JSON.stringify(actual.canonical)}`,
      );
    }
    if (JSON.stringify(expected.meta) !== JSON.stringify(actual.meta)) {
      differences.push("meta tags changed");
    }
    if (JSON.stringify(expected.hreflang) !== JSON.stringify(actual.hreflang)) {
      differences.push("hreflang links changed");
    }
    if (JSON.stringify(expected.jsonLd) !== JSON.stringify(actual.jsonLd)) {
      differences.push("JSON-LD changed");
    }
    if (expected.visibleText !== actual.visibleText) {
      differences.push(
        `visibleText changed at ${firstTextDifference(expected.visibleText, actual.visibleText)}`,
      );
    }

    if (differences.length > 0) {
      diffs.push({ route: expected.route, differences });
    }
  }

  return diffs;
}

function parseArguments(argv: readonly string[]): {
  baselinePath: string;
  command: "capture" | "diff";
  currentPath?: string;
  outPath: string;
} {
  const command = argv[0] === "diff" ? "diff" : "capture";
  const defaultBaseline = path.join(ROOT, "tmp", "snapshot-before.json");
  let outPath = defaultBaseline;
  let baselinePath = defaultBaseline;
  let currentPath: string | undefined;

  for (let index = 1; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--out" && argv[index + 1]) {
      outPath = path.resolve(argv[index + 1]!);
      index += 1;
    } else if (argument === "--baseline" && argv[index + 1]) {
      baselinePath = path.resolve(argv[index + 1]!);
      index += 1;
    } else if (argument === "--current" && argv[index + 1]) {
      currentPath = path.resolve(argv[index + 1]!);
      index += 1;
    }
  }

  return { command, outPath, baselinePath, currentPath };
}

async function main(): Promise<void> {
  const { command, outPath, baselinePath, currentPath } = parseArguments(
    process.argv.slice(2),
  );

  if (command === "capture") {
    const bundle = await captureSnapshots();
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(bundle, null, 2)}\n`, "utf8");
    console.log(
      `Captured ${bundle.pageCount} page snapshots (${bundle.nonDictionaryCount} non-dictionary, ${bundle.dictionaryCount} dictionary) → ${path.relative(ROOT, outPath)}`,
    );
    return;
  }

  if (!existsSync(baselinePath)) {
    throw new Error(`Baseline snapshot not found at ${baselinePath}`);
  }

  const baseline = JSON.parse(readFileSync(baselinePath, "utf8")) as SnapshotBundle;
  const current = currentPath
    ? (JSON.parse(readFileSync(currentPath, "utf8")) as SnapshotBundle)
    : await captureSnapshots(baseline.routes);

  const diffs = diffSnapshots(baseline, current);
  if (diffs.length === 0) {
    console.log(
      `PASS: 0 differences across ${baseline.pageCount} pages (${baseline.nonDictionaryCount} non-dictionary, ${baseline.dictionaryCount} dictionary).`,
    );
    return;
  }

  console.error(`FAIL: ${diffs.length} of ${baseline.pageCount} pages differed:`);
  for (const diff of diffs.slice(0, 20)) {
    console.error(`  ${diff.route}:`);
    for (const detail of diff.differences) {
      console.error(`    - ${detail}`);
    }
  }
  if (diffs.length > 20) {
    console.error(`  ... and ${diffs.length - 20} more page(s).`);
  }
  process.exit(1);
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(path.resolve(entry)).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
