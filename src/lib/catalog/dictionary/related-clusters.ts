import type { ContentEntry } from "../types";

const CATEGORY_SUFFIX = /^(.+) \(([^()]+)\)$/;

type ClusterCandidate = Pick<ContentEntry, "slovak" | "category" | "variantOf">;

// Variant spellings have no page of their own and must never appear as related words.
function headwords<T extends ClusterCandidate>(entries: readonly T[]): T[] {
  return entries.filter((entry) => entry.variantOf === undefined);
}

/**
 * Resolves a `related-clusters.json` member, a Slovak spelling optionally followed
 * by a category, to the one headword it names. Throws on no match or several,
 * so a typo never drops a peer silently.
 */
export function resolveClusterRef(
  ref: string,
  entries: readonly ContentEntry[],
): ContentEntry {
  const suffix = CATEGORY_SUFFIX.exec(ref);
  const spelling = suffix ? suffix[1]! : ref;
  const category = suffix?.[2];
  const matches = headwords(entries).filter(
    (entry) =>
      entry.slovak === spelling &&
      (category === undefined || entry.category === category),
  );
  if (matches.length !== 1) {
    const found = matches.map((entry) => entry.slug).join(", ") || "none";
    throw new Error(
      `Related cluster reference "${ref}" must match exactly one headword, matched ${matches.length} (${found})`,
    );
  }
  return matches[0]!;
}

/**
 * The bare spelling when it names one headword, otherwise `spelling (category)`.
 * Throws when even the category leaves two headwords, since no ref could name either.
 */
export function clusterRefFor(
  entry: Pick<ContentEntry, "slovak" | "category">,
  entries: readonly ClusterCandidate[],
): string {
  const sameSpelling = headwords(entries).filter(
    (other) => other.slovak === entry.slovak,
  );
  if (sameSpelling.length <= 1) return entry.slovak;
  const sameCategory = sameSpelling.filter((other) => other.category === entry.category);
  if (sameCategory.length > 1) {
    throw new Error(
      `"${entry.slovak}" names ${sameCategory.length} ${entry.category} headwords; a cluster ref can't tell them apart`,
    );
  }
  return `${entry.slovak} (${entry.category})`;
}
