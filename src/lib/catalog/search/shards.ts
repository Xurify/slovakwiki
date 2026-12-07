import {
  normalizeSearchText,
  SEARCH_WEIGHTS,
  type SearchDocKind,
} from "$lib/catalog/search/ui";
import type { NounGender, PluralOnlyGender, WordRegister } from "$lib/catalog/types";

import type { DictionaryIndexSidecarEntry } from "../dictionary/browse";
import type { SearchDocument } from "./documents";

export type NonWordKind = Exclude<SearchDocKind, "word">;

/**
 * Compact tuple for a dictionary word inside a prefix shard or the instant seed.
 * Trailing null/empty fields are trimmed before serialization to keep shards tiny.
 *
 * [0] slovak
 * [1] english
 * [2] slug
 * [3] categoryCode
 * [4] frequencyRank | null
 * [5] genderCode | null
 * [6] forms (only forms matching this shard) | null
 * [7] formsVerified (1 | 0)
 * [8] hrefSlug | null
 * [9] hash | null
 * [10] registerCode | null
 * [11] pluralOnlyGenderCode | null
 */
export type CompactWordRow = [
  slovak: string,
  english: string,
  slug: string,
  categoryCode: string,
  frequencyRank?: number | null,
  genderCode?: string | null,
  forms?: string[] | null,
  formsVerified?: 0 | 1,
  hrefSlug?: string | null,
  hash?: string | null,
  registerCode?: string | null,
  pluralOnlyGenderCode?: string | null,
];

/**
 * Compact tuple for a non-word search document (grammar, case, pronunciation,
 * lesson, listening episode, practice set).
 *
 * [0] url
 * [1] kindCode
 * [2] title
 * [3] summary
 * [4] normalized headwords (space-separated unique tokens)
 * [5] normalized forms + glosses (space-separated unique tokens)
 */
export type CompactTopicRow = [
  url: string,
  kindCode: string,
  title: string,
  summary: string,
  head: string,
  gloss: string,
];

export interface SearchSeedPayload {
  splitPrefixes: string[];
  topics: CompactTopicRow[];
  words: CompactWordRow[];
}

export interface DecodedWordEntry {
  category: string;
  english: string;
  forms?: string[];
  formsVerified?: true;
  frequencyRank?: number;
  gender?: NounGender;
  hash?: string;
  hrefSlug?: string;
  pluralOnlyGender?: PluralOnlyGender;
  register?: WordRegister;
  slug: string;
  slovak: string;
}

export interface PreparedTopic {
  gloss: string;
  glossTokens: string[];
  head: string;
  headTokens: string[];
  kind: NonWordKind;
  summary: string;
  summaryNormalized: string;
  title: string;
  titleNormalized: string;
  url: string;
}

export interface TopicSearchHit {
  excerpt: string;
  meta: {
    kind: NonWordKind;
    summary: string;
    title: string;
  };
  url: string;
  weighted_locations: Array<{ weight: number }>;
}

/** 2-letter prefixes with more than this many entries split into 3-letter shards. */
export const SHARD_SPLIT_THRESHOLD = 110;
/** Max entries kept in the 2-letter fallback shard of a split prefix. */
export const SPLIT_FALLBACK_LIMIT = 24;
/** Top words per starting ASCII letter bundled into the instant seed. */
const SEED_WORDS_PER_LETTER = 6;
/** Top overall high-frequency words bundled into the instant seed. */
const SEED_TOP_OVERALL = 300;

const CATEGORY_TO_CODE: Record<string, string> = {
  Nouns: "N",
  Verbs: "V",
  Adjectives: "A",
  Adverbs: "D",
  Particles: "P",
  Conjunctions: "C",
  Places: "L",
  Phrases: "H",
  Numbers: "U",
};

const CODE_TO_CATEGORY: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_TO_CODE).map(([label, code]) => [code, label]),
);

const GENDER_TO_CODE: Record<NounGender, string> = {
  feminine: "f",
  "masculine-animate": "ma",
  "masculine-inanimate": "mi",
  neuter: "n",
  "plural-only": "p",
};

const CODE_TO_GENDER: Record<string, NounGender> = Object.fromEntries(
  Object.entries(GENDER_TO_CODE).map(([gender, code]) => [code, gender as NounGender]),
);

