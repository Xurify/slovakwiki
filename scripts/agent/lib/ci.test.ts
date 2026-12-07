import { describe, expect, it } from "vitest";

import { ciState, parseFailedStepLog, runLabel, type CiRun } from "./ci";

function ciRun(id: number, conclusion: string, status = "completed"): CiRun {
  return {
    conclusion,
    createdAt: "2026-12-06T20:54:00Z",
    databaseId: id,
    displayTitle: `Merge pull request #${id} from Xurify/x`,
    headSha: `${id}`.padEnd(40, "0"),
    status,
    url: `https://github.com/Xurify/slovakwiki/actions/runs/${id}`,
  };
}

describe("ciState", () => {
  it("counts the red streak back to the last green run", () => {
    const state = ciState([
      ciRun(162, "failure"),
      ciRun(161, "failure"),
      ciRun(160, "failure"),
      ciRun(159, "success"),
      ciRun(158, "failure"),
    ]);
    expect(state.streak.map(runLabel)).toEqual(["#162", "#161", "#160"]);
    expect(state.latest?.databaseId).toBe(162);
  });

  it("reads a run still in progress as pending, not as the result", () => {
    const state = ciState([ciRun(164, "", "in_progress"), ciRun(163, "success")]);
    expect(state.pending?.databaseId).toBe(164);
    expect(state.latest?.databaseId).toBe(163);
    expect(state.streak).toEqual([]);
  });
});

describe("parseFailedStepLog", () => {
  const esc = String.fromCharCode(27);
  const line = (text: string) =>
    `test\tUNKNOWN STEP\t2026-12-06T20:55:01.2903983Z ${text}`;
  const log = [
    line("##[group]Run bunx eslint src/lib scripts"),
    line(`${esc}[36;1mbunx eslint src/lib scripts${esc}[0m`),
    line("##[endgroup]"),
    line("##[group]Run bun run format:check"),
    line(`${esc}[36;1mbun run format:check${esc}[0m`),
    line("shell: /usr/bin/bash -e {0}"),
    line("##[endgroup]"),
    line("$ bun fmt --check"),
    line("[warn] .agents/skills/slovak-language/references/valency-and-prepositions.md"),
    line('error: script "format:check" exited with code 1'),
    line("##[error]Process completed with exit code 1."),
    line("Post job cleanup."),
    line("[command]/usr/bin/git version"),
  ].join("\n");

  it("names the step that failed and keeps its output, not the cleanup after it", () => {
    expect(parseFailedStepLog(log)).toEqual([
      {
        job: "test",
        output: [
          "$ bun fmt --check",
          "[warn] .agents/skills/slovak-language/references/valency-and-prepositions.md",
          'error: script "format:check" exited with code 1',
          "Process completed with exit code 1.",
        ],
        step: "Run bun run format:check",
      },
    ]);
  });
});
