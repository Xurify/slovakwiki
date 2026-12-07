import { describe, expect, it } from "vitest";

import exceptionsJson from "../../../content/dictionary/noun-gender-exceptions.json";
import {
  assignNounGender,
  genderFromEnding,
  type NounGenderExceptions,
} from "../../../scripts/dictionary/noun-gender-rules";
import { NOUNS as DEMONSTRATIVE_NOUNS } from "$lib/learning/demonstratives/paradigm";
import {
  NOUNS as POSSESSIVE_NOUNS,
  type GrammaticalCase,
  type Slot,
} from "$lib/learning/possessives/paradigm";
import { THING_WORDS, type ThingWord } from "$lib/stick-figure/thing-words";
import { words } from "./entries";
import { learnerPairs } from "./learner-texts";
import { searchFormsForLemma } from "./search/forms";
import { ANIMAL_MASCULINES, IRREGULAR_NOUNS } from "./search/forms-irregulars";
import type { CaseForms, NounGender } from "./types";

const exceptions = exceptionsJson as NounGenderExceptions;
const nouns = words.filter((word) => word.category === "Nouns");
const nounLemmas = new Set(nouns.map((noun) => noun.slovak));

/** Lemma → gender, for lemmas every noun entry agrees on. */
const dictionaryGender = new Map<string, NounGender>();
for (const lemma of nounLemmas) {
  const genders = new Set(
    nouns.filter((noun) => noun.slovak === lemma).map((noun) => noun.gender),
  );
  const [gender] = genders;
  if (genders.size === 1 && gender) dictionaryGender.set(lemma, gender);
}

/**
 * A masculine noun without an exception defaults to inanimate, so the gender
 * rule cannot tell a hare from a hat. Its English gloss can.
 */
const ANIMAL_GLOSS_WORDS = new Set(
  [
    "animal bird insect beetle bug butterfly moth spider ant bee wasp fly mosquito worm",
    "snail fish carp pike trout shark whale dolphin snake frog toad lizard crocodile",
    "dog puppy cat kitten tomcat horse stallion colt foal donkey mule bull ox calf pig boar ram",
    "goat wolf fox bear lion tiger leopard elephant monkey ape camel deer stag hare",
    "rabbit squirrel hedgehog mouse rat mole bat beaver badger rooster cockerel cock",
    "turkey pigeon dove eagle hawk falcon owl crow raven sparrow swan gander drake",
    "stork parrot penguin seal",
  ]
    .join(" ")
    .split(" "),
);
const LIVING_GLOSS_WORDS = new Set([
  ...ANIMAL_GLOSS_WORDS,
  ...[
    "man boy person friend enemy neighbour guest client customer patient traveller",
    "smoker driver worker player fan member citizen",
  ]
    .join(" ")
    .split(" "),
]);

/** Masculine inanimate nouns whose gloss names a living thing. */
const INANIMATE_DESPITE_GLOSS: Record<string, string> = {
  dobytok: "a collective: the herd, not one animal",
  hmyz: "a collective: insects as a class",
  koč: "the coach, not the horses",
  ľud: "a collective: the people of a nation",
  terč: "the target, not the bull",
};

const CASES = [
  "nominative",
  "genitive",
  "dative",
  "accusative",
  "locative",
  "instrumental",
] as const satisfies readonly GrammaticalCase[];

type Forms = Record<GrammaticalCase, string>;

/**
 * What every noun of a slot shares, whichever pattern it follows: chlap and
 * hrdina, dub and stroj, žena, ulica, dlaň and kosť, mesto, srdce, vysvedčenie
 * and dievča.
 */
function paradigmSlips(slot: Slot, forms: Forms): string[] {
  const { nominative, genitive, dative, accusative, locative, instrumental } = forms;
  const bySlot: Record<Slot, [boolean, string][]> = {
    "masculine-animate": [
      [accusative === genitive, "accusative is the genitive"],
      [dative === locative, "dative is the locative"],
      [instrumental.endsWith("om"), "instrumental ends in -om"],
    ],
    "masculine-inanimate": [
      [accusative === nominative, "accusative is the nominative"],
      [dative.endsWith("u"), "dative ends in -u"],
      [instrumental.endsWith("om"), "instrumental ends in -om"],
    ],
    feminine: [
      [dative === locative, "dative is the locative"],
      [instrumental.endsWith("ou"), "instrumental ends in -ou"],
      [
        nominative.endsWith("a") ? accusative.endsWith("u") : accusative === nominative,
        "accusative ends in -u, or is the nominative when that has no -a",
      ],
    ],
    neuter: [
      [accusative === nominative, "accusative is the nominative"],
      [dative.endsWith("u"), "dative ends in -u"],
      [instrumental.endsWith("m"), "instrumental ends in -m"],
    ],
    "plural-personal": [
      [accusative === genitive, "accusative is the genitive"],
      [dative.endsWith("m"), "dative ends in -m"],
      [locative.endsWith("ch"), "locative ends in -ch"],
      [instrumental.endsWith("mi"), "instrumental ends in -mi"],
    ],
    plural: [
      [accusative === nominative, "accusative is the nominative"],
      [dative.endsWith("m"), "dative ends in -m"],
      [locative.endsWith("ch"), "locative ends in -ch"],
      [instrumental.endsWith("mi"), "instrumental ends in -mi"],
    ],
  };
  return bySlot[slot].filter(([holds]) => !holds).map(([, rule]) => rule);
}