const PLURAL_GENDER_TO_CODE: Record<PluralOnlyGender, string> = {
  feminine: "f",
  "masculine-animate": "ma",
  "masculine-inanimate": "mi",
  neuter: "n",
};

const CODE_TO_PLURAL_GENDER: Record<string, PluralOnlyGender> = Object.fromEntries(
  Object.entries(PLURAL_GENDER_TO_CODE).map(([gender, code]) => [
    code,
    gender as PluralOnlyGender,
  ]),
);

const REGISTER_TO_CODE: Record<string, string> = {
  colloquial: "c",
  formal: "f",
  informal: "i",
  literary: "l",
  slang: "s",
  archaic: "a",
};

const CODE_TO_REGISTER: Record<string, WordRegister> = Object.fromEntries(
  Object.entries(REGISTER_TO_CODE).map(([register, code]) => [
    code,
    register as WordRegister,
  ]),
);

const KIND_TO_CODE: Record<NonWordKind, string> = {
  grammar: "g",
  pronunciation: "p",
  case: "c",
  lesson: "l",
  listening: "e",
  practice: "r",
};

const CODE_TO_KIND: Record<string, NonWordKind> = Object.fromEntries(
  Object.entries(KIND_TO_CODE).map(([kind, code]) => [code, kind as NonWordKind]),
);

const ENGLISH_SKIP_TOKENS = new Set(["to", "a", "an", "of", "the", "or", "and"]);

function trimRow(values: unknown[]): CompactWordRow {
  let end = values.length;
  while (end > 4) {
    const tail = values[end - 1];
    if (tail === null || tail === undefined || tail === 0) {
      end -= 1;
    } else {
      break;
    }
  }
  return values.slice(0, end) as CompactWordRow;
}

export function encodeWordRow(
  entry: DictionaryIndexSidecarEntry,
  matchedForms?: readonly string[],
): CompactWordRow {
  const categoryCode = CATEGORY_TO_CODE[entry.category] ?? entry.category;
  const genderCode = entry.gender ? (GENDER_TO_CODE[entry.gender] ?? entry.gender) : null;
  const registerCode = entry.register
    ? (REGISTER_TO_CODE[entry.register] ?? entry.register)
    : null;
  const pluralGenderCode = entry.pluralOnlyGender
    ? (PLURAL_GENDER_TO_CODE[entry.pluralOnlyGender] ?? entry.pluralOnlyGender)
    : null;
  const forms = matchedForms && matchedForms.length > 0 ? [...matchedForms] : null;

  return trimRow([
    entry.slovak,
    entry.english,
    entry.slug,
    categoryCode,
    entry.frequencyRank ?? null,
    genderCode,
    forms,
    entry.formsVerified ? 1 : 0,
    entry.hrefSlug ?? null,
    entry.hash ?? null,
    registerCode,
    pluralGenderCode,
  ]);
}

export function decodeWordRow(row: CompactWordRow): DecodedWordEntry {
  const [
    slovak,
    english,
    slug,
    categoryCode,
    frequencyRank,
    genderCode,
    forms,
    formsVerifiedFlag,
    hrefSlug,
    hash,
    registerCode,
    pluralGenderCode,
  ] = row;

  const gender = genderCode ? CODE_TO_GENDER[genderCode] : undefined;
  const register = registerCode
    ? (CODE_TO_REGISTER[registerCode] ?? (registerCode as WordRegister))
    : undefined;
  const pluralOnlyGender = pluralGenderCode
    ? CODE_TO_PLURAL_GENDER[pluralGenderCode]
    : undefined;

  return {
    slovak,
    english,
    slug,
    category: CODE_TO_CATEGORY[categoryCode] ?? categoryCode,
    ...(typeof frequencyRank === "number" ? { frequencyRank } : {}),
    ...(gender ? { gender } : {}),
    ...(forms && forms.length > 0 ? { forms } : {}),
    ...(formsVerifiedFlag === 1 ? { formsVerified: true as const } : {}),
    ...(hrefSlug ? { hrefSlug } : {}),
    ...(hash ? { hash } : {}),
    ...(register ? { register } : {}),
    ...(pluralOnlyGender ? { pluralOnlyGender } : {}),
  };
}

