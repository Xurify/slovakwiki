import { describe, expect, it } from "vitest";

import { ROOT } from "../../lib/paths";
import { buildImportGraph } from "./import-graph";
import { lintPr, previewHosts, type PrInput } from "./pr-rules";

const graph = buildImportGraph(ROOT);
const SHA = "d1f5fcdac3de2e1a2ae8a1ee6c2aaa8681d879b2";
const host = "https://slovakwiki-git-fix-continue-card-rail-xurifys-projects.vercel.app";

function pr(body: string, files: PrInput["files"] = []): PrInput {
  return { body, branch: "fix/continue-card-rail", files, graph, number: 151 };
}

const card = [
  { path: "src/lib/components/lessons/LessonsContinueCard.svelte", status: "modified" },
];
const good = `## What changed

The card lays itself out by its own width.

## Screenshots

![Home](https://raw.githubusercontent.com/Xurify/slovakwiki/pr-assets/pr-151/home.png)

## QA

Preview: pushed, preview not verified.

- [ ] [Home](${host}/): the card is stacked
- [ ] [Lessons](${host}/lessons): the card is wide

## Where

- [Card](https://github.com/Xurify/slovakwiki/blob/${SHA}/src/lib/components/lessons/LessonsContinueCard.svelte#L28-L56)
`;

describe("pr:lint", () => {
  it("passes a body that follows docs/agents/pull-requests.md", () => {
    expect(lintPr(pr(good, card))).toEqual([]);
  });

  it("asks for QA on every page that renders a changed component (#147)", () => {
    const body = good.replace(`- [ ] [Home](${host}/): the card is stacked\n`, "");
    expect(lintPr(pr(body, card), ["qa-coverage"])).toEqual([
      expect.objectContaining({ message: expect.stringContaining("no QA link for /,") }),
    ]);
  });

  it("flags links pinned to a branch, template leftovers and unknown pages", () => {
    const body = good
      .replace(SHA, "master")
      .replace(`${host}/lessons`, `${host}/lesson`)
      .concat("\n- [ ] [Page — part](https://PREVIEW-HOST/path#anchor): what to check\n");
    const rules = lintPr(pr(body, card)).map((problem) => problem.rule);
    expect(rules).toEqual(
      expect.arrayContaining([
        "pinned-links",
        "placeholders",
        "preview-paths",
        "qa-coverage",
      ]),
    );
  });

  it("flags a claimed preview check, but not 'preview not verified'", () => {
    expect(lintPr(pr(good), ["verified-claim"])).toEqual([]);
    const claimed = good.replace(
      "pushed, preview not verified",
      "checked on the preview, works",
    );
    expect(lintPr(pr(claimed), ["verified-claim"])).toHaveLength(1);
  });

  it("flags a QA host for another branch", () => {
    const other = good.replaceAll("fix-continue-card-rail", "feat-lesson-stage");
    expect(lintPr(pr(other), ["preview-host"]).length).toBeGreaterThan(0);
    expect(previewHosts("fix/continue-card-rail", 151)).toEqual([
      "slovakwiki-git-fix-continue-card-rail-xurifys-projects.vercel.app",
      "slovakwiki-git-preview-151-xurifys-projects.vercel.app",
    ]);
  });

  it("asks for screenshots and a Removed section when the diff calls for them", () => {
    const body = good.replace(/## Screenshots[\s\S]*?## QA/, "## QA");
    const removed = [
      { path: "src/lib/components/lessons/Old.svelte", status: "removed" },
    ];
    const rules = lintPr(pr(body, [...card, ...removed])).map((problem) => problem.rule);
    expect(rules).toEqual(expect.arrayContaining(["screenshots", "removed"]));
  });

  it("flags a body PowerShell turned into mojibake", () => {
    const broken = good.replace(
      "The card",
      `The card ${[...new TextEncoder().encode("—")].map((byte) => String.fromCodePoint(byte)).join("")}`,
    );
    expect(lintPr(pr(broken), ["mojibake"])).toHaveLength(1);
  });

  it("flags the wrong Xurify/slovak.wiki GitHub slug (#164-#170)", () => {
    const wrongSlug = good.replaceAll("Xurify/slovakwiki", "Xurify/slovak.wiki");
    expect(lintPr(pr(wrongSlug), ["repo-slug"])).toHaveLength(2);
    expect(lintPr(pr(good), ["repo-slug"])).toEqual([]);
  });
});
