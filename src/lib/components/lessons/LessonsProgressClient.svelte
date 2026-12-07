<script lang="ts">
  import { onMount } from "svelte";

  import { readPracticeState } from "$lib/components/practice/practice-state";
  import type { LessonsBootPayload } from "$lib/lesson-progress/boot-payload";
  import { LESSONS_FOUC } from "$lib/lesson-progress/fouc";
  import {
    markLessonsProgressReady,
    paintLessonsProgress,
  } from "$lib/lesson-progress/paint-progress";

  let { payload }: { payload?: LessonsBootPayload } = $props();

  function resolvePayload(): LessonsBootPayload | null {
    if (payload) return payload;
    const node = document.getElementById(LESSONS_FOUC.dataId);
    if (!node?.textContent) return null;
    try {
      return JSON.parse(node.textContent) as LessonsBootPayload;
    } catch {
      return null;
    }
  }

  onMount(() => {
    const resolved = resolvePayload();
    if (!resolved) return;
    const completed = new Set(readPracticeState(localStorage).completedLessonIds);
    paintLessonsProgress(resolved, completed);
    markLessonsProgressReady();
  });
</script>