function uniqueNormalizedTokens(text: string): string {
  const normalized = normalizeSearchText(text);
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const token of normalized.split(/[^a-z0-9]+/u)) {
    if (!token || seen.has(token)) {
      continue;
    }
    seen.add(token);
    tokens.push(token);
  }
  return tokens.join(" ");
}

export function encodeTopicRow(document: SearchDocument): CompactTopicRow | null {
  if (document.kind === "word") {
    return null;
  }

  const headText = document.sections
    .filter((section) => section.weight === "headword")
    .map((section) => section.text)
    .join(" ");
  const glossText = document.sections
    .filter((section) => section.weight === "forms" || section.weight === "gloss")
    .map((section) => section.text)
    .join(" ");

  return [
    document.url,
    KIND_TO_CODE[document.kind],
    document.title,
    document.summary,
    uniqueNormalizedTokens(headText),
    uniqueNormalizedTokens(glossText),
  ];
}

export function decodeTopicRow(row: CompactTopicRow): PreparedTopic {
  const [url, kindCode, title, summary, head, gloss] = row;
  const kind: NonWordKind = CODE_TO_KIND[kindCode] ?? "grammar";
  return {
    url,
    kind,
    title,
    titleNormalized: normalizeSearchText(title),
    summary,
    summaryNormalized: normalizeSearchText(summary),
    head,
    headTokens: head ? head.split(" ") : [],
    gloss,
    glossTokens: gloss ? gloss.split(" ") : [],
  };
}

function cleanEnglishSegment(segment: string): string {
  return normalizeSearchText(segment.replace(/\([^)]*\)/gu, " ").replace(/\s+/gu, " "));
}

function entryIndexTokens(
  entry: DictionaryIndexSidecarEntry,
): Array<{ form?: string; token: string }> {
  const tokens: Array<{ form?: string; token: string }> = [];
  const normalizedSlovak = normalizeSearchText(entry.slovak);
  if (normalizedSlovak) {
    tokens.push({ token: normalizedSlovak });
    const slovakParts = normalizedSlovak.split(/[^a-z0-9]+/u).filter(Boolean);
    if (slovakParts.length > 1) {
      for (const part of slovakParts) {
        if (part.length >= 2) {
          tokens.push({ token: part });
        }
      }
    }
  }

  for (const form of entry.forms ?? []) {
    const normalizedForm = normalizeSearchText(form);
    if (normalizedForm) {
      tokens.push({ token: normalizedForm, form });
    }
  }

  for (const segment of entry.english.split(";")) {
    const cleaned = cleanEnglishSegment(segment);
    if (!cleaned) {
      continue;
    }
    const words = cleaned.split(/[^a-z0-9]+/u).filter(Boolean);
    for (const word of words) {
      if (word.length >= 2 && !ENGLISH_SKIP_TOKENS.has(word)) {
        tokens.push({ token: word });
      }
    }
  }

  return tokens;
}

function prefixAlpha(token: string, length: number): string | null {
  const letters = token.replace(/^[^a-z]+/u, "").slice(0, length);
  return letters.length === length && /^[a-z]+$/u.test(letters) ? letters : null;
}

/**
 * Determine which shard key holds matches for a normalized query.
 * Returns null for 1-letter or non-alphabetic queries (answered directly from the seed).
 */
export function shardKeyForQuery(
  normalizedQuery: string,
  splitPrefixes: ReadonlySet<string>,
): string | null {
  const words = normalizedQuery.split(/[^a-z0-9]+/u).filter(Boolean);
  if (words.length === 0) {
    return null;
  }

  let primary = words[0]!;
  // English infinitive queries ("to speak") shard under the verb ("speak"),
  // while bare "to" shards under Slovak pronoun "to".
  if (primary === "to" && words.length > 1 && words[1]!.length >= 2) {
    primary = words[1]!;
  }

  const prefix2 = prefixAlpha(primary, 2);
  if (!prefix2) {
    return null;
  }

  if (splitPrefixes.has(prefix2) && primary.length >= 3) {
    const prefix3 = prefixAlpha(primary, 3);
    if (prefix3) {
      return prefix3;
    }
  }

  return prefix2;
}

export interface BuiltSearchShards {
  seed: SearchSeedPayload;
  shards: Map<string, CompactWordRow[]>;
  splitPrefixes: string[];
}

