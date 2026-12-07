import { beforeAll, describe, expect, it } from "vitest";

import {
  appointmentAnswersForTime,
  englishTimeGloss,
  QUARTERS,
} from "$lib/learning/time/clock";

import { learnerPairs, distinctLearnerTexts } from "./learner-texts";

interface FormRule {
  /** The same lines after the fix: the pattern must leave them alone. */
  fixed: string[];
  pattern: RegExp;
  rule: string;
  /** Lines that shipped with the mistake: the pattern must catch every one. */
  shipped: string[];
}

/**
 * Starts a Slovak word. A lone * before it marks a deliberate error (*neni) and
 * skips it; ** is bold and counts. The apostrophe keeps English "Anna's" out.
 */
const W = String.raw`(?<![\p{L}'’])(?<!(?<!\*)\*)`;
const E = String.raw`(?!\p{L})`;

function word(body: string, flags = "u"): RegExp {
  return new RegExp(`${W}(?:${body})`, flags);
}

const UNITS = "jeden|jedna|jedno|dva|dve|tri|štyri|päť|šesť|sedem|osem|deväť";
const TENS =
  "dvadsať|tridsať|štyridsať|päťdesiat|šesťdesiat|sedemdesiat|osemdesiat|deväťdesiat";
const HOURS = `${UNITS}|desať|jedenásť|dvanásť`;

