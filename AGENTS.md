# slovak.wiki — Agent conventions

Astro + Svelte 5 + Tailwind CSS v4. UI and styling rules are in `src/AGENTS.md`.

Domain-specific authoring and pipelines live next to the work — not here:

| Need                                        | Where                                                                       |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| Dictionary / frequency / audio / images ops | [`scripts/README.md`](scripts/README.md)                                    |
| Hand-add a lemma                            | [`content/dictionary/README.md`](content/dictionary/README.md)              |
| Write or replace dictionary examples        | [`docs/dictionary-examples.md`](docs/dictionary-examples.md)                |
| Create or expand a lesson                   | [`docs/lesson-authoring.md`](docs/lesson-authoring.md) · `new-lesson` skill |
| Write a listening episode (podcast)         | [`docs/listening-authoring.md`](docs/listening-authoring.md)                |
| Brief a new episode in one prompt           | [`docs/listening-one-prompt.md`](docs/listening-one-prompt.md)              |
| Level test: coverage, gaps, bank rebuild    | [`docs/level-test.md`](docs/level-test.md)                                  |
| Start an episode: one-page card             | [`docs/listening-card.md`](docs/listening-card.md)                          |
| Write and stage an episode, step by step    | [`new-episode` skill](.agents/skills/new-episode/SKILL.md)                  |
| Voice roster                                | [`content/audio/README.md`](content/audio/README.md)                        |
| FOUC / blocking pre-paint boots             | [`src/lib/fouc/README.md`](src/lib/fouc/README.md)                          |
| UI, styling, hydration, loading states      | [`src/AGENTS.md`](src/AGENTS.md)                                            |
| Slovak linguistic accuracy                  | [`slovak-language` skill](.agents/skills/slovak-language/SKILL.md)          |
| Draw a picture for a grammar page           | [`ink-drawing` skill](.agents/skills/ink-drawing/SKILL.md)                  |
| Spoken Slovak audio generation & loudness   | [`docs/agents/audio.md`](docs/agents/audio.md)                              |
| Stick-figure scenes, stage & talks          | [`docs/agents/stick-figure-scenes.md`](docs/agents/stick-figure-scenes.md)  |
| PR templates, QA links & preview rules      | [`docs/agents/pull-requests.md`](docs/agents/pull-requests.md)              |

## Prove your work

Run these yourself instead of asking the owner to look. Each one exits non-zero when it finds something.

| Check                                                  | Command                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Is master CI red, and which step failed                | `bun run ci:status` at the start of a task and before opening a PR; pre-push prints it too              |
| Which pages this branch's files render on              | `bun run pages:affected -- --why` (`--urls --base <server>` for concrete URLs)                          |
| Sweep those pages: errors, overflow, contrast, focus   | `bun run pages:check -- --base http://localhost:4321 --state returning` (Playwright; dev server first)  |
| The same on a Vercel preview, past its login           | `bun run pages:check -- --base https://slovakwiki-git-<branch>-xurifys-projects.vercel.app`             |
| Seeded learner progress for a page check or screenshot | `bun scripts/agent/demo-state.ts fresh\|returning\|finished` prints the localStorage to load            |
| PR body against the template, diff and routes          | `bun run pr:lint -- --body <file>` before `gh pr create`, `--pr <n>` after                              |
| Mis-decoded UTF-8 or `?` in place of letters           | `bun run check:encoding`                                                                                |
| Replay past agent failures                             | `bun run evals` (specs in `scripts/agent/evals/`; each must fail on the bad commit and pass on its fix) |

Pass `pages:check` `--ignore audio/` when dev has no `PUBLIC_AUDIO_BASE_URL` and lesson clips 404.

A worktree gets the main checkout's `.env` (R2, ElevenLabs, audio host) when `bun install` runs (`scripts/agent/link-env.sh`; `bun run env:link` by hand). With `.env` present, R2 uploads and ElevenLabs work from any local worktree. Only a cloud session linked to a computer cannot reach R2.

