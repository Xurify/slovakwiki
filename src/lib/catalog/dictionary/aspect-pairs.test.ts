import { describe, expect, it } from "vitest";

import { words } from "$lib/catalog/entries";

import { dictionaryPagePropsForSlug } from "./detail-page";

import aspectPairs from "../../../../content/dictionary/aspect-pairs.json";

const bySlug = new Map(words.map((word) => [word.slug, word]));
const verbsWithPage = (spelling: string) =>
  words.filter(
    (word) =>
      word.slovak === spelling &&
      word.category === "Verbs" &&
      word.variantOf === undefined,
  );
const pairSlugs = aspectPairs.map((pair) =>
  pair.map((spelling) => verbsWithPage(spelling)[0]?.slug ?? spelling),
) as [string, string][];

describe("aspect pairs", () => {
  it("name exactly one verb with its own page per spelling", () => {
    for (const spelling of aspectPairs.flat()) {
      expect(verbsWithPage(spelling), spelling).toHaveLength(1);
    }
  });

  it("aren't written the wrong way round against an aspect the gloss names", () => {
    for (const [imperfective, perfective] of pairSlugs) {
      expect(bySlug.get(imperfective)?.english, imperfective).not.toMatch(
        /\bperfective\b|\bpf\./i,
      );
      expect(bySlug.get(perfective)?.english, perfective).not.toMatch(
        /\bimperfective\b|\bimpf\./i,
      );
    }
  });

  it("use each slug in one pair only", () => {
    const slugs = pairSlugs.flat();
    expect(new Set(slugs).size, slugs.join()).toBe(slugs.length);
  });

  it("set aspect and partner on both members", () => {
    for (const [imperfective, perfective] of pairSlugs) {
      const imperfectiveEntry = bySlug.get(imperfective);
      const perfectiveEntry = bySlug.get(perfective);

      expect(imperfectiveEntry?.aspect, imperfective).toBe("imperfective");
      expect(imperfectiveEntry?.aspectPartner, imperfective).toBe(perfective);
      expect(perfectiveEntry?.aspect, perfective).toBe("perfective");
      expect(perfectiveEntry?.aspectPartner, perfective).toBe(imperfective);
    }
  });

  it("do not list the partner again under related words", () => {
    for (const slug of pairSlugs.flat()) {
      const props = dictionaryPagePropsForSlug(slug);
      const partner = bySlug.get(slug)?.aspectPartner;
      const relatedSlugs = props?.relatedEntries.map((related) => related.slug) ?? [];
      expect(relatedSlugs, slug).not.toContain(partner);
    }
  });

  it("link the partner from the dictionary page", () => {
    expect(dictionaryPagePropsForSlug("jest")?.aspectPartner).toMatchObject({
      aspect: "perfective",
      slovak: "zjesť",
      href: "/dictionary/zjest",
    });
  });
});