/** Slovak forms that shipped wrong. Each pattern is the general rule, not the one line. */
const FORM_RULES: FormRule[] = [
  {
    pattern: word(String.raw`[Vv]\s+[vfVF]`),
    rule: "Use vo before a word starting with v or f: vo vitríne, vo finále.",
    shipped: [
      "Strieborná medaila visí v vitríne.",
      "V finále porazili favorita o jeden gól.",
      "Študenti trénujú v virtuálnom laboratóriu.",
      "Klubový dres si môžete kúpiť v fanúšikovskom obchode.",
      "Majetkový podiel v firme jej zostal aj po odchode.",
    ],
    fixed: [
      "Strieborná medaila visí vo vitríne.",
      "Vo finále porazili favorita o jeden gól.",
      "Študenti trénujú vo virtuálnom laboratóriu.",
      "Klubový dres si môžete kúpiť vo fanúšikovskom obchode.",
      "Majetkový podiel vo firme jej zostal aj po odchode.",
    ],
  },
  {
    pattern: word(String.raw`[Ss]\s+(?:[szšžSZŠŽ]|mnou${E})`),
    rule: "Use so before s, z, š, ž and mnou: so šéfom, so zemiakmi, so mnou.",
    shipped: [
      "S šéfom sme prešli plán na budúci kvartál.",
      "Viedenský rezeň podávajú s zemiakovým šalátom.",
      "Vatikánske záhrady sú prístupné s sprievodcom.",
    ],
    fixed: [
      "So šéfom sme prešli plán na budúci kvartál.",
      "Viedenský rezeň podávajú so zemiakovým šalátom.",
      "Vatikánske záhrady sú prístupné so sprievodcom.",
    ],
  },
  {
    pattern: word(String.raw`[Zz]\s+(?:[szšžSZŠŽ]|mňa${E})`),
    rule: "Use zo before s, z, š, ž and mňa: zo starých, zo Žiliny, zo mňa.",
    shipped: [
      "Z starých fotiek vytvorila album pre rodinu.",
      "Z Žiliny vedie rýchla cesta do Tatier.",
      "Priatelia z Žiliny prídu k nám na víkend.",
      "Chlap z susedstva pomohol odpratať sneh.",
    ],
    fixed: [
      "Zo starých fotiek vytvorila album pre rodinu.",
      "Zo Žiliny vedie rýchla cesta do Tatier.",
      "Priatelia zo Žiliny prídu k nám na víkend.",
      "Chlap zo susedstva pomohol odpratať sneh.",
    ],
  },
  {
    pattern: word(String.raw`[Kk]\s+[kgKG]`),
    rule: "Use ku before k and g: ku garáži, ku kamarátovi.",
    shipped: ["Auto išlo vzad k garáži."],
    fixed: ["Auto išlo vzad ku garáži."],
  },
  {
    pattern: word(
      [
        "kytar",
        "vodítk",
        "statečn",
        "cieľuj",
        "loňsk",
        "ukľudn",
        "poušť",
        "sklid",
        "oblékl",
        "zákoník",
        "opriel",
        `krán(?:u|e|om|y|ov|mi|och)?${E}`,
        `zohn(?:ám|áš|á|áme|áte|ajú)${E}`,
        "(?:za)?tlesk",
        "(?:od|za|z|na|pre|vy|po)?meril",
        String.raw`\p{L}*tekl`,
        String.raw`\p{L}*vezl`,
        "tref[ií]",
        `nen[ií]${E}`,
        `susedi${E}`,
        `orchestr${E}`,
        "rodiče",
      ].join("|"),
      "iu",
    ),
    rule: "Czech word in Slovak text: gitara, vôdzka, statočne, cieli, vlaňajší, upokojiť, púšť, zožať, obliekla, zákon, oprel, kohútik, zoženiem, tlieskať, meral, tiekla, viezli, trafiť, nie je, susedia, orchester, rodičia.",
    shipped: [
      "Na scéne sa objavil spevák s kytarou.",
      "Pes ťahá majiteľa za vodítko do parku.",
      "S ťažkou situáciou sa vyrovnala statečne.",
      "Vzdelávací program cieľuje na učiteľov.",
      "Ceny sa približujú loňskej úrovni.",
      "Mierny tón v hlase ukľudnil deti.",
      "Egyptský poušťný vietor priniesol piesok až do mesta.",
      "Jej vystúpenie na festivale sklidilo veľký potlesk.",
      "Ružový sveter si oblékla na jar.",
      "Trestný zákoník upravuje tieto skutky.",
      "Opriel sa o stenu a vydýchol si.",
      "Napĺňala fľašu vodou z kránu.",
      "Kde zohnám náhradný diel na bicykel?",
      "Diváci zatleskali po poslednej scéne.",
      "Lekár jej odmeril krvný tlak v ambulancii.",
      "Slza jej stekla po líci počas filmu.",
      "Surový materiál dovezli z Poľska.",
      "Lopta trefila priečku a odrazila sa von.",
      "Tom neni ženatý.",
      "Susedi zavolali policajnú hliadku po hluku.",
      "Orchestr zohral celú skladbu bez prestávky.",
      "Rodiče každý deň zabezpečujú obedy pre deti.",
    ],
    fixed: [
      "Na scéne sa objavil spevák s gitarou.",
      "Pes ťahá majiteľa za vôdzku do parku.",
      "S ťažkou situáciou sa vyrovnala statočne.",
      "Vzdelávací program cieli na učiteľov.",
      "Ceny sa približujú vlaňajšej úrovni.",
      "Mierny tón v hlase upokojil deti.",
      "Egyptský púštny vietor priniesol piesok až do mesta.",
      "Jej vystúpenie na festivale zožalo veľký potlesk.",
      "Ružový sveter si obliekla na jar.",
      "Trestný zákon upravuje tieto skutky.",
      "Oprel sa o stenu a vydýchol si.",
      "Napĺňala fľašu vodou z kohútika.",
      "Kde zoženiem náhradný diel na bicykel?",
      "Diváci zatlieskali po poslednej scéne.",
      "Lekár jej odmeral krvný tlak v ambulancii.",
      "Slza jej stiekla po líci počas filmu.",
      "Surový materiál doviezli z Poľska.",
      "Lopta trafila priečku a odrazila sa von.",
      "Tom nie je ženatý.",
      "Susedia zavolali policajnú hliadku po hluku.",
      "Orchester zohral celú skladbu bez prestávky.",
      "Rodičia každý deň zabezpečujú obedy pre deti.",
    ],
  },
  {
    pattern: word(String.raw`(?:ne|po|naj)?z[ptk]\p{L}`, "iu"),
    rule: "Slovak writes s- before p, t and k: stratiť, skúsiť, spať; zt-, zk- and zp- are Czech.",
    shipped: ["Aj po neúspechu neztratili nádej na zlepšenie."],
    fixed: ["Aj po neúspechu nestratili nádej na zlepšenie."],
  },
  {
    pattern: word(String.raw`[Nn]ie len\s+\p{L}`),
    rule: "Nielen (not only) is one word.",
    shipped: ["Hľadá životného partnera, nie len priateľa."],
    fixed: ["Hľadá životného partnera, nielen priateľa."],
  },
  {
    pattern: word(`taktak${E}`, "iu"),
    rule: "Tak-tak (only just) takes a hyphen.",
    shipped: ["Len taktak sme ušli dažďu."],
    fixed: ["Len tak-tak sme ušli dažďu."],
  },
  {
    pattern: word(`derbi${E}`, "iu"),
    rule: "PSP spells the loanword derby, and it does not decline: v derby.",
    shipped: ["Po prehre v derbi bol tím veľmi sklamaný."],
    fixed: ["Po prehre v derby bol tím veľmi sklamaný."],
  },
  {
    pattern: word(String.raw`(?:[Bb]io|[Ee]ko|[Ii]nfo)[- ]\p{Ll}`),
    rule: "Bio-, eko- and info- join the next word: biopotraviny, infocentrum.",
    shipped: [
      "Mesto víta turistov novým info-centrom.",
      "Ekologická farma pestuje bio zeleninu.",
      "Obchod rozšíril sortiment o bio potraviny.",
    ],
    fixed: [
      "Mesto víta turistov novým infocentrom.",
      "Ekologická farma pestuje biozeleninu.",
      "Obchod rozšíril sortiment o biopotraviny.",
    ],
  },
  {
    pattern: /(?:áá|éé|íí|óó|úú|ýý)/u,
    rule: "Slovak never doubles a long vowel: fotografií.",
    shipped: ["Spodný šuflík je plný starých fotografíí."],
    fixed: ["Spodný šuflík je plný starých fotografií."],
  },
  {
    // Escaped so that this file does not itself trip `bun run check:encoding`.
    pattern: /\p{L}\?\p{L}|\u00C3|\u00C4[\u0080-\u00BF]|\u00C5[\u0080-\u00BF]|\uFFFD/u,
    rule: "Broken encoding: a letter with a diacritic became ? or two Latin-1 characters.",
    shipped: ["Podmiene?ne s t?m s?hlas?m", "Takticky zmenili pl?n."],
    fixed: ["Podmienečne s tým súhlasím", "Takticky zmenili plán."],
  },
  {
    pattern: word(
      `(?:(?:${UNITS}|${TENS}|desať|sto|dvesto|tristo|štyristo|päťsto)\\s+tisíc|(?:${TENS})\\s+(?:${UNITS}))${E}`,
      "iu",
    ),
    rule: "Slovak writes a cardinal number as one word: päťdesiattisíc, dvadsaťpäť.",
    shipped: ["Stadión má kapacitu päťdesiat tisíc divákov."],
    fixed: ["Stadión má kapacitu päťdesiattisíc divákov."],
  },
  {
    pattern: word("[Kk]torý čas je"),
    rule: "Ask the time with Koľko je hodín?, not a word-for-word Ktorý čas je.",
    shipped: ["Ktorý čas je o pol tretej?"],
    fixed: ["Ktoré hodiny ukazujú „pol tretej“?"],
  },
  {
    pattern: word(
      String.raw`[Oo] (?:\d+|päť|desať|pätnásť|dvadsať|dvadsaťpäť) minút (?:${HOURS})${E}`,
    ),
    rule: "Minutes before the hour take za: za päť minút desať; o päť minút is “in five minutes”.",
    shipped: ["o päť minút desať"],
    fixed: ["za päť minút desať"],
  },
  {
    pattern: word(
      String.raw`[Oo] koľko (?:príde|prídeš|prídete|prídu|prídem|začne|začína|odíde|odchádza)${E}`,
    ),
    rule: "How long until something happens is Za ako dlho …?; o koľko asks “by how much”.",
    shipped: ["O koľko príde hosť?"],
    fixed: ["Za ako dlho príde hosť?"],
  },
  {
    pattern: word(`je (?:stredný|mužský|ženský) rod${E}`, "iu"),
    rule: "A noun is of a gender, in the genitive: Brat je mužského rodu.",
    shipped: ["Nesprávne! Brat je mužský rod: môj brat."],
    fixed: ["Nesprávne! Brat je mužského rodu: môj brat."],
  },
  {
    pattern: /^(?:Kto|Kde|Kedy|Prečo|Koľko|Kam|Odkiaľ)\s[^,.?!]*\.$/u,
    rule: "A question ends with a question mark.",
    shipped: ["Kto vyhral zápas."],
    fixed: ["Kto vyhral zápas?"],
  },
];

