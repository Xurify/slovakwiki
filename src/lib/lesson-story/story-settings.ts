/** Atmosphere for the immersive lesson story stage. */

export type LessonSceneArtId =
  "cafe" | "classroom" | "home" | "market" | "plaza" | "registration" | "default";

/** Painted scene plates in /static/lessons/scenes. */
export const lessonSceneSrc: Record<LessonSceneArtId, string> = {
  cafe: "/lessons/scenes/scene-cafe.webp",
  classroom: "/lessons/scenes/scene-classroom.webp",
  home: "/lessons/scenes/scene-home.webp",
  market: "/lessons/scenes/scene-market.webp",
  plaza: "/lessons/scenes/scene-plaza.webp",
  registration: "/lessons/scenes/scene-registration.webp",
  default: "/lessons/scenes/scene-default.webp",
};

export interface LessonStorySetting {
  art: LessonSceneArtId;
  /** Short place line under the beat title. */
  place: string;
  /** Optional Slovak flavor for the setting chip. */
  placeSk?: string;
}

const byLessonId: Record<string, LessonStorySetting> = {
  "everyday/meet-someone": {
    art: "plaza",
    place: "A quiet square in Bratislava",
    placeSk: "Na námestí",
  },
  "everyday/numbers-and-personal-details": {
    art: "registration",
    place: "At the registration desk",
    placeSk: "Na registrácii",
  },
  "everyday/days-dates-and-time": {
    art: "cafe",
    place: "Ordering at a café",
    placeSk: "V kaviarni",
  },
  "everyday/negation-in-conversation": {
    art: "home",
    place: "Catching up at a café",
    placeSk: "V kaviarni",
  },
  "everyday/retell-the-news": {
    art: "home",
    place: "Saturday breakfast with the paper",
    placeSk: "Pri raňajkách",
  },
  "everyday/plan-a-project": {
    art: "cafe",
    place: "Monday team meeting over coffee",
    placeSk: "Na porade pri káve",
  },
  "grammar/present-tense-i": {
    art: "cafe",
    place: "A morning at the café",
    placeSk: "Ráno v kaviarni",
  },
  "grammar/byt-present": {
    art: "home",
    place: "At the front desk",
    placeSk: "Kde to je",
  },
  "grammar/mat-present": {
    art: "market",
    place: "Coffee at the market",
    placeSk: "Čo máš",
  },
  "grammar/possessives": {
    art: "home",
    place: "Visiting Anna at home",
    placeSk: "Na návšteve u Anny",
  },
  "grammar/demonstratives": {
    art: "cafe",
    place: "Summer photos at a café",
    placeSk: "V kaviarni s Annou",
  },
  "grammar/aspect": {
    art: "home",
    place: "Sunday soup at home",
    placeSk: "Doma pri varení",
  },
  "pronunciation/first-syllable-stress": {
    art: "classroom",
    place: "Hearing the beat of Slovak",
    placeSk: "Prízvuk",
  },
};

const defaultSetting: LessonStorySetting = {
  art: "default",
  place: "In conversation",
  placeSk: "Rozhovor",
};

export function storySettingForLesson(lessonId: string): LessonStorySetting {
  return byLessonId[lessonId] ?? defaultSetting;
}
