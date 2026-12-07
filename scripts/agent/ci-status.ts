/**
 * Is master green, and if not, since when and why?
 *
 *   bun run ci:status            # master CI, Vercel on master, this branch's PR checks
 *   bun run ci:status --no-fail  # report only; exit 0 even when master is red
 *   bun run ci:status --quiet    # one line (the pre-push hook uses this)
 *
 * Exits 1 when master's newest finished CI run failed. Master was red through
 * #160, #161 and #162 because nobody looked; see AGENTS.md → Tooling.
 */
import { ciState, parseFailedStepLog, runLabel, type CiRun } from "./lib/ci";
import { run } from "./lib/run";

const args = process.argv.slice(2);
const noFail = args.includes("--no-fail");
const quiet = args.includes("--quiet");

async function gh(ghArgs: string[]): Promise<{ code: number; stdout: string }> {
  const result = await run("gh", ghArgs, { timeoutMs: 20_000 });
  if (result.code === 127) {
    console.error("ci:status needs the GitHub CLI (gh), which is not installed.");
    process.exit(noFail ? 0 : 2);
  }
  return result;
}

function json<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

async function masterRuns(): Promise<CiRun[]> {
  const result = await gh([
    "run",
    "list",
    "--branch",
    "master",
    "--workflow",
    "CI",
    "--limit",
    "20",
    "--json",
    "databaseId,status,conclusion,headSha,displayTitle,createdAt,url",
  ]);
  if (result.code !== 0) {
    console.error("gh run list failed; is gh logged in? (gh auth status)");
    process.exit(noFail ? 0 : 2);
  }
  return json<CiRun[]>(result.stdout, []);
}

async function failedSteps(runId: number): Promise<string[]> {
  const log = await gh(["run", "view", String(runId), "--log-failed"]);
  const steps = parseFailedStepLog(log.stdout);
  if (steps.length) {
    return steps.flatMap(({ job, output, step }) => [
      `  failed: ${job} › ${step}`,
      ...output.map((line) => `    ${line}`),
    ]);
  }
  // Logs expire after 90 days; the job list still names the step.
  const view = await gh(["run", "view", String(runId), "--json", "jobs"]);
  const jobs = json<{
    jobs: {
      conclusion: string;
      name: string;
      steps: { conclusion: string; name: string }[];
    }[];
  }>(view.stdout, { jobs: [] }).jobs;
  return jobs
    .filter((job) => job.conclusion === "failure")
    .map(
      (job) =>
        `  failed: ${job.name} › ${job.steps
          .filter((step) => step.conclusion === "failure")
          .map((step) => step.name)
          .join(", ")}`,
    );
}

async function vercel(sha: string): Promise<string> {
  const result = await gh(["api", `repos/{owner}/{repo}/commits/${sha}/status`]);
  const statuses = json<{
    statuses: { context: string; state: string; target_url: string | null }[];
  }>(result.stdout, { statuses: [] }).statuses.filter((status) =>
    /vercel/i.test(status.context),
  );
  if (!statuses.length) return `Vercel (master ${sha.slice(0, 8)}): no deployment status`;
  return statuses
    .map((status) =>
      `Vercel (master ${sha.slice(0, 8)}): ${status.state} ${status.target_url ?? ""}`.trimEnd(),
    )
    .join("\n");
}

async function branchChecks(): Promise<string | null> {
  const branch = (await run("git", ["branch", "--show-current"])).stdout.trim();
  if (!branch || branch === "master") return null;
  const pr = await gh(["pr", "view", "--json", "number,url"]);
  if (pr.code !== 0) return `This branch (${branch}): no PR yet`;
  const { number } = json<{ number: number; url: string }>(pr.stdout, {
    number: 0,
    url: "",
  });
  // gh exits non-zero while checks fail or wait, and still prints them.
  const checks = json<{ bucket: string; link: string; name: string }[]>(
    (await gh(["pr", "checks", "--json", "name,bucket,link"])).stdout,
    [],
  );
  const count = (bucket: string) =>
    checks.filter((check) => check.bucket === bucket).length;
  const failing = checks
    .filter((check) => check.bucket === "fail")
    .map((check) => `    ${check.name}: ${check.link}`);
  return [
    `This branch (#${number}): ${count("pass")} pass, ${count("fail")} fail, ${count("pending")} pending`,
    ...failing,
  ].join("\n");
}

const runs = await masterRuns();
const { latest, pending, streak } = ciState(runs);

if (!latest) {
  console.log("master CI: no finished runs found");
  process.exit(0);
}

const red = streak.length > 0;
const oldest = streak.at(-1);
const headline = red
  ? `master CI: RED since ${oldest ? runLabel(oldest) : "?"} (${streak.length} run${streak.length === 1 ? "" : "s"} in a row), latest ${runLabel(latest)} ${latest.headSha.slice(0, 8)}`
  : `master CI: green at ${runLabel(latest)} ${latest.headSha.slice(0, 8)}`;

if (quiet) {
  console.log(
    red
      ? `${headline}. Run \`bun run ci:status\` for the failing step; say in your PR that master was already red.`
      : headline,
  );
  process.exit(red && !noFail ? 1 : 0);
}

const lines = [headline, `  ${latest.url}`];
if (pending) lines.push(`  running now: ${runLabel(pending)} ${pending.url}`);
if (red) {
  lines.push(...(await failedSteps(latest.databaseId)));
  lines.push(
    "  Master is red before your change. Fix it first, or say in the PR that its red CI is not yours.",
  );
}
lines.push(await vercel(latest.headSha));
const checks = await branchChecks();
if (checks) lines.push(checks);

console.log(lines.join("\n"));
process.exit(red && !noFail ? 1 : 0);