/** Keys that show a mistake on purpose, to explain it, or offer one as a wrong choice. */
const WRONG_KEYS = new Set(["label", "tiles", "whyWrong", "wrong"]);

/** English glosses: only their **bold** spans are Slovak. Every other key is checked whole. */
const ENGLISH_KEYS = new Set(["english", "gapEn", "sentenceEn"]);

function slovakSpans(key: string, text: string): string[] {
  if (WRONG_KEYS.has(key)) return [];
  if (!ENGLISH_KEYS.has(key)) return [text];
  return [...text.matchAll(/\*\*([^*]+)\*\*/gu)].map(([, span]) => span ?? "");
}

interface PairRule {
  /** English the line's gloss must contain when the Slovak matches. */
  english: RegExp;
  fixed: { english: string; slovak: string }[];
  rule: string;
  shipped: { english: string; slovak: string }[];
  slovak: RegExp;
}

/** Glosses that once said the wrong thing for a Slovak word. */
const PAIR_RULES: PairRule[] = [
  {
    slovak: word("ďalek(?!ohľad)", "iu"),
    english: /\bfar|\bdistan|\blong\b|\baway\b|\bremote\b/iu,
    rule: "Ďaleko means far.",
    shipped: [
      { slovak: "Nie je to moc ďaleko, však?", english: "That isn't very fair, is it?" },
    ],
    fixed: [
      { slovak: "Nie je to moc ďaleko, však?", english: "It isn't very far, is it?" },
    ],
  },
  {
    slovak: word("polnoc", "iu"),
    english: /\bmidnight\b/iu,
    rule: "Polnoc is midnight.",
    shipped: [{ slovak: "O polnoci.", english: "At twelve o’clock." }],
    fixed: [{ slovak: "O polnoci.", english: "At midnight." }],
  },
  {
    slovak: word("(?:na)?poludn", "iu"),
    english: /\bnoon\b|\bmidday\b|\blunch/iu,
    rule: "Poludnie is noon.",
    shipped: [{ slovak: "O poludní.", english: "At twelve o’clock." }],
    fixed: [{ slovak: "O poludní.", english: "At noon." }],
  },
];

