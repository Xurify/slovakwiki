/**
 * Which pages a change reaches, through every import, so QA and screenshots
 * cover pages that only reuse a changed component.
 *
 *   bun run pages:affected                          # this branch vs origin/master + uncommitted
 *   bun run pages:affected src/lib/x.svelte         # given files
 *   bun run pages:affected --why                    # with the import chain per page
 *   bun run pages:affected --base http://localhost:4321 --urls
 *        # one real URL per page (dynamic routes sampled from the running site), one per line
 *   bun run pages:affected --root <dir> <files…>    # another checkout
 */
import path from "node:path";

import { ROOT } from "../lib/paths";
import {
  affectedPages,
  buildImportGraph,
  isViewablePage,
  pageRoute,
  routePattern,
} from "./lib/import-graph";
import { changedFiles } from "./lib/run";

const args = process.argv.slice(2);
function flag(name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}
const root = flag("--root") ? path.resolve(flag("--root") as string) : ROOT;
const base = flag("--base")?.replace(/\/$/, "");
const urlsOnly = args.includes("--urls");
const why = args.includes("--why");
const valueFlags = new Set(["--root", "--base"]);
const given = args.filter(
  (arg, index) => !arg.startsWith("--") && !valueFlags.has(args[index - 1] ?? ""),
);

/** One page per area of the site, swept when a change is site-wide. */
const SITE_SAMPLE = [
  "/",
  "/lessons",
  "/lessons/[track]/[lesson]",
  "/practice",
  "/practice/[set]",
  "/dictionary",
  "/dictionary/[slug]",
  "/grammar",
  "/grammar/[slug]",
  "/episodes/[episode]",
  "/pronunciation",
  "/level-test",
];

async function sampleUrl(route: string): Promise<string | null> {
  if (!route.includes("[")) return route;
  if (!base) return null;
  const pattern = routePattern(route);
  const parents = route
    .split("/")
    .map((_, index, parts) => parts.slice(0, index).join("/") || "/")
    .filter((parent) => !parent.includes("["))
    .reverse();
  for (const parent of parents) {
    try {
      const response = await fetch(base + parent, {
        signal: AbortSignal.timeout(20_000),
      });
      const html = await response.text();
      for (const [, href] of html.matchAll(/href="([^"#?]+)/g)) {
        const target = href.startsWith(base) ? href.slice(base.length) : href;
        if (target.startsWith("/") && pattern.test(target)) return target;
      }
    } catch {
      // A parent that fails to load just gives no sample; the next one may.
    }
  }
  return null;
}

const files = given.length ? given : await changedFiles("origin/master", root);
const graph = buildImportGraph(root);
const result = affectedPages(graph, files);

const pageRoutes = [...result.pages.keys()]
  .filter(isViewablePage)
  .map((page) => ({ page, route: pageRoute(page) }));
const routes = [
  ...new Set([
    ...pageRoutes.map((entry) => entry.route),
    ...(result.siteWide.length ? SITE_SAMPLE : []),
  ]),
];

if (urlsOnly) {
  for (const route of routes) {
    const url = await sampleUrl(route);
    if (url) console.log(url);
    else console.error(`no sample URL for ${route}${base ? "" : " (pass --base)"}`);
  }
  process.exit(0);
}

console.log(`${files.length} changed file(s)`);
if (result.siteWide.length) {
  console.log(
    `\nSite-wide (reach half the pages or more): ${result.siteWide.join(", ")}`,
  );
  console.log(`  sweep a sample: ${SITE_SAMPLE.join("  ")}`);
}
if (pageRoutes.length) {
  console.log("\nPages to check:");
  for (const { page, route } of pageRoutes.sort((a, b) =>
    a.route.localeCompare(b.route),
  )) {
    const sample = route.includes("[") ? await sampleUrl(route) : null;
    const via = (result.pages.get(page) ?? []).map((entry) => entry.file);
    console.log(`  ${route}${sample ? `  e.g. ${sample}` : ""}  ← ${via.join(", ")}`);
    if (why) {
      for (const entry of result.pages.get(page) ?? []) {
        console.log(`      ${entry.chain.join(" → ")}`);
      }
    }
  }
}
if (result.unreached.length) {
  console.log(`\nNo page imports: ${result.unreached.join(", ")}`);
}
if (!pageRoutes.length && !result.siteWide.length) console.log("No page reached.");
