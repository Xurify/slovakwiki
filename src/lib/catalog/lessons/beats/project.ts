import type {
  BuildExercise,
  ChoiceExercise,
  LessonBeat,
  LessonExercise,
  SelectAllExercise,
  TypedExercise,
} from "$lib/learning/types";

export const projectLineIds = {
  marekAgenda: "plan-a-project-marek-agenda",
  mariaConference: "plan-a-project-maria-conference",
  marekTransport: "plan-a-project-marek-transport",
  marekDeadline: "plan-a-project-marek-deadline",
  annaTight: "plan-a-project-anna-tight",
  marekBasis: "plan-a-project-marek-basis",
  youPrepare: "plan-a-project-you-prepare",
  marekLegal: "plan-a-project-marek-legal",
  mariaValue: "plan-a-project-maria-value",
  marekSuccess: "plan-a-project-marek-success",
  annaCapacity: "plan-a-project-anna-capacity",
  marekContinue: "plan-a-project-marek-continue",
  youSend: "plan-a-project-you-send",
} as const;

/** Graded exercises, shared by the lesson and its practice set. */
export const projectExercises = {
  endOfMonth: {
    id: "plan-a-project-end-of-month",
    type: "choice",
    practiceItemId: "everyday/deadline-do-genitive",
    prompt:
      "The preparations for the company event must be finished by the end of the month.",
    choices: [
      {
        id: "genitive",
        label: "Prípravy na firemnú akciu musia byť hotové do konca mesiaca.",
      },
      {
        id: "nominative",
        label: "Prípravy na firemnú akciu musia byť hotové do koniec mesiaca.",
        whyWrong: "**Do** takes the genitive: **koniec → do konca**.",
      },
      {
        id: "from",
        label: "Prípravy na firemnú akciu musia byť hotové od konca mesiaca.",
        whyWrong:
          "**Od konca mesiaca** means *from* the end of the month. A deadline takes **do**.",
      },
    ],
    answerId: "genitive",
    feedback: {
      correction: "Prípravy na firemnú akciu musia byť hotové do konca mesiaca.",
      english:
        "The preparations for the company event must be finished by the end of the month.",
      why: "**Do** + genitive sets a deadline: **do konca mesiaca**, **do piatku**, **do stredy**.",
    },
  } satisfies ChoiceExercise,

  inTwoWeeks: {
    id: "plan-a-project-in-two-weeks",
    type: "choice",
    practiceItemId: "everyday/in-two-weeks",
    choiceMode: "pickTrap",
    context: [
      {
        id: "plan-a-project-in-two-weeks-anna",
        speaker: "Anna",
        slovak: "Kedy bude stretnutie s vedením?",
        english: "When is the meeting with management?",
        audio: { transcript: "Kedy bude stretnutie s vedením?" },
      },
    ],
    prompt: "Which answer does not mean “in two weeks”?",
    choices: [
      {
        id: "o",
        label: "O dva týždne.",
        fits: true,
        whyWrong: "**O dva týždne** fits: **o** + accusative counts forward from today.",
      },
      {
        id: "za",
        label: "Za dva týždne.",
        fits: true,
        whyWrong: "**Za dva týždne** fits too: it also counts forward from today.",
      },
      {
        id: "ago",
        label: "Pred dvoma týždňami.",
        whyWrong:
          "**Pred dvoma týždňami** means two weeks *ago*: it looks back, not forward.",
      },
    ],
    answerId: "ago",
    feedback: {
      correction: "Pred dvoma týždňami.",
      english: "Two weeks ago.",
      why: "**O** or **za dva týždne** looks forward from today. **Pred** + instrumental looks back: **pred dvoma týždňami**.",
    },
  } satisfies ChoiceExercise,

  endOfDay: {
    id: "plan-a-project-end-of-day",
    type: "typed",
    task: "complete",
    practiceItemId: "everyday/end-of-working-hours",
    context: [
      {
        id: "plan-a-project-end-of-day-marek",
        speaker: "Marek",
        slovak: "Kedy budeš mať tú úlohu hotovú?",
        english: "When will you have that task done?",
        audio: { transcript: "Kedy budeš mať tú úlohu hotovú?" },
      },
    ],
    prompt: "Today, by the end of working hours.",
    inputLabel: "Your Slovak answer",
    answer: "Dnes do konca pracovnej doby.",
    acceptedAnswers: [
      "Do konca pracovnej doby.",
      "Do konca pracovnej doby dnes.",
      "Dnes do konca pracovného dňa.",
      "Do konca pracovného dňa.",
    ],
    feedback: {
      correction: "Dnes do konca pracovnej doby.",
      english: "Today, by the end of working hours.",
      why: "**Do** takes the genitive (**do konca**), and the words after **koniec** are genitive too: **pracovná doba → pracovnej doby**.",
    },
  } satisfies TypedExercise,

  newColleague: {
    id: "plan-a-project-new-colleague",
    type: "choice",
    practiceItemId: "everyday/perfective-future-show",
    context: [
      {
        id: "plan-a-project-new-colleague-marek",
        speaker: "Marek",
        slovak: "Od pondelka máme nového zamestnanca. Kto mu ukáže kanceláriu?",
        english: "We have a new employee from Monday. Who will show him the office?",
        audio: {
          transcript: "Od pondelka máme nového zamestnanca. Kto mu ukáže kanceláriu?",
        },
      },
    ],
    prompt: "Mária will show it to him.",
    choices: [
      { id: "perfective", label: "Ukáže mu ju Mária." },
      {
        id: "bude-perfective",
        label: "Bude mu ju ukázať Mária.",
        whyWrong:
          "**Ukázať** is perfective, so **bude** cannot go with it. Its present form is already the future: **ukáže**.",
      },
      {
        id: "past",
        label: "Ukázala mu ju Mária.",
        whyWrong:
          "**Ukázala** is past: Mária has already shown it. Marek is asking about Monday.",
      },
    ],
    answerId: "perfective",
    feedback: {
      correction: "Ukáže mu ju Mária.",
      english: "Mária will show it to him.",
      why: "A perfective verb in the present form means the future: **ukáže** (will show). **Bude** + infinitive is only for imperfective verbs.",
    },
  } satisfies ChoiceExercise,

  bossDecides: {
    id: "plan-a-project-boss-decides",
    type: "typed",
    task: "complete",
    practiceItemId: "everyday/boss-will-decide",
    context: [
      {
        id: "plan-a-project-boss-decides-maria",
        speaker: "Mária",
        slovak: "Kedy padne rozhodnutie?",
        english: "When will the decision be made?",
        audio: { transcript: "Kedy padne rozhodnutie?" },
      },
    ],
    prompt: "The boss will decide tomorrow.",
    inputLabel: "Your Slovak answer",
    answer: "Šéf rozhodne zajtra.",
    acceptedAnswers: [
      "Šéf zajtra rozhodne.",
      "Zajtra rozhodne šéf.",
      "Zajtra šéf rozhodne.",
      "Šéf to rozhodne zajtra.",
      "Šéf to zajtra rozhodne.",
      "Zajtra to šéf rozhodne.",
      "Šéf sa rozhodne zajtra.",
      "Šéf sa zajtra rozhodne.",
      "Zajtra sa šéf rozhodne.",
    ],
    feedback: {
      correction: "Šéf rozhodne zajtra.",
      english: "The boss will decide tomorrow.",
      why: "**Rozhodnúť** is perfective, so **rozhodne** already means *will decide*. No **bude** is needed.",
    },
  } satisfies TypedExercise,

  findOut: {
    id: "plan-a-project-find-out",
    type: "build",
    practiceItemId: "everyday/find-out-by-wednesday",
    prompt: "By Wednesday I'll find out whether we have a deal.",
    tiles: ["máme", "zistím,", "dohoda.", "Do", "budem", "či", "dohodu.", "stredy"],
    answer: ["Do", "stredy", "zistím,", "či", "máme", "dohodu."],
    feedback: {
      correction: "Do stredy zistím, či máme dohodu.",
      english: "By Wednesday I'll find out whether we have a deal.",
      why: "**Zistím** is perfective, so it means *I'll find out* on its own and **budem** stays out. **Mať** takes the accusative: **dohoda → dohodu**.",
    },
  } satisfies BuildExercise,

  workOnIt: {
    id: "plan-a-project-work-on-it",
    type: "choice",
    practiceItemId: "everyday/will-work-on-it",
    context: [
      {
        id: "plan-a-project-work-on-it-maria",
        speaker: "Mária",
        slovak: "Riešenie pre klienta ešte nemáme. Problém je nedostatok pracovníkov.",
        english:
          "We don't have a solution for the client yet. The problem is a shortage of staff.",
        audio: {
          transcript:
            "Riešenie pre klienta ešte nemáme. Problém je nedostatok pracovníkov.",
        },
      },
    ],
    prompt: "We'll work on it tomorrow.",
    choices: [
      { id: "imperfective", label: "Zajtra to budeme riešiť." },
      {
        id: "bude-perfective",
        label: "Zajtra to budeme vyriešiť.",
        whyWrong:
          "**Vyriešiť** is perfective, so it cannot follow **budeme**. On its own it would be **vyriešime** (we'll solve it).",
      },
      {
        id: "past",
        label: "Zajtra sme to riešili.",
        whyWrong:
          "**Riešili sme** is past, but tomorrow is still to come: **budeme riešiť**.",
      },
    ],
    answerId: "imperfective",
    feedback: {
      correction: "Zajtra to budeme riešiť.",
      english: "We'll work on it tomorrow.",
      why: "**Budeme riešiť** is work that goes on: we'll be working on it. **Budem** + an imperfective infinitive makes that future.",
    },
  } satisfies ChoiceExercise,

  leadProject: {
    id: "plan-a-project-lead-project",
    type: "choice",
    practiceItemId: "everyday/will-lead-project",
    context: [
      {
        id: "plan-a-project-lead-project-marek",
        speaker: "Marek",
        slovak:
          "Klient chce vysokú kvalitu, všetko musí byť na úrovni. Kto bude viesť nový projekt?",
        english:
          "The client wants high quality; everything has to be up to standard. Who will lead the new project?",
        audio: {
          transcript:
            "Klient chce vysokú kvalitu, všetko musí byť na úrovni. Kto bude viesť nový projekt?",
        },
      },
      {
        id: "plan-a-project-lead-project-maria",
        speaker: "Mária",
        slovak: "Anna. Má v tejto oblasti veľa skúseností.",
        english: "Anna. She has a lot of experience in this area.",
        audio: { transcript: "Anna. Má v tejto oblasti veľa skúseností." },
      },
    ],
    prompt: "Agree: Anna will lead it.",
    choices: [
      { id: "infinitive", label: "Dobre, bude ho viesť Anna." },
      {
        id: "present",
        label: "Dobre, bude ho vedie Anna.",
        whyWrong:
          "After **bude** comes the infinitive: **bude viesť**, not **bude vedie**.",
      },
      {
        id: "past",
        label: "Dobre, viedla ho Anna.",
        whyWrong:
          "**Viedla** is past: Anna has already led it. Marek is asking about the new project.",
      },
    ],
    answerId: "infinitive",
    feedback: {
      correction: "Dobre, bude ho viesť Anna.",
      english: "OK, Anna will lead it.",
      why: "**Bude** + infinitive: **bude viesť**. Leading a project goes on for months, so it takes the imperfective future.",
    },
  } satisfies ChoiceExercise,

  whichFutures: {
    id: "plan-a-project-which-futures",
    type: "selectAll",
    practiceItemId: "everyday/which-futures-work",
    prompt: "Which sentences are correct Slovak?",
    choices: [
      { id: "pripravim", label: "Do piatku pripravím základnú verziu.", correct: true },
      { id: "snazime", label: "Snažíme sa dosiahnuť hlavný cieľ.", correct: true },
      {
        id: "budem-zistit",
        label: "Budem zistiť, čo chce klient.",
        correct: false,
        whyWrong:
          "**Zistiť** is perfective, so no **budem**: **Zistím, čo chce klient.**",
      },
      { id: "zostaneme", label: "Zostaneme v rámci rozpočtu.", correct: true },
      {
        id: "budeme-vytvorit",
        label: "Budeme vytvoriť novú tabuľku.",
        correct: false,
        whyWrong:
          "**Vytvoriť** is perfective, so no **budeme**: **Vytvoríme novú tabuľku.**",
      },
      { id: "planovat", label: "Budem plánovať ďalšie kroky.", correct: true },
    ],
    feedback: {
      correction: "Zistím, čo chce klient. Vytvoríme novú tabuľku.",
      english: "I'll find out what the client wants. We'll create a new table.",
      why: "**Budem** + infinitive works only with imperfective verbs such as **plánovať**. Perfective verbs make the future on their own: **pripravím**, **zistím**, **vytvoríme**.",
    },
  } satisfies SelectAllExercise,
};

