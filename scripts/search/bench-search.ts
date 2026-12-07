import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import path from "node:path";
import zlib from "node:zlib";

type QueryCategory = "common" | "no-diacritics" | "rare" | "inflected";
type SurfaceKind = "header" | "page";
type BenchMode = "cold" | "warm";

interface BenchQuery {
  category: QueryCategory;
  expectedLemma: string;
  query: string;
}

interface QueryMeasurement {
  category: QueryCategory;
  error?: string;
  expectedLemma: string;
  expectedResultMs: number | null;
  firstResultMs: number | null;
  firstResultTitle: string | null;
  matchedExpected: boolean;
  mode: BenchMode;
  pageLoadBytes: number;
  query: string;
  searchBytes: number;
  searchRequests: number;
  surface: SurfaceKind;
}

interface CategorySummary {
  avgSearchBytes: number;
  count: number;
  matchedCount: number;
  maxExpectedMs: number | null;
  maxFirstMs: number | null;
  p50FirstMs: number | null;
  p95FirstMs: number | null;
}

interface SuiteSummary {
  avgPageLoadBytes: number;
  avgSearchBytes: number;
  byCategory: Record<QueryCategory, CategorySummary>;
  diacriticParityPassed: boolean;
  matchedCount: number;
  maxFirstMs: number | null;
  mode: BenchMode;
  p50FirstMs: number | null;
  p95FirstMs: number | null;
  surface: SurfaceKind;
  totalQueries: number;
}

interface BenchReport {
  baseUrl: string;
  profile: {
    cpuThrottlingRate: number;
    deviceScaleFactor: number;
    downloadThroughputBytesPerSec: number;
    latencyMs: number;
    uploadThroughputBytesPerSec: number;
    viewport: string;
  };
  results: QueryMeasurement[];
  summaries: SuiteSummary[];
  timestamp: string;
}

interface CdpSessionLike {
  off?: (event: string, listener: (payload: Record<string, unknown>) => void) => void;
  on: (event: string, listener: (payload: Record<string, unknown>) => void) => void;
  send: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
}

interface PageLike {
  close: () => Promise<void>;
  evaluate: <T, Arg = unknown>(
    pageFunction: (arg: Arg) => T | Promise<T>,
    arg?: Arg,
  ) => Promise<T>;
  goto: (
    url: string,
    options?: {
      timeout?: number;
      waitUntil?: "domcontentloaded" | "load" | "networkidle";
    },
  ) => Promise<unknown>;
  keyboard: {
    press: (key: string) => Promise<void>;
    type: (text: string, options?: { delay?: number }) => Promise<void>;
  };
  locator: (selector: string) => {
    click: (options?: { timeout?: number }) => Promise<void>;
    fill: (value: string) => Promise<void>;
    focus: () => Promise<void>;
    waitFor: (options?: { state?: string; timeout?: number }) => Promise<void>;
  };
  waitForFunction: <Arg = unknown>(
    pageFunction: (arg: Arg) => unknown,
    arg?: Arg,
    options?: { polling?: number | "raf"; timeout?: number },
  ) => Promise<unknown>;
  waitForLoadState: (
    state: "domcontentloaded" | "load" | "networkidle",
    options?: { timeout?: number },
  ) => Promise<void>;
  waitForTimeout: (timeout: number) => Promise<void>;
}

interface BrowserContextLike {
  close: () => Promise<void>;
  newCDPSession: (page: PageLike) => Promise<CdpSessionLike>;
  newPage: () => Promise<PageLike>;
}

interface BrowserLike {
  close: () => Promise<void>;
  newContext: (options: {
    colorScheme?: "dark" | "light";
    deviceScaleFactor: number;
    hasTouch: boolean;
    isMobile: boolean;
    viewport: { height: number; width: number };
  }) => Promise<BrowserContextLike>;
}

interface PlaywrightModule {
  chromium: {
    launch: (options: {
      executablePath?: string;
      headless: boolean;
    }) => Promise<BrowserLike>;
  };
}

