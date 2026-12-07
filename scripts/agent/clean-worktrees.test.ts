import { describe, expect, it } from "vitest";

import {
  classifyWorktree,
  isTempScratchpadPath,
  parseWorktreePorcelain,
} from "./clean-worktrees";

const SAMPLE_PORCELAIN = `worktree C:/Users/Stream/Projects/slovak.wiki
HEAD 73ccf048
branch refs/heads/master

worktree E:/t3-worktrees/slovak.wiki/related-clusters
HEAD 5ed4544f
branch refs/heads/refactor/related-clusters-spelling

worktree C:/Users/Stream/AppData/Local/Temp/claude/9c1586bb/scratchpad/base-af139cc7
HEAD af139cc7
detached
`;

describe("clean-worktrees", () => {
  it("parses git worktree list --porcelain output", () => {
    const entries = parseWorktreePorcelain(SAMPLE_PORCELAIN);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({ branch: "master", detached: false });
    expect(entries[1]).toMatchObject({
      branch: "refactor/related-clusters-spelling",
      detached: false,
    });
    expect(entries[2]).toMatchObject({ branch: null, detached: true });
  });

  it("classifies main, current, dirty, unmerged, merged, and temp scratchpad worktrees", () => {
    const [mainEntry, mergedEntry, scratchEntry] =
      parseWorktreePorcelain(SAMPLE_PORCELAIN);

    expect(
      classifyWorktree({
        currentRoot: mergedEntry.path,
        dirty: false,
        entry: mainEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: true,
        pushed: true,
      }),
    ).toBe("keep-main");

    expect(
      classifyWorktree({
        currentRoot: mergedEntry.path,
        dirty: false,
        entry: mergedEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: true,
        pushed: true,
      }),
    ).toBe("keep-current");

    expect(
      classifyWorktree({
        currentRoot: mainEntry.path,
        dirty: true,
        entry: mergedEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: true,
        pushed: true,
      }),
    ).toBe("keep-dirty");

    expect(
      classifyWorktree({
        currentRoot: mainEntry.path,
        dirty: false,
        entry: mergedEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: false,
        pushed: true,
      }),
    ).toBe("keep-unmerged");

    expect(
      classifyWorktree({
        currentRoot: mainEntry.path,
        dirty: false,
        entry: mergedEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: true,
        pushed: true,
      }),
    ).toBe("prune-merged");

    expect(isTempScratchpadPath(scratchEntry.path)).toBe(true);
    expect(
      classifyWorktree({
        currentRoot: mainEntry.path,
        dirty: false,
        entry: scratchEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: false,
        pushed: false,
      }),
    ).toBe("prune-temp-scratchpad");
  });

  it("keeps uncommitted scratchpads and unpushed branches that only look merged", () => {
    const [mainEntry, mergedEntry, scratchEntry] =
      parseWorktreePorcelain(SAMPLE_PORCELAIN);

    expect(
      classifyWorktree({
        currentRoot: mainEntry.path,
        dirty: true,
        entry: scratchEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: false,
        pushed: false,
      }),
    ).toBe("keep-dirty");

    expect(
      classifyWorktree({
        currentRoot: mainEntry.path,
        dirty: false,
        entry: mergedEntry,
        mainRoot: mainEntry.path,
        mergedIntoBase: true,
        pushed: false,
      }),
    ).toBe("keep-unpushed");
  });
});