function pairBreaks(
  { english, slovak }: PairRule,
  pair: { english: string; slovak: string },
) {
  return slovak.test(pair.slovak) && !english.test(pair.english);
}

describe("Slovak regression patterns", () => {
  it("catch every line that shipped wrong", () => {
    const missed = FORM_RULES.flatMap(({ pattern, shipped }) =>
      shipped.filter((text) => !pattern.test(text)).map((text) => `${pattern}: ${text}`),
    );
    const missedPairs = PAIR_RULES.flatMap((rule) =>
      rule.shipped.filter((pair) => !pairBreaks(rule, pair)).map((pair) => pair.english),
    );
    expect([...missed, ...missedPairs]).toEqual([]);
  });

  it("pass the same lines once fixed", () => {
    const flagged = FORM_RULES.flatMap(({ fixed, pattern }) =>
      fixed.filter((text) => pattern.test(text)).map((text) => `${pattern}: ${text}`),
    );
    const flaggedPairs = PAIR_RULES.flatMap((rule) =>
      rule.fixed.filter((pair) => pairBreaks(rule, pair)).map((pair) => pair.english),
    );
    expect([...flagged, ...flaggedPairs]).toEqual([]);
  });

  it("leave starred errors alone", () => {
    expect(FORM_RULES.filter(({ pattern }) => pattern.test("*neni *v vitríne"))).toEqual(
      [],
    );
  });
});

describe("Slovak in every lesson, drill, episode and dictionary entry", () => {
  // Building every learner text takes seconds, more while the full suite shares the machine.
  beforeAll(() => {
    distinctLearnerTexts();
    learnerPairs();
  }, 60_000);

  it("keeps the forms that once shipped wrong out", () => {
    const problems = new Map<string, string>();
    for (const { key, path, text } of distinctLearnerTexts()) {
      for (const span of slovakSpans(key, text)) {
        for (const { pattern, rule } of FORM_RULES) {
          const match = pattern.exec(span);
          if (!match) continue;
          const problem = `"${match[0]}" in "${text}" → ${rule}`;
          if (!problems.has(problem)) problems.set(problem, `${path}: ${problem}`);
        }
      }
    }
    expect([...problems.values()]).toEqual([]);
  });

  it("glosses each line with the meaning of its words", () => {
    const problems: string[] = [];
    for (const pair of learnerPairs()) {
      for (const rule of PAIR_RULES) {
        if (pairBreaks(rule, pair)) {
          problems.push(
            `${pair.path}: "${pair.slovak}" = "${pair.english}" → ${rule.rule}`,
          );
        }
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });

  it("glosses every clock appointment the drills generate with its own meaning", () => {
    const problems: string[] = [];
    let checked = 0;
    for (let hour = 0; hour < 24; hour++) {
      for (const minute of QUARTERS) {
        const english = englishTimeGloss({ hour, minute });
        for (const slovak of appointmentAnswersForTime({ hour, minute })) {
          checked++;
          for (const rule of PAIR_RULES) {
            if (pairBreaks(rule, { english, slovak })) {
              problems.push(
                `${hour}:${minute} "${slovak}" = "${english}" → ${rule.rule}`,
              );
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(96);
    expect(problems).toEqual([]);
  });
});