const BENCH_QUERIES: readonly BenchQuery[] = [
  // Common (with diacritics & everyday words)
  { query: "ďakujem", category: "common", expectedLemma: "ďakujem" },
  { query: "žena", category: "common", expectedLemma: "žena" },
  { query: "dobrý", category: "common", expectedLemma: "dobrý" },
  { query: "čakať", category: "common", expectedLemma: "čakať" },
  { query: "ahoj", category: "common", expectedLemma: "ahoj" },
  // No diacritics (exact parity with accented counterparts + extra)
  { query: "dakujem", category: "no-diacritics", expectedLemma: "ďakujem" },
  { query: "zena", category: "no-diacritics", expectedLemma: "žena" },
  { query: "dobry", category: "no-diacritics", expectedLemma: "dobrý" },
  { query: "cakat", category: "no-diacritics", expectedLemma: "čakať" },
  { query: "kava", category: "no-diacritics", expectedLemma: "káva" },
  // Rare (low-frequency dictionary lemmas, rank ~3000)
  { query: "štipendium", category: "rare", expectedLemma: "štipendium" },
  { query: "vykresliť", category: "rare", expectedLemma: "vykresliť" },
  { query: "tvorivosť", category: "rare", expectedLemma: "tvorivosť" },
  { query: "lekárnik", category: "rare", expectedLemma: "lekárnik" },
  { query: "drôt", category: "rare", expectedLemma: "drôt" },
  // Inflected forms (nouns, verbs, pronouns)
  { query: "ženy", category: "inflected", expectedLemma: "žena" },
  { query: "robím", category: "inflected", expectedLemma: "robiť" },
  { query: "knihu", category: "inflected", expectedLemma: "kniha" },
  { query: "tohto", category: "inflected", expectedLemma: "tento" },
  { query: "mojej", category: "inflected", expectedLemma: "môj" },
];

const DIACRITIC_PAIRS: ReadonlyArray<[string, string]> = [
  ["dakujem", "ďakujem"],
  ["zena", "žena"],
  ["dobry", "dobrý"],
  ["cakat", "čakať"],
];

// Mid-range Android + throttled 4G profile (Lighthouse mobile 4G).
const PROFILE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  cpuThrottlingRate: 4,
  latencyMs: 150,
  downloadThroughputBytesPerSec: Math.round((1.6 * 1024 * 1024) / 8),
  uploadThroughputBytesPerSec: Math.round((750 * 1024) / 8),
};

const require = createRequire(import.meta.url);

function loadPlaywright(): PlaywrightModule {
  const userProfile = process.env.USERPROFILE || process.env.HOME || "";
  const candidates = [
    path.join(userProfile, ".agents", "scripts", "node_modules", "playwright"),
    "C:/Users/Stream/.agents/scripts/node_modules/playwright",
  ];
  for (const candidate of candidates) {
    try {
      return require(candidate) as PlaywrightModule;
    } catch {
      // Try next candidate.
    }
  }
  throw new Error(
    "Could not locate Playwright in ~/.agents/scripts/node_modules/playwright.",
  );
}

function findChromiumExecutable(): string | undefined {
  const userProfile = process.env.USERPROFILE || "";
  const msRoot = path.join(userProfile, "AppData", "Local", "ms-playwright");
  if (!fs.existsSync(msRoot)) {
    return undefined;
  }
  const directories = fs
    .readdirSync(msRoot)
    .filter((entry) => entry.startsWith("chromium-"))
    .sort()
    .reverse();
  for (const directory of directories) {
    for (const subPath of ["chrome-win64/chrome.exe", "chrome-win/chrome.exe"]) {
      const executable = path.join(msRoot, directory, subPath);
      if (fs.existsSync(executable)) {
        return executable;
      }
    }
  }
  return undefined;
}

function percentile(values: readonly number[], ratio: number): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((first, second) => first - second);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil(sorted.length * ratio) - 1),
  );
  return Number(sorted[index]!.toFixed(1));
}

function roundNumber(value: number): number {
  return Number(value.toFixed(1));
}

interface InPageProbeState {
  done: boolean;
  expectedResultMs: number | null;
  firstResultMs: number | null;
  firstResultTitle: string | null;
  matchedExpected: boolean;
  startMs: number | null;
}

