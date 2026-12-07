/**
 * ElevenLabs subscription quota lookup and missing-clip character budgeting.
 */

export interface ElevenLabsQuota {
  characterCount: number;
  characterLimit: number;
  remaining: number;
  tier: string;
}

export function sumMissingCharacters(texts: readonly string[]): number {
  let total = 0;
  for (const text of texts) total += text.length;
  return total;
}

export function formatQuotaSummary(
  quota: ElevenLabsQuota,
  missingCharacters: number,
): string {
  const remainingFormatted = quota.remaining.toLocaleString("en-US");
  const limitFormatted = quota.characterLimit.toLocaleString("en-US");
  const base = `ElevenLabs quota (${quota.tier}): ${remainingFormatted} / ${limitFormatted} characters remaining`;
  if (missingCharacters <= 0) return base;
  if (missingCharacters <= quota.remaining) {
    return `${base} — covers ${missingCharacters.toLocaleString("en-US")} missing chars`;
  }
  const deficit = missingCharacters - quota.remaining;
  return `${base} — WARNING: missing clips need ${missingCharacters.toLocaleString("en-US")} chars (${deficit.toLocaleString("en-US")} over remaining quota)`;
}

export async function fetchElevenLabsQuota(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ElevenLabsQuota> {
  const response = await fetchImpl("https://api.elevenlabs.io/v1/user/subscription", {
    headers: { "xi-api-key": apiKey },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(`API key lacks user_read scope (HTTP ${response.status})`);
    }
    throw new Error(`ElevenLabs subscription API returned HTTP ${response.status}`);
  }
  const payload = (await response.json()) as {
    character_count?: number;
    character_limit?: number;
    tier?: string;
  };
  const characterCount = Number(payload.character_count ?? 0);
  const characterLimit = Number(payload.character_limit ?? 0);
  return {
    characterCount,
    characterLimit,
    remaining: Math.max(0, characterLimit - characterCount),
    tier: payload.tier ?? "unknown",
  };
}
