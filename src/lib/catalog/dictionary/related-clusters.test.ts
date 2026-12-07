import { describe, expect, it } from "vitest";

import { words } from "$lib/catalog/entries";

import { clusterRefFor, resolveClusterRef } from "./related-clusters";

import relatedClusters from "../../../../content/dictionary/related-clusters.json";

const entries = words.filter((entry) => entry.kind === "word");
const variant = entries.find(
  (entry) =>
    entry.variantOf !== undefined &&
    entries.filter((other) => other.slovak === entry.slovak).length === 1,
)!;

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

  it("refuse unknown spellings and wrong categories", () => {
    expect(() => resolveClusterRef("neexistuje", entries)).toThrow(/matched 0/);
    expect(() => resolveClusterRef("rád (Verbs)", entries)).toThrow(/matched 0/);
  });

  it("never resolve to a variant spelling", () => {
    expect(variant, "fixture needs a variant entry").toBeDefined();
    expect(() => resolveClusterRef(variant.slovak, entries)).toThrow(/matched 0/);
  });

  it("write a category-qualified reference that resolves back to each shared spelling", () => {
    const headwords = entries.filter((candidate) => candidate.variantOf === undefined);
    const spellingCounts = new Map<string, number>();
    for (const entry of headwords) {
      spellingCounts.set(entry.slovak, (spellingCounts.get(entry.slovak) ?? 0) + 1);
    }
    const shared = headwords.filter((entry) => spellingCounts.get(entry.slovak)! > 1);
    expect(shared.length).toBeGreaterThan(0);
    for (const entry of shared) {
      const ref = clusterRefFor(entry, entries);
      expect(resolveClusterRef(ref, entries).slug, ref).toBe(entry.slug);
    }
  });

  it("refuse to write a reference that two same-category headwords share", () => {
    const twin = { slovak: "zámok", category: "Nouns", variantOf: undefined };
    expect(() =>
      clusterRefFor(twin, [twin, { ...twin }, { ...twin, category: "Verbs" }]),
    ).toThrow(/can't tell them apart/);
  });
});
