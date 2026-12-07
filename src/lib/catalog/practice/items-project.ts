import type { PracticeItem } from "$lib/learning/types";
import { projectExercises } from "../lessons/beats/project";

const source = {
  kind: "lesson" as const,
  label: "Plan a project at work",
  href: "/lessons/everyday/plan-a-project",
};

export const projectPracticeItems: PracticeItem[] = Object.values(projectExercises).map(
  (exercise) => ({
    id: exercise.practiceItemId,
    source,
    task: { ...exercise, id: exercise.id.replace(/^plan-a-project-/, "review-") },
    feedback: exercise.feedback,
  }),
);
