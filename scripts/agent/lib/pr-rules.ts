import { encodingProblems } from "./encoding";
import {
  affectedPages,
  isViewablePage,
  pageRoute,
  routeForPath,
  type ImportGraph,
} from "./import-graph";

/**
 * Rules from docs/agents/pull-requests.md that a reviewer kept enforcing by hand:
 * #125 shipped without Where links or screenshots, three "preview works" claims
 * were struck out, QA links led to pages that do not exist, and #147 asked for
 * QA on /lessons while the card it changed also sits on the home page.
 */

export interface PrFile {
  path: string;
  /** GitHub's file status: added, modified, removed, renamed. */
  status: string;
}

export interface PrInput {
  body: string;
  branch: string;
  files: PrFile[];
  graph?: ImportGraph;
  number?: number;
}

export interface PrProblem {
  message: string;
  rule: PrRule;
}

export const PR_RULES = [
  "sections",
  "screenshots",
  "placeholders",
  "repo-slug",
  "pinned-links",
  "preview-host",
  "preview-paths",
  "verified-claim",
  "mojibake",
  "removed",
  "qa-coverage",
] as const;
export type PrRule = (typeof PR_RULES)[number];

const REPO_LINK =
  /https:\/\/github\.com\/Xurify\/slovakwiki\/(?:blob|tree)\/([^/\s)]+)\//g;
const WRONG_REPO_SLUG =
  /https?:\/\/(?:github\.com|raw\.githubusercontent\.com)\/xurify\/slovak\.wiki\/[^\s)<>\]"']*/gi;
const URL_PATTERN = /https?:\/\/[^\s)<>\]"']+/g;

function stripComments(body: string): string {
  return body.replace(/<!--[\s\S]*?-->/g, "");
}

/** Text under a `## Heading` up to the next `## `, or null when absent. */
export function section(body: string, heading: string): string | null {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((line) =>
    new RegExp(`^##\\s+${heading}\\b`, "i").test(line.trim()),
  );
  if (start < 0) return null;
  const end = lines.findIndex(
    (line, index) => index > start && /^##\s/.test(line.trim()),
  );
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
}

/** Vercel's preview host label for a branch, as AGENTS.md → Pull requests gives it. */
export function previewHosts(branch: string, number?: number): string[] {
  const slug = branch.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const hosts = [`slovakwiki-git-${slug}-xurifys-projects.vercel.app`];
  if (number) hosts.push(`slovakwiki-git-preview-${number}-xurifys-projects.vercel.app`);
  return hosts;
}

function previewLinks(text: string): URL[] {
  return [...text.matchAll(URL_PATTERN)]
    .map(([href]) => {
      try {
        return new URL(href);
      } catch {
        return null;
      }
    })
    .filter((url): url is URL => url !== null && url.hostname.endsWith(".vercel.app"));
}

function isUiFile(file: string): boolean {
  return (
    /^src\/.+\.(astro|svelte|css)$/.test(file) &&
    !file.startsWith("src/pages/dev/") &&
    !file.startsWith("src/lib/components/dev/")
  );
}

const CLAIM =
  /\b(?:preview|vercel)\b[^.\n]{0,60}\b(?:works|worked|verified|checked|tested|confirmed|looks (?:good|right|fine))\b|\b(?:verified|checked|tested|confirmed)\b[^.\n]{0,30}\bon (?:the )?(?:vercel |preview)/i;
const NEGATED =
  /\bnot (?:yet )?(?:verified|checked|tested|confirmed|looked)\b|\bunverified\b|\bcannot\b|\bcan't\b/i;