function addEntryToBucket(
  buckets: Map<string, Map<number, Set<string>>>,
  key: string,
  entryIndex: number,
  form?: string,
): void {
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = new Map();
    buckets.set(key, bucket);
  }
  let forms = bucket.get(entryIndex);
  if (!forms) {
    forms = new Set();
    bucket.set(entryIndex, forms);
  }
  if (form) {
    forms.add(form);
  }
}

export function buildSearchShards(
  entries: readonly DictionaryIndexSidecarEntry[],
  documents: readonly SearchDocument[],
): BuiltSearchShards {
  const byPrefix2 = new Map<string, Map<number, Set<string>>>();
  const byPrefix3 = new Map<string, Map<number, Set<string>>>();

  entries.forEach((entry, entryIndex) => {
    for (const item of entryIndexTokens(entry)) {
      const prefix2 = prefixAlpha(item.token, 2);
      if (prefix2) {
        addEntryToBucket(byPrefix2, prefix2, entryIndex, item.form);
      }
      const prefix3 = prefixAlpha(item.token, 3);
      if (prefix3) {
        addEntryToBucket(byPrefix3, prefix3, entryIndex, item.form);
      }
    }
  });

  const splitPrefixSet = new Set<string>();
  for (const [prefix2, bucket] of byPrefix2) {
    if (bucket.size > SHARD_SPLIT_THRESHOLD) {
      splitPrefixSet.add(prefix2);
    }
  }

  const shards = new Map<string, CompactWordRow[]>();

  const encodeBucket = (
    bucket: Map<number, Set<string>>,
    prefixKey?: string,
    limit?: number,
  ): CompactWordRow[] => {
    let pairs = [...bucket.entries()];
    if (limit !== undefined && pairs.length > limit) {
      pairs.sort((first, second) => {
        const entryA = entries[first[0]]!;
        const entryB = entries[second[0]]!;
        const exactA =
          prefixKey && normalizeSearchText(entryA.slovak) === prefixKey ? 0 : 1;
        const exactB =
          prefixKey && normalizeSearchText(entryB.slovak) === prefixKey ? 0 : 1;
        if (exactA !== exactB) {
          return exactA - exactB;
        }
        const rankA = entryA.frequencyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = entryB.frequencyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) {
          return rankA - rankB;
        }
        return entryA.slovak.localeCompare(entryB.slovak, "sk");
      });
      pairs = pairs.slice(0, limit);
    }

    return pairs.map(([entryIndex, formSet]) =>
      encodeWordRow(entries[entryIndex]!, [...formSet]),
    );
  };

  for (const [prefix2, bucket] of byPrefix2) {
    if (!splitPrefixSet.has(prefix2)) {
      shards.set(prefix2, encodeBucket(bucket));
    } else {
      shards.set(prefix2, encodeBucket(bucket, prefix2, SPLIT_FALLBACK_LIMIT));
    }
  }

  for (const [prefix3, bucket] of byPrefix3) {
    if (splitPrefixSet.has(prefix3.slice(0, 2))) {
      shards.set(prefix3, encodeBucket(bucket));
    }
  }

  const splitPrefixes = [...splitPrefixSet].sort();

  // Build instant seed: top words per starting letter + top overall frequent/curated words.
  const seedIndices = new Set<number>();
  const byLetter = new Map<string, number[]>();

  entries.forEach((entry, entryIndex) => {
    const firstLetter = normalizeSearchText(entry.slovak)[0];
    if (!firstLetter || !/[a-z]/u.test(firstLetter)) {
      return;
    }
    const list = byLetter.get(firstLetter) ?? [];
    list.push(entryIndex);
    byLetter.set(firstLetter, list);
  });

  const byRankAsc = (firstIndex: number, secondIndex: number): number => {
    const firstEntry = entries[firstIndex]!;
    const secondEntry = entries[secondIndex]!;
    const firstCurated = firstEntry.origin === "curated" ? 0 : 1;
    const secondCurated = secondEntry.origin === "curated" ? 0 : 1;
    const firstRank = firstEntry.frequencyRank ?? Number.MAX_SAFE_INTEGER;
    const secondRank = secondEntry.frequencyRank ?? Number.MAX_SAFE_INTEGER;
    if (firstRank !== secondRank) {
      return firstRank - secondRank;
    }
    if (firstCurated !== secondCurated) {
      return firstCurated - secondCurated;
    }
    return firstEntry.slovak.localeCompare(secondEntry.slovak, "sk");
  };

  for (const list of byLetter.values()) {
    list.sort(byRankAsc);
    for (const entryIndex of list.slice(0, SEED_WORDS_PER_LETTER)) {
      seedIndices.add(entryIndex);
    }
  }

  const allSorted = entries.map((_, entryIndex) => entryIndex).sort(byRankAsc);
  for (const entryIndex of allSorted.slice(0, SEED_TOP_OVERALL)) {
    seedIndices.add(entryIndex);
  }

  // Include curated learner-facing words (e.g. ahoj, ďakujem, káva, čakať, dobrý deň).
  entries.forEach((entry, entryIndex) => {
    if (entry.origin === "curated") {
      seedIndices.add(entryIndex);
    }
  });

  const seedWords = [...seedIndices].map((entryIndex) =>
    encodeWordRow(entries[entryIndex]!),
  );
  const topics = documents
    .map(encodeTopicRow)
    .filter((row): row is CompactTopicRow => row !== null);

  return {
    shards,
    splitPrefixes,
    seed: {
      splitPrefixes,
      topics,
      words: seedWords,
    },
  };
}

