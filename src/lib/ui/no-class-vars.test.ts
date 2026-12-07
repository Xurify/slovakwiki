import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../..", import.meta.url));

/**
 * Existing static `const ...Class = "..."` variables in `.svelte` files before this
 * rule was enforced. Remove entries as these files are touched; zero new ones are allowed.
 */
const LEGACY_CLASS_VARS = new Set<string>([
  "lib/components/dictionary/DictionaryBrowseClient.svelte:pagerButtonClass",
  "lib/components/downloads/DownloadsBuilder.svelte:inlineLinkClass",
  "lib/components/downloads/DownloadsBuilder.svelte:packOptionClass",
  "lib/components/downloads/DownloadsBuilder.svelte:rowActionsClass",
  "lib/components/downloads/DownloadsBuilder.svelte:rowButtonClass",
  "lib/components/downloads/DownloadsBuilder.svelte:rowClass",
  "lib/components/downloads/DownloadsBuilder.svelte:rowNoteClass",
  "lib/components/downloads/DownloadsBuilder.svelte:rowTextClass",
  "lib/components/downloads/DownloadsBuilder.svelte:rowTitleClass",
  "lib/components/downloads/DownloadsPage.svelte:codeClass",
  "lib/components/learning/SessionChrome.svelte:segmentBarClass",
  "lib/components/learning/SessionChrome.svelte:segmentButtonClass",
  "lib/components/lessons/FormTable.svelte:cellPaddingClass",
  "lib/components/lessons/FormTable.svelte:edgeCellClass",
  "lib/components/lessons/LessonStepTeach.svelte:visualHeadingClass",
  "lib/components/level-test/LevelTestStart.svelte:checkboxClass",
  "lib/components/level-test/tasks/InteractiveReadingTask.svelte:selectClass",
  "lib/components/level-test/tasks/ReadSelectTask.svelte:buttonClass",
  "lib/components/practice/GrammarHintAccordion.svelte:barButtonClass",
  "lib/components/practice/GrammarHintAccordion.svelte:chipButtonClass",
  "lib/components/practice/GrammarHintAccordion.svelte:shellClass",
  "lib/components/practice/OtherChoiceNotes.svelte:panelClass",
  "lib/components/practice/OtherChoiceNotes.svelte:toggleClass",
  "lib/components/practice/PracticeKeyHints.svelte:kbdClass",
  "lib/components/practice/PracticePathStep.svelte:railClass",
  "lib/components/reference/GrammarPathStep.svelte:railClass",
  "lib/components/reference/GrammarWatchOut.svelte:formClass",
  "lib/components/reference/GrammarWatchOut.svelte:listClass",
  "lib/components/reference/PronunciationIndexPage.svelte:listClass",
  "lib/components/reference/PronunciationIndexPage.svelte:rowLinkClass",
  "lib/components/reference/PronunciationTopicDetail.svelte:asideClass",
  "lib/components/reference/PronunciationTopicDetail.svelte:railLinkClass",
  "lib/home/HomePage.svelte:glossClass",
  "lib/home/HomePage.svelte:indexRowClass",
  "lib/home/HomePage.svelte:indexTitleClass",
  "lib/home/HomePage.svelte:trackCardClass",
  "lib/home/HomePage.svelte:wordClass",
  "lib/home/HomePage.svelte:wordRowClass",
  "lib/learning/exercises/BuildSentenceOptions.svelte:bankGhostShellClass",
  "lib/learning/exercises/BuildSentenceOptions.svelte:bankGhostSizingClass",
  "lib/learning/exercises/BuildSentenceOptions.svelte:chipMetricsClass",
  "lib/learning/exercises/FindMistakeSentence.svelte:noneIdleClass",
  "lib/learning/exercises/FindMistakeSentence.svelte:wordIdleClass",
  "lib/search/PronounTable.svelte:cellClass",
  "lib/search/SearchBestMatch.svelte:footerLabelClass",
  "lib/search/SearchBestMatch.svelte:footerValueClass",
  "lib/search/SearchBestMatch.svelte:headwordClass",
  "lib/search/SearchIdle.svelte:chipClass",
  "lib/search/SearchIdle.svelte:metaClass",
  "lib/search/SearchIdle.svelte:rowClass",
  "lib/search/SearchResultsPage.svelte:rowClass",
]);

function svelteFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) return svelteFiles(fullPath);
    return entry.name.endsWith(".svelte") ? [fullPath] : [];
  });
}

function findStaticClassVars(source: string): string[] {
  const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(
    (match) => match[1],
  );
  const found: string[] = [];
  for (const script of scripts) {
    for (const match of script.matchAll(
      /\bconst\s+([a-zA-Z0-9_]+Class)\s*=\s*(?:["'`])/g,
    )) {
      found.push(match[1]);
    }
  }
  return found;
}

describe("svelte class variables", () => {
  // src/AGENTS.md "Svelte readability": keep Tailwind classes on the markup they style
  // (or in a colocated *-ui.ts / small component), not in local `const ...Class = "..."` variables.
  it("forbids new static const *Class variables in .svelte scripts", () => {
    const newOffenders: string[] = [];
    const seenLegacy = new Set<string>();

    for (const file of svelteFiles(SRC)) {
      const rel = relative(SRC, file).replace(/\\/g, "/");
      for (const variableName of findStaticClassVars(readFileSync(file, "utf8"))) {
        const key = `${rel}:${variableName}`;
        if (LEGACY_CLASS_VARS.has(key)) seenLegacy.add(key);
        else newOffenders.push(key);
      }
    }

    const staleAllowlist = [...LEGACY_CLASS_VARS].filter(
      (entry) => !seenLegacy.has(entry),
    );
    expect(newOffenders).toEqual([]);
    expect(staleAllowlist).toEqual([]);
  });
});
