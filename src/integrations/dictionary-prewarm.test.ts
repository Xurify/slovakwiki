import { describe, expect, it } from "vitest";

import { selectTopDictionarySlugs } from "./dictionary-prewarm";

describe("selectTopDictionarySlugs", () => {
  it("returns unique canonical slugs with curated and high-frequency entries first", () => {
    const slugs = selectTopDictionarySlugs(500);

    expect(slugs).toHaveLength(500);
    expect(new Set(slugs).size).toBe(500);
    expect(slugs).toContain("ahoj");
    expect(slugs).toContain("dom");
    expect(slugs).toContain("dobry");
    // Variant forms live on their base lemma page, never their own slug.
    expect(slugs).not.toContain("zas");
  });
});
