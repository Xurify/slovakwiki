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
    // 401 covers a key without user_read, a revoked key and an unpaid account
    // (detail.status "payment_issue"), so pass ElevenLabs' own reason through.
    const detail = await response
      .json()
      .then((body: { detail?: { status?: string; message?: string } }) =>
        [body.detail?.status, body.detail?.message].filter(Boolean).join(": "),
      )
      .catch(() => "");
    throw new Error(
      `ElevenLabs subscription API returned HTTP ${response.status}${detail ? ` (${detail})` : ""}`,
    );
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
