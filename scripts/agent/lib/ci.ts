export interface CiRun {
  conclusion: string;
  createdAt: string;
  databaseId: number;
  displayTitle: string;
  headSha: string;
  status: string;
  url: string;
}

export interface CiState {
  /** Newest completed run. */
  latest?: CiRun;
  /** A newer run still going, whose result is not in yet. */
  pending?: CiRun;
  /** Completed runs that failed in a row, newest first, ending at `latest`. */
  streak: CiRun[];
}

const RED = new Set(["failure", "timed_out", "startup_failure"]);

/** `runs` newest first, as `gh run list` returns them. */
export function ciState(runs: readonly CiRun[]): CiState {
  const pending = runs[0] && runs[0].status !== "completed" ? runs[0] : undefined;
  const completed = runs.filter((entry) => entry.status === "completed");
  const streak: CiRun[] = [];
  for (const entry of completed) {
    if (!RED.has(entry.conclusion)) break;
    streak.push(entry);
  }
  return { latest: completed[0], pending, streak };
}

/** "#160" from "Merge pull request #160 from …", or the short SHA. */
export function runLabel(entry: CiRun): string {
  const pr = /#(\d+)/.exec(entry.displayTitle);
  return pr ? `#${pr[1]}` : entry.headSha.slice(0, 8);
}

export interface FailedStep {
  job: string;
  /** The step's own output just before it failed, without runner noise. */
  output: string[];
  step: string;
}

const TIMESTAMP = /^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z ?/;
// GitHub logs keep the ANSI colour codes.
const ANSI = /\u001b\[[0-9;]*m/g;

/**
 * Reads `gh run view <id> --log-failed`: tab-separated job, step (GitHub sends
 * "UNKNOWN STEP"), then a timestamped line. The step name comes from the last
 * `##[group]Run …` before `##[error]`.
 */
export function parseFailedStepLog(log: string, keep = 12): FailedStep[] {
  const failed: FailedStep[] = [];
  const open = new Map<string, { output: string[]; step: string }>();

  for (const raw of log.split(/\r?\n/)) {
    const [job, , ...rest] = raw.split("\t");
    if (!job || rest.length === 0) continue;
    const line = rest.join("\t").replace(TIMESTAMP, "").replace(ANSI, "").trimEnd();

    const group = /^##\[group\]Run (.+)$/.exec(line);
    if (group) {
      open.set(job, { output: [], step: `Run ${group[1]}` });
      continue;
    }
    const current = open.get(job);
    if (!current) continue;
    if (line.startsWith("##[error]")) {
      const message = line.slice("##[error]".length);
      failed.push({
        job,
        output: [...current.output.slice(-keep), message],
        step: current.step,
      });
      open.delete(job);
      continue;
    }
    if (line.startsWith("##[") || line.startsWith("shell: ") || line === "") continue;
    if (current.output.length === 0 && `Run ${line}` === current.step) continue;
    current.output.push(line);
  }
  return failed;
}
