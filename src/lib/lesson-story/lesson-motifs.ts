/** Topic motif keys for lesson / practice art tiles. */
export type LessonMotifId =
  | "greetings"
  | "questions"
  | "numbers"
  | "time"
  | "negation"
  | "news"
  | "project"
  | "present-tense"
  | "byt"
  | "mat"
  | "stress"
  | "demonstratives"
  | "grammatical-gender"
  | "cases-overview"
  | "future-tense"
  | "past-tense"
  | "aspect"
  | "motion-verbs"
  | "imperative"
  | "conditional"
  | "reflexive-verbs"
  | "possessives"
  | "word-order"
  | "default";

const BY_LESSON_ID: Record<string, LessonMotifId> = {
  "everyday/meet-someone": "greetings",
  "everyday/numbers-and-personal-details": "numbers",
  "everyday/days-dates-and-time": "time",
  "everyday/negation-in-conversation": "negation",
  "everyday/retell-the-news": "news",
  "everyday/plan-a-project": "project",
  "grammar/present-tense-i": "present-tense",
  "grammar/byt-present": "byt",
  "grammar/mat-present": "mat",
  "grammar/demonstratives": "demonstratives",
  "grammar/aspect": "aspect",
  "pronunciation/first-syllable-stress": "stress",
};

export function lessonMotifId(lessonId: string): LessonMotifId {
  return BY_LESSON_ID[lessonId] ?? "default";
}
