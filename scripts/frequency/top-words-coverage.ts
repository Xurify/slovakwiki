/**
 * Where a learner meets each of the 1,000 most frequent Slovak lemmas: in
 * lesson text, practice answers or episode lines, with or without a clip.
 *
 *   bun scripts/frequency/top-words-coverage.ts            # table by band, writes the report
 *   bun scripts/frequency/top-words-coverage.ts -- --missing 250   # also lists missing words up to that rank
 *
 * Writes content/frequency/top-words-coverage.json. "Met" is any Slovak text a
 * lesson, practice set or episode shows; "heard" is a line whose clip is in the
 * audio runtime index; "used" is text the learner builds, types, picks or says.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { audioHash } from "../../src/lib/catalog/audio/core";
import {
  audioConfigForClip,
  keyPhraseCharacterId,
} from "../../src/lib/catalog/audio/characters";
import { hasAudioClip } from "../../src/lib/catalog/audio/manifest";
import { FREQUENCY_PUBLISH_BLOCKLIST } from "../../src/lib/catalog/frequency/blocklist";
import { lessons } from "../../src/lib/catalog/lessons";
import {
  characterIdForSpeaker,
  type LessonCharacterId,
} from "../../src/lib/catalog/lessons/character-ids";
import { tagWord } from "../../src/lib/catalog/level-test/word-tags";
import { listeningEpisodes, episodeLines } from "../../src/lib/catalog/listening";
import { practiceItems } from "../../src/lib/catalog/practice";
import { lessonExercises } from "../../src/lib/learning/beats";
import type { DialogueTurn, LessonExercise, PracticeTask } from "$lib/learning/types";
import { writeFileAtomic } from "../lib/json-file";
import { ROOT } from "../lib/paths";

const TOP = 1000;
const BANDS: Array<[number, number]> = [
  [1, 100],
  [101, 250],
  [251, 500],
  [501, 1000],
];
const FREQUENCY_FILES = [
  "nouns",
  "verbs",
  "adjectives",
  "adverbs",
  "conjunctions",
  "particles",
];
const REPORT_PATH = path.join(ROOT, "content", "frequency", "top-words-coverage.json");

type Source = "lesson" | "practice" | "episode";

interface Sighting {
  source: Source;
  heard: boolean;
  used: boolean;
}

interface Ranked {
  rank: number;
  lemma: string;
  partOfSpeech: string;
  count: number;
}

interface FrequencyFile {
  entries: Array<{ lemma: string; partOfSpeech: string; count: number }>;
}

function lower(value: string): string {
  return value.normalize("NFC").toLocaleLowerCase("sk");
}

/** SNK ranks each part of speech on its own; one list ranks them by corpus count. */
function topLemmas(): Ranked[] {
  const best = new Map<string, Omit<Ranked, "rank">>();
  for (const name of FREQUENCY_FILES) {
    const file = JSON.parse(
      readFileSync(path.join(ROOT, "content", "frequency", `${name}.json`), "utf8"),
    ) as FrequencyFile;
    for (const entry of file.entries) {
      const lemma = lower(entry.lemma);
      if (FREQUENCY_PUBLISH_BLOCKLIST.has(lemma)) continue;
      // Names (Slovensko, Fico) are not words a course teaches.
      if (/^\p{Lu}/u.test(entry.lemma)) continue;
      const current = best.get(lemma);
      if (!current || entry.count > current.count) {
        best.set(lemma, { lemma, partOfSpeech: entry.partOfSpeech, count: entry.count });
      }
    }
  }
  return [...best.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP)
    .map((entry, index) => ({ rank: index + 1, ...entry }));
}

/**
 * Forms word-tags cannot place: genitive plurals with an inserted vowel or a
 * soft stem, and plural peniaze, which SNK counts under the lemma peniaz.
 */
const EXTRA_LEMMAS: Record<string, string[]> = {
  novín: ["noviny"],
  peniaze: ["peniaz"],
  peňazí: ["peniaz", "peniaze"],
  služieb: ["služba"],
};

