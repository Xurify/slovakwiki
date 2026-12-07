// @ts-nocheck: Playwright is preinstalled on agent machines, not a dependency of this repo,
// and most of this runs inside the page.
//
// Sweeps pages at desktop and phone width, light and dark, optionally as a learner with saved
// progress, and prints what an agent cannot see by itself:
//   console and page errors, failed same-origin requests, layout shift (CLS),
//   sideways overflow at phone width (#148, ad43d149), text contrast under 4.5:1 or 3:1 (#126
//   "estimated, not measured"), buttons and links with no name, tap targets under 24px, focus
//   left on a hidden element (#149), a lesson still hidden by the resume boot.
//
//   node scripts/agent/page-check.cjs --base http://localhost:4321            # pages this branch reaches
//   node scripts/agent/page-check.cjs --routes /,/lessons --state returning   # given pages, saved progress
//   node scripts/agent/page-check.cjs --base https://slovakwiki-git-<branch>-xurifys-projects.vercel.app
//   node scripts/agent/page-check.cjs --save before.json                      # on master: record
//   node scripts/agent/page-check.cjs --against before.json                   # on the branch: only new issues
//   --widths 1280,390  --themes light,dark  --shots <dir> (JPEGs)  --max 20 (pages)
//   --smoke  click primary interactive controls on each route (play/segments, practice options, search)
//   --ignore <regex>  drop issues whose text matches, e.g. --ignore audio/ in a worktree with no
//                     PUBLIC_AUDIO_BASE_URL (dev then 404s every clip that only lives on R2)
//
// Exits 1 when it finds issues (new ones with --against).
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");

function loadPlaywright() {
  const tries = [
    "playwright",
    path.join(os.homedir(), ".agents/scripts/node_modules/playwright"),
    ...(process.env.NODE_PATH || "")
      .split(path.delimiter)
      .filter(Boolean)
      .map((dir) => path.join(dir, "playwright")),
  ];
  for (const id of tries) {
    try {
      return require(id);
    } catch {
      // try the next location
    }
  }
  throw new Error(
    "Playwright not found. It is preinstalled under ~/.agents/scripts/node_modules; do not add it to this repo.",
  );
}

const args = {
  base: "http://localhost:4321",
  widths: "1280,390",
  themes: "light,dark",
  state: "fresh",
  max: "20",
};
for (let i = 2; i < process.argv.length; i++) {
  const key = process.argv[i].replace(/^--/, "");
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith("--")) args[key] = true;
  else args[key] = process.argv[++i];
}
args.base = args.base.replace(/\/$/, "");

// Previews sit behind Vercel login. The project's "Protection Bypass for Automation" secret
// sets a cookie that lets a browser in; it is read from the Vercel API with the local CLI login
// and never printed. VERCEL_AUTOMATION_BYPASS_SECRET skips the lookup.
function vercelBypassSecret() {
  if (!/\.vercel\.app$/.test(new URL(args.base).hostname)) return null;
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET)
    return process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  try {
    const json = execFileSync(
      "bun",
      [
        "x",
        "vercel@latest",
        "api",
        "/v9/projects/slovakwiki",
        "--scope",
        "xurifys-projects",
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 90_000 },
    );
    const entry = Object.entries(JSON.parse(json).protectionBypass || {}).find(
      ([, value]) => value.scope === "automation-bypass",
    );
    if (entry) return entry[0];
  } catch {
    // fall through to the error below
  }
  throw new Error(
    "Could not read the Vercel bypass secret. Run `bunx vercel@latest login`, or set VERCEL_AUTOMATION_BYPASS_SECRET.",
  );
}

// Git Bash rewrites an argument that starts with "/" into its install folder
// ("/" becomes "C:/Program Files/Git/"), so undo that, and accept "lessons" for "/lessons".
function msysRoot() {
  try {
    return execFileSync("cygpath", ["-m", "/"], { encoding: "utf8" })
      .trim()
      .replace(/[/]$/, "");
  } catch {
    return null;
  }
}

function normalizeRoute(raw, root) {
  let route = raw.trim().split(String.fromCharCode(92)).join("/");
  if (/^[a-z]:[/]/i.test(route)) {
    if (!root || !route.toLowerCase().startsWith(root.toLowerCase())) {
      throw new Error(
        `route "${raw}" looks like a file path; pass routes without the leading slash`,
      );
    }
    route = route.slice(root.length);
  }
  if (route === "home") route = "";
  return route.startsWith("/") ? route : `/${route}`;
}

