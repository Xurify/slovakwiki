import type { PracticeItem } from "$lib/learning/types";
import { newsExercises } from "../lessons/beats/news";

const source = {
  kind: "lesson" as const,
  label: "Retell the news",
  href: "/lessons/everyday/retell-the-news",
};

export const newsPracticeItems: PracticeItem[] = Object.values(newsExercises).map(
  (exercise) => ({
    id: exercise.practiceItemId,
    source,
    task: { ...exercise, id: exercise.id.replace(/^retell-the-news-/, "review-") },
    feedback: exercise.feedback,
  }),
);
