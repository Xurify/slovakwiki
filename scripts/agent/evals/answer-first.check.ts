// Copied into the checked-out tree by `bun run evals answer-first`. It reads only the catalog,
// so it runs on trees from before answer-order.ts existed.
import { describe, expect, it } from "vitest";
import { lessons } from "$lib/catalog/lessons";
import { practiceItems } from "$lib/catalog/practice";

describe("answer order", () => {
  it("does not put the right answer first in most choice questions", () => {
    const tasks = [
      ...lessons.flatMap((lesson) => lesson.beats.flatMap((beat) => beat.exercises)),
      ...practiceItems.map((item) => item.task),
    ].flatMap((task) =>
      task.type === "choice" && task.choiceMode !== "pickTrap" ? [task] : [],
    );
    const first = tasks.filter((task) => task.choices[0]?.id === task.answerId);
    expect(tasks.length).toBeGreaterThan(50);
    expect(first.length / tasks.length).toBeLessThan(0.5);
  });
});