function routes() {
  if (args.routes) {
    const parts = String(args.routes).split(",");
    const root = parts.some((r) => /^[a-z]:/i.test(r.trim())) ? msysRoot() : null;
    return parts.map((r) => normalizeRoute(r, root));
  }
  const out = execFileSync(
    "bun",
    ["scripts/agent/affected-pages.ts", "--base", args.base, "--urls"],
    { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const found = out.split(/\r?\n/).filter(Boolean);
  if (!found.length) {
    console.log(
      "page-check: this branch reaches no page; pass --routes to sweep some anyway",
    );
    process.exit(0);
  }
  return found;
}

function demoStorage(state) {
  if (state === "fresh") return {};
  return JSON.parse(
    execFileSync("bun", ["scripts/agent/demo-state.ts", state], {
      cwd: ROOT,
      encoding: "utf8",
    }),
  );
}

// Runs in the page. Returns [{kind, detail}].
function inspect({ phone }) {
  const issues = [];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  function rgba(color) {
    // Tailwind v4 colours come back as oklch(); a canvas fill normalises any CSS colour to sRGB.
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "rgba(0,0,0,0)";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  }
  function over(top, bottom) {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  }
  function luminance([r, g, b]) {
    const lin = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function label(el) {
    const id = el.id ? `#${el.id}` : "";
    const cls =
      typeof el.className === "string"
        ? el.className
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((c) => `.${c}`)
            .join("")
        : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`;
  }
  function visible(el) {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      Number(style.opacity) > 0 &&
      !el.closest("[aria-hidden='true'],[inert],[hidden]")
    );
  }
  function background(el) {
    const layers = [];
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== "none") return null;
      const color = rgba(style.backgroundColor);
      if (color[3] > 0) layers.push(color);
      if (color[3] >= 1) break;
    }
    let result = rgba(getComputedStyle(document.documentElement).backgroundColor);
    if (result[3] < 1) result = [255, 255, 255, 1];
    for (const layer of layers.reverse()) result = over(layer, result);
    return result;
  }

  // Contrast: elements that hold their own text.
  const seen = new Set();
  for (const el of document.body.querySelectorAll("*")) {
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join("")
      .trim();
    if (!own || !visible(el) || el.closest("button:disabled,[aria-disabled='true']"))
      continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 && rect.height <= 1) continue;
    const style = getComputedStyle(el);
    const bg = background(el);
    if (!bg) continue;
    const fg = over(rgba(style.color), bg);
    const l1 = luminance(fg);
    const l2 = luminance(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    if (ratio + 0.01 < need) {
      const key = `${label(el)}|${style.color}`;
      if (seen.has(key)) continue;
      seen.add(key);
      issues.push({
        kind: "contrast",
        detail: `${label(el)} "${own.slice(0, 30)}" ${ratio.toFixed(2)}:1, needs ${need}:1`,
      });
    }
  }

  // Names on controls.
  for (const el of document.querySelectorAll("a[href],button,[role='button']")) {
    if (!visible(el)) continue;
    const named =
      el.textContent.trim() ||
      el.getAttribute("aria-label") ||
      el.getAttribute("aria-labelledby") ||
      el.getAttribute("title") ||
      el.querySelector("img[alt]:not([alt='']),svg title,[aria-label]");
    if (!named) issues.push({ kind: "no-name", detail: label(el) });
  }

  if (phone) {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) {
      const wide = [...document.body.querySelectorAll("*")]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.right <= width + 1 || !visible(el)) return false;
          for (let p = el.parentElement; p; p = p.parentElement) {
            const ox = getComputedStyle(p).overflowX;
            if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip")
              return false;
          }
          return true;
        })
        .filter((el, _, all) => !all.some((other) => other !== el && other.contains(el)));
      issues.push({
        kind: "overflow",
        detail: `page is ${document.documentElement.scrollWidth}px wide in ${width}px: ${wide
          .slice(0, 4)
          .map(
            (el) =>
              `${label(el)} (right ${Math.round(el.getBoundingClientRect().right)})`,
          )
          .join(", ")}`,
      });
    }
    const targets = [
      ...document.querySelectorAll("a[href],button,[role='button'],input,select"),
    ].filter(visible);
    const rects = targets.map((el) => el.getBoundingClientRect());
    // WCAG 2.5.8 spacing exception: a 24px circle on the target's centre touches no other target.
    const spaced = (i) => {
      const r = rects[i];
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      return rects.every((o, j) => {
        if (
          j === i ||
          targets[j].contains(targets[i]) ||
          targets[i].contains(targets[j])
        ) {
          return true;
        }
        const dx = Math.max(o.left - cx, 0, cx - o.right);
        const dy = Math.max(o.top - cy, 0, cy - o.bottom);
        return dx * dx + dy * dy >= 12 * 12;
      });
    };
    for (const [i, el] of targets.entries()) {
      const style = getComputedStyle(el);
      // WCAG 2.5.8 exempts links inside a sentence.
      if (el.tagName === "A" && style.display === "inline") continue;
      const rect = rects[i];
      if ((rect.width < 24 || rect.height < 24) && !spaced(i)) {
        issues.push({
          kind: "tap-target",
          detail: `${label(el)} ${Math.round(rect.width)}x${Math.round(rect.height)}`,
        });
      }
    }
  }

  const active = document.activeElement;
  if (active && active !== document.body && !visible(active)) {
    issues.push({ kind: "focus", detail: `focus is on hidden ${label(active)}` });
  }
  return issues;
}

async function runSmoke(page, route, add) {
  const safeClick = async (locator, description) => {
    const count = await locator.count();
    if (count === 0) return false;
    const target = locator.first();
    if (!(await target.isVisible().catch(() => false))) return false;
    if (!(await target.isEnabled().catch(() => false))) return false;
    try {
      await target.click({ timeout: 5_000 });
      await page.waitForTimeout(250);
      return true;
    } catch (error) {
      add(
        "smoke",
        `${description} click failed: ${String(error.message || error).split("\n")[0]}`,
      );
      return false;
    }
  };

  if (/^\/(?:episodes|lessons)\//.test(route)) {
    await safeClick(
      page.locator("main button:has-text('Play'), main button:has-text('Listen')"),
      "scene play button",
    );
    const segments = page.locator(
      "main button[aria-label*='segment' i], main button[aria-label*='chapter' i], main button[aria-label*='part' i]",
    );
    if ((await segments.count()) >= 2) {
      await safeClick(segments.nth(1), "second scene segment");
    }
  }

  if (/^\/practice\//.test(route)) {
    const clickedOption = await safeClick(
      page.locator("main [role='radiogroup'] button, main button[aria-pressed]"),
      "practice option",
    );
    if (clickedOption) {
      await safeClick(
        page.locator("main button:has-text('Check'), main button:has-text('Continue')"),
        "practice check/continue",
      );
    }
  }

  const searchInput = page.locator("input[type='search']").first();
  if (await searchInput.isVisible().catch(() => false)) {
    try {
      await searchInput.fill("kava", { timeout: 5_000 });
      await page.waitForTimeout(300);
      await searchInput.fill("", { timeout: 5_000 });
    } catch (error) {
      add(
        "smoke",
        `search input interaction failed: ${String(error.message || error).split("\n")[0]}`,
      );
    }
  }
}

(async () => {
  const { chromium } = loadPlaywright();
  const list = routes().slice(0, Number(args.max));
  const storage = demoStorage(args.state);
  const widths = String(args.widths).split(",").map(Number);
  const themes = String(args.themes).split(",");
  if (args.shots) fs.mkdirSync(args.shots, { recursive: true });

  const bypass = vercelBypassSecret();
  const browser = await chromium.launch();
  const issues = [];
  const ignore =
    typeof args.ignore === "string"
      ? new RegExp(
          /^[a-z]:/i.test(args.ignore)
            ? normalizeRoute(args.ignore, msysRoot())
            : args.ignore,
        )
      : null;
  for (const route of list) {
    for (const width of widths) {
      for (const theme of themes) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          colorScheme: theme,
          deviceScaleFactor: 1,
        });
        await context.addInitScript(
          ({ storage, theme }) => {
            try {
              for (const [key, value] of Object.entries(storage))
                localStorage.setItem(key, value);
              localStorage.setItem("slovak.wiki.theme-preference", theme);
            } catch {
              // storage blocked: the page still renders fresh
            }
            window.__cls = 0;
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (!entry.hadRecentInput) window.__cls += entry.value;
              }
            }).observe({ type: "layout-shift", buffered: true });
          },
          { storage, theme },
        );
        if (bypass) {
          await context.request.get(
            `${args.base}/?x-vercel-protection-bypass=${encodeURIComponent(bypass)}&x-vercel-set-bypass-cookie=true`,
            { maxRedirects: 0 },
          );
        }
        const page = await context.newPage();
        const where = `${route} ${width} ${theme}`;
        const add = (kind, detail) => {
          if (!ignore || !ignore.test(detail))
            issues.push({ route, width, theme, kind, detail });
        };
        page.on("console", (msg) => {
          if (msg.type() !== "error") return;
          const text = msg.text();
          // Chrome logs every failed load; same-origin ones are already reported as "request".
          if (text.startsWith("Failed to load resource")) {
            const url = msg.location().url || "";
            if (!url.startsWith(args.base))
              add("request", `${text.slice(0, 120)} ${url}`);
            return;
          }
          add("console", text.slice(0, 200));
        });
        page.on("pageerror", (error) =>
          add("page-error", String(error.message).slice(0, 200)),
        );
        page.on("response", (response) => {
          const url = response.url();
          if (url.startsWith(args.base) && response.status() >= 400) {
            add("request", `${response.status()} ${url.slice(args.base.length)}`);
          }
        });

        const response = await page
          .goto(args.base + route, { waitUntil: "load", timeout: 60_000 })
          .catch((error) => {
            add("load", String(error.message).split("\n")[0]);
            return null;
          });
        if (response && response.status() >= 400) add("status", `${response.status()}`);
        if (!page.url().startsWith(args.base))
          add("status", `left the site for ${page.url()}`);
        await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
        const pending = await page
          .waitForFunction(
            () => !document.documentElement.hasAttribute("data-lesson-resume-pending"),
            null,
            { timeout: 5_000 },
          )
          .then(() => false)
          .catch(() => true);
        if (pending)
          add("hidden", "lesson still hidden by the resume boot 5 s after load");

        const cls = await page.evaluate(() => window.__cls);
        if (cls > 0.1) add("cls", `CLS ${cls.toFixed(3)} (over 0.1)`);
        for (const issue of await page.evaluate(inspect, { phone: width < 600 })) {
          add(issue.kind, issue.detail);
        }
        if (args.smoke && width === widths[0] && theme === themes[0]) {
          await runSmoke(page, route, add);
        }
        if (args.shots) {
          const name = `${route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}-${width}-${theme}.jpg`;
          await page.screenshot({
            path: path.join(args.shots, name),
            type: "jpeg",
            quality: 60,
          });
        }
        process.stderr.write(`checked ${where}\n`);
        await context.close();
      }
    }
  }
  await browser.close();

  const key = (issue) =>
    [
      issue.route,
      issue.width,
      issue.theme,
      issue.kind,
      issue.detail.replace(/\d+(\.\d+)?/g, "#"),
    ].join("|");
  if (args.save) fs.writeFileSync(args.save, JSON.stringify(issues, null, 2));
  let shown = issues;
  if (args.against) {
    const before = new Set(JSON.parse(fs.readFileSync(args.against, "utf8")).map(key));
    shown = issues.filter((issue) => !before.has(key(issue)));
  }
  const unique = [...new Map(shown.map((issue) => [key(issue), issue])).values()];
  for (const issue of unique) {
    console.log(
      `${issue.route} ${issue.width} ${issue.theme}  ${issue.kind}: ${issue.detail}`,
    );
  }
  if (
    unique.some((issue) => issue.kind === "request" && issue.detail.includes(" /audio/"))
  ) {
    console.log(
      "hint: clips that 404 in dev usually live on R2 only. Set PUBLIC_AUDIO_BASE_URL in .env (dev streams them), or pass --ignore audio/",
    );
  }
  console.log(
    `page-check: ${unique.length} ${args.against ? "new " : ""}issue(s) on ${list.length} page(s) × ${widths.length} width(s) × ${themes.length} theme(s), state ${args.state}`,
  );
  process.exit(unique.length ? 1 : 0);
})();