/** Every lemma a word can stand for: its tagged lemma and itself, and for nemať, mať as well. */
function lemmasOf(word: string, previous?: string, next?: string): string[] {
  const surface = lower(word);
  const out = new Set([surface, ...(EXTRA_LEMMAS[surface] ?? [])]);
  const tag = tagWord(surface, { previous, next });
  if (tag.lemma) out.add(lower(tag.lemma));
  if (!tag.lemma && surface.startsWith("ne") && surface.length > 4) {
    const positive = tagWord(surface.slice(2), { previous, next });
    if (positive.class === "verb" && positive.lemma) {
      out.add(lower(positive.lemma));
      out.add(`ne${lower(positive.lemma)}`);
    }
  }
  return [...out];
}

function words(text: string): string[] {
  return text.split(/[^\p{L}]+/u).filter(Boolean);
}

function hasClip(text: string, characterId: LessonCharacterId): boolean {
  const config = audioConfigForClip(text, characterId, hasAudioClip);
  return hasAudioClip(audioHash(text, config));
}

const seen = new Map<string, Sighting[]>();
const lemmaCache = new Map<string, string[]>();

function record(text: string | undefined, sighting: Sighting): void {
  if (!text) return;
  const tokens = words(text);
  const lemmas = new Set<string>();
  tokens.forEach((token, index) => {
    const key = `${tokens[index - 1] ?? ""}|${token}|${tokens[index + 1] ?? ""}`;
    let found = lemmaCache.get(key);
    if (!found) {
      found = lemmasOf(token, tokens[index - 1], tokens[index + 1]);
      lemmaCache.set(key, found);
    }
    for (const lemma of found) lemmas.add(lemma);
  });
  for (const lemma of lemmas) {
    const list = seen.get(lemma) ?? [];
    list.push(sighting);
    seen.set(lemma, list);
  }
}

function recordLine(line: DialogueTurn, source: Source): void {
  const spoken = line.audio?.transcript ?? line.slovak;
  const heard = hasClip(spoken, characterIdForSpeaker(line.speaker));
  record(line.slovak, { source, heard, used: line.speaker === "You" });
  for (const choice of line.sayChoices?.choices ?? []) {
    record(choice.label, { source, heard: false, used: true });
  }
  if (line.ask) {
    record(line.ask.prompt, { source, heard: false, used: false });
    for (const choice of line.ask.choices) {
      record(choice.label, {
        source,
        heard: false,
        used: choice.id === line.ask.answerId,
      });
    }
  }
}

function guideHeard(text: string): boolean {
  return hasClip(text, keyPhraseCharacterId());
}

function recordExercise(exercise: LessonExercise): void {
  if (exercise.type === "personal") {
    record(exercise.example, { source: "lesson", heard: false, used: true });
    return;
  }
  for (const line of exercise.context ?? []) recordLine(line, "lesson");
  record(exercise.promptSk, { source: "lesson", heard: false, used: false });
  const correction = exercise.feedback.correction;
  if (correction) {
    record(correction, { source: "lesson", heard: guideHeard(correction), used: false });
  }
  switch (exercise.type) {
    case "choice":
      for (const choice of exercise.choices) {
        if (!choice.label) continue;
        record(choice.label, {
          source: "lesson",
          heard: guideHeard(choice.label),
          used: choice.id === exercise.answerId,
        });
      }
      break;
    case "selectAll":
      for (const choice of exercise.choices) {
        record(choice.label, {
          source: "lesson",
          heard: guideHeard(choice.label),
          used: choice.correct,
        });
      }
      break;
    case "build": {
      const answer = exercise.answer.join(" ");
      record(answer, { source: "lesson", heard: false, used: true });
      break;
    }
    case "typed":
      record(exercise.answer, { source: "lesson", heard: false, used: true });
      break;
  }
}

/** Practice plays a clip for cloze cards only (clozeAudioSrcs). */
function recordPractice(task: PracticeTask): void {
  const practice = (text: string | undefined, used: boolean, heard = false) =>
    record(text, { source: "practice", heard, used });
  for (const line of task.context ?? []) recordLine(line, "practice");
  switch (task.type) {
    case "cloze": {
      const spoken = task.frame.replace("{}", task.answer);
      const heard = hasAudioClip(audioHash(spoken));
      practice(task.frame.replace("{}", " "), false, heard);
      practice(task.answer, true, heard);
      break;
    }
    case "choice":
      for (const choice of task.choices) {
        practice(choice.label, choice.id === task.answerId);
      }
      break;
    case "selectAll":
      for (const choice of task.choices) practice(choice.label, choice.correct);
      break;
    case "build":
      practice(task.answer.join(" "), true);
      break;
    case "typed":
      practice(task.answer, true);
      break;
    case "findMistake":
      practice(task.words.join(" "), false);
      practice(task.answer, true);
      break;
  }
}

