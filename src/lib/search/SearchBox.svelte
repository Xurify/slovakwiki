<script lang="ts">
  import { eyebrowMutedClass, tagClass } from "$lib/components/ui/system-ui";
  import { onDestroy, onMount, untrack } from "svelte";

  import DotLoader from "$lib/components/ui/DotLoader.svelte";
  import {
    clearSearchHistory,
    pushSearchHistory,
    readSearchHistory,
    type SearchHistoryItem,
  } from "./search-history";
  import {
    normalizeSearchText,
    searchIdleHints,
    searchKindChips,
    searchKindLabels,
    searchMetaLabel,
    type SearchDocKind,
  } from "$lib/catalog/search/ui";
  import {
    lookupDictionary,
    lookupDictionaryFromEntries,
    mergeSearchResults,
  } from "./dictionary-lookup";
  import { isSearchDocKind, type PagefindResultData } from "./pagefind-client";
  import {
    fetchSearchShard,
    hasSearchSeed,
    isSplitPrefixKey,
    searchInstantSnapshot,
    warmInstantSearchSeed,
  } from "./shard-client";
  import { cx } from "$lib/ui/classes";

  let {
    class: className = "",
    id = "site-search",
    initialQuery = "",
    placeholder = "Search…",
    queryFromUrl = false,
    size = "header",
  }: {
    class?: string;
    id?: string;
    initialQuery?: string;
    placeholder?: string;
    /** Read `?q=` on mount — prerendered pages build with an empty query. */
    queryFromUrl?: boolean;
    size?: "header" | "hero";
  } = $props();

  // Seed once from URL/`q`; local edits own `query` after that.
  let query = $state(untrack(() => initialQuery));
  let open = $state(false);
  let loading = $state(false);
  let pending = $state(false);
  let unavailable = $state(false);
  let activeIndex = $state(0);
  let results = $state<PagefindResultData[]>([]);
  let recent = $state<SearchHistoryItem[]>([]);
  let inputEl = $state<HTMLInputElement | null>(null);
  let rootEl = $state<HTMLDivElement | null>(null);
  let searchGeneration = 0;
  let splitPrefixTimer: ReturnType<typeof setTimeout> | undefined;

  /** Brief coalesce for 2-letter split prefixes so typing char 3 skips the 2-letter fallback. */
  const SPLIT_PREFIX_COALESCE_MS = 12;

  const trimmedQuery = $derived(query.trim());
  const searching = $derived(loading || pending);
  const showPanel = $derived(open);
  const showIdle = $derived(showPanel && !trimmedQuery);
  const showResults = $derived(showPanel && Boolean(trimmedQuery));
  const idleOptions = $derived([
    ...recent.map((item) => ({ href: item.href, source: "recent" as const })),
    ...searchIdleHints.map((hint) => ({
      href: hint.href,
      source: "hint" as const,
    })),
  ]);
  const activeOptionCount = $derived(trimmedQuery ? results.length : idleOptions.length);
  const activeDescendant = $derived(
    showPanel && activeOptionCount > 0
      ? `${id}-option-${Math.min(activeIndex, activeOptionCount - 1)}`
      : undefined,
  );
  const fieldSpinnerClass = $derived(
    size === "hero"
      ? "mr-4 size-4 shrink-0 animate-spin rounded-full border-2 border-slate-200 border-t-slate-500"
      : "mr-2 size-3.5 shrink-0 animate-spin rounded-full border-2 border-slate-200 border-t-slate-500",
  );
  const idleHintsOffset = $derived(recent.length);
  const shellClass = $derived(
    size === "hero"
      ? cx("relative z-30 w-full", className)
      : cx("relative w-full max-w-[540px] min-w-0 flex-1", className),
  );

  const fieldClass = $derived(
    size === "hero"
      ? "flex min-h-[52px] items-stretch overflow-hidden rounded-[4px] border-[1.5px] border-brand bg-surface transition-[box-shadow] focus-within:shadow-[0_0_0_3px_var(--accent-soft)]"
      : "flex min-h-11 w-full items-stretch overflow-hidden rounded-[4px] bg-(--surface) ring-1 ring-inset ring-black/10 transition-[box-shadow] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--surface)_35%,transparent)]",
  );

  const inputClass = $derived(
    size === "hero"
      ? "min-w-0 flex-1 border-0 bg-transparent px-3 text-[1.05rem] text-(--ink) outline-none placeholder:text-(--muted) [&::-webkit-search-cancel-button]:hidden"
      : "min-h-11 min-w-0 flex-1 border-0 bg-transparent px-2.5 text-[0.9rem] text-(--ink) outline-none placeholder:text-(--muted) [&::-webkit-search-cancel-button]:hidden",
  );

  function kindLabel(kind: string | undefined, category?: string): string {
    if (isSearchDocKind(kind)) {
      return searchMetaLabel(kind, category);
    }
    return "Result";
  }

  function refreshRecent(): void {
    recent = readSearchHistory(localStorage);
  }

  function rememberLookup(input: {
    category?: string;
    href: string;
    kind?: string;
    label: string;
  }): void {
    const kind: SearchDocKind = isSearchDocKind(input.kind) ? input.kind : "word";
    recent = pushSearchHistory(localStorage, {
      href: input.href,
      kind,
      label: input.label,
      ...(input.category?.trim() ? { category: input.category.trim() } : {}),
    });
  }

  function rememberResult(result: PagefindResultData): void {
    rememberLookup({
      href: result.url,
      kind: result.meta.kind,
      label: result.meta.title ?? result.url,
      category: result.meta.category,
    });
  }

  function clearRecent(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    clearSearchHistory(localStorage);
    recent = [];
    activeIndex = 0;
  }

  function closePanel(): void {
    open = false;
    activeIndex = 0;
  }

  function resultsMatchQuery(hits: PagefindResultData[], normalized: string): boolean {
    return hits.some((result) => {
      const title = normalizeSearchText(result.meta.title ?? "");
      const summary = normalizeSearchText(result.meta.summary ?? "");
      return title.includes(normalized) || summary.includes(normalized);
    });
  }

  function openPanel(): void {
    open = true;
    refreshRecent();
  }

  async function applyDictionaryFallback(
    normalized: string,
    generation: number,
  ): Promise<void> {
    const dictionaryHits = await lookupDictionary(normalized);
    if (generation !== searchGeneration) {
      return;
    }

    results = dictionaryHits;
    unavailable = dictionaryHits.length === 0;
    activeIndex = 0;
  }

  async function runSearch(value: string): Promise<void> {
    const normalized = normalizeSearchText(value);
    const generation = ++searchGeneration;
    clearTimeout(splitPrefixTimer);

    if (!normalized) {
      results = [];
      loading = false;
      pending = false;
      unavailable = false;
      return;
    }

    unavailable = false;

    if (!hasSearchSeed()) {
      pending = true;
      loading = results.length === 0;
      try {
        await applyDictionaryFallback(normalized, generation);
      } finally {
        if (generation === searchGeneration) {
          loading = false;
          pending = false;
        }
      }
      return;
    }

    const instant = searchInstantSnapshot(normalized, 6);
    const instantDictionary = lookupDictionaryFromEntries(instant.entries, normalized, 8);
    const instantMerged = mergeSearchResults(
      instantDictionary,
      instant.topics,
      8,
      normalized,
    );

    if (instant.shardReady || !instant.shardKey) {
      results = instantMerged;
      activeIndex = 0;
      loading = false;
      pending = false;
      return;
    }

    // Show instant hits immediately while the tiny 0.5–3 KB prefix shard loads.
    if (instantMerged.length > 0) {
      results = instantMerged;
      activeIndex = 0;
      loading = false;
      pending = true;
    } else if (results.length === 0 || !resultsMatchQuery(results, normalized)) {
      results = [];
      loading = true;
      pending = true;
    } else {
      pending = true;
    }

    const shardKey = instant.shardKey;

    if (isSplitPrefixKey(shardKey)) {
      await new Promise<void>((resolve) => {
        splitPrefixTimer = setTimeout(resolve, SPLIT_PREFIX_COALESCE_MS);
      });
      if (generation !== searchGeneration) {
        return;
      }
    }

    try {
      await fetchSearchShard(shardKey);
      if (generation !== searchGeneration) {
        return;
      }

      const refreshed = searchInstantSnapshot(normalized, 6);
      const refreshedDictionary = lookupDictionaryFromEntries(
        refreshed.entries,
        normalized,
        8,
      );
      results = mergeSearchResults(refreshedDictionary, refreshed.topics, 8, normalized);
      activeIndex = 0;
    } catch {
      if (generation === searchGeneration && results.length === 0) {
        await applyDictionaryFallback(normalized, generation);
      }
    } finally {
      if (generation === searchGeneration) {
        loading = false;
        pending = false;
      }
    }
  }

  function onInput(event: Event): void {
    const target = event.currentTarget as HTMLInputElement;
    query = target.value;
    open = true;
    activeIndex = 0;
    void runSearch(query);
  }

  // Tabbing through the header should not drop a panel over the page, so a
  // keyboard focus only warms the local seed; a click, typing or Down opens it.
  function onFocus(): void {
    warmInstantSearchSeed();
    if (trimmedQuery) {
      openPanel();
      void runSearch(query);
    }
  }

  function goTo(url: string): void {
    closePanel();
    window.location.assign(url);
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!open) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        openPanel();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closePanel();
      inputEl?.blur();
      return;
    }

    const options = trimmedQuery
      ? results.map((result) => ({ href: result.url, result }))
      : idleOptions;

    if (options.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % options.length;
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + options.length) % options.length;
      return;
    }

    if (event.key === "Enter") {
      const selected = options[activeIndex];
      if (!selected) {
        return;
      }

      event.preventDefault();

      if ("result" in selected && selected.result) {
        rememberResult(selected.result);
      } else if (!trimmedQuery && activeIndex < recent.length) {
        const item = recent[activeIndex];
        if (item) {
          rememberLookup(item);
        }
      }

      goTo(selected.href);
    }
  }

  onMount(() => {
    refreshRecent();

    if (queryFromUrl && !query.trim()) {
      query = new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
    }

    if (query.trim()) {
      open = true;
      void runSearch(query);
    }
  });

  onDestroy(() => {
    searchGeneration += 1;
    clearTimeout(splitPrefixTimer);
  });

  $effect(() => {
    function onDocumentPointerDown(event: PointerEvent): void {
      if (!rootEl) {
        return;
      }
      if (event.target instanceof Node && !rootEl.contains(event.target)) {
        closePanel();
      }
    }

    function onGlobalKeydown(event: KeyboardEvent): void {
      // Only the visible field answers "/" (home hides the header search).
      if (!rootEl || rootEl.offsetParent === null) {
        return;
      }

      // A large page search defers to the header field when both are showing.
      const headerField = document.getElementById("header-search");
      if (size === "hero" && headerField && headerField.offsetParent !== null) {
        return;
      }

      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      event.preventDefault();
      openPanel();
      inputEl?.focus();
      inputEl?.select();
    }

    document.addEventListener("pointerdown", onDocumentPointerDown);
    document.addEventListener("keydown", onGlobalKeydown);

    return () => {
      document.removeEventListener("pointerdown", onDocumentPointerDown);
      document.removeEventListener("keydown", onGlobalKeydown);
    };
  });
