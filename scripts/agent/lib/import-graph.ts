import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Which pages render a file. #147 restyled the Up next card for /lessons and
 * checked only /lessons; the home page renders the same card in a narrow rail
 * and broke (#151). The reverse import graph names every page a file reaches.
 */

const SOURCE = /\.(astro|cjs|js|mjs|svelte|ts|tsx)$/;
const RESOLVE_SUFFIXES = [
  "",
  ".ts",
  ".js",
  ".svelte",
  ".astro",
  ".mjs",
  ".json",
  "/index.ts",
  "/index.js",
];
const IMPORT =
  /(?:\bimport\s*(?:[^'"`;]*?\bfrom\s*)?|\bexport\s*[^'"`;]*?\bfrom\s*|\bimport\s*\(\s*|@import\s+(?:url\()?)["']([^"'\n]+)["']/g;

export interface ImportGraph {
  /** File → the files that import it (repo-relative, forward slashes). */
  importers: Map<string, Set<string>>;
  /** Page files under src/pages. */
  pages: string[];
  root: string;
}

function toPosix(file: string): string {
  return file.split(path.sep).join("/");
}

function walk(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE.test(entry.name) || entry.name.endsWith(".css")) out.push(full);
  }
}

function isFile(file: string): boolean {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

export function resolveImport(
  root: string,
  from: string,
  specifier: string,
): string | null {
  const bare = specifier.replace(/[?#].*$/, "");
  let base: string;
  if (bare.startsWith(".")) base = path.resolve(path.dirname(from), bare);
  else if (bare.startsWith("$lib/")) base = path.join(root, "src/lib", bare.slice(5));
  else if (bare.startsWith("@/")) base = path.join(root, "src", bare.slice(2));
  else if (bare.startsWith("/")) base = path.join(root, "src", bare);
  else return null;

  for (const suffix of RESOLVE_SUFFIXES) {
    if (isFile(base + suffix)) return base + suffix;
  }
  // TypeScript ESM style: "./foo.js" names foo.ts.
  if (/\.js$/.test(base) && isFile(base.replace(/\.js$/, ".ts"))) {
    return base.replace(/\.js$/, ".ts");
  }
  return null;
}

export function buildImportGraph(root: string): ImportGraph {
  const files: string[] = [];
  walk(path.join(root, "src"), files);
  const importers = new Map<string, Set<string>>();

  for (const file of files) {
    if (file.endsWith(".css") && !existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    const from = toPosix(path.relative(root, file));
    for (const match of text.matchAll(IMPORT)) {
      const target = resolveImport(root, file, match[1]);
      if (!target) continue;
      const key = toPosix(path.relative(root, target));
      if (key === from) continue;
      let set = importers.get(key);
      if (!set) importers.set(key, (set = new Set()));
      set.add(from);
    }
  }

  const pages = files
    .map((file) => toPosix(path.relative(root, file)))
    .filter((file) => file.startsWith("src/pages/") && /\.(astro|ts|js)$/.test(file))
    .filter((file) => !/\.test\.ts$/.test(file))
    .sort();
  return { importers, pages, root };
}

/** Every page `file` reaches, with one import chain from the page down to it. */
export function pagesReaching(graph: ImportGraph, file: string): Map<string, string[]> {
  const start = toPosix(file);
  const found = new Map<string, string[]>();
  const chain = new Map<string, string[]>([[start, [start]]]);
  const queue = [start];
  const pageSet = new Set(graph.pages);

  while (queue.length) {
    const current = queue.shift() as string;
    const path_ = chain.get(current) as string[];
    if (pageSet.has(current)) found.set(current, [...path_].reverse());
    for (const importer of graph.importers.get(current) ?? []) {
      if (chain.has(importer)) continue;
      chain.set(importer, [...path_, importer]);
      queue.push(importer);
    }
  }
  return found;
}

/** src/pages/lessons/[track]/[lesson].astro → /lessons/[track]/[lesson] */
export function pageRoute(page: string): string {
  const route = page
    .replace(/^src\/pages/, "")
    .replace(/\.(astro|ts|js)$/, "")
    .replace(/\/index$/, "");
  return route || "/";
}

/** API and generated routes: no one looks at them in a browser. */
export function isViewablePage(page: string): boolean {
  return page.endsWith(".astro") && !page.startsWith("src/pages/dev/");
}

export function routePattern(route: string): RegExp {
  const source = route
    .split("/")
    .map((part) => {
      if (/^\[\.\.\..+\]$/.test(part)) return ".+";
      if (/^\[.+\]$/.test(part)) return "[^/]+";
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return new RegExp(`^${source === "" ? "/" : source}/?$`);
}

/** The page route a URL path is served by; static routes win over dynamic ones. */
export function routeForPath(urlPath: string, routes: readonly string[]): string | null {
  const clean = decodeURIComponent(urlPath.replace(/[?#].*$/, "")) || "/";
  const ranked = [...routes].sort(
    (a, b) => (a.match(/\[/g)?.length ?? 0) - (b.match(/\[/g)?.length ?? 0),
  );
  return ranked.find((route) => routePattern(route).test(clean)) ?? null;
}

export interface AffectedPages {
  /** Changed files that reach at least half of all pages: layout, chrome, global CSS. */
  siteWide: string[];
  /** Page → the changed files that reach it, each with its import chain. */
  pages: Map<string, { chain: string[]; file: string }[]>;
  /** Changed source files no page imports. */
  unreached: string[];
}

export function affectedPages(
  graph: ImportGraph,
  changed: readonly string[],
): AffectedPages {
  const result: AffectedPages = { pages: new Map(), siteWide: [], unreached: [] };
  const viewable = graph.pages.filter(isViewablePage).length;

  for (const file of changed.map(toPosix)) {
    if (!file.startsWith("src/") && !file.startsWith("content/")) continue;
    if (/\.test\.ts$/.test(file)) continue;
    const reached = pagesReaching(graph, file);
    if (reached.size === 0) {
      result.unreached.push(file);
      continue;
    }
    const viewableReached = [...reached.keys()].filter(isViewablePage).length;
    if (viewable > 0 && viewableReached >= viewable / 2) {
      result.siteWide.push(file);
      continue;
    }
    for (const [page, chain] of reached) {
      const list = result.pages.get(page) ?? [];
      list.push({ chain, file });
      result.pages.set(page, list);
    }
  }
  return result;
}