**Don't stop to ask. Execute autonomously end-to-end.** Never end a turn on a question or ask the user whether to proceed. Do not ask "should I start on this?", "do you want me to do X?", or ask for permission to run tools, audio generation, tests, or bug fixes. Take the option you recommend, execute it completely, verify with tests, and report only when finished. Use models to invent, and code to enforce ($token-minimization). Taking away something learners already have is the exception (Pull requests → **Removed**).

## Tooling

**Bun** is the package manager and script runner for this repo (`bun.lock`).

- Install: `bun install`
- Scripts: `bun run <script>` (e.g. `bun run dev`, `bun run test`, `bun run format`, `bun run lint`, `bun run typecheck`)
- Prefer Bun over npm/pnpm/yarn for installs and script runs
- Do not refresh or commit `package-lock.json`; use `bun.lock`

### Scripts (`scripts/`)

`bun run typecheck` (`astro check`, then `svelte-check`) typechecks **`scripts/**` as well as `src/`**. `astro check` does not type-check inside `.svelte` files; `svelte-check` does, and fails on its warnings too. Run it from the project (`bun run typecheck`), not `bunx svelte-check`: bunx brings its own Svelte, and its types then clash with the project's in seven made-up errors. Husky `.husky/pre-push` runs `bun run check` once before pushing when commits touch `src/`, `scripts/`, or root TS/Astro/Svelte/ESLint config (pre-commit runs fast staged formatting and ESLint only). New or edited scripts must still pass `bun run typecheck` before commit.

**Copy existing patterns; don't invent Bun-only APIs.**

| Need                         | Use (already in repo)                                                                | Avoid in `scripts/` |
| ---------------------------- | ------------------------------------------------------------------------------------ | ------------------- |
| Script directory / repo root | `fileURLToPath(new URL(".", import.meta.url))` or `ROOT` from `scripts/lib/paths.ts` | `import.meta.dir`   |
| Spawn a process              | `node:child_process` (`spawn`, `execFile`)                                           | `Bun.spawn`         |
| File I/O                     | `node:fs` / `node:fs/promises`                                                       | —                   |

`@types/bun` is installed for running scripts with Bun, but the shared `tsconfig.json` does **not** load Bun globals — so `import.meta.dir` and `Bun.*` fail `astro check` even when `bun scripts/…` runs fine.

**Before finishing script work:** `bun run typecheck` (mandatory, not “when risk is high”). Remove unused `const` / imports left from refactors — they show up as diagnostics and slow review.

Reference implementations: `scripts/lib/paths.ts`, `scripts/downloads/export.ts`.

### Dev & preview servers (Astro 7.2+)