</script>

<div class={shellClass} bind:this={rootEl}>
  <form
    action="/search"
    method="get"
    class={fieldClass}
    role="search"
    onpointerenter={() => {
      warmInstantSearchSeed();
    }}
  >
    <label class="sr-only" for={id}>Search Slovak Wiki</label>

    <svg
      class={cx(
        "shrink-0 fill-none stroke-[1.8]",
        size === "hero"
          ? "ml-4 w-[18px] stroke-(--muted) max-[520px]:hidden"
          : "ml-3 w-4 self-center stroke-(--muted)",
      )}
      aria-hidden="true"
      viewBox="0 0 24 24"
    >
      <path d="m21 21-4.35-4.35m2.35-5.15a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z" />
    </svg>

    <input
      class={inputClass}
      bind:this={inputEl}
      {id}
      name="q"
      value={query}
      type="search"
      {placeholder}
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      aria-autocomplete="list"
      aria-controls={`${id}-listbox`}
      aria-expanded={showPanel}
      aria-activedescendant={activeDescendant}
      role="combobox"
      oninput={onInput}
      onfocus={onFocus}
      onpointerdown={openPanel}
      onkeydown={onKeydown}
    />

    {#if searching}
      <span class={fieldSpinnerClass} aria-hidden="true"></span>
    {:else}
      <kbd
        class="mr-2 hidden self-center rounded border border-(--line) px-1.5 py-0.5 text-[0.65rem] font-semibold text-(--muted) min-[900px]:inline"
      >
        /
      </kbd>
    {/if}

    <button
      class={cx(
        "cursor-pointer border-0 bg-brand font-semibold text-brand-ink hover:opacity-90",
        size === "hero" ? "px-5 text-[0.95rem]" : "px-4 text-[0.85rem]",
      )}
      type="submit"
    >
      Search
    </button>
  </form>

  {#if showPanel}
    <div
      class={cx(
        "absolute z-[60] mt-2 overflow-y-auto border border-(--line) bg-(--surface) shadow-(--shadow-border)",
        "scrollbar-thin scrollbar-thumb-slate-400 scrollbar-track-transparent",
        "max-h-[min(22rem,calc(100dvh-8rem))]",
        "left-0 right-0 rounded-(--control-radius)",
      )}
      id={`${id}-listbox`}
      role="listbox"
      aria-busy={searching}
      aria-label="Search suggestions"
    >
      {#if showIdle}
        <div class="border-b border-(--line) px-3.5 py-3">
          <p class={eyebrowMutedClass}>You can search</p>

          <div class="mt-2 flex flex-wrap gap-1.5">
            {#each searchKindChips as kind (kind)}
              <span
                class="rounded-(--control-radius) bg-(--surface-subtle) px-2 py-1 text-[0.72rem] font-semibold text-(--muted-strong)"
              >
                {searchKindLabels[kind]}
              </span>
            {/each}
          </div>
        </div>

        {#if recent.length > 0}
          <div class="flex items-center justify-between gap-3 px-3.5 pb-1 pt-3">
            <p class={eyebrowMutedClass}>Recent</p>

            <button
              class="m-0 border-0 bg-transparent p-0 text-[0.68rem] font-semibold text-(--muted) underline-offset-2 hover:text-(--ink-soft) hover:underline"
              type="button"
              onclick={clearRecent}
            >
              Clear
            </button>
          </div>

          {#each recent as item, index (item.href)}
            <a
              class={cx(
                "flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors",
                activeIndex === index
                  ? "bg-(--surface-selected) text-(--accent-strong)"
                  : "text-(--ink-soft) hover:bg-(--surface-subtle)",
              )}
              id={`${id}-option-${index}`}
              href={item.href}
              role="option"
              aria-selected={activeIndex === index}
              onmouseenter={() => (activeIndex = index)}
              onclick={() => rememberLookup(item)}
            >
              <span class="font-serif text-[0.95rem]" lang="sk">{item.label}</span>
              <span class="shrink-0 text-xs text-slate-500">
                {searchMetaLabel(item.kind, item.category)}
              </span>
            </a>
          {/each}
        {/if}

        <p class="{eyebrowMutedClass} px-3.5 pt-3 pb-1">Try</p>

        {#each searchIdleHints as hint, index (hint.href)}
          <a
            class={cx(
              "flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors",
              activeIndex === idleHintsOffset + index
                ? "bg-(--surface-selected) text-(--accent-strong)"
                : "text-(--ink-soft) hover:bg-(--surface-subtle)",
            )}
            id={`${id}-option-${idleHintsOffset + index}`}
            href={hint.href}
            role="option"
            aria-selected={activeIndex === idleHintsOffset + index}
            onmouseenter={() => (activeIndex = idleHintsOffset + index)}
          >
            <span class="font-serif text-[0.95rem]" lang={hint.lang}>{hint.label}</span>
            <span class="shrink-0 text-xs text-slate-500">
              {searchMetaLabel(hint.kind, hint.category)}
            </span>
          </a>
        {/each}
      {:else if showResults}
        {#if searching && results.length === 0}
          <div class="flex items-center px-3.5 py-2.5">
            <DotLoader label="Searching…" />
          </div>
        {:else if unavailable}
          <p class="m-0 px-3.5 py-4 font-serif text-sm text-(--muted-strong)">
            Search index not built yet. Run a production build once, then refresh.
          </p>
        {:else if results.length === 0}
          <p class="m-0 px-3.5 py-4 font-serif text-sm text-(--muted-strong)">
            No matches for “{trimmedQuery}”. Try a shorter word or an English meaning.
          </p>
        {:else}
          <div class={cx("transition-opacity duration-150", searching && "opacity-50")}>
            {#each results as result, index (result.url)}
              <a
                class={cx(
                  "flex items-start justify-between gap-3 px-3.5 py-2.5 transition-colors",
                  activeIndex === index
                    ? "bg-(--surface-selected) text-(--accent-strong)"
                    : "text-(--ink-soft) hover:bg-(--surface-subtle)",
                )}
                id={`${id}-option-${index}`}
                href={result.url}
                role="option"
                aria-selected={activeIndex === index}
                onmouseenter={() => (activeIndex = index)}
                onclick={() => rememberResult(result)}
              >
                <span class="min-w-0">
                  <span class="block font-serif text-[0.95rem] text-(--ink)" lang="sk">
                    {result.meta.title ?? result.url}
                  </span>
                  {#if result.meta.summary}
                    <span class="mt-0.5 block truncate text-[0.75rem] text-(--muted)">
                      {result.meta.summary}
                    </span>
                  {/if}
                </span>

                <span class="{tagClass} shrink-0">
                  {kindLabel(result.meta.kind, result.meta.category)}
                </span>
              </a>
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  {/if}
</div>