function tokenMatches(
  tokens: readonly string[],
  queryToken: string,
): "exact" | "prefix" | null {
  for (const token of tokens) {
    if (token === queryToken) {
      return "exact";
    }
  }
  if (queryToken.length >= 2) {
    for (const token of tokens) {
      if (token.startsWith(queryToken)) {
        return "prefix";
      }
    }
  }
  return null;
}

/**
 * Instant local search across all non-word site topics (grammar, cases,
 * pronunciation, lessons, listening episodes, practice sets).
 */
export function searchCompactTopics(
  topics: readonly PreparedTopic[],
  query: string,
  limit = 12,
): TopicSearchHit[] {
  const normalized = normalizeSearchText(query);
  if (normalized.length < 2) {
    return [];
  }

  const queryTokens = normalized.split(/[^a-z0-9]+/u).filter(Boolean);
  if (queryTokens.length === 0) {
    return [];
  }

  const scored: Array<{ score: number; topic: PreparedTopic; weight: number }> = [];

  for (const topic of topics) {
    let score = 0;
    let maxWeight = 0;

    if (topic.titleNormalized === normalized) {
      score = 100;
      maxWeight = SEARCH_WEIGHTS.headword;
    } else if (
      queryTokens.every((token) => tokenMatches(topic.headTokens, token) !== null)
    ) {
      const allExact = queryTokens.every(
        (token) => tokenMatches(topic.headTokens, token) === "exact",
      );
      score = allExact ? 80 : 60;
      maxWeight = SEARCH_WEIGHTS.headword;
    } else if (
      queryTokens.every(
        (token) =>
          tokenMatches(topic.headTokens, token) !== null ||
          tokenMatches(topic.glossTokens, token) !== null,
      )
    ) {
      const allExact = queryTokens.every(
        (token) =>
          tokenMatches(topic.headTokens, token) === "exact" ||
          tokenMatches(topic.glossTokens, token) === "exact",
      );
      score = allExact ? 45 : 30;
      maxWeight = SEARCH_WEIGHTS.gloss;
    } else if (
      normalized.length >= 3 &&
      (topic.titleNormalized.includes(normalized) ||
        topic.summaryNormalized.includes(normalized))
    ) {
      score = 15;
      maxWeight = SEARCH_WEIGHTS.body;
    }

    if (score > 0) {
      scored.push({ topic, score, weight: maxWeight });
    }
  }

  scored.sort((first, second) => {
    if (second.score !== first.score) {
      return second.score - first.score;
    }
    return first.topic.title.localeCompare(second.topic.title, "en");
  });

  return scored.slice(0, limit).map(({ topic, weight }) => ({
    url: topic.url,
    excerpt: "",
    weighted_locations: [{ weight }],
    meta: {
      kind: topic.kind,
      title: topic.title,
      summary: topic.summary,
    },
  }));
}
