import { describe, expect, it } from "vitest";

import { ROOT } from "../../lib/paths";
import { countMojibake, encodingProblems, questionMarkWords } from "./encoding";
import { scanTrackedText } from "./scan-encoding";

/** UTF-8 bytes of `text` read back one byte per character, as Windows-1252 tools do. */
function misread(text: string): string {
  const cp1252: Record<number, number> = {
    0x80: 0x20ac,
    0x8a: 0x0160,
    0x8c: 0x0152,
    0x8e: 0x017d,
    0x93: 0x201c,
    0x94: 0x201d,
    0x9a: 0x0161,
    0x9c: 0x0153,
    0x9e: 0x017e,
  };
  return [...new TextEncoder().encode(text)]
    .map((byte) => String.fromCodePoint(cp1252[byte] ?? byte))
    .join("");
}

describe("encoding detector", () => {
  it("finds Slovak letters and quotes that went through Windows-1252", () => {
    for (const word of [
      "zápas",
      "šťastie",
      "žena",
      "kôň",
      "ďakujem",
      "Ľubica",
      "“Ahoj”",
    ]) {
      expect(countMojibake(misread(word)), word).toBeGreaterThan(0);
    }
  });

  it("leaves correct Slovak, English and code alone", () => {
    const clean = "Dobrý deň, ďakujem — “quote” ľúbiť Ôsmy ÁNO a?.b https://x.sk/?q=á";
    expect(encodingProblems(clean)).toEqual([]);
  });

  it("finds a replacement character", () => {
    expect(encodingProblems(`z${String.fromCodePoint(0xfffd)}pas`)[0]?.kind).toBe(
      "replacement",
    );
  });

  it("finds letter?letter in content JSON strings but not in URLs or keys that are questions", () => {
    const json = JSON.stringify({
      a: "Kto vyhral z?pas",
      b: "https://example.com/?a=b",
      c: "Kto vyhral zápas?",
    });
    expect(questionMarkWords(json)).toEqual(["Kto vyhral z?pas"]);
  });
});

describe("tracked text", () => {
  it("has no broken encoding (bun run check:encoding)", async () => {
    const report = await scanTrackedText(ROOT);
    expect(report.files).toBeGreaterThan(500);
    expect(report.findings).toEqual([]);
    // Reads every tracked text file (~1 s alone); the full parallel suite slows it past 5 s.
  }, 60_000);
});
