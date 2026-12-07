# T3 delegation, batching & worktree hygiene

Rules learned from multi-agent runs in T3 Code (PRs #147, #156, #164–#170).

## Batching & fan-out

- **Pilot one batch first, then cap concurrency at 6 per provider.** Launching 30 simultaneous Gemini 4 Neon reviews via Factory Droid on 2026-11-26 hit capacity failures on 24/30 runs and had to fall back to Opus.
- **Keep single-file Write batches at <= 80 items.** Larger batches (470 dictionary entries on 2026-11-26) exceeded the 80k output token limit and forced 8 cancellations.
- **Prefer a script over a thread storm (`$token-minimization`).** For deterministic or repetitive corpus work, write a script with concurrency caps and checkpointing instead of spawning dozens of T3 child threads.
- **Include `.agents/skills/slovak-language/SKILL.md` in every Slovak content worker brief.** Delegated children start with no parent context; omitting the skill on the 2026-11-26 dictionary review forced a 4-part Opus re-audit that flagged 74 disagreements.

## Child lifecycle & worktrees

- **Cancel before taking over.** Always call `task_cancel` on a delegated child before taking over its branch or opening its PR. Leaving a stalled child running wastes hours and creates detached scratchpad worktrees (in #170, a Haiku child hit 1,514 items and ran for 4.5 hours after its parent merged the PR).
- **Clean up merged worktrees.** When `gh pr merge -d` leaves a non-empty worktree folder on Windows, run `bun run worktrees:clean` to inspect merged or detached scratchpad worktrees and `bun run worktrees:clean --apply` to remove them safely.
- **Keep local `master` current.** Worktree threads merge to `origin/master` while the main checkout may stay behind; fetch `origin/master` before auditing what already exists in the repo.

## PR links & watches

- **The GitHub repo slug is `Xurify/slovakwiki` (no dot).** The local folder and domain are `slovak.wiki`, which tricks agents into passing `https://github.com/Xurify/slovak.wiki/pull/<n>` to `link_pull_request` and `watch_pull_request` (5 consecutive watcher failures across #164–#170). Always copy the exact URL from `gh pr create`; `.claude/settings.json` and `pr:lint` block `Xurify/slovak.wiki`.
