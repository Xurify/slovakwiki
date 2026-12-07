import { describe, expect, it } from "vitest";

import { findWrongRepoSlug } from "./check-pr-slug";

describe("check-pr-slug PreToolUse hook", () => {
  it("blocks Xurify/slovak.wiki in T3 pull_request tool calls", () => {
    const problem = findWrongRepoSlug({
      tool_name: "mcp__t3-code__watch_pull_request",
      tool_input: {
        url: "https://github.com/Xurify/slovak.wiki/pull/170",
        until: "merged",
      },
    });
    expect(problem).toContain("Xurify/slovakwiki");
  });

  it("blocks Xurify/slovak.wiki repository argument in link_pull_request", () => {
    const problem = findWrongRepoSlug({
      tool_name: "mcp__t3-code__link_pull_request",
      tool_input: {
        repository: "Xurify/slovak.wiki",
        number: 170,
      },
    });
    expect(problem).toContain("Xurify/slovakwiki");
  });

  it("allows canonical Xurify/slovakwiki PR URLs", () => {
    expect(
      findWrongRepoSlug({
        tool_name: "mcp__t3-code__watch_pull_request",
        tool_input: {
          url: "https://github.com/Xurify/slovakwiki/pull/170",
          until: "merged",
        },
      }),
    ).toBeNull();
  });

  it("blocks gh pr commands targeting Xurify/slovak.wiki and ignores unrelated Bash commands", () => {
    expect(
      findWrongRepoSlug({
        tool_name: "Bash",
        tool_input: {
          command: "gh pr view 170 --repo Xurify/slovak.wiki",
        },
      }),
    ).toContain("Xurify/slovakwiki");

    expect(
      findWrongRepoSlug({
        tool_name: "Bash",
        tool_input: {
          command: "cd C:/Users/Stream/Projects/slovak.wiki && bun run test",
        },
      }),
    ).toBeNull();
  });
});
