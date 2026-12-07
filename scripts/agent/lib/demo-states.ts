import { lessons } from "$lib/catalog/lessons";
import {
  emptyPracticeState,
  markLessonComplete,
  writePracticeState,
  type StorageLike,
} from "$lib/components/practice/practice-state";
import { lessonSteps } from "$lib/learning/lesson-steps";
import { writeLessonResume } from "$lib/lesson-progress/resume";
import { lessonScene } from "$lib/stick-figure/scene-sources";

/**
 * Saved progress a page can be opened with, written by the app's own writers
 * so a format change breaks the test instead of the sweep. #149 fixed resume
 * and hid the dialog and lost focus; #150 found a phone layout shift. Both only
 * show for a learner with saved progress, which no fresh browser has.
 */
export const DEMO_STATES = ["fresh", "returning", "finished"] as const;
export type DemoState = (typeof DEMO_STATES)[number];

/** How many lessons a returning learner has finished, in catalog order. */
export const RETURNING_DONE = 3;

export class MemoryStorage implements StorageLike {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

export function lessonStepIds(lesson: (typeof lessons)[number]): string[] {
  return lessonSteps(lesson, Boolean(lessonScene(lesson))).map(({ id }) => id);
}

/** localStorage for `state`, as key → value. */
export function demoStorage(state: DemoState): Record<string, string> {
  const storage = new MemoryStorage();
  if (state === "fresh") return {};

  const done = state === "finished" ? lessons : lessons.slice(0, RETURNING_DONE);
  writePracticeState(
    storage,
    done.reduce(
      (practice, lesson) => markLessonComplete(practice, lesson.id),
      emptyPracticeState(),
    ),
  );

  if (state === "returning") {
    for (const lesson of lessons.slice(RETURNING_DONE)) {
      const stepIds = lessonStepIds(lesson);
      if (stepIds.length < 3) continue;
      writeLessonResume(storage, lesson.id, {
        answers: {},
        at: Math.floor(stepIds.length / 2),
        stepIds,
      });
    }
  }
  return Object.fromEntries(storage.items);
}
