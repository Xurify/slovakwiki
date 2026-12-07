import type {
  BuildExercise,
  ChoiceExercise,
  LessonBeat,
  LessonExercise,
  TypedExercise,
} from "$lib/learning/types";

export const newsLineIds = {
  marekAsksPaper: "retell-the-news-marek-asks-paper",
  annaParkingPrices: "retell-the-news-anna-parking-prices",
  marekAsksWhy: "retell-the-news-marek-asks-why",
  annaMayorSaid: "retell-the-news-anna-mayor-said",
  youProblemCentre: "retell-the-news-you-problem-centre",
  marekWalks: "retell-the-news-marek-walks",
  annaGoodNews: "retell-the-news-anna-good-news",
  marekHowMuch: "retell-the-news-marek-how-much",
  annaMinisterStated: "retell-the-news-anna-minister-stated",
  youGoodForFamilies: "retell-the-news-you-good-for-families",
} as const;

/** Graded exercises, shared by the lesson and its practice set. */
export const newsExercises = {
  retellSaid: {
    id: "retell-the-news-said-that",
    type: "choice",
    practiceItemId: "everyday/retell-said-that",
    context: [
      {
        id: "retell-the-news-said-that-marek",
        speaker: "Marek",
        slovak: "Čo povedal primátor?",
        english: "What did the mayor say?",
        audio: { transcript: "Čo povedal primátor?" },
      },
    ],
    prompt: "He said that the town has no money.",
    choices: [
      { id: "same-tense", label: "Povedal, že mesto nemá peniaze." },
      {
        id: "backshift",
        label: "Povedal, že mesto nemalo peniaze.",
        whyWrong:
          "**Nemalo** moves it into the past. Slovak keeps the tense the speaker used: he said **nemá**, so the retold line keeps **nemá**.",
      },
      {
        id: "no-ze",
        label: "Povedal, mesto nemá peniaze.",
        whyWrong: "A retold sentence needs **že**, with a comma before it.",
      },
    ],
    answerId: "same-tense",
    feedback: {
      correction: "Povedal, že mesto nemá peniaze.",
      english: "He said that the town has no money.",
      why: "After **povedal, že** Slovak keeps the speaker's own tense. English moves *has* back to *had*; Slovak does not.",
    },
  } satisfies ChoiceExercise,

  presidentClaims: {
    id: "retell-the-news-president-claims",
    type: "build",
    practiceItemId: "everyday/president-claims",
    prompt: "The president claims that the new law will help mainly young families.",
    tiles: [
      "rodinám.",
      "najmä",
      "Prezident",
      "zákon",
      "mladé",
      "pomôže",
      "tvrdí,",
      "nový",
      "mladým",
      "že",
    ],
    answer: [
      "Prezident",
      "tvrdí,",
      "že",
      "nový",
      "zákon",
      "pomôže",
      "najmä",
      "mladým",
      "rodinám.",
    ],
    feedback: {
      correction: "Prezident tvrdí, že nový zákon pomôže najmä mladým rodinám.",
      english: "The president claims that the new law will help mainly young families.",
      why: "**Tvrdí, že** passes on a claim. **Pomôcť** takes the dative: **mladým rodinám**. **Najmä** (mainly) goes right before the words it picks out.",
    },
  } satisfies BuildExercise,

  ministerSaid: {
    id: "retell-the-news-minister-said",
    type: "typed",
    task: "complete",
    practiceItemId: "everyday/minister-said-prices-high",
    prompt: "The minister said that prices are high.",
    inputLabel: "Your Slovak answer",
    answer: "Minister povedal, že ceny sú vysoké.",
    acceptedAnswers: ["Minister povedal, že sú ceny vysoké."],
    feedback: {
      correction: "Minister povedal, že ceny sú vysoké.",
      english: "The minister said that prices are high.",
      why: "The minister said **sú** (are), so the retold line keeps **sú**, not **boli**. **Ceny** is feminine plural: **vysoké**.",
    },
  } satisfies TypedExercise,

  accordingTo: {
    id: "retell-the-news-according-to",
    type: "choice",
    practiceItemId: "everyday/according-to-genitive",
    prompt: "According to the government, the situation is better now.",
    choices: [
      { id: "genitive", label: "Podľa vlády je situácia teraz lepšia." },
      {
        id: "nominative",
        label: "Podľa vláda je situácia teraz lepšia.",
        whyWrong: "**Podľa** takes the genitive: **vláda → vlády**.",
      },
      {
        id: "for",
        label: "Pre vládu je situácia teraz lepšia.",
        whyWrong:
          "**Pre vládu** means *for the government*. *According to* is **podľa**.",
      },
    ],
    answerId: "genitive",
    feedback: {
      correction: "Podľa vlády je situácia teraz lepšia.",
      english: "According to the government, the situation is better now.",
      why: "**Podľa** + genitive names the source: **podľa vlády**, **podľa ministra**, **podľa novín**.",
    },
  } satisfies ChoiceExercise,

  reportedly: {
    id: "retell-the-news-reportedly",
    type: "choice",
    practiceItemId: "everyday/vraj-reportedly",
    context: [
      {
        id: "retell-the-news-reportedly-anna",
        speaker: "Anna",
        slovak: "Súd rozhodol, že firma musí ľuďom vrátiť peniaze.",
        english:
          "The court decided that the company has to give people their money back.",
        audio: { transcript: "Súd rozhodol, že firma musí ľuďom vrátiť peniaze." },
      },
    ],
    prompt:
      "Pass it on in one short line: reportedly, the company has to give the money back.",
    choices: [
      { id: "vraj", label: "Firma vraj musí vrátiť peniaze." },
      {
        id: "done",
        label: "Firma vraj vrátila peniaze.",
        whyWrong:
          "**Vrátila** says the company has already given it back. The court said it **musí vrátiť**: it has to.",
      },
      {
        id: "opposite",
        label: "Firma vraj nemusí vrátiť peniaze.",
        whyWrong:
          "**Nemusí** means it does not have to — the opposite of what the court said.",
      },
    ],
    answerId: "vraj",
    feedback: {
      correction: "Firma vraj musí vrátiť peniaze.",
      english: "Reportedly, the company has to give the money back.",
      why: "**Vraj** (reportedly, they say) marks something you only heard or read. It saves a whole **povedali, že**.",
    },
  } satisfies ChoiceExercise,

  upByPercent: {
    id: "retell-the-news-up-by-percent",
    type: "choice",
    practiceItemId: "everyday/up-by-percent",
    prompt: "Banks will raise the price of their services by three percent.",
    choices: [
      { id: "o-percenta", label: "Banky zvýšia ceny služieb o tri percentá." },
      {
        id: "o-percent",
        label: "Banky zvýšia ceny služieb o tri percent.",
        whyWrong:
          "With **dva**, **tri**, **štyri** it is **percentá**. **Percent** comes from five up: **päť percent**.",
      },
      {
        id: "na-percenta",
        label: "Banky zvýšia ceny služieb na tri percentá.",
        whyWrong:
          "**Na** gives the new level (up *to* three percent). The size of a change takes **o**.",
      },
    ],
    answerId: "o-percenta",
    feedback: {
      correction: "Banky zvýšia ceny služieb o tri percentá.",
      english: "Banks will raise the price of their services by three percent.",
      why: "**O** + amount says by how much: **o tri percentá**. Count it like **euro**: **jedno percento**, **dve percentá**, **päť percent**.",
    },
  } satisfies ChoiceExercise,

  newLevel: {
    id: "retell-the-news-new-level",
    type: "choice",
    practiceItemId: "everyday/percent-new-level",
    context: [
      {
        id: "retell-the-news-new-level-anna",
        speaker: "Anna",
        slovak: "Ministerstvo uviedlo, že nezamestnanosť klesla na päť percent.",
        english: "The ministry stated that unemployment fell to five percent.",
        audio: {
          transcript: "Ministerstvo uviedlo, že nezamestnanosť klesla na päť percent.",
        },
      },
    ],
    prompt: "What did the ministry say?",
    choices: [
      { id: "level", label: "Bez práce je teraz päť percent ľudí." },
      {
        id: "change",
        label: "Bez práce je teraz o päť percent menej ľudí.",
        whyWrong:
          "**Klesla na päť percent** gives the new level. **O päť percent** would be the size of the drop.",
      },
      {
        id: "people",
        label: "Bez práce je teraz päť ľudí.",
        whyWrong: "It is five **percent** of people, not five people.",
      },
    ],
    answerId: "level",
    feedback: {
      correction: "Bez práce je teraz päť percent ľudí.",
      english: "Five percent of people are out of work now.",
      why: "**Klesla na päť percent**: **na** names where the number ended up, so five percent of people are out of work now.",
    },
  } satisfies ChoiceExercise,

  onlyClaims: {
    id: "retell-the-news-only-claims",
    type: "choice",
    practiceItemId: "everyday/claims-not-confirmed",
    context: [
      {
        id: "retell-the-news-only-claims-anna",
        speaker: "Anna",
        slovak: "Predseda strany tvrdí, že voľby budú už v septembri.",
        english:
          "The party leader claims that the election will be as early as September.",
        audio: { transcript: "Predseda strany tvrdí, že voľby budú už v septembri." },
      },
      {
        id: "retell-the-news-only-claims-marek",
        speaker: "Marek",
        slovak: "Ministerstvo to ale ešte nepotvrdilo.",
        english: "But the ministry has not confirmed it yet.",
        audio: { transcript: "Ministerstvo to ale ešte nepotvrdilo." },
      },
    ],
    prompt: "Is the September election date certain?",
    choices: [
      { id: "claim", label: "Nie. Predseda strany to zatiaľ len tvrdí." },
      {
        id: "confirmed",
        label: "Áno. Ministerstvo to potvrdilo.",
        whyWrong:
          "Marek says **ešte nepotvrdilo**: the ministry has not confirmed it yet.",
      },
      {
        id: "fact",
        label: "Áno. Voľby budú v septembri.",
        whyWrong:
          "**Tvrdí** means *claims*: it is what he says, not something anyone has confirmed.",
      },
    ],
    answerId: "claim",
    feedback: {
      correction: "Nie. Predseda strany to zatiaľ len tvrdí.",
      english: "No. So far the party leader only claims it.",
      why: "**Tvrdiť** is to claim; **potvrdiť** is to confirm. News keeps the two apart, and so should a retelling.",
    },
  } satisfies ChoiceExercise,
};

