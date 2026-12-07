import { describe, expect, it } from "vitest";

import { fetchElevenLabsQuota, formatQuotaSummary, sumMissingCharacters } from "./quota";

describe("audio quota helper", () => {
  it("sums missing character counts", () => {
    expect(sumMissingCharacters(["Ahoj", "Dobrý deň"])).toBe(13);
    expect(sumMissingCharacters([])).toBe(0);
  });

  it("formats covered and over-quota summaries", () => {
    const quota = {
      characterCount: 100_000,
      characterLimit: 1_000_000,
      remaining: 900_000,
      tier: "pro",
    };
    expect(formatQuotaSummary(quota, 1_500)).toContain("covers 1,500 missing chars");
    expect(formatQuotaSummary(quota, 950_000)).toContain("WARNING");
    expect(formatQuotaSummary(quota, 950_000)).toContain("50,000 over remaining quota");
  });

  it("parses subscription payload from ElevenLabs API", async () => {
    const fakeFetch = (async () =>
      new Response(
        JSON.stringify({
          character_count: 111_804,
          character_limit: 1_000_000,
          tier: "pro",
        }),
        { status: 200 },
      )) as unknown as typeof fetch;

    const quota = await fetchElevenLabsQuota("test-key", fakeFetch);
    expect(quota).toEqual({
      characterCount: 111_804,
      characterLimit: 1_000_000,
      remaining: 888_196,
      tier: "pro",
    });
  });
});