**Agents:** start long-running servers in **background mode** so the shell stays free. `astro dev` and `astro preview` share the same machinery ([Astro 7.2](https://astro.build/blog/astro-720)).

| Task                     | Command                                                               |
| ------------------------ | --------------------------------------------------------------------- |
| Dev (HMR)                | `bunx astro dev --host 0.0.0.0 --background`                          |
| Production build preview | `bun run build` then `bunx astro preview --host 0.0.0.0 --background` |
| Check if running         | `bunx astro dev status` or `bunx astro preview status`                |
| Tail logs                | `bunx astro dev logs` or `bunx astro preview logs`                    |
| Stop                     | `bunx astro dev stop` or `bunx astro preview stop`                    |

- `bun run dev` / `bun run preview` omit `--background` — fine for humans in a dedicated terminal; agents should pass `--background` instead.
- Preview serves the last `bun run build` output — rebuild after code/content changes.
- Background servers write to their own log files; use `logs` / `status` rather than blocking the shell.
- An agent never runs `astro dev stop`: it stops every dev server on the machine, other threads' renders included. Kill your own server's process instead.

**Build cache:** `experimental.incrementalBuild: true` in `astro.config.ts` skips re-rendering unchanged prerendered pages when `cacheKey` is set on `getStaticPaths()` entries.

## Search index (Pagefind)

Site search loads `/pagefind/` (generated; gitignored under `static/pagefind/`).

- **Production build** already rebuilds the index (`astro:build:done` → writes `dist/pagefind` + `static/pagefind`).
- **Local / `bun run dev`:** run `bun run index:search` when first clone / missing `static/pagefind/`, searchable content changed, or header search says the index is not built yet.
- Skip re-index for pure UI/CSS/layout edits with no content changes.

## Audio (always generate)

Every new or edited spoken Slovak line requires ElevenLabs MP3 generation (un scripts/audio/generate.ts -- --missing-only) and R2 upload (un scripts/audio/upload.ts) in the same commit, normalized to -18 LUFS. Never wait or ask confirmation to generate audio. Full rules (loudness, pauses, Scribe verification, lipsync, voice settings): [docs/agents/audio.md](docs/agents/audio.md).

## Content pipelines

Do not paste script cookbooks here. Follow:

- **Dictionary / frequency / Tatoeba / downloads / audio / images:** [`scripts/README.md`](scripts/README.md)
- **Hand lemma fields:** [`content/dictionary/README.md`](content/dictionary/README.md)
- **Sources (SNK, Tatoeba, JÚĽŠ):** [`docs/data-sources.md`](docs/data-sources.md) and `/references`
- **Slovak in any of the above:** `slovak-language` skill before commit

After publish/enrich/curate/related or lesson/practice text changes: `bun run index:search` **and** generate missing audio (see **Audio** above).

## Slovak language skill

**Skill:** `slovak-language` — [`.agents/skills/slovak-language/SKILL.md`](.agents/skills/slovak-language/SKILL.md).

**When to use:** Read and follow that skill **before** producing or editing meaningful Slovak (diacritics, agreement, case, aspect, register). Trigger for:

- New or changed lesson / practice / dictionary Slovak (lemmas, examples, dialogue, answers, feedback `why` lines with Slovak patterns)
- Translate, write, rewrite, or correct Slovak
- Grammar / pronunciation / CEFR study explanations tied to site content
- Formal vs informal (`ty`/`vy`), gender-sensitive forms, or cultural/register choices

**How:** Open the skill file first; pick the task mode (translate / write / correct / teach / plan study / explain grammar); run the mandatory production pass; load only the reference file(s) the skill routes to under `references/`. Do not invent Slovak from English word-for-word.

**Skip when:** Pure UI/CSS/layout, infra, tests with no learner-facing Slovak strings, or copy-pasting existing verified Slovak unchanged.

**Check:** `bun run test` covers content too. `src/lib/catalog/content-rules.test.ts` fails on rules that shipped wrong before and on rhythmic-law slips, `src/lib/learning/exercises/exercises-audit.test.ts` checks tile builds and subject-pronoun variants, and `src/lib/catalog/dictionary/dictionary-content.test.ts` checks that examples contain their headword and that Tatoeba sentences rejected in `content/dictionary/tatoeba-rejected.json` stay out. When you fix a false rule, add its old wording to `content-rules.test.ts` (the skill's `references/slovak-wiki-authoring.md` §10 lists them).

Repo content tone and exercise UX → [`docs/lessons-practice-content.md`](docs/lessons-practice-content.md). The skill owns linguistic accuracy; that doc owns product/content conventions.

## UI and styling

Tailwind-first styling, Astro islands (`client:*`), components, loading states, Svelte readability, stack habits and the checklist before finishing UI work are in [`src/AGENTS.md`](src/AGENTS.md). **Read it before touching `.astro`, `.svelte` or CSS**; story and audio work does not need it.

## Stick-figure scenes

Stage, cast, props, scene player, and interactive talk rules live in [docs/agents/stick-figure-scenes.md](docs/agents/stick-figure-scenes.md). Read it before touching src/lib/stick-figure/, src/lib/components/stick-figure/, or /dev/scenes. Logic stays in plain TypeScript with tests; animations derive from data rather than hand-keyed timelines.

## Loading states

Pick the loading pattern by wait type:

- **Real async waits** (e.g. Pagefind search): use `src/lib/components/ui/DotLoader.svelte`.
- **Client hydration gates** / known layout placeholders: use **layout skeletons**, not the dot loader.

**Keep skeletons honest.** Any skeleton must stay a recognizable stand-in for the real UI it replaces. If that target layout changes drastically, update the matching skeleton in the same change. Do not leave a stale skeleton that no longer resembles the loaded page.

## Svelte readability (flags.games-style)

The formatter wraps lines; **airiness is manual**. Keep markup breathable:

1. Blank line between script clusters: imports → props → state → derived → effects/lifecycle → functions.
2. Never crush control flow: `{#if}` / `{:else}` / `{#each}` / `{#key}` open on their own line, body indented, close on its own line.
3. Blank line between major markup sections (`<nav>`, `<header>`, each `<section>`, `<footer>`).
4. Long Tailwind: split into a multiline `cx("…", "…")` on the element. Do not hoist classes into local `const …Class = "…"` variables in the script; keep them on the markup they style.
5. Sibling interactive elements (`<a>`, `<button>`, `<span>`) on separate lines inside flex/grid rows.

## Stack habits

- Svelte 5 runes (`$props`, `$state`, …) as used in the repo.
- TypeScript strict; no `any`.
- Keep changes focused: don't drive-by refactor unrelated files.
- Don't invent docs the user didn't ask for.
- **Format before done.** After any TS / Svelte / Astro / content / script edit: run `bun run format` (or at least `bun run format:check`). Not UI-only — lessons, practice, learning helpers, and tests count. Pre-commit `bun fmt --staged` also formats staged files, but agents often skip hooks; CI `format:check` still fails the PR. After formatting, re-check Svelte `{#if}` / `{#each}` blocks weren't re-crushed. Skip reformatting pipeline JSON — `words.json`, related-clusters, curated-examples, frequency dumps, audio/image manifests are in `.prettierignore`.
- **Lint + typecheck when risk is high.** Run `bun run lint` and `bun run typecheck` (alias: `bun run check`) before calling done when:
  - many files changed in one pass, or
  - types, exports, shared helpers, content loaders, learning/session logic, Astro pages/islands, or package scripts/config likely shifted
  - **any** new or edited file under `scripts/` (see **Scripts** above — mandatory)
  - Skip for tiny copy-only or pure Tailwind class tweaks if `format` already ran. Fix failures before finishing — `.husky/pre-push` runs `bun run check` once before pushing when commits touch `src/`, `scripts/`, or root TS/Astro/Svelte/ESLint config; CI runs `bun run typecheck` on every push.

## Checklist before finishing UI work

- [ ] Ran `bun run format` (or `format:check` clean)
- [ ] If multi-file / type-touching / shared-logic change: `bun run lint` + `bun run typecheck` clean
- [ ] No new selectors added to `styles.css` for one-off layout/look
- [ ] Styling done with Tailwind utilities and/or an existing/shared component
- [ ] Used theme tokens (`slate` / `blue` / `rose` / `emerald`, `font-serif`, …) not one-off hex in components
- [ ] Nothing from **Avoid the generated look**: no small caps, kickers, meta strips over titles, dot legends or copy that contradicts the UI
- [ ] Desktop + mobile still look correct
- [ ] If a layout with a skeleton changed drastically: matching skeleton updated
- [ ] Hydration: no new full-page `client:*` on mostly-static shells (see **Astro islands**)

## Branches

Branch names are `<type>/<short-topic>`: lowercase, words joined by hyphens. The types are:

- `feat/`: a new feature or page. Every push deploys a Vercel preview.
- `fix/`: a bug fix. Every push deploys a Vercel preview.
- `refactor/`, `docs/`, `chore/`, `test/`: everything else. Pushes do not deploy; mirror to `preview/<PR number>` when a review needs one.

Examples: `feat/weekly-reflection`, `fix/ux-review-keyboard-editor`. A generated name such as `claude/<word>-<word>-<id>` is renamed before the first push. Keep the topic short: Vercel shortens a host longer than 63 characters, so `slovakwiki-git-<branch>-xurifys-projects` must stay under that.

## Pull requests

Follow [.github/pull_request_template.md](.github/pull_request_template.md) and [docs/agents/pull-requests.md](docs/agents/pull-requests.md) for QA links, Vercel preview/mirroring quota rules, pr-assets screenshot uploads, commit-pinned **Where** links, and the **Removed** section. PRs that change no page (docs, config, scripts, tests) need no Vercel preview.
