import curatedExamples from "../../../content/dictionary/curated-examples.json";
import { maybeMaterializeBuildItem } from "$lib/learning/exercises/materialize-build";
import {
  DEMONSTRATIVE_KINDS,
  materializeDemonstrativeItem,
} from "$lib/learning/demonstratives/session";
import {
  POSSESSIVE_KINDS,
  materializePossessiveItem,
  seededRng,
} from "$lib/learning/possessives/session";
import { daysDatesTimePracticeItemIds } from "$lib/learning/time/practice-catalog";
import {
  materializeDaysDatesTimeItem,
  type DaysDatesTimeKind,
} from "$lib/learning/time/session";
import { caseTopics, grammarEntries, pronunciationEntries, words } from "./entries";
import { lessons } from "./lessons";
import { listeningEpisodes } from "./listening";
import { practiceItems } from "./practice";

/** One string a learner can see, with the object key that holds it and its path. */
export interface LearnerText {
  key: string;
  path: string;
  text: string;
}

/** Every string under `value`, each with the key that holds it. */
export function collectTexts(
  value: unknown,
  path: string,
  key: string,
  out: LearnerText[],
): void {
  if (typeof value === "string") {
    out.push({ key, path, text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectTexts(item, `${path}[${index}]`, key, out));
    return;
  }
  if (value && typeof value === "object") {
    for (const [childKey, child] of Object.entries(value)) {
      collectTexts(child, `${path}.${childKey}`, childKey, out);
    }
  }
}

/** Drills built at run time: 40 seeds of every generated kind. */
export function generatedTasks(): unknown[] {
  const seeds = Array.from({ length: 40 }, (_, seed) => seededRng(seed + 1));
  return [
    ...POSSESSIVE_KINDS.flatMap((kind) =>
      seeds.map((rng) => materializePossessiveItem(kind, rng)),
    ),
    ...DEMONSTRATIVE_KINDS.flatMap((kind) =>
      seeds.map((rng) => materializeDemonstrativeItem(kind, rng)),
    ),
    ...daysDatesTimePracticeItemIds.flatMap((kind) =>
      seeds.map((rng) => materializeDaysDatesTimeItem(kind as DaysDatesTimeKind, rng)),
    ),
    ...practiceItems.flatMap((item) =>
      seeds.map((rng) => maybeMaterializeBuildItem(item, rng)),
    ),
  ];
}

let cachedSources: Record<string, unknown> | undefined;

/** The sources learners read, by name. Curated examples feed words.json on the next apply. */
export function learnerSources(): Record<string, unknown> {
  cachedSources ??= {
    lessons,
    practiceItems,
    grammarEntries,
    caseTopics,
    pronunciationEntries,
    listeningEpisodes,
    words,
    curatedExamples,
    generated: generatedTasks(),
  };
  return cachedSources;
}

let cachedTexts: LearnerText[] | undefined;

export function learnerTexts(): LearnerText[] {
  if (cachedTexts) return cachedTexts;
  const texts: LearnerText[] = [];
  for (const [name, source] of Object.entries(learnerSources())) {
    collectTexts(source, name, name, texts);
  }
  cachedTexts = texts;
  return texts;
}

let cachedDistinct: LearnerText[] | undefined;

/**
 * learnerTexts() with each text once per key, at its first path. Three strings in four
 * repeat (a word's gloss on every page that lists it), and scans over all content time out
 * without this.
 */
export function distinctLearnerTexts(): LearnerText[] {
  if (cachedDistinct) return cachedDistinct;
  const seen = new Map<string, Set<string>>();
  cachedDistinct = learnerTexts().filter(({ key, text }) => {
    let texts = seen.get(key);
    if (!texts) seen.set(key, (texts = new Set()));
    if (texts.has(text)) return false;
    texts.add(text);
    return true;
  });
  return cachedDistinct;
}

/** A Slovak line and its English, as examples, dialogue lines and feedback hold them. */
export interface LearnerPair {
  english: string;
  path: string;
  slovak: string;
}

function collectPairs(value: unknown, path: string, out: LearnerPair[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectPairs(item, `${path}[${index}]`, out));
    return;
  }
  if (!value || typeof value !== "object") return;
  const { correction, english, slovak } = value as {
    correction?: unknown;
    english?: unknown;
    slovak?: unknown;
  };
  const line = typeof slovak === "string" ? slovak : correction;
  if (typeof english === "string" && typeof line === "string") {
    out.push({ english, path, slovak: line });
  }
  for (const [childKey, child] of Object.entries(value)) {
    collectPairs(child, `${path}.${childKey}`, out);
  }
}

let cachedPairs: LearnerPair[] | undefined;

export function learnerPairs(): LearnerPair[] {
  if (cachedPairs) return cachedPairs;
  const pairs: LearnerPair[] = [];
  for (const [name, source] of Object.entries(learnerSources())) {
    collectPairs(source, name, pairs);
  }
  cachedPairs = pairs;
  return pairs;
}