export const newsBeats: LessonBeat[] = [
  {
    id: "retell-the-news-who-said-it",
    title: "Say who said it",
    teach: {
      sceneLineIds: [
        newsLineIds.marekAsksPaper,
        newsLineIds.annaParkingPrices,
        newsLineIds.marekAsksWhy,
        newsLineIds.annaMayorSaid,
      ],
      phrases: [
        {
          slovak: "Píšu, že …",
          english: "They write that …",
          audio: { transcript: "Píšu, že." },
        },
        {
          slovak: "Povedal, že …",
          english: "He said that …",
          audio: { transcript: "Povedal, že." },
        },
        {
          slovak: "Tvrdí, že …",
          english: "He claims that …",
          audio: { transcript: "Tvrdí, že." },
        },
      ],
      note: "After že, keep the tense the speaker used: Povedal, že mesto nemá peniaze. English moves “has” back to “had”; Slovak does not.",
    },
    exercises: [] as LessonExercise[],
  },
  {
    id: "retell-the-news-where-from",
    title: "Say where you read it",
    teach: {
      sceneLineIds: [
        newsLineIds.youProblemCentre,
        newsLineIds.marekWalks,
        newsLineIds.annaGoodNews,
      ],
      phrases: [
        {
          slovak: "Podľa novín …",
          english: "According to the paper …",
          audio: { transcript: "Podľa novín." },
        },
        {
          slovak: "vraj",
          english: "reportedly, they say",
          audio: { transcript: "vraj" },
        },
      ],
      note: "Podľa takes the genitive: podľa vlády, podľa ministra, podľa novín. Vraj marks what you only heard or read.",
    },
    exercises: [] as LessonExercise[],
  },
  {
    id: "retell-the-news-how-much",
    title: "Say by how much",
    teach: {
      sceneLineIds: [
        newsLineIds.marekHowMuch,
        newsLineIds.annaMinisterStated,
        newsLineIds.youGoodForFamilies,
      ],
      phrases: [
        {
          slovak: "o dvadsať percent",
          english: "by twenty percent",
          audio: { transcript: "o dvadsať percent" },
        },
        {
          slovak: "Uviedol, že … Dodal, že …",
          english: "He stated that … He added that …",
          audio: { transcript: "Uviedol, že. Dodal, že." },
        },
      ],
      note: "O + amount is the size of a change; na + amount is the new level. Percento counts like euro: jedno percento, dve percentá, päť percent.",
    },
    exercises: [] as LessonExercise[],
  },
  {
    id: "retell-the-news-your-turn",
    title: "Your turn",
    teach: {},
    exercises: [] as LessonExercise[],
  },
];

export function withNewsExercises(personal: LessonExercise): LessonBeat[] {
  const exercises = newsExercises;
  return [
    {
      ...newsBeats[0]!,
      exercises: [
        exercises.retellSaid,
        exercises.presidentClaims,
        exercises.ministerSaid,
      ],
    },
    {
      ...newsBeats[1]!,
      exercises: [exercises.accordingTo, exercises.reportedly, exercises.onlyClaims],
    },
    { ...newsBeats[2]!, exercises: [exercises.upByPercent, exercises.newLevel] },
    { ...newsBeats[3]!, exercises: [personal] },
  ];
}