function collect(): void {
  for (const lesson of lessons) {
    for (const line of lesson.scene) recordLine(line, "lesson");
    for (const phrase of lesson.keyPhrases) {
      const spoken = phrase.audio?.transcript ?? phrase.slovak;
      record(phrase.slovak, { source: "lesson", heard: guideHeard(spoken), used: false });
    }
    for (const exercise of lessonExercises(lesson)) recordExercise(exercise);
  }

  for (const item of practiceItems) recordPractice(item.task);

  for (const episode of listeningEpisodes) {
    for (const line of episodeLines(episode)) recordLine(line, "episode");
    for (const phrase of episode.vocabulary) {
      const spoken = phrase.audio?.transcript ?? phrase.slovak;
      record(phrase.slovak, {
        source: "episode",
        heard: guideHeard(spoken),
        used: false,
      });
    }
    for (const chapter of episode.chapters) {
      for (const check of chapter.checks) {
        record(check.prompt, { source: "episode", heard: false, used: false });
        record(check.gap, { source: "episode", heard: false, used: false });
        for (const choice of check.choices) {
          record(choice.label, {
            source: "episode",
            heard: false,
            used: choice.id === check.answerId,
          });
        }
      }
    }
  }
}

interface LemmaRow {
  rank: number;
  lemma: string;
  partOfSpeech: string;
  lesson: number;
  practice: number;
  episode: number;
  heard: number;
  used: number;
}

interface BandRow {
  band: string;
  words: number;
  met: number;
  heard: number;
  used: number;
  /** Met in a sentence with a clip: the target metric. */
  metPercent: number;
  heardPercent: number;
  usedPercent: number;
}

function percent(part: number, whole: number): number {
  return Math.round((part / whole) * 1000) / 10;
}

function bandRow(label: string, rows: LemmaRow[]): BandRow {
  const met = rows.filter((row) => row.lesson + row.practice + row.episode > 0).length;
  const heard = rows.filter((row) => row.heard > 0).length;
  const used = rows.filter((row) => row.used > 0).length;
  return {
    band: label,
    words: rows.length,
    met,
    heard,
    used,
    metPercent: percent(met, rows.length),
    heardPercent: percent(heard, rows.length),
    usedPercent: percent(used, rows.length),
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const missingIndex = args.indexOf("--missing");
  const missingUpTo = missingIndex >= 0 ? Number(args[missingIndex + 1] ?? TOP) : 0;

  collect();
  const rows: LemmaRow[] = topLemmas().map((entry) => {
    const sightings = seen.get(entry.lemma) ?? [];
    const count = (source: Source) =>
      sightings.filter((sighting) => sighting.source === source).length;
    return {
      rank: entry.rank,
      lemma: entry.lemma,
      partOfSpeech: entry.partOfSpeech,
      lesson: count("lesson"),
      practice: count("practice"),
      episode: count("episode"),
      heard: sightings.filter((sighting) => sighting.heard).length,
      used: sightings.filter((sighting) => sighting.used).length,
    };
  });

  const bands = [
    ...BANDS.map(([from, to]) =>
      bandRow(
        `${from}–${to}`,
        rows.filter((row) => row.rank >= from && row.rank <= to),
      ),
    ),
    bandRow("1–250", rows.slice(0, 250)),
    bandRow(`1–${TOP}`, rows),
  ];

  console.log("band        words   met   heard   used");
  for (const band of bands) {
    console.log(
      [
        band.band.padEnd(10),
        String(band.words).padStart(6),
        `${band.metPercent}%`.padStart(7),
        `${band.heardPercent}%`.padStart(7),
        `${band.usedPercent}%`.padStart(7),
      ].join(""),
    );
  }

  if (missingUpTo > 0) {
    const missing = rows.filter((row) => row.rank <= missingUpTo && row.heard === 0);
    console.log(`\nNot heard in a sentence, ranks 1–${missingUpTo} (${missing.length}):`);
    console.log(
      missing.map((row) => `${row.rank} ${row.lemma} (${row.partOfSpeech})`).join("\n"),
    );
  }

  await writeFileAtomic(
    REPORT_PATH,
    `${JSON.stringify({ bands, lemmas: rows }, null, 2)}\n`,
  );
}

await main();
