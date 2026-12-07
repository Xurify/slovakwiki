import {
  decodeTopicRow,
  decodeWordRow,
  searchCompactTopics,
  shardKeyForQuery,
  type CompactWordRow,
  type PreparedTopic,
  type SearchSeedPayload,
} from "$lib/catalog/search/shards";
import { normalizeSearchText } from "$lib/catalog/search/ui";

import {
  dictionaryEntryHref,
  prepareEntry,
  type PreparedEntry,
} from "./dictionary-lookup";
import type { PagefindResultData } from "./pagefind-client";

const SEARCH_SHARD_BASE: string =
  typeof __SEARCH_SHARD_BASE__ !== "undefined"
    ? __SEARCH_SHARD_BASE__
    : "/_search-shards";

const RAW_SEED: SearchSeedPayload | null =
  typeof __SEARCH_SEED__ !== "undefined" ? __SEARCH_SEED__ : null;

interface DecodedSeed {
  splitPrefixes: ReadonlySet<string>;
  topics: PreparedTopic[];
  words: PreparedEntry[];
}

let decodedSeed: DecodedSeed | null = null;
const shardCache = new Map<string, PreparedEntry[]>();
const inflightShards = new Map<string, Promise<PreparedEntry[]>>();

function getDecodedSeed(): DecodedSeed {
  if (!decodedSeed) {
    if (!RAW_SEED) {
      decodedSeed = {
        splitPrefixes: new Set(),
        topics: [],
        words: [],
      };
    } else {
      decodedSeed = {
        splitPrefixes: new Set(RAW_SEED.splitPrefixes),
        topics: RAW_SEED.topics.map(decodeTopicRow),
        words: RAW_SEED.words.map((row) => prepareEntry(decodeWordRow(row))),
      };
    }
  }
  return decodedSeed;
}

export function hasSearchSeed(): boolean {
  return RAW_SEED !== null;
}

export function getShardKeyForQuery(query: string): string | null {
  const normalized = normalizeSearchText(query);
  if (!normalized) {
    return null;
  }
  return shardKeyForQuery(normalized, getDecodedSeed().splitPrefixes);
}

/** True when `shardKey` is a 2-letter split prefix (typing char 3 will route to a smaller 3-letter shard). */
export function isSplitPrefixKey(shardKey: string | null): boolean {
  return (
    shardKey !== null &&
    shardKey.length === 2 &&
    getDecodedSeed().splitPrefixes.has(shardKey)
  );
}

export function isShardCached(shardKey: string | null): boolean {
  return shardKey === null || shardCache.has(shardKey);
}

/**
 * Merge a loaded shard with the instant seed without duplicating lemma URLs.
 * Shard entries take precedence over seed entries because they carry matched inflected forms.
 */
function combineEntries(
  shardEntries: readonly PreparedEntry[] | undefined,
): PreparedEntry[] {
  const seed = getDecodedSeed();
  if (!shardEntries || shardEntries.length === 0) {
    return seed.words;
  }

  const combined: PreparedEntry[] = [];
  const seenKeys = new Set<string>();

  for (const item of shardEntries) {
    const key = `${dictionaryEntryHref(item.entry)}::${item.entry.slug}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      combined.push(item);
    }
  }

  for (const item of seed.words) {
    const key = `${dictionaryEntryHref(item.entry)}::${item.entry.slug}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      combined.push(item);
    }
  }

  return combined;
}

export interface InstantSearchSnapshot {
  entries: PreparedEntry[];
  shardKey: string | null;
  shardReady: boolean;
  topics: PagefindResultData[];
}

/** Synchronous instant snapshot from the bundled seed + any already-cached shard. */
export function searchInstantSnapshot(
  query: string,
  topicLimit = 12,
): InstantSearchSnapshot {
  const seed = getDecodedSeed();
  const normalized = normalizeSearchText(query);
  const shardKey = normalized ? shardKeyForQuery(normalized, seed.splitPrefixes) : null;
  const cachedShard = shardKey ? shardCache.get(shardKey) : undefined;
  const shardReady = shardKey === null || cachedShard !== undefined;

  return {
    entries: combineEntries(cachedShard),
    shardKey,
    shardReady,
    topics: normalized ? searchCompactTopics(seed.topics, normalized, topicLimit) : [],
  };
}

/** Fetch and cache the tiny prefix shard for `shardKey` (deduped in-flight). */
export async function fetchSearchShard(shardKey: string): Promise<PreparedEntry[]> {
  const existing = shardCache.get(shardKey);
  if (existing) {
    return existing;
  }

  let promise = inflightShards.get(shardKey);
  if (!promise) {
    promise = (async () => {
      const url = `${SEARCH_SHARD_BASE}/${shardKey}.json`;
      const response = await fetch(url);
      if (response.status === 404) {
        shardCache.set(shardKey, []);
        return [];
      }
      if (!response.ok) {
        throw new Error(`Search shard ${shardKey} failed (${response.status})`);
      }
      const rows = (await response.json()) as CompactWordRow[];
      const prepared = Array.isArray(rows)
        ? rows.map((row) => prepareEntry(decodeWordRow(row)))
        : [];
      shardCache.set(shardKey, prepared);
      return prepared;
    })()
      .catch(() => {
        // Leave uncached on transient network errors so the user can retry.
        return [];
      })
      .finally(() => {
        inflightShards.delete(shardKey);
      });

    inflightShards.set(shardKey, promise);
  }

  return promise;
}

/** Warm the decoded seed structures on focus/hover with zero network cost. */
export function warmInstantSearchSeed(): void {
  getDecodedSeed();
}
