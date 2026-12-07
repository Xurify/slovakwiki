import type { Lesson } from "$lib/learning/types";
import { daysDatesTimeLesson } from "$lib/learning/time/lesson";
import {
  withMeetSomeoneExercises,
  meetSomeoneGreetPhrases,
  meetSomeoneLearningPhrase,
  meetSomeoneOriginPhrases,
  withNegationExercises,
  withNumbersExercises,
  meetSomeoneLineIds,
  numbersLineIds,
  negationLineIds,
  newsLineIds,
  withNewsExercises,
  projectLineIds,
  withProjectExercises,
} from "./beats";

export const everydayLessons: Lesson[] = [
  {
    id: "everyday/meet-someone",
    track: "everyday",
    slug: "meet-someone",
    group: "Core tools",
    title: "Greetings and introductions",
    promise: "Greet someone politely, introduce yourself, and say where you are from.",
    scene: [
      {
        id: meetSomeoneLineIds.annaGreets,
        speaker: "Anna",
        slovak: "Dobrý deň. Volám sa Anna.",
        english: "Hello. My name is Anna.",
        audio: { transcript: "Dobrý deň. Volám sa Anna." },
      },
      {
        id: meetSomeoneLineIds.youIntroduce,
        speaker: "You",
        slovak: "Dobrý deň. Volám sa Alex.",
        english: "Hello. My name is Alex.",
        audio: { transcript: "Dobrý deň. Volám sa Alex." },
        sayChoices: {
          answerId: "formal",
          choices: [
            { id: "formal", label: "Dobrý deň. Volám sa Alex." },
            {
              id: "informal",
              label: "Ahoj!",
              whyWrong:
                "**Ahoj** is informal — use **Dobrý deň** when you meet someone for the first time.",
            },
            {
              id: "leaving",
              label: "Dovidenia.",
              whyWrong: "**Dovidenia** means goodbye — not an opening greeting.",
            },
          ],
        },
      },
      {
        id: meetSomeoneLineIds.annaNiceToMeetYou,
        speaker: "Anna",
        slovak: "Teší ma. Odkiaľ ste?",
        english: "Nice to meet you. Where are you from?",
        audio: { transcript: "Teší ma. Odkiaľ ste?" },
      },
      {
        id: meetSomeoneLineIds.youFromCanada,
        speaker: "You",
        slovak: "Som z Kanady.",
        english: "I am from Canada.",
        audio: { transcript: "Som z Kanady." },
        sayChoices: {
          answerId: "from-canada",
          choices: [
            { id: "from-canada", label: "Som z Kanady." },
            {
              id: "live-canada",
              label: "Bývam v Kanade.",
              whyWrong:
                "**Bývam v …** says where you live — Anna asked where you are **from** (**odkiaľ**).",
            },
            {
              id: "name",
              label: "Volám sa Kanada.",
              whyWrong: "**Volám sa** introduces your name — not your country.",
            },
          ],
        },
      },
      {
        id: meetSomeoneLineIds.annaAsksSlovak,
        speaker: "Anna",
        slovak: "Hovoríte po slovensky?",
        english: "Do you speak Slovak?",
        audio: { transcript: "Hovoríte po slovensky?" },
      },
      {
        id: meetSomeoneLineIds.youStillLearning,
        speaker: "You",
        slovak: "Trochu. Ešte sa učím.",
        english: "A little. I am still learning.",
        audio: { transcript: "Trochu. Ešte sa učím." },
        sayChoices: {
          answerId: "learning",
          choices: [
            { id: "learning", label: "Trochu. Ešte sa učím." },
            {
              id: "fluent",
              label: "Áno, výborne.",
              whyWrong:
                "**Výborne** claims strong Slovak — soft honesty is **Trochu. Ešte sa učím.**",
            },
            {
              id: "no",
              label: "Nie, nerozumiem.",
              whyWrong:
                "**Nerozumiem** is total shutdown — here a soft **Trochu** answer fits better.",
            },
          ],
        },
      },
    ],
    keyPhrases: [
      ...meetSomeoneGreetPhrases,
      ...meetSomeoneOriginPhrases,
      meetSomeoneLearningPhrase,
    ],
    pattern: {
      title: "Polite first contact",
      body: "Start with Dobrý deň when you do not know the person. Ahoj is for friends, peers, and people already using informal Slovak with you.",
    },
    beats: withMeetSomeoneExercises(
      {
        id: "meet-someone-greeting",
        type: "choice",
        practiceItemId: "everyday/formal-greeting",
        prompt: "Hello. My name is Alex.",
        choices: [
          { id: "formal", label: "Dobrý deň. Volám sa Alex." },
          {
            id: "informal",
            label: "Ahoj!",
            whyWrong:
              "**Ahoj** is informal — use **Dobrý deň** when you meet someone for the first time.",
          },
          {
            id: "leaving",
            label: "Dovidenia.",
            whyWrong: "**Dovidenia** means goodbye — not an opening greeting.",
          },
        ],
        answerId: "formal",
        feedback: {
          correction: "Dobrý deň. Volám sa Alex.",
          english: "Hello. My name is Alex.",
          why: "**Dobrý deň** is the safe polite opening. **Ahoj** is for an informal interaction; **Dovidenia** is for leaving.",
        },
      },
      {
        id: "meet-someone-name",
        type: "build",
        practiceItemId: "everyday/introduction",
        prompt: "Hello. My name is Alex.",
        tiles: ["Alex.", "sa", "Dobrý deň.", "Volám"],
        answer: ["Dobrý deň.", "Volám", "sa", "Alex."],
        feedback: {
          correction: "Dobrý deň. Volám sa Alex.",
          english: "Hello. My name is Alex.",
          why: "**Volám sa** is the everyday way to introduce yourself. The little word **sa** belongs with **volám**.",
        },
      },
      {
        id: "meet-someone-origin",
        type: "typed",
        task: "complete",
        practiceItemId: "everyday/origin",
        context: [
          {
            id: "meet-someone-anna-where-from",
            speaker: "Anna",
            slovak: "Odkiaľ ste?",
            english: "Where are you from?",
          },
        ],
        prompt: "I am from Canada.",
        inputLabel: "Your Slovak answer",
        answer: "Som z Kanady.",
        acceptedAnswers: ["Ja som z Kanady."],
        feedback: {
          correction: "Som z Kanady.",
          english: "I am from Canada.",
          why: "Use **Som z …** for where you are from. **Z** takes the genitive: **Kanada** → **Kanady**.",
        },
      },
      {
        id: "meet-someone-personal",
        type: "personal",
        prompt:
          "Say the same answer with your own country. Then say it once without looking.",
        example: "Som z Kanady.",
      },
    ),
    referenceLinks: [
      { href: "/dictionary/dobry-den", label: "Dobrý deň" },
      { href: "/dictionary/ahoj", label: "Ahoj" },
      { href: "/dictionary/ucit-sa", label: "učiť sa" },
      { href: "/grammar/ty-vs-vy", label: "ty and vy" },
    ],
  },
  {
    id: "everyday/numbers-and-personal-details",
    track: "everyday",
    slug: "numbers-and-personal-details",
    group: "Core tools",
    title: "Numbers and personal details",
    promise: "Say your age, give phone digits, and ask how much it costs.",
    scene: [
      {
        id: numbersLineIds.mariaWelcome,
        speaker: "Mária",
        slovak: "Dobrý deň. Ste tu na registráciu?",
        english: "Hello. Are you here for registration?",
        audio: { transcript: "Dobrý deň. Ste tu na registráciu?" },
      },
      {
        id: numbersLineIds.youHereToRegister,
        speaker: "You",
        slovak: "Áno, som.",
        english: "Yes, I am.",
        audio: { transcript: "Áno, som." },
        sayChoices: {
          answerId: "yes-am",
          answerIds: ["yes-am", "yes-short"],
          choices: [
            { id: "yes-am", label: "Áno, som." },
            { id: "yes-short", label: "Áno." },
            {
              id: "no",
              label: "Nie, nie som.",
              whyWrong:
                "You are here for registration — answer with **Áno** / **Áno, som.**",
            },
          ],
        },
      },
      {
        id: numbersLineIds.mariaAsksAge,
        speaker: "Mária",
        slovak: "Koľko máte rokov?",
        english: "How old are you?",
        audio: { transcript: "Koľko máte rokov?" },
      },
      {
        id: numbersLineIds.youAge,
        speaker: "You",
        slovak: "Mám dvadsaťosem rokov.",
        english: "I am twenty-eight years old.",
        audio: { transcript: "Mám dvadsaťosem rokov." },
        sayChoices: {
          answerId: "age",
          choices: [
            { id: "age", label: "Mám dvadsaťosem rokov." },
            {
              id: "number",
              label: "Moje číslo je dvadsaťosem.",
              whyWrong: "**Moje číslo je …** gives a phone number — not your age.",
            },
            {
              id: "price",
              label: "Stojí to dvadsaťosem eur.",
              whyWrong: "**Stojí to … eur** states a price — not your age.",
            },
          ],
        },
      },
      {
        id: numbersLineIds.mariaAsksPhone,
        speaker: "Mária",
        slovak: "A vaše telefónne číslo?",
        english: "And your phone number?",
        audio: { transcript: "A vaše telefónne číslo?" },
      },
      {
        id: numbersLineIds.youPhoneNumber,
        speaker: "You",
        slovak: "Moje číslo je nula deväť nula, jeden dva tri, štyri päť šesť.",
        props: ["phone"],
        english: "My number is zero nine zero, one two three, four five six.",
        audio: {
          transcript: "Moje číslo je nula deväť nula, jeden dva tri, štyri päť šesť.",
        },
        sayChoices: {
          answerId: "phone",
          choices: [
            {
              id: "phone",
              label: "Moje číslo je nula deväť nula, jeden dva tri, štyri päť šesť.",
            },
            {
              id: "age",
              label: "Mám dvadsaťosem rokov.",
              whyWrong: "She asked for your **phone number**, not your age.",
            },
            {
              id: "bundled",
              label: "Moje číslo je deväťdesiat.",
              whyWrong:
                "Phone numbers are spoken **digit by digit**, not as one big number.",
            },
          ],
        },
      },
    ],
    keyPhrases: [
      {
        slovak: "Mám … rokov.",
        english: "I am … years old.",
        note: "Use rokov from five up: Mám dvadsaťosem rokov. With 2–4 it is roky; with 1, rok.",
        audio: { transcript: "Mám rokov." },
      },
      {
        slovak: "Moje číslo je …",
        english: "My number is …",
        note: "Say each phone digit separately.",
        audio: { transcript: "Moje číslo je." },
      },
      {
        slovak: "Koľko to stojí?",
        english: "How much does it cost?",
        audio: { transcript: "Koľko to stojí?" },
      },
      {
        slovak: "Stojí to päť eur.",
        english: "It costs five euros.",
        audio: { transcript: "Stojí to päť eur." },
      },
    ],
    pattern: {
      title: "Age, digits, and prices",
      body: "For age, use Mám + number + rokov from five up: Mám dvadsaťosem rokov. For a phone number, say the digits one by one. Ask Koľko to stojí? and answer Stojí to + price.",
    },
    beats: withNumbersExercises(
      {
        id: "numbers-age",
        type: "choice",
        practiceItemId: "everyday/age-with-rokov",
        prompt: "I am twenty-eight years old.",
        choices: [
          { id: "age", label: "Mám dvadsaťosem rokov." },
          {
            id: "byt",
            label: "Som dvadsaťosem rokov.",
            whyWrong: "**Som … rokov** is wrong; age uses **mať**: **Mám … rokov**.",
          },
          {
            id: "roky",
            label: "Mám dvadsaťosem roky.",
            whyWrong:
              "**Roky** goes only with **dva**, **tri**, **štyri** on their own. From five on, and after compounds such as **dvadsaťosem** or **dvadsaťdva**, use **rokov**.",
          },
        ],
        answerId: "age",
        feedback: {
          correction: "Mám dvadsaťosem rokov.",
          english: "I am twenty-eight years old.",
          why: "Use **Mám** + number + **rokov** for ages from five up.",
        },
      },
      {
        id: "numbers-phone",
        type: "build",
        practiceItemId: "everyday/phone-number-digits",
        prompt: "My number is zero nine zero one.",
        tiles: ["jeden.", "Moje", "číslo", "je", "nula", "deväť", "nula"],
        answer: ["Moje", "číslo", "je", "nula", "deväť", "nula", "jeden."],
        feedback: {
          correction: "Moje číslo je nula deväť nula jeden.",
          english: "My number is zero nine zero one.",
          why: "Phone numbers are normally spoken **digit by digit**.",
        },
      },
      {
        id: "numbers-price",
        type: "typed",
        task: "complete",
        practiceItemId: "everyday/how-much-does-it-cost",
        prompt: "It costs five euros.",
        inputLabel: "Your Slovak answer",
        answer: "Stojí to päť eur.",
        acceptedAnswers: ["To stojí päť eur.", "Stojí päť eur."],
        feedback: {
          correction: "Stojí to päť eur.",
          english: "It costs five euros.",
          why: "**Koľko to stojí?** asks the price. Answer **Stojí to** + the price: **jedno euro**, **dve eurá**, **päť eur**.",
        },
      },
      {
        id: "numbers-personal",
        type: "personal",
        prompt: "Say your age and then say four digits of your phone number aloud.",
        example: "Mám dvadsaťosem rokov. Moje číslo je nula deväť nula jeden.",
      },
    ),
    referenceLinks: [
      { href: "/grammar/numbers-and-numerals", label: "Numbers and numerals" },
      { href: "/grammar/questions", label: "Questions" },
    ],
  },
  daysDatesTimeLesson,
  {
    id: "everyday/negation-in-conversation",
    track: "everyday",
    slug: "negation-in-conversation",
    group: "Core tools",
    title: "Negation in conversation",
    promise: "Refuse politely, say you do not understand, and use common negative verbs.",
    scene: [
      {
        id: negationLineIds.waiterOffersCoffee,
        speaker: "Waiter",
        slovak: "Dáte si kávu?",
        english: "Would you like coffee?",
        audio: { transcript: "Dáte si kávu?" },
      },
      {
        id: negationLineIds.youNoTime,
        speaker: "You",
        slovak: "Nie, ďakujem. Nemám teraz čas.",
        english: "No, thank you. I do not have time now.",
        audio: { transcript: "Nie, ďakujem. Nemám teraz čas." },
        sayChoices: {
          answerId: "refuse",
          answerIds: ["refuse", "refuse-short"],
          choices: [
            { id: "refuse", label: "Nie, ďakujem. Nemám teraz čas." },
            { id: "refuse-short", label: "Nie, ďakujem." },
            {
              id: "yes",
              label: "Áno, ďakujem.",
              whyWrong: "**Áno, ďakujem** accepts — you need **nie** to refuse.",
            },
          ],
        },
      },
      {
        id: negationLineIds.waiterAsksMenu,
        speaker: "Waiter",
        slovak: "Rozumiete menu?",
        english: "Do you understand the menu?",
        audio: { transcript: "Rozumiete menu?" },
      },
      {
        id: negationLineIds.youDontUnderstand,
        speaker: "You",
        slovak: "Nerozumiem. Nie je to pre mňa.",
        english: "I do not understand. It is not for me.",
        audio: { transcript: "Nerozumiem. Nie je to pre mňa." },
        sayChoices: {
          answerId: "not-understand",
          choices: [
            { id: "not-understand", label: "Nerozumiem. Nie je to pre mňa." },
            {
              id: "yes-menu",
              label: "Áno, rozumiem.",
              whyWrong: "You need the negative: **nerozumiem**, not **rozumiem**.",
            },
            {
              id: "coffee",
              label: "Dám si kávu.",
              whyWrong: "He asked if you understand the menu — not what you will order.",
            },
          ],
        },
      },
    ],
    keyPhrases: [
      {
        slovak: "Nie, ďakujem.",
        english: "No, thank you.",
        audio: { transcript: "Nie, ďakujem." },
      },
      {
        slovak: "Nerozumiem.",
        english: "I do not understand.",
        audio: { transcript: "Nerozumiem." },
      },
      {
        slovak: "Nemám …",
        english: "I do not have …",
        audio: { transcript: "Nemám." },
      },
      {
        slovak: "Nie je to …",
        english: "It is not …",
        audio: { transcript: "Nie je to." },
      },
    ],
    pattern: {
      title: "Negate the verb with ne-",
      body: "In Slovak, the prefix ne- is written together with the verb: rozumiem → nerozumiem, mám → nemám. Only the present tense of byť keeps a separate nie: nie som, nie si, nie je, nie sme, nie ste, nie sú. Learn frequent negative forms as complete chunks, then use them in a short answer.",
    },
    beats: withNegationExercises(
      {
        id: "negation-refusal",
        type: "choice",
        practiceItemId: "everyday/negative-answer",
        prompt: "No, thank you.",
        choices: [
          { id: "no", label: "Nie, ďakujem." },
          {
            id: "yes",
            label: "Áno, ďakujem.",
            whyWrong: "**Áno, ďakujem** accepts — you need **nie** to refuse.",
          },
          {
            id: "leaving",
            label: "Dovidenia.",
            whyWrong: "**Dovidenia** means goodbye — not a polite no.",
          },
        ],
        answerId: "no",
        feedback: {
          correction: "Nie, ďakujem.",
          english: "No, thank you.",
          why: "**Nie, ďakujem** is a brief, polite refusal.",
        },
      },
      {
        id: "negation-understanding",
        type: "typed",
        task: "complete",
        practiceItemId: "everyday/not-understand",
        prompt: "I do not understand.",
        inputLabel: "Your Slovak answer",
        answer: "Nerozumiem.",
        acceptedAnswers: ["Ja nerozumiem."],
        feedback: {
          correction: "Nerozumiem.",
          english: "I do not understand.",
          why: "The prefix **ne-** is written together with the verb: **rozumiem** → **nerozumiem**.",
        },
      },
      {
        id: "negation-verb-placement",
        type: "build",
        practiceItemId: "everyday/negative-verb-placement",
        prompt: "I do not have time.",
        tiles: ["čas.", "Nemám", "Mám", "nie"],
        answer: ["Nemám", "čas."],
        feedback: {
          correction: "Nemám čas.",
          english: "I do not have time.",
          why: "The negative stays with the verb: **nemám**, not **mám nie**.",
        },
      },
      {
        id: "negation-personal",
        type: "personal",
        prompt:
          "Refuse one offer politely, then say one thing you do not understand or do not have.",
        example: "Nie, ďakujem. Nerozumiem. / Nemám čas.",
      },
    ),
    referenceLinks: [
      { href: "/grammar/negation", label: "Negation" },
      { href: "/grammar/word-order", label: "Word order" },
    ],
  },
  {
    id: "everyday/retell-the-news",
    track: "everyday",
    slug: "retell-the-news",
    group: "Core tools",
    title: "Retell the news",
    promise:
      "Pass on what you read: who said it (povedal, že …), where it comes from (podľa + genitive), and by how much (o dvadsať percent).",
    scene: [
      {
        id: newsLineIds.marekAsksPaper,
        speaker: "Marek",
        slovak: "Anna, čo píšu v novinách?",
        english: "Anna, what does the paper say?",
        audio: { transcript: "Anna, čo píšu v novinách?" },
        props: [null],
      },
      {
        id: newsLineIds.annaParkingPrices,
        speaker: "Anna",
        slovak: "Mestský úrad zvýši ceny parkovania takmer o dvadsať percent.",
        english: "The town office will raise parking prices by almost twenty percent.",
        audio: {
          transcript: "Mestský úrad zvýši ceny parkovania takmer o dvadsať percent.",
        },
        props: ["newspaper"],
      },
      {
        id: newsLineIds.marekAsksWhy,
        speaker: "Marek",
        slovak: "Zase? A prečo?",
        english: "Again? And why?",
        audio: { transcript: "Zase? A prečo?" },
      },
      {
        id: newsLineIds.annaMayorSaid,
        speaker: "Anna",
        slovak:
          "Primátor povedal, že mesto nemá peniaze na nové cesty. Dodal, že parkovanie v centre je príliš lacné.",
        english:
          "The mayor said that the town has no money for new roads. He added that parking in the centre is too cheap.",
        audio: {
          transcript:
            "Primátor povedal, že mesto nemá peniaze na nové cesty. Dodal, že parkovanie v centre je príliš lacné.",
        },
      },
      {
        id: newsLineIds.youProblemCentre,
        speaker: "You",
        slovak: "To je problém najmä pre ľudí, ktorí bývajú v centre.",
        english: "That is a problem mainly for people who live in the centre.",
        audio: { transcript: "To je problém najmä pre ľudí, ktorí bývajú v centre." },
        sayChoices: {
          answerId: "problem",
          choices: [
            {
              id: "problem",
              label: "To je problém najmä pre ľudí, ktorí bývajú v centre.",
            },
            {
              id: "nominative",
              label: "To je problém najmä pre ľudia, ktorí bývajú v centre.",
              whyWrong: "**Pre** takes the accusative: **pre ľudí**, not **ľudia**.",
            },
            {
              id: "good-news",
              label: "To je dobrá správa.",
              whyWrong:
                "Dearer parking is not **dobrá správa** (good news) for anyone who parks.",
            },
          ],
        },
      },
      {
        id: newsLineIds.marekWalks,
        speaker: "Marek",
        slovak: "Pre mňa vôbec nie. Do centra totiž chodím pešo.",
        english: "Not for me at all. I walk to the centre, you see.",
        audio: { transcript: "Pre mňa vôbec nie. Do centra totiž chodím pešo." },
      },
      {
        id: newsLineIds.annaGoodNews,
        speaker: "Anna",
        slovak:
          "Je tu aj dobrá správa. Rodiny s deťmi vraj dostanú od štátu viac peňazí.",
        english:
          "There is good news too. Families with children will reportedly get more money from the state.",
        audio: {
          transcript:
            "Je tu aj dobrá správa. Rodiny s deťmi vraj dostanú od štátu viac peňazí.",
        },
      },
      {
        id: newsLineIds.marekHowMuch,
        speaker: "Marek",
        slovak: "A koľko?",
        english: "And how much?",
        audio: { transcript: "A koľko?" },
      },
      {
        id: newsLineIds.annaMinisterStated,
        speaker: "Anna",
        slovak: "Minister uviedol, že je to sto eur ročne na každé dieťa.",
        english: "The minister stated that it is a hundred euros a year for each child.",
        audio: { transcript: "Minister uviedol, že je to sto eur ročne na každé dieťa." },
      },
      {
        id: newsLineIds.youGoodForFamilies,
        speaker: "You",
        slovak: "To je dobrá správa pre mladé rodiny.",
        english: "That is good news for young families.",
        audio: { transcript: "To je dobrá správa pre mladé rodiny." },
        sayChoices: {
          answerId: "good",
          choices: [
            { id: "good", label: "To je dobrá správa pre mladé rodiny." },
            {
              id: "agreement",
              label: "To je dobrá správa pre mladí rodiny.",
              whyWrong:
                "**Rodiny** is feminine plural, so the adjective is **mladé**. **Mladí** goes only with masculine nouns for people: **mladí ľudia**.",
            },
            {
              id: "bad",
              label: "To je zlá správa pre mladé rodiny.",
              whyWrong: "More money from the state is good news: **dobrá**, not **zlá**.",
            },
          ],
        },
      },
    ],
    keyPhrases: [
      {
        slovak: "Píšu, že …",
        english: "They write that …",
        audio: { transcript: "Píšu, že." },
      },
      {
        slovak: "Povedal, že …",
        english: "He said that …",
        note: "Keep the speaker's tense after že.",
        audio: { transcript: "Povedal, že." },
      },
      {
        slovak: "Tvrdí, že …",
        english: "He claims that …",
        audio: { transcript: "Tvrdí, že." },
      },
      {
        slovak: "Podľa novín …",
        english: "According to the paper …",
        note: "podľa + genitive",
        audio: { transcript: "Podľa novín." },
      },
      {
        slovak: "vraj",
        english: "reportedly, they say",
        audio: { transcript: "vraj" },
      },
      {
        slovak: "o dvadsať percent",
        english: "by twenty percent",
        note: "jedno percento, dve percentá, päť percent",
        audio: { transcript: "o dvadsať percent" },
      },
      {
        slovak: "Uviedol, že … Dodal, že …",
        english: "He stated that … He added that …",
        note: "News words: you will read them more than say them.",
        audio: { transcript: "Uviedol, že. Dodal, že." },
      },
      {
        slovak: "To je dobrá správa.",
        english: "That is good news.",
        audio: { transcript: "To je dobrá správa." },
      },
    ],
    pattern: {
      title: "Pass it on with že",
      body: "Name who said it, then add že and their words in their own tense: Minister povedal, že ceny sú vysoké. English shifts “are” to “were”; Slovak keeps sú. To name the source without a verb, use podľa + genitive (podľa vlády, podľa novín), or drop vraj into the sentence when you only heard it. For numbers, o gives the size of a change (zvýšili o päť percent) and na gives the new level (klesla na päť percent).",
    },
    beats: withNewsExercises({
      id: "retell-the-news-personal",
      type: "personal",
      prompt:
        "Pass on one piece of news you read or heard this week: who said it, and what they said.",
      example: "Podľa novín vláda rozhodla, že … Minister povedal, že …",
    }),
    referenceLinks: [
      { href: "/grammar/cases/genitive", label: "Genitive" },
      { href: "/grammar/numbers-and-numerals", label: "Numbers and numerals" },
    ],
  },
  {
    id: "everyday/plan-a-project",
    track: "everyday",
    slug: "plan-a-project",
    group: "Core tools",
    title: "Plan a project at work",
    promise:
      "Agree who does what and by when: say what you'll do (pripravím), by when (do piatku), and what keeps going (budeme pokračovať).",
    scene: [
      {
        id: projectLineIds.marekAgenda,
        speaker: "Marek",
        slovak: "Dobré ráno. Dnes máme na programe jednu vec: ponuku pre nového klienta.",
        english:
          "Good morning. Today we have one thing on the agenda: an offer for a new client.",
        audio: {
          transcript:
            "Dobré ráno. Dnes máme na programe jednu vec: ponuku pre nového klienta.",
        },
        props: ["clipboard"],
      },
      {
        id: projectLineIds.mariaConference,
        speaker: "Mária",
        slovak: "Pre toho klienta z konferencie? Čo vlastne robia?",
        english: "For that client from the conference? What do they actually do?",
        audio: { transcript: "Pre toho klienta z konferencie? Čo vlastne robia?" },
      },
      {
        id: projectLineIds.marekTransport,
        speaker: "Marek",
        slovak: "Ich hlavná činnosť je doprava.",
        english: "Their main business is transport.",
        audio: { transcript: "Ich hlavná činnosť je doprava." },
      },
      {
        id: projectLineIds.marekDeadline,
        speaker: "Marek",
        slovak:
          "Majú veľký záujem o spoluprácu, preto chce riaditeľ ponuku najneskôr do piatku.",
        english:
          "They're very interested in working with us, so the director wants the offer by Friday at the latest.",
        audio: {
          transcript:
            "Majú veľký záujem o spoluprácu, preto chce riaditeľ ponuku najneskôr do piatku.",
        },
      },
      {
        id: projectLineIds.annaTight,
        speaker: "Anna",
        slovak: "Do piatku? To je dosť krátky termín.",
        english: "By Friday? That's a pretty tight deadline.",
        audio: { transcript: "Do piatku? To je dosť krátky termín." },
      },
      {
        id: projectLineIds.marekBasis,
        speaker: "Marek",
        slovak:
          "Viem. Ale základ už máme z minulej ponuky. Doplniť treba len cenovú časť a podmienky zmluvy.",
        english:
          "I know. But we already have the groundwork from the last offer. We only need to add the pricing section and the contract terms.",
        audio: {
          transcript:
            "Viem. Ale základ už máme z minulej ponuky. Doplniť treba len cenovú časť a podmienky zmluvy.",
        },
      },
      {
        id: projectLineIds.youPrepare,
        speaker: "You",
        slovak: "Cenovú časť pripravím ja.",
        english: "I'll prepare the pricing section.",
        audio: { transcript: "Cenovú časť pripravím ja." },
        sayChoices: {
          answerId: "perfective",
          choices: [
            { id: "perfective", label: "Cenovú časť pripravím ja." },
            {
              id: "budem-perfective",
              label: "Cenovú časť budem pripraviť ja.",
              whyWrong:
                "**Pripraviť** is perfective, so its present form already means the future: **pripravím**. **Budem** goes only with imperfective verbs.",
            },
            {
              id: "too-late",
              label: "Cenovú časť pripravím do budúceho mesiaca.",
              whyWrong:
                "The director wants the offer **do piatku**. Next month is far too late.",
            },
          ],
        },
      },
      {
        id: projectLineIds.marekLegal,
        speaker: "Marek",
        slovak: "Výborne. Mária, zistíš na právnom oddelení, v akom stave je zmluva?",
        english:
          "Great. Mária, will you find out from the legal department where the contract stands?",
        audio: {
          transcript:
            "Výborne. [pause] Mária, zistíš na právnom oddelení, v akom stave je zmluva?",
        },
      },
      {
        id: projectLineIds.mariaValue,
        speaker: "Mária",
        slovak: "Zistím to ešte dnes. A aká je hodnota zmluvy?",
        english: "I'll find out today. And what is the contract worth?",
        audio: { transcript: "Zistím to ešte dnes. A aká je hodnota zmluvy?" },
      },
      {
        id: projectLineIds.marekSuccess,
        speaker: "Marek",
        slovak:
          "Asi pol milióna eur na dva roky. Po slabšom období by to bol pre firmu veľký úspech.",
        english:
          "About two hundred thousand euros over two years. After a weaker spell, that would be a big success for the company.",
        audio: {
          transcript:
            "Asi pol milióna eur na dva roky. Po slabšom období by to bol pre firmu veľký úspech.",
        },
      },
      {
        id: projectLineIds.annaCapacity,
        speaker: "Anna",
        slovak: "Dokážeme to? Na dva projekty naraz nám nestačia sily.",
        english:
          "Can we manage it? We haven't got the strength for two projects at once.",
        audio: { transcript: "Dokážeme to? Na dva projekty naraz nám nestačia sily." },
      },
      {
        id: projectLineIds.marekContinue,
        speaker: "Marek",
        slovak:
          "Dokážeme. Ten druhý projekt týždeň počká. Dobre, ďakujem, v stredu budeme pokračovať.",
        english:
          "We can. The other project will wait a week. Right, thank you, we'll carry on on Wednesday.",
        audio: {
          transcript:
            "Dokážeme. Ten druhý projekt týždeň počká. Dobre, ďakujem, v stredu budeme pokračovať.",
        },
      },
      {
        id: projectLineIds.youSend,
        speaker: "You",
        slovak: "Platí. Cenovú časť ti pošlem do utorka.",
        english: "Deal. I'll send you the pricing section by Tuesday.",
        audio: { transcript: "Platí. Cenovú časť ti pošlem do utorka." },
        sayChoices: {
          answerId: "genitive",
          choices: [
            { id: "genitive", label: "Platí. Cenovú časť ti pošlem do utorka." },
            {
              id: "nominative",
              label: "Platí. Cenovú časť ti pošlem do utorok.",
              whyWrong: "**Do** takes the genitive: **utorok → do utorka**.",
            },
            {
              id: "saturday",
              label: "Platí. Cenovú časť ti pošlem v sobotu.",
              whyWrong:
                "Saturday comes after the Friday deadline. Promise it before then: **do utorka**.",
            },
          ],
        },
      },
    ],
    keyPhrases: [
      {
        slovak: "Pripravím to.",
        english: "I'll prepare it.",
        note: "Perfective present = future. Never budem pripraviť.",
        audio: { transcript: "Pripravím to." },
      },
      {
        slovak: "Zistím to ešte dnes.",
        english: "I'll find out today.",
        audio: { transcript: "Zistím to ešte dnes." },
      },
      {
        slovak: "do piatku",
        english: "by Friday",
        note: "do + genitive: do stredy, do konca mesiaca",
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
        note: "za dva týždne means the same",
        audio: { transcript: "o dva týždne" },
      },
      {
        slovak: "Budeme pokračovať.",
        english: "We'll carry on.",
        note: "budem + imperfective infinitive",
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
      {
        slovak: "Ideme správnym smerom.",
        english: "We're heading in the right direction.",
        audio: { transcript: "Ideme správnym smerom." },
      },
      {
        slovak: "Teraz je priestor na otázky.",
        english: "Now there's time for questions.",
        note: "What you hear at the end of a meeting or a talk.",
        audio: { transcript: "Teraz je priestor na otázky." },
      },
    ],
    pattern: {
      title: "Promise it with the right future",
      body: "A perfective verb in the present form is already the future: pripravím (I'll prepare), zistím (I'll find out), pošlem (I'll send). Budem goes only with imperfective verbs, for work that goes on: budeme pokračovať, budem to riešiť, bude viesť. So never budem pripraviť. To set a deadline, use do + genitive (do piatku, do stredy, do konca mesiaca) and add najneskôr for “at the latest”. O dva týždne counts forward from today.",
    },
    beats: withProjectExercises({
      id: "plan-a-project-personal",
      type: "personal",
      prompt:
        "Say one thing you'll finish at work this week and by when, and one thing you'll keep working on.",
      example: "Do piatku pripravím ponuku. Potom budem pokračovať v práci na projekte.",
    }),
    referenceLinks: [
      { href: "/grammar/future-tense", label: "Future tense" },
      { href: "/grammar/aspect", label: "Aspect" },
      { href: "/grammar/cases/genitive", label: "Genitive" },
    ],
  },
];