function caseForms(forms: CaseForms): Forms {
  return Object.fromEntries(CASES.map((name, index) => [name, forms[index]])) as Forms;
}

/** Nominative, accusative and instrumental -ý/-á/-é and -í/-ia/-ie forms of every adjective. */
function adjectiveGenders(): Map<string, "masculine" | "feminine" | "neuter"> {
  const notAdjective = new Set<string>();
  for (const word of words) {
    const lower = word.slovak.toLocaleLowerCase("sk");
    if (word.category === "Adverbs") notAdjective.add(lower);
    if (word.category === "Verbs") {
      for (const form of searchFormsForLemma(word.slovak, "Verbs")) {
        notAdjective.add(form.toLocaleLowerCase("sk"));
      }
    }
  }

  const genders = new Map<string, "masculine" | "feminine" | "neuter">();
  for (const adjective of words.filter((word) => word.category === "Adjectives")) {
    const match = /^(.+?)(ý|y|í|i)$/u.exec(adjective.slovak.toLocaleLowerCase("sk"));
    if (!match) continue;
    const [, stem, ending] = match;
    const endings = {
      i: ["i", "a", "e"],
      y: ["y", "a", "e"],
      í: ["í", "ia", "ie"],
      ý: ["ý", "á", "é"],
    }[ending!]!;
    (["masculine", "feminine", "neuter"] as const).forEach((gender, index) => {
      const form = `${stem}${endings[index]}`;
      if (!notAdjective.has(form)) genders.set(form, gender);
    });
  }
  return genders;
}

