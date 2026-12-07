import { beforeAll, describe, expect, it } from "vitest";

import { distinctLearnerTexts } from "./learner-texts";

interface ContentRule {
  /** Keys whose text is a deliberately wrong form shown to the learner. */
  allowIn?: string[];
  /** The corrected wording, which the pattern must leave alone. */
  fixed?: string[];
  pattern: RegExp;
  rule: string;
  /** Wrong wording the pattern must catch, so a pattern that stops matching fails. */
  shipped: string[];
}

/**
 * Statements that once shipped wrong. Each pattern matches the wrong phrasing;
 * `rule` is what is true instead. Rules for a Slovak form skip it when it is
 * written as *form, a deliberate example of an error; **form** is bold and counts.
 */
const CONTENT_RULES: ContentRule[] = [
  {
    pattern: /\bnie\**\s+(?:attaches|joins)\b/iu,
    rule: "Verbs take the prefix ne- (nerozumiem, nemám); only present-tense byť keeps a separate nie: nie som, nie si, nie je, nie sme, nie ste, nie sú.",
    shipped: ["Nie attaches to the verb."],
  },
  {
    pattern: /\bput \**nie\** (?:with|on|before) the verb\b/iu,
    rule: "Verbs take the prefix ne-, not nie.",
    shipped: ["Put nie before the verb."],
  },
  {
    pattern: /\bdva\** (?:is|are|goes with|for)\b[^.;]*\bneuter\b/iu,
    rule: "Neuter nouns take dve (dve autá); dva is masculine inanimate (dva stoly) and men take dvaja.",
    shipped: ["Dva is masculine and neuter."],
  },
  {
    pattern:
      /\bpeople (?:take|keep) \**(?:môjho|tvojho|svojho|nášho|vášho|toho|tohto|tamtoho)\b/iu,
    rule: "In the accusative singular, masculine nouns for people and animals take toho/môjho (toho psa, môjho psa).",
    shipped: ["People take môjho / toho."],
  },
  {
    pattern:
      /\**(?:môjho|tvojho|svojho|nášho|vášho|toho|tohto|tamtoho)\** (?:is|are) (?:only )?for people\b/iu,
    rule: "Toho/môjho is the accusative singular for people and animals alike (toho psa).",
    shipped: ["Toho is only for people."],
  },
  {
    pattern: /\b(?:toho|môjho) for people, \**(?:ten|môj)\** for things\b/iu,
    rule: "Toho/môjho covers people and animals in the accusative singular.",
    shipped: ["Toho for people, ten for things."],
  },
  {
    pattern: /\bin the accusative, masculine nouns for people change\b/iu,
    rule: "Masculine nouns for people and animals change in the accusative singular.",
    shipped: ["In the accusative, masculine nouns for people change."],
  },
  {
    pattern: /^masculine, a person$/iu,
    rule: "The accusative singular toho/tohto/tamtoho covers people and animals: label it a person or animal.",
    shipped: ["masculine, a person"],
  },
  {
    pattern: /\binstrumental, with one person\b/iu,
    rule: "Tým/týmto/tamtým is the masculine and neuter instrumental singular, for people and things; feminine is tou.",
    shipped: ["Instrumental, with one person: tým."],
  },
  {
    pattern: /\**tým\** is (?:the )?instrumental singular\b/iu,
    rule: "Tým is the masculine and neuter instrumental singular; feminine is tou (s tou ženou).",
    shipped: ["**Tým** is the instrumental singular."],
  },
  {
    pattern: /\bto\** never changes\b/iu,
    rule: "Only presentational to (To je …, To sú …) stays to; elsewhere to declines: o tom, s tým, bojím sa toho.",
    shipped: ["To never changes."],
  },
  {
    pattern: /\bdoes the job of (?:english )?[“"]the[”"]/iu,
    rule: "Slovak has no articles; ten is a demonstrative, not a stand-in for “the”.",
    shipped: ["Ten does the job of English “the”."],
  },
  {
    pattern: /(?<!\p{L})(?:ísť|chodiť)(?!\p{L})[^.]{0,80}\bdifferent aspect\b/iu,
    rule: "Ísť and chodiť are both imperfective; they differ in one trip versus habit, not aspect.",
    shipped: ["Ísť and chodiť go to the same destination, with a different aspect."],
  },
  {
    pattern: /\bwhat moves to the front\b/iu,
    rule: "In Slovak the new or emphasized information comes last.",
    shipped: ["What moves to the front receives emphasis."],
  },
  {
    pattern: /\btools[^.]{0,40}especially after \**s\** or \**so\**/iu,
    rule: "Company takes s/so + instrumental; a tool or means takes the bare instrumental: píšem perom.",
    shipped: ["Tools and means, especially after s or so."],
  },
  {
    pattern: /\bduration uses \**o\** \+ accusative\b/iu,
    rule: "O + accusative is “in X time from now” (o dve hodiny); a duration is a bare accusative (dve hodiny).",
    shipped: ["Duration uses o + accusative."],
  },
  {
    pattern: /\**so\** comes only before\b/iu,
    rule: "So also appears before some clusters and pronouns: so psom, so mnou.",
    shipped: ["So comes only before s and z."],
  },
  {
    pattern: /\bcaron marks[^.]*\bvowels\b/iu,
    rule: "The caron (mäkčeň) marks consonants only; ä has two dots and ô a vokáň.",
    shipped: ["The caron marks soft vowels."],
  },
  {
    pattern: /\brokov\** after the number\b|\broky\** goes with 2, 3,? and 4\b/iu,
    rule: "1 rok, 2–4 roky, 5+ rokov; compounds take rokov too: dvadsaťdva rokov.",
    shipped: ["Use rokov after the number.", "Roky goes with 2, 3 and 4."],
  },
  {
    pattern: /\+ number \+ \**eur\b/iu,
    rule: "Euro agrees with the number: jedno euro, dve eurá, päť eur.",
    shipped: ["Stojí to + number + eur."],
  },
  {
    pattern: /\bdačo\** is (?:eastern|dialect)/iu,
    rule: "KSSJ and SSSJ list dačo without a label: it is standard Slovak.",
    shipped: ["Dačo is eastern Slovak."],
  },
  {
    pattern: /\bch\b[^.]{0,40}\bbreathy\b/iu,
    rule: "Ch is one rough sound at the back of the mouth, as in Scottish loch, not a breathy h.",
    shipped: [
      "Read each marked letter clearly, then make ch as one breathy sound instead of pausing between c and h.",
    ],
    fixed: [
      "Read each marked letter clearly, then make ch as one rough sound at the back of the mouth, as in Scottish loch or German Bach, instead of pausing between c and h.",
    ],
  },
  {
    pattern: /\blast letter is (?:only )?a hint\b/iu,
    rule: "The last letter gives the gender of most nouns; learn the exceptions with theirs: hrdina, noc, dievča.",
    shipped: ["The last letter is a hint, not a rule. Learn each noun with its gender."],
    fixed: [
      "The last letter gives the gender of most nouns. Learn the exceptions with their gender: hrdina, noc, dievča.",
    ],
  },
  {
    pattern: /\bmasculine (?:nouns for )?people take \**-ovi\b/iu,
    rule: "Masculine nouns for people and animals take -ovi: bratovi, psovi.",
    shipped: [
      "Masculine people take **-ovi**, other masculine and neuter nouns **-u**, feminine nouns **-e**.",
      "Masculine people take **-ovi**. Other singular nouns take **-e**; after **k**, **g**, **h**, and **ch**, masculine nouns take **-u**: **v parku**.",
    ],
    fixed: [
      "Masculine nouns for people and animals take **-ovi** (**bratovi**, **psovi**); other masculine nouns and neuter nouns take **-u**.",
    ],
  },
  {
    pattern:
      /\b(?:does not|doesn't|never) (?:normally )?sits? separately before a (?:finite )?verb\b/iu,
    rule: "The present of byť keeps a separate nie: nie som, nie je, nie sú.",
    shipped: [
      "Nie can stand alone as “no,” but it does not normally sit separately before a finite verb.",
    ],
    fixed: [
      "The present of byť is the exception and stays two words: nie som, nie si, nie je, nie sme, nie ste, nie sú. On its own, nie means “no.”",
    ],
  },
  {
    pattern: /\bfor many feminine nouns, the accusative\b/iu,
    rule: "Feminine nouns in -a and masculine nouns for people and animals change in the accusative; most other singular nouns keep the nominative.",
    shipped: [
      "For many feminine nouns, the accusative ending differs from the nominative. Learn the object form inside a complete phrase.",
    ],
    fixed: [
      "Feminine nouns in **-a** (**káva → kávu**) and masculine nouns for people and animals (**brat → brata**) change in the accusative; most other singular nouns keep the nominative form.",
    ],
  },
  {
    pattern: /\bthe hand is near\b[^.]*\bbut Slovak looks ahead\b/iu,
    rule: "At a quarter to, the hour hand is already close to the next hour, and Slovak names that hour.",
    shipped: [
      "For quarter to seven, name **sedem** after **na** — the hand is near **6**, but Slovak looks ahead.",
    ],
    fixed: [
      "For quarter to seven, name **sedem** after **na** — the hour hand is already close to **7**, and Slovak names that hour.",
    ],
  },
  {
    pattern:
      /(?:(?:naš|vaš|moj|tvoj|svoj)ich|t(?:amt)?ých(?:to)?)\** is genitive or locative\b/iu,
    rule: "Named without a noun, našich, mojich, tých are also the accusative plural of masculine nouns for people: vidím našich priateľov. “The genitive or locative form” is fine for one noun that isn't.",
    shipped: ["**Našich** is genitive or locative."],
    fixed: [
      "**Našich** is genitive, accusative or locative.",
      "**Vašich** is the genitive or locative form.",
    ],
  },
  {
    pattern: /\banimals?\b[^.]*\binanimate in (?:the )?plural\b/iu,
    rule: "Animals are animate in the singular and take the plural forms of things: vidím dobré psy.",
    shipped: [
      "Animals usually behave like animate in singular but often inanimate in plural.",
    ],
    fixed: [
      "Animals are animate in the singular but take the plural forms of things: `dobré psy`, `vidím dobré psy`.",
    ],
  },
  {
    // The oni gloss "men or mixed groups — ony for women…" describes the pronoun and stays.
    pattern: /\bmen,? or (?:a )?mixed groups?\b(?![^.]*\bony\b)/iu,
    rule: "The plural -i goes with masculine nouns for people, whoever is in the group: mladí ľudia for a group of young women.",
    shipped: [
      "Masculine personal means a group of men, or a mixed group: moji bratia, naši rodičia, moji kolegovia.",
      "Men or mixed groups take **-i** in the plural: **moji priatelia**.",
      "**Študenti** are men or a mixed group, so **vaši**, not **vaše**.",
    ],
    fixed: [
      "**Študenti** is a masculine noun for people, so **vaši**, not **vaše**.",
      "they (men or mixed groups — ony for women, children, things)",
      "Oni for men or mixed groups, ony for women, children and things.",
    ],
  },
  {
    pattern: /\bfollows? (?:its|the) noun\b(?!'s)/iu,
    rule: "A demonstrative or possessive agrees with its noun and comes before it: tomu chlapcovi.",
    shipped: [
      "**Pomáhať** (to help) takes the dative, and the demonstrative follows its noun: **tomu chlapcovi**.",
      "On its own, to means this, that, or it, and it never changes. Only the verb follows the noun: To je môj brat.",
    ],
    fixed: [
      "**Pomáhať** (to help) takes the dative, and the demonstrative takes the same case: **tomu chlapcovi**.",
      "On its own, to means this, that, or it, and it never changes. Only the verb changes, je for one and sú for more: To je môj brat.",
    ],
  },
  {
    pattern: /\bto je\b[^.]*\bto introduce someone\b/iu,
    rule: "To je …, to sú … says who or what something is, for people and things alike.",
    shipped: ["To je …, to sú … to introduce someone"],
    fixed: ["To je …, to sú …: saying who or what it is"],
  },
  {
    allowIn: ["wrong"],
    pattern: /(?<!\p{L})(?<!(?<!\*)\*)nieje\b/iu,
    rule: "Nie je is two words.",
    shipped: ["Ono nieje doma."],
  },
  {
    allowIn: ["wrong"],
    pattern: /(?:^|[\s(„"])v štvrt(?:ok|ku|kom|ky|kami)\b/iu,
    rule: "Use vo before štvrtok: vo štvrtok.",
    shipped: ["Prídem v štvrtok."],
  },
  {
    // Proper names keep their Czech spelling (Dvořák), so only common words count.
    allowIn: ["wrong"],
    pattern: /(?<!\p{L})(?<!(?<!\*)\*)\p{Ll}\p{L}*[řěů]/u,
    rule: "Czech letter in Slovak text.",
    shipped: ["To je pěkné."],
  },
];

/**
 * A long syllable makes the next one short inside a word: čítam, krásna, krásnym,
 * lúkach, píšu. Matches a long vowel or diphthong, its consonants, then a long
 * ending. A lone * before the word marks a deliberate error and skips it.
 */
const RHYTHMIC_LAW =
  /(?<!\p{L})(?<!(?<!\*)\*)\p{L}*?(?:[áéíóúýô]|i[aeu])([^\P{L}aáäeéiíoóôuúyý]+)(?:á|é|ú|ý|ého|ému|ým|ých|ými|ám|ách|áš|áme|áte|ím|íš|íme|íte)(?!\p{L})/giu;

/**
 * Instrumental pronouns keep -ím and -ým after a long syllable (niečím, niekým),
 * neuter -ie nouns keep -ím (lístie → lístím), and loanwords keep their own
 * length (protégé).
 */
const RHYTHMIC_EXCEPTIONS = new Set([
  "niečím",
  "ničím",
  "čímsi",
  "hocičím",
  "niekým",
  "nikým",
  "kýmsi",
  "hocikým",
  "lístím",
  "protégé",
]);

/** A consonant run with r or l inside (ú-pl-ný) holds its own syllable, so the law skips it. */
function hasSyllabicLiquid(consonants: string): boolean {
  return /[^\P{L}lrĺŕ][lrĺŕ][^\P{L}lrĺŕ]/u.test(consonants);
}

function rhythmicLawBreaks(text: string): string[] {
  return [...text.matchAll(RHYTHMIC_LAW)]
    .filter(([word, consonants]) => {
      if (RHYTHMIC_EXCEPTIONS.has(word.toLocaleLowerCase("sk"))) return false;
      return !hasSyllabicLiquid(consonants ?? "");
    })
    .map(([word]) => word);
}

describe("content rule patterns", () => {
  it("match the wording that shipped", () => {
    const missed = CONTENT_RULES.flatMap(({ pattern, shipped }) =>
      shipped.filter((text) => !pattern.test(text)).map((text) => `${pattern}: ${text}`),
    );
    expect(missed).toEqual([]);
  });

  it("leave the corrected wording alone", () => {
    const flagged = CONTENT_RULES.flatMap(({ fixed = [], pattern }) =>
      fixed.filter((text) => pattern.test(text)).map((text) => `${pattern}: ${text}`),
    );
    expect(flagged).toEqual([]);
  });

  it("finds a long ending after a long syllable, bold or plain", () => {
    expect(
      rhythmicLawBreaks(
        "krásná krásné krásnú krásným krásný múdrého čítám píšú lúkách **Krásný** deň",
      ),
    ).toEqual([
      "krásná",
      "krásné",
      "krásnú",
      "krásným",
      "krásný",
      "múdrého",
      "čítám",
      "píšú",
      "lúkách",
      "Krásný",
    ]);
  });

  it("leaves the right forms, exceptions and starred errors alone", () => {
    expect(
      rhythmicLawBreaks(
        "krásna krásne krásnu krásnym lúkach čítam píšu chvália úplný niečím niekým *krásný",
      ),
    ).toEqual([]);
    expect(CONTENT_RULES.filter(({ pattern }) => pattern.test("*nieje *pěkné"))).toEqual(
      [],
    );
  });
});

describe("learner-facing content rules", () => {
  // Building every learner text takes seconds, more while the full suite shares the machine.
  beforeAll(() => {
    distinctLearnerTexts();
  }, 60_000);

  it("does not repeat statements that once shipped wrong", () => {
    const problems = new Map<string, string>();
    for (const { key, path, text } of distinctLearnerTexts()) {
      for (const { allowIn, pattern, rule } of CONTENT_RULES) {
        if (allowIn?.includes(key) || !pattern.test(text)) continue;
        const problem = `"${text}" → ${rule}`;
        if (!problems.has(problem)) problems.set(problem, `${path}: ${problem}`);
      }
    }
    expect([...problems.values()]).toEqual([]);
  });

  it("keeps the rhythmic law: no two long syllables in a row", () => {
    const problems = new Map<string, string>();
    for (const { key, path, text } of distinctLearnerTexts()) {
      if (key === "wrong") continue;
      for (const word of rhythmicLawBreaks(text)) {
        if (!problems.has(word)) problems.set(word, `${path}: ${word} in "${text}"`);
      }
    }
    expect([...problems.values()]).toEqual([]);
  });
});
