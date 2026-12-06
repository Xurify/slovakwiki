import type { ContentEntry } from "../types";

const CATEGORY_SUFFIX = /^(.+) \(([^()]+)\)$/;

/**
 * Resolves a `related-clusters.json` member, a Slovak spelling optionally followed
 * by a category, to the one catalog entry it names. Throws on no match or several,
 * so a typo never drops a peer silently.
 */
export function resolveClusterRef(
  ref: string,
  entries: readonly ContentEntry[],
): ContentEntry {
  const suffix = CATEGORY_SUFFIX.exec(ref);
  const spelling = suffix ? suffix[1]! : ref;
  const category = suffix?.[2];
  const matches = entries.filter(
    (entry) =>
      entry.slovak === spelling &&
      (category === undefined || entry.category === category),
  );
  if (matches.length !== 1) {
    const found = matches.map((entry) => entry.slug).join(", ") || "none";
    throw new Error(
      `Related cluster reference "${ref}" must match exactly one entry, matched ${matches.length} (${found})`,
    );
  }
  return matches[0]!;
}

/** The bare spelling when it names one entry, otherwise `spelling (category)`. */
export function clusterRefFor(
  entry: Pick<ContentEntry, "slovak" | "category">,
  entries: readonly Pick<ContentEntry, "slovak">[],
): string {
  const sameSpelling = entries.filter((other) => other.slovak === entry.slovak);
  return sameSpelling.length === 1 ? entry.slovak : `${entry.slovak} (${entry.category})`;
}