export const projectBeats: LessonBeat[] = [
  {
    id: "plan-a-project-by-when",
    title: "Say by when",
    teach: {
      sceneLineIds: [
        projectLineIds.marekAgenda,
        projectLineIds.mariaConference,
        projectLineIds.marekTransport,
        projectLineIds.marekDeadline,
        projectLineIds.annaTight,
      ],
      phrases: [
        {
          slovak: "do piatku",
          english: "by Friday",
          audio: { transcript: "do piatku" },
        },
        {
          slovak: "Termín je v piatok.",
          english: "The deadline is Friday.",
          audio: { transcript: "Termín je v piatok." },
        },
        {
          slovak: "o dva týždne",
          english: "in two weeks",
          audio: { transcript: "o dva týždne" },
        },
      ],
      note: "Do + genitive sets a deadline: do piatku, do stredy, do konca mesiaca. Najneskôr adds “at the latest”. O dva týždne (or za dva týždne) counts forward from today.",
    },
    exercises: [] as LessonExercise[],
  },
  {
    id: "plan-a-project-what-you-will-do",
    title: "Say what you'll do",
    teach: {
      sceneLineIds: [
        projectLineIds.marekBasis,
        projectLineIds.youPrepare,
        projectLineIds.marekLegal,
        projectLineIds.mariaValue,
      ],
      phrases: [
        {
          slovak: "Pripravím to.",
          english: "I'll prepare it.",
          audio: { transcript: "Pripravím to." },
        },
        {
          slovak: "Zistím to ešte dnes.",
          english: "I'll find out today.",
          audio: { transcript: "Zistím to ešte dnes." },
        },
      ],
      note: "A perfective verb in the present form already means the future: pripravím, zistím, pošlem. Budem never goes with these verbs.",
    },
    exercises: [] as LessonExercise[],
  },
  {
    id: "plan-a-project-what-keeps-going",
    title: "Say what keeps going",
    teach: {
      sceneLineIds: [
        projectLineIds.marekSuccess,
        projectLineIds.annaCapacity,
        projectLineIds.marekContinue,
        projectLineIds.youSend,
      ],
      phrases: [
        {
          slovak: "Budeme pokračovať.",
          english: "We'll carry on.",
          audio: { transcript: "Budeme pokračovať." },
        },
        {
          slovak: "Budem to riešiť.",
          english: "I'll deal with it.",
          audio: { transcript: "Budem to riešiť." },
        },
        {
          slovak: "Snažíme sa to stihnúť.",
          english: "We're trying to get it done in time.",
          audio: { transcript: "Snažíme sa to stihnúť." },
        },
      ],
      note: "For work that goes on, use budem + an imperfective infinitive: budeme pokračovať, budem riešiť, bude viesť. The infinitive does not change.",
    },
    exercises: [] as LessonExercise[],
  },
  {
    id: "plan-a-project-your-turn",
    title: "Your turn",
    teach: {},
    exercises: [] as LessonExercise[],
  },
];

export function withProjectExercises(personal: LessonExercise): LessonBeat[] {
  const exercises = projectExercises;
  return [
    {
      ...projectBeats[0]!,
      exercises: [exercises.endOfMonth, exercises.inTwoWeeks, exercises.endOfDay],
    },
    {
      ...projectBeats[1]!,
      exercises: [exercises.newColleague, exercises.bossDecides, exercises.findOut],
    },
    {
      ...projectBeats[2]!,
      exercises: [exercises.workOnIt, exercises.leadProject, exercises.whichFutures],
    },
    { ...projectBeats[3]!, exercises: [personal] },
  ];
}