async function installSearchProbe(
  page: PageLike,
  surface: SurfaceKind,
  expectedLemma: string,
): Promise<void> {
  await page.evaluate(
    ({ surfaceKind, targetLemma }) => {
      const targetWindow = window as unknown as {
        __searchProbe?: InPageProbeState;
        __searchProbeCleanup?: () => void;
      };
      targetWindow.__searchProbeCleanup?.();

      const state: InPageProbeState = {
        startMs: null,
        firstResultMs: null,
        expectedResultMs: null,
        firstResultTitle: null,
        matchedExpected: false,
        done: false,
      };
      targetWindow.__searchProbe = state;

      const inputSelector =
        surfaceKind === "header" ? "#header-search" : "#search-page-input";
      const input = document.querySelector<HTMLInputElement>(inputSelector);
      const lowerExpected = targetLemma.toLocaleLowerCase("sk");

      const inspectDom = (): void => {
        if (state.startMs === null) {
          return;
        }
        const now = performance.now();

        if (surfaceKind === "header") {
          const listbox = document.getElementById("header-search-listbox");
          if (!listbox) {
            return;
          }
          const listboxText = listbox.textContent ?? "";
          if (listboxText.includes("You can search")) {
            return;
          }
          const options = [
            ...listbox.querySelectorAll<HTMLAnchorElement>('a[role="option"]'),
          ];
          if (options.length === 0) {
            return;
          }
          const titles = options.map((option) => {
            const head = option.querySelector("span[lang]") ?? option;
            return (head.textContent ?? "").trim();
          });
          if (state.firstResultMs === null && titles[0]) {
            state.firstResultMs = now - state.startMs;
            state.firstResultTitle = titles[0];
          }
          const foundExpected = titles.some(
            (title) => title.toLocaleLowerCase("sk") === lowerExpected,
          );
          if (foundExpected) {
            if (state.expectedResultMs === null) {
              state.expectedResultMs = now - state.startMs;
            }
            state.matchedExpected = true;
            state.done = true;
          }
          return;
        }

        // Search results page (/search)
        const main = document.getElementById("main-content");
        if (!main) {
          return;
        }
        const hasResultsSection = Boolean(
          main.querySelector(
            "#best-match-label, #other-words-label, #topics-label, #examples-label",
          ),
        );
        if (!hasResultsSection) {
          return;
        }

        const candidateNodes = [
          ...main.querySelectorAll<HTMLElement>(
            "article h2, #other-words-label + ul li a, #topics-label + ul li p:first-child, #examples-label + ul li a",
          ),
        ];
        if (candidateNodes.length === 0) {
          return;
        }

        const titles = candidateNodes
          .map((node) => (node.textContent ?? "").trim())
          .filter(Boolean);
        if (titles.length === 0) {
          return;
        }

        if (state.firstResultMs === null) {
          state.firstResultMs = now - state.startMs;
          state.firstResultTitle = titles[0] ?? null;
        }

        const foundExpected = titles.some(
          (title) => title.toLocaleLowerCase("sk") === lowerExpected,
        );
        if (foundExpected) {
          if (state.expectedResultMs === null) {
            state.expectedResultMs = now - state.startMs;
          }
          state.matchedExpected = true;
          state.done = true;
        }
      };

      const onInput = (): void => {
        if (state.startMs === null) {
          state.startMs = performance.now();
        }
        inspectDom();
      };

      input?.addEventListener("input", onInput, { capture: true });
      const observer = new MutationObserver(() => {
        inspectDom();
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });

      targetWindow.__searchProbeCleanup = () => {
        input?.removeEventListener("input", onInput, { capture: true });
        observer.disconnect();
      };
    },
    { surfaceKind: surface, targetLemma: expectedLemma },
  );
}

async function readSearchProbe(page: PageLike): Promise<InPageProbeState> {
  return page.evaluate(() => {
    const targetWindow = window as unknown as {
      __searchProbe?: InPageProbeState;
      __searchProbeCleanup?: () => void;
    };
    const state = targetWindow.__searchProbe ?? {
      startMs: null,
      firstResultMs: null,
      expectedResultMs: null,
      firstResultTitle: null,
      matchedExpected: false,
      done: false,
    };
    targetWindow.__searchProbeCleanup?.();
    return state;
  });
}

async function setupThrottledContext(browser: BrowserLike): Promise<{
  cdp: CdpSessionLike;
  context: BrowserContextLike;
  getBytes: () => number;
  getRequests: () => number;
  page: PageLike;
  resetCounters: () => void;
}> {
  const context = await browser.newContext({
    viewport: PROFILE.viewport,
    deviceScaleFactor: PROFILE.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    colorScheme: "light",
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: PROFILE.latencyMs,
    downloadThroughput: PROFILE.downloadThroughputBytesPerSec,
    uploadThroughput: PROFILE.uploadThroughputBytesPerSec,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", {
    rate: PROFILE.cpuThrottlingRate,
  });

  let transferBytes = 0;
  let requestCount = 0;

  cdp.on("Network.loadingFinished", (payload) => {
    const encoded = Number(payload.encodedDataLength ?? 0);
    if (Number.isFinite(encoded) && encoded > 0) {
      transferBytes += encoded;
    }
    requestCount += 1;
  });

  return {
    context,
    page,
    cdp,
    getBytes: () => transferBytes,
    getRequests: () => requestCount,
    resetCounters: () => {
      transferBytes = 0;
      requestCount = 0;
    },
  };
}