export function lintPr(input: PrInput, only?: readonly PrRule[]): PrProblem[] {
  const body = stripComments(input.body);
  const problems: PrProblem[] = [];
  const want = (rule: PrRule) => !only?.length || only.includes(rule);
  const add = (rule: PrRule, message: string) => problems.push({ message, rule });
  const qa = section(body, "QA") ?? "";

  if (want("sections")) {
    for (const heading of ["QA", "Where"]) {
      if (section(body, heading) === null) add("sections", `no "## ${heading}" section`);
    }
  }

  if (want("screenshots")) {
    const ui = input.files.filter(
      (file) => file.status !== "removed" && isUiFile(file.path),
    );
    const shots = section(body, "Screenshots");
    if (ui.length && !(shots && /!\[[^\]]*\]\(|<img\s/i.test(shots))) {
      add(
        "screenshots",
        `learner-facing files changed (${ui
          .slice(0, 3)
          .map((file) => file.path)
          .join(
            ", ",
          )}${ui.length > 3 ? ", …" : ""}) but there is no Screenshots section with an image`,
      );
    }
  }

  if (want("placeholders")) {
    for (const placeholder of [
      "PREVIEW-HOST",
      "pr-NUMBER",
      "/blob/SHA/",
      "Page — part",
      "](#)",
    ]) {
      if (body.includes(placeholder))
        add("placeholders", `template placeholder left in: ${placeholder}`);
    }
  }

  if (want("repo-slug")) {
    for (const [link] of body.matchAll(WRONG_REPO_SLUG)) {
      add(
        "repo-slug",
        `wrong GitHub repo slug "Xurify/slovak.wiki" (use "Xurify/slovakwiki", no dot): ${link}`,
      );
    }
  }

  if (want("pinned-links")) {
    for (const [link, ref] of body.matchAll(REPO_LINK)) {
      if (!/^[0-9a-f]{40}$/.test(ref)) {
        add(
          "pinned-links",
          `link pinned to "${ref}", not a 40-character commit SHA: ${link}`,
        );
      }
    }
  }

  const links = previewLinks(qa);

  if (want("preview-host")) {
    const hosts = previewHosts(input.branch, input.number);
    // Vercel shortens a label past 63 characters with a hash we cannot predict.
    const predictable = hosts.filter((host) => host.split(".")[0].length <= 63);
    for (const url of links) {
      if (predictable.length === hosts.length && !hosts.includes(url.hostname)) {
        add("preview-host", `QA link on ${url.hostname}, expected ${hosts.join(" or ")}`);
      }
    }
  }

  const routes = input.graph?.pages.map(pageRoute) ?? [];

  if (want("preview-paths") && routes.length) {
    for (const url of links) {
      if (!routeForPath(url.pathname, routes)) {
        add("preview-paths", `QA link ${url.pathname} matches no page under src/pages`);
      }
    }
  }

  if (want("verified-claim")) {
    for (const line of body.split(/\r?\n/)) {
      if (CLAIM.test(line) && !NEGATED.test(line)) {
        add(
          "verified-claim",
          `claims the preview was checked (agents cannot pass Vercel login; write "pushed, preview not verified"): ${line.trim().slice(0, 120)}`,
        );
      }
    }
  }

  if (want("mojibake")) {
    for (const hit of encodingProblems(input.body)) {
      add(
        "mojibake",
        `line ${hit.line} has broken encoding (write the body with a file, not PowerShell): ${hit.text}`,
      );
    }
  }

  if (want("removed")) {
    const removed = input.files.filter(
      (file) => file.status === "removed" && /^src\/.+\.(astro|svelte)$/.test(file.path),
    );
    if (removed.length && section(body, "Removed") === null) {
      add(
        "removed",
        `deletes ${removed.map((file) => file.path).join(", ")} but has no "## Removed" section`,
      );
    }
  }

  if (want("qa-coverage") && input.graph) {
    // Components, not data: lesson and catalog modules reach most pages
    // through search and the home rail, and every one of those is not a QA link.
    const changed = input.files
      .filter((file) => file.status !== "removed" && isUiFile(file.path))
      .map((file) => file.path);
    const affected = affectedPages(input.graph, changed);
    const covered = new Set(
      links
        .map((url) => routeForPath(url.pathname, routes))
        .filter((route) => route !== null),
    );
    for (const [page, via] of affected.pages) {
      if (!isViewablePage(page)) continue;
      const route = pageRoute(page);
      if (covered.has(route)) continue;
      add(
        "qa-coverage",
        `no QA link for ${route}, which renders ${via[0].file}${via.length > 1 ? ` and ${via.length - 1} more changed file(s)` : ""} (${via[0].chain.join(" → ")})`,
      );
    }
  }

  return problems;
}
