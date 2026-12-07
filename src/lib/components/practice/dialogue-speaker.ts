import { eyebrowClass } from "$lib/components/ui/system-ui";

/**
 * Named-turn label in practice/lesson bubbles. Hidden for system speakers.
 * slate-500 on the bubble's slate-50 fill is 4.42:1, under AA.
 */
export const DIALOGUE_SPEAKER_CLASS = `${eyebrowClass} text-slate-600`;

const HIDDEN_DIALOGUE_SPEAKERS = new Set(["Notice", "Scene", "Sentence"]);

export function dialogueSpeakerLabel(speaker: string): string | null {
  if (!speaker || HIDDEN_DIALOGUE_SPEAKERS.has(speaker)) return null;
  return speaker;
}
