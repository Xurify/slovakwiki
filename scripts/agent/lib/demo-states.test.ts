import { describe, expect, it } from "vitest";

import { lessons } from "$lib/catalog/lessons";
import { readPracticeState } from "$lib/components/practice/practice-state";
import { readLessonResume } from "$lib/lesson-progress/resume";

import { MemoryStorage, RETURNING_DONE, demoStorage, lessonStepIds } from "./demo-states";

function storageFor(state: Parameters<typeof demoStorage>[0]): MemoryStorage {
  const storage = new MemoryStorage();
  for (const [key, value] of Object.entries(demoStorage(state)))
    storage.setItem(key, value);
  return storage;
}

describe("demo states", () => {
  it("fresh saves nothing", () => {
    expect(demoStorage("fresh")).toEqual({});
  });

  it("returning: the app's readers see finished lessons and a saved place in the others", () => {
    const storage = storageFor("returning");
    expect(readPracticeState(storage).completedLessonIds).toEqual(
      lessons.slice(0, RETURNING_DONE).map((lesson) => lesson.id),
    );
    const resumed = lessons
      .slice(RETURNING_DONE)
      .filter((lesson) => readLessonResume(storage, lesson.id, lessonStepIds(lesson)));
    expect(resumed.length).toBeGreaterThan(0);
    expect(resumed.length).toBe(
      lessons.slice(RETURNING_DONE).filter((lesson) => lessonStepIds(lesson).length >= 3)
        .length,
    );
  });

  it("finished: every lesson done, nothing half-way", () => {
    const storage = storageFor("finished");
    expect(readPracticeState(storage).completedLessonIds).toHaveLength(lessons.length);
    expect(
      lessons.some((lesson) =>
        readLessonResume(storage, lesson.id, lessonStepIds(lesson)),
      ),
    ).toBe(false);
  });
});