describe("Slovak data invariants", () => {
  it("gives every noun the gender its ending or the reviewed exceptions assign", () => {
    const wrong = nouns.flatMap((noun) => {
      const assigned = assignNounGender(noun.slovak, exceptions);
      return assigned.gender === noun.gender &&
        assigned.pluralOnlyGender === noun.pluralOnlyGender
        ? []
        : [
            `${noun.slovak}: ${noun.pluralOnlyGender ?? noun.gender ?? "no gender"} in the dictionary, ${assigned.pluralOnlyGender ?? assigned.gender ?? "none"} by rule`,
          ];
    });
    expect(wrong).toEqual([]);
  });

  it("files masculine nouns for people and animals as animate", () => {
    const living = new RegExp(`\\b(?:${[...LIVING_GLOSS_WORDS].join("|")})s?\\b`, "u");
    const wrong = nouns
      .filter(
        ({ english, gender, slovak }) =>
          gender === "masculine-inanimate" &&
          living.test(english.toLocaleLowerCase("en")) &&
          !(slovak in INANIMATE_DESPITE_GLOSS),
      )
      .map(({ english, slovak }) => `${slovak} (${english})`);
    expect(wrong).toEqual([]);
  });

  it("gives every masculine animal the plural of things", () => {
    const animal = new RegExp(`\\b(?:${[...ANIMAL_GLOSS_WORDS].join("|")})s?\\b`, "u");
    const missing = nouns
      .filter(
        ({ english, gender, slovak }) =>
          gender === "masculine-animate" &&
          animal.test(english.toLocaleLowerCase("en")) &&
          !ANIMAL_MASCULINES.has(slovak) &&
          !(slovak in IRREGULAR_NOUNS),
      )
      .map(({ english, slovak }) => `${slovak} (${english})`);
    expect(missing).toEqual([]);
  });

  it("files a lemma under the part of speech its ending allows", () => {
    const wrong = words.flatMap(({ category, slovak }) => {
      if (category === "Verbs" && !/ť(?: s[ai])?$/u.test(slovak)) {
        return [`${slovak}: a verb lemma is the infinitive in -ť`];
      }
      if (
        category === "Adjectives" &&
        !/(?:[ýyíi]|ov|in)$/u.test(slovak) &&
        !["rád", "nerád", "super"].includes(slovak)
      ) {
        return [
          `${slovak}: an adjective lemma ends in -ý, -y, -í, -i, or -ov or -in for an owner`,
        ];
      }
      return [];
    });
    expect(wrong).toEqual([]);
  });

  it("gives a plural-only gender to plural-only nouns and to nothing else", () => {
    const wrong = nouns
      .filter(
        (noun) => (noun.gender === "plural-only") !== Boolean(noun.pluralOnlyGender),
      )
      .map((noun) => `${noun.slovak}: ${noun.gender} / ${noun.pluralOnlyGender}`);
    expect(wrong).toEqual([]);
  });

  it("lists only dictionary nouns as gender exceptions, and only where the ending gets them wrong", () => {
    const groups = [
      "masculine-animate",
      "masculine-inanimate",
      "feminine",
      "neuter",
    ] as const;
    const listed = [
      ...groups.flatMap((group) => exceptions[group]),
      ...Object.keys(exceptions["plural-only"]),
      ...Object.keys(exceptions.unset),
    ];
    const stale = listed.filter((lemma) => !nounLemmas.has(lemma));
    const redundant = groups.flatMap((group) =>
      exceptions[group]
        .filter((lemma) => genderFromEnding(lemma) === group)
        .map((lemma) => `${lemma} (${group})`),
    );
    expect({ redundant, stale }).toEqual({ redundant: [], stale: [] });
  });

  it("declines every case table the way its gender does", () => {
    const tables = [
      ...[...POSSESSIVE_NOUNS, ...DEMONSTRATIVE_NOUNS].map(({ forms, id, slot }) => ({
        forms,
        name: id,
        slot,
      })),
      ...words.flatMap(({ declension, gender, slovak }) =>
        declension && gender && gender !== "plural-only"
          ? [
              { forms: caseForms(declension.singular), name: slovak, slot: gender },
              {
                forms: caseForms(declension.plural),
                name: `${slovak} (plural)`,
                slot: gender === "masculine-animate" ? "plural-personal" : "plural",
              } as const,
            ]
          : [],
      ),
    ];
    const slips = tables.flatMap(({ forms, name, slot }) =>
      paradigmSlips(slot, forms).map((rule) => `${name} (${slot}): ${rule}`),
    );

    expect(tables.length).toBeGreaterThan(30);
    expect(slips).toEqual([]);
  });

  it("gives case-table and scene nouns the dictionary's gender", () => {
    const tableNouns = [...POSSESSIVE_NOUNS, ...DEMONSTRATIVE_NOUNS]
      .filter(({ slot }) => !slot.startsWith("plural"))
      .map(({ forms, slot }) => ({ gender: slot, lemma: forms.nominative }));
    const things = (Object.values(THING_WORDS) as ThingWord[])
      .filter((thing) => !thing.plural)
      .map(({ gender, lemma, word }) => ({ gender, lemma: lemma ?? word }));

    const wrong = [...tableNouns, ...things].flatMap(({ gender, lemma }) => {
      const dictionary = dictionaryGender.get(lemma);
      return dictionary && dictionary !== gender
        ? [`${lemma}: ${gender}, dictionary ${dictionary}`]
        : [];
    });
    expect(wrong).toEqual([]);
  });

  it("agrees an adjective with the noun right after it in every learner line", () => {
    const adjectives = adjectiveGenders();
    const nounGenders = new Map(
      [...dictionaryGender].map(([lemma, gender]) => [
        lemma.toLocaleLowerCase("sk"),
        gender,
      ]),
    );
    const disagreements = new Set<string>();
    let checked = 0;

    for (const { path, slovak } of learnerPairs()) {
      const tokens = slovak.split(/\s+/u);
      for (let index = 0; index + 1 < tokens.length; index++) {
        const adjective = tokens[index]!.replace(/^[„"(*]+/u, "").toLocaleLowerCase("sk");
        if (/[^\p{L}]$/u.test(adjective)) continue;
        const noun = tokens[index + 1]!.replace(/[*.,!?;:"“”)]+$/u, "").toLocaleLowerCase(
          "sk",
        );
        const adjectiveGender = adjectives.get(adjective);
        const nounGender = nounGenders.get(noun);
        if (!adjectiveGender || !nounGender || nounGender === "plural-only") continue;

        checked++;
        const want = nounGender.startsWith("masculine") ? "masculine" : nounGender;
        if (adjectiveGender !== want) {
          disagreements.add(`${adjective} ${noun} (${nounGender}): ${slovak} — ${path}`);
        }
      }
    }

    expect(checked).toBeGreaterThan(10_000);
    expect([...disagreements]).toEqual([]);
  });
});
