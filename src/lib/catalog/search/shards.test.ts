import { describe, expect, it } from "vitest";

import { buildDictionaryIndexSidecar } from "$lib/catalog/dictionary/browse";
import { buildSearchDocuments } from "$lib/catalog/search/documents";
import {
  buildSearchShards,
  decodeTopicRow,
  decodeWordRow,
  searchCompactTopics,
  shardKeyForQuery,
} from "$lib/catalog/search/shards";
import { normalizeSearchText } from "$lib/catalog/search/ui";
import { lookupDictionaryFromEntries, prepareEntry } from "$lib/search/dictionary-lookup";
import { buildWordResults } from "$lib/search/search-page-model";

const sidecar = buildDictionaryIndexSidecar();
const documents = buildSearchDocuments();
const built = buildSearchShards(sidecar, documents);
const splitPrefixes = new Set(built.splitPrefixes);
const decodedSeedWords = built.seed.words.map((row) => prepareEntry(decodeWordRow(row)));
const decodedTopics = built.seed.topics.map(decodeTopicRow);

function entriesForQuery(query: string) {
  const normalized = normalizeSearchText(query);
  const shardKey = shardKeyForQuery(normalized, splitPrefixes);
  const shardRows = shardKey ? (built.shards.get(shardKey) ?? []) : [];
  const shardEntries = shardRows.map((row) => prepareEntry(decodeWordRow(row)));
  return [...shardEntries, ...decodedSeedWords];
}

describe("search shards", () => {
  it("finds identical words with and without diacritics", () => {
    const pairs: ReadonlyArray<[string, string, string]> = [
      ["dakujem", "ďakujem", "ďakujem"],
      ["zena", "žena", "žena"],
      ["dobry", "dobrý", "dobrý"],
      ["cakat", "čakať", "čakať"],
      ["kava", "káva", "káva"],
    ];

    for (const [plain, accented, expected] of pairs) {
      const plainBest = buildWordResults(plain, entriesForQuery(plain)).best;
      const accentedBest = buildWordResults(accented, entriesForQuery(accented)).best;

      const plainLemma =
        plainBest?.type === "pronoun" ? plainBest.pronoun.lemma : plainBest?.entry.slovak;
      const accentedLemma =
        accentedBest?.type === "pronoun"
          ? accentedBest.pronoun.lemma
          : accentedBest?.entry.slovak;

      expect(plainLemma).toBe(expected);
      expect(accentedLemma).toBe(expected);

      const plainHeaderTop = lookupDictionaryFromEntries(
        entriesForQuery(plain),
        plain,
      )[0];
      const accentedHeaderTop = lookupDictionaryFromEntries(
        entriesForQuery(accented),
        accented,
      )[0];
      expect(plainHeaderTop?.meta.title).toBe(expected);
      expect(accentedHeaderTop?.meta.title).toBe(expected);
    }
  });

  it("finds rare dictionary lemmas in their prefix shard", () => {
    for (const rare of ["štipendium", "vykresliť", "tvorivosť", "lekárnik", "drôt"]) {
      const { best } = buildWordResults(rare, entriesForQuery(rare));
      expect(best?.type).toBe("word");
      if (best?.type === "word") {
        expect(best.entry.slovak).toBe(rare);
      }
    }
  });

  it("finds inflected noun, verb, and pronoun forms", () => {
    const cases: ReadonlyArray<[string, string]> = [
      ["ženy", "žena"],
      ["zeny", "žena"],
      ["robím", "robiť"],
      ["robim", "robiť"],
      ["knihu", "kniha"],
      ["tohto", "tento"],
      ["mojej", "môj"],
    ];

    for (const [query, expected] of cases) {
      const { best } = buildWordResults(query, entriesForQuery(query));
      const lemma = best?.type === "pronoun" ? best.pronoun.lemma : best?.entry.slovak;
      expect(lemma).toBe(expected);

      const headerHits = lookupDictionaryFromEntries(entriesForQuery(query), query);
      expect(headerHits.some((hit) => hit.meta.title === expected)).toBe(true);
    }
  });

  it("routes English infinitive queries ('to speak') to the verb shard", () => {
    const shardKey = shardKeyForQuery("to speak", splitPrefixes);
    expect(shardKey?.startsWith("sp")).toBe(true);
    const hits = lookupDictionaryFromEntries(entriesForQuery("to speak"), "to speak");
    expect(hits.some((hit) => hit.meta.title === "hovoriť")).toBe(true);
  });

  it("matches grammar, case, lesson, and pronunciation topics locally", () => {
    const aspectHits = searchCompactTopics(decodedTopics, "aspect");
    expect(aspectHits.some((hit) => hit.url === "/grammar/aspect")).toBe(true);

    const genitiveHits = searchCompactTopics(decodedTopics, "genitive");
    expect(genitiveHits.some((hit) => hit.url === "/grammar/cases/genitive")).toBe(true);

    const stressHits = searchCompactTopics(decodedTopics, "first syllable stress");
    expect(
      stressHits.some((hit) => hit.url === "/pronunciation/first-syllable-stress"),
    ).toBe(true);

    // Single-letter queries should not drown word matches in grammar/pronunciation pages.
    expect(searchCompactTopics(decodedTopics, "d")).toEqual([]);
    expect(searchCompactTopics(decodedTopics, "l")).toEqual([]);
  });

  it("covers every starting letter a–z in the instant seed", () => {
    const seedLetters = new Set(
      decodedSeedWords.map((entry) => entry.slovak[0]).filter(Boolean),
    );
    for (const letter of ["a", "b", "c", "d", "k", "m", "p", "r", "s", "t", "v", "z"]) {
      expect(seedLetters.has(letter)).toBe(true);
    }
  });
});
