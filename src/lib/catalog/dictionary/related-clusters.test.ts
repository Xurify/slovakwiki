import { describe, expect, it } from "vitest";

import { words } from "$lib/catalog/entries";

import { resolveClusterRef } from "./related-clusters";

import relatedClusters from "../../../../content/dictionary/related-clusters.json";

const entries = words.filter((entry) => entry.kind === "word");

describe("related clusters", () => {
  it("resolve every reference to exactly one entry", () => {
    for (const [name, members] of Object.entries(relatedClusters)) {
      for (const ref of members) {
        expect(() => resolveClusterRef(ref, entries), `${name}: ${ref}`).not.toThrow();
      }
    }
  });

  it("refuse a spelling shared by two entries without a category", () => {
    expect(() => resolveClusterRef("rád", entries)).toThrow(/matched 2/);
    expect(resolveClusterRef("rád (Adjectives)", entries).slug).toBe("rad");
  });
});