async function waitForPageHydration(
  page: PageLike,
  surface: SurfaceKind,
  timeoutMs: number,
): Promise<void> {
  const inputSelector = surface === "header" ? "#header-search" : "#search-page-input";
  await page.locator(inputSelector).waitFor({ state: "visible", timeout: timeoutMs });

  if (surface === "header") {
    // HeaderSearch uses client:idle; wait until Astro island hydration completes.
    await page.waitForFunction(
      () => {
        const islands = [...document.querySelectorAll("astro-island")];
        const searchIsland = islands.find((island) =>
          island.querySelector("#header-search"),
        );
        return !searchIsland || !searchIsland.hasAttribute("ssr");
      },
      undefined,
      { polling: 25, timeout: timeoutMs },
    );
  } else {
    // SearchResultsPage renders SearchIdle once mounted=true (no SearchSkeleton).
    await page.waitForFunction(
      () =>
        !document
          .querySelector('[role="status"]')
          ?.textContent?.includes("Loading search"),
      undefined,
      { polling: 25, timeout: timeoutMs },
    );
  }
}

async function measureSingleQuery(options: {
  baseUrl: string;
  browser: BrowserLike;
  entry: BenchQuery;
  mode: BenchMode;
  sharedSession?: Awaited<ReturnType<typeof setupThrottledContext>>;
  surface: SurfaceKind;
  timeoutMs: number;
}): Promise<QueryMeasurement> {
  const { baseUrl, browser, entry, mode, sharedSession, surface, timeoutMs } = options;
  const session = sharedSession ?? (await setupThrottledContext(browser));
  const { page } = session;
  const pageUrl = surface === "header" ? `${baseUrl}/` : `${baseUrl}/search`;
  const inputSelector = surface === "header" ? "#header-search" : "#search-page-input";

  let pageLoadBytes = 0;

  try {
    if (mode === "cold") {
      session.resetCounters();
      await page.goto(pageUrl, { waitUntil: "load", timeout: timeoutMs });
      await waitForPageHydration(page, surface, timeoutMs);
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      pageLoadBytes = session.getBytes();
    } else {
      // Clear previous query cleanly before measuring the warm query.
      await page.locator(inputSelector).fill("");
      await page.waitForTimeout(350);
    }

    session.resetCounters();
    await installSearchProbe(page, surface, entry.expectedLemma);

    // Focus and immediately type with zero artificial hover/focus delay.
    await page.locator(inputSelector).focus();
    await page.keyboard.type(entry.query, { delay: 0 });

    // Wait until the expected lemma appears OR search settles with non-empty results.
    await page
      .waitForFunction(
        (surfaceKind) => {
          const targetWindow = window as unknown as { __searchProbe?: InPageProbeState };
          const state = targetWindow.__searchProbe;
          if (!state || state.startMs === null) {
            return false;
          }
          if (state.done) {
            return true;
          }
          if (surfaceKind === "header") {
            const listbox = document.getElementById("header-search-listbox");
            const busy = listbox?.getAttribute("aria-busy") === "true";
            return !busy && state.firstResultMs !== null;
          }
          const busy =
            document.querySelector('[aria-live="polite"]')?.getAttribute("aria-busy") ===
            "true";
          const loadingWords = document
            .querySelector('[role="status"]')
            ?.textContent?.includes("Loading results");
          return !busy && !loadingWords && state.firstResultMs !== null;
        },
        surface,
        { polling: 20, timeout: timeoutMs },
      )
      .catch(() => {
        // Record partial probe state on timeout.
      });

    // Brief settle to capture any remaining in-flight search chunks in byte count.
    await page.waitForTimeout(250);

    const probe = await readSearchProbe(page);
    return {
      query: entry.query,
      category: entry.category,
      expectedLemma: entry.expectedLemma,
      surface,
      mode,
      firstResultMs:
        probe.firstResultMs !== null ? roundNumber(probe.firstResultMs) : null,
      expectedResultMs:
        probe.expectedResultMs !== null ? roundNumber(probe.expectedResultMs) : null,
      matchedExpected: probe.matchedExpected,
      firstResultTitle: probe.firstResultTitle,
      searchBytes: session.getBytes(),
      searchRequests: session.getRequests(),
      pageLoadBytes,
    };
  } catch (error: unknown) {
    return {
      query: entry.query,
      category: entry.category,
      expectedLemma: entry.expectedLemma,
      surface,
      mode,
      firstResultMs: null,
      expectedResultMs: null,
      matchedExpected: false,
      firstResultTitle: null,
      searchBytes: session.getBytes(),
      searchRequests: session.getRequests(),
      pageLoadBytes,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    if (!sharedSession) {
      await session.context.close();
    }
  }
}

function summarizeSuite(
  surface: SurfaceKind,
  mode: BenchMode,
  measurements: readonly QueryMeasurement[],
): SuiteSummary {
  const categories: QueryCategory[] = ["common", "no-diacritics", "rare", "inflected"];
  const byCategory = {} as Record<QueryCategory, CategorySummary>;

  for (const category of categories) {
    const rows = measurements.filter((item) => item.category === category);
    const firstTimes = rows
      .map((item) => item.firstResultMs)
      .filter((value): value is number => value !== null);
    const expectedTimes = rows
      .map((item) => item.expectedResultMs)
      .filter((value): value is number => value !== null);
    const avgSearchBytes =
      rows.length > 0
        ? Math.round(
            rows.reduce((accumulator, item) => accumulator + item.searchBytes, 0) /
              rows.length,
          )
        : 0;

    byCategory[category] = {
      count: rows.length,
      matchedCount: rows.filter((item) => item.matchedExpected).length,
      p50FirstMs: percentile(firstTimes, 0.5),
      p95FirstMs: percentile(firstTimes, 0.95),
      maxFirstMs: firstTimes.length > 0 ? Math.max(...firstTimes) : null,
      maxExpectedMs: expectedTimes.length > 0 ? Math.max(...expectedTimes) : null,
      avgSearchBytes,
    };
  }

  const allFirstTimes = measurements
    .map((item) => item.firstResultMs)
    .filter((value): value is number => value !== null);

  const byQuery = new Map(measurements.map((item) => [item.query, item]));
  const diacriticParityPassed = DIACRITIC_PAIRS.every(([plain, accented]) => {
    const plainResult = byQuery.get(plain);
    const accentedResult = byQuery.get(accented);
    return Boolean(plainResult?.matchedExpected && accentedResult?.matchedExpected);
  });

  const avgSearchBytes =
    measurements.length > 0
      ? Math.round(
          measurements.reduce((accumulator, item) => accumulator + item.searchBytes, 0) /
            measurements.length,
        )
      : 0;
  const avgPageLoadBytes =
    measurements.length > 0
      ? Math.round(
          measurements.reduce(
            (accumulator, item) => accumulator + item.pageLoadBytes,
            0,
          ) / measurements.length,
        )
      : 0;

  return {
    surface,
    mode,
    totalQueries: measurements.length,
    matchedCount: measurements.filter((item) => item.matchedExpected).length,
    p50FirstMs: percentile(allFirstTimes, 0.5),
    p95FirstMs: percentile(allFirstTimes, 0.95),
    maxFirstMs: allFirstTimes.length > 0 ? Math.max(...allFirstTimes) : null,
    avgSearchBytes,
    avgPageLoadBytes,
    diacriticParityPassed,
    byCategory,
  };
}

function formatMs(value: number | null): string {
  return value === null ? "TIMEOUT" : `${value.toFixed(0)} ms`;
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function printSummary(summaries: readonly SuiteSummary[]): void {
  for (const summary of summaries) {
    console.log(
      `\n=== ${summary.surface.toUpperCase()} (${summary.mode.toUpperCase()}) ===`,
    );
    console.log(
      `Overall: p50=${formatMs(summary.p50FirstMs)}  p95=${formatMs(summary.p95FirstMs)}  max=${formatMs(summary.maxFirstMs)}  matched=${summary.matchedCount}/${summary.totalQueries}  diacriticParity=${summary.diacriticParityPassed ? "PASS" : "FAIL"}  avgSearchBytes=${formatKb(summary.avgSearchBytes)}  avgPageLoadBytes=${formatKb(summary.avgPageLoadBytes)}`,
    );
    for (const category of ["common", "no-diacritics", "rare", "inflected"] as const) {
      const cat = summary.byCategory[category];
      console.log(
        `  ${category.padEnd(14)} p50=${formatMs(cat.p50FirstMs).padStart(8)}  p95=${formatMs(cat.p95FirstMs).padStart(8)}  max=${formatMs(cat.maxFirstMs).padStart(8)}  matched=${cat.matchedCount}/${cat.count}  avgBytes=${formatKb(cat.avgSearchBytes)}`,
      );
    }
  }
}

const COMPRESSIBLE_EXTENSIONS = new Set([
  ".css",
  ".html",
  ".js",
  ".json",
  ".mjs",
  ".svg",
  ".txt",
  ".xml",
]);

function contentTypeForPath(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();
  switch (extension) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
    case ".mjs":
      return "application/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".woff2":
      return "font/woff2";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".xml":
      return "application/xml; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

function cacheControlForUrl(urlPath: string): string {
  if (
    urlPath.startsWith("/_astro/") ||
    urlPath.startsWith("/pagefind/fragment/") ||
    urlPath.startsWith("/pagefind/index/") ||
    urlPath.endsWith(".pf_meta")
  ) {
    return "public, max-age=31536000, immutable";
  }
  if (urlPath.startsWith("/pagefind/")) {
    return "public, max-age=3600, stale-while-revalidate=86400";
  }
  return "public, max-age=0, must-revalidate";
}

async function startStaticPreviewServer(
  rootDir: string,
): Promise<{ close: () => Promise<void>; url: string }> {
  const resolvedRoot = path.resolve(rootDir);
  const compressedCache = new Map<string, Buffer>();

  const server = http.createServer((request, response) => {
    const rawUrl = request.url ?? "/";
    const urlPath = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    if (urlPath.includes("..")) {
      response.statusCode = 400;
      response.end("Bad request");
      return;
    }

    let filePath = path.join(resolvedRoot, urlPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    } else if (!fs.existsSync(filePath) && !path.extname(filePath)) {
      const indexCandidate = path.join(filePath, "index.html");
      if (fs.existsSync(indexCandidate)) {
        filePath = indexCandidate;
      }
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      response.statusCode = 404;
      response.end("Not found");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const acceptEncoding = String(request.headers["accept-encoding"] ?? "");
    const raw = fs.readFileSync(filePath);

    response.setHeader("Content-Type", contentTypeForPath(filePath));
    response.setHeader("Cache-Control", cacheControlForUrl(urlPath));

    if (COMPRESSIBLE_EXTENSIONS.has(extension) && raw.byteLength >= 512) {
      if (acceptEncoding.includes("br")) {
        const cacheKey = `br:${filePath}`;
        let encoded = compressedCache.get(cacheKey);
        if (!encoded) {
          encoded = zlib.brotliCompressSync(raw, {
            params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
          });
          compressedCache.set(cacheKey, encoded);
        }
        response.setHeader("Content-Encoding", "br");
        response.setHeader("Content-Length", String(encoded.byteLength));
        response.end(encoded);
        return;
      }
      if (acceptEncoding.includes("gzip")) {
        const cacheKey = `gz:${filePath}`;
        let encoded = compressedCache.get(cacheKey);
        if (!encoded) {
          encoded = zlib.gzipSync(raw, { level: 6 });
          compressedCache.set(cacheKey, encoded);
        }
        response.setHeader("Content-Encoding", "gzip");
        response.setHeader("Content-Length", String(encoded.byteLength));
        response.end(encoded);
        return;
      }
    }

    response.setHeader("Content-Length", String(raw.byteLength));
    response.end(raw);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      }),
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let baseUrl = "";
  let serveDir = "dist/client";
  let surfaceArg: "header" | "page" | "both" = "both";
  let modeArg: "cold" | "warm" | "both" = "both";
  let outFile = "";
  let timeoutMs = 15000;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]!;
    if (arg === "--url" && args[index + 1]) {
      baseUrl = args[++index]!.replace(/\/$/, "");
    } else if (arg === "--serve" && args[index + 1]) {
      serveDir = args[++index]!;
    } else if (arg === "--surface" && args[index + 1]) {
      const value = args[++index]!;
      if (value === "header" || value === "page" || value === "both") {
        surfaceArg = value;
      }
    } else if (arg === "--mode" && args[index + 1]) {
      const value = args[++index]!;
      if (value === "cold" || value === "warm" || value === "both") {
        modeArg = value;
      }
    } else if (arg === "--out" && args[index + 1]) {
      outFile = args[++index]!;
    } else if (arg === "--timeout" && args[index + 1]) {
      timeoutMs = Number(args[++index]) || 15000;
    }
  }

  let previewServer: { close: () => Promise<void>; url: string } | null = null;
  if (!baseUrl) {
    previewServer = await startStaticPreviewServer(serveDir);
    baseUrl = previewServer.url;
    console.log(`Serving ${path.resolve(serveDir)} at ${baseUrl}`);
  }

  const surfaces: SurfaceKind[] =
    surfaceArg === "both" ? ["header", "page"] : [surfaceArg];
  const modes: BenchMode[] = modeArg === "both" ? ["cold", "warm"] : [modeArg];

  const playwright = loadPlaywright();
  const executablePath = findChromiumExecutable();
  const browser = await playwright.chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  const allResults: QueryMeasurement[] = [];
  const summaries: SuiteSummary[] = [];

  try {
    for (const surface of surfaces) {
      for (const mode of modes) {
        const suiteResults: QueryMeasurement[] = [];

        if (mode === "cold") {
          for (const entry of BENCH_QUERIES) {
            const result = await measureSingleQuery({
              baseUrl,
              browser,
              entry,
              mode: "cold",
              surface,
              timeoutMs,
            });
            suiteResults.push(result);
            console.log(
              `[${surface}/cold] ${entry.query.padEnd(12)} first=${formatMs(result.firstResultMs).padStart(8)} expected=${formatMs(result.expectedResultMs).padStart(8)} ok=${result.matchedExpected ? "Y" : "N"} bytes=${formatKb(result.searchBytes)} top=${result.firstResultTitle ?? "-"}`,
            );
          }
        } else {
          // Warm: load once, run one priming search so index is warm, then measure all 20.
          const session = await setupThrottledContext(browser);
          try {
            const pageUrl = surface === "header" ? `${baseUrl}/` : `${baseUrl}/search`;
            await session.page.goto(pageUrl, { waitUntil: "load", timeout: timeoutMs });
            await waitForPageHydration(session.page, surface, timeoutMs);
            await session.page
              .waitForLoadState("networkidle", { timeout: 5000 })
              .catch(() => {});

            // Warm-up query so search indexes are loaded and cached.
            await measureSingleQuery({
              baseUrl,
              browser,
              entry: { query: "pes", category: "common", expectedLemma: "pes" },
              mode: "warm",
              sharedSession: session,
              surface,
              timeoutMs,
            });
            await session.page
              .waitForLoadState("networkidle", { timeout: 5000 })
              .catch(() => {});

            for (const entry of BENCH_QUERIES) {
              const result = await measureSingleQuery({
                baseUrl,
                browser,
                entry,
                mode: "warm",
                sharedSession: session,
                surface,
                timeoutMs,
              });
              suiteResults.push(result);
              console.log(
                `[${surface}/warm] ${entry.query.padEnd(12)} first=${formatMs(result.firstResultMs).padStart(8)} expected=${formatMs(result.expectedResultMs).padStart(8)} ok=${result.matchedExpected ? "Y" : "N"} bytes=${formatKb(result.searchBytes)} top=${result.firstResultTitle ?? "-"}`,
              );
            }
          } finally {
            await session.context.close();
          }
        }

        allResults.push(...suiteResults);
        summaries.push(summarizeSuite(surface, mode, suiteResults));
      }
    }

    printSummary(summaries);

    if (outFile) {
      const report: BenchReport = {
        timestamp: new Date().toISOString(),
        baseUrl,
        profile: {
          viewport: `${PROFILE.viewport.width}x${PROFILE.viewport.height}`,
          deviceScaleFactor: PROFILE.deviceScaleFactor,
          cpuThrottlingRate: PROFILE.cpuThrottlingRate,
          latencyMs: PROFILE.latencyMs,
          downloadThroughputBytesPerSec: PROFILE.downloadThroughputBytesPerSec,
          uploadThroughputBytesPerSec: PROFILE.uploadThroughputBytesPerSec,
        },
        summaries,
        results: allResults,
      };
      fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
      fs.writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");
      console.log(`\nWrote benchmark report → ${outFile}`);
    }
  } finally {
    await browser.close();
    await previewServer?.close();
  }
}

await main();
