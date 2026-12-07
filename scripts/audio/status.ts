/**
 * Coverage report for dictionary + lesson audio.
 *
 * Usage:
 *   bun scripts/audio/status.ts
 *   bun scripts/audio/status.ts -- --lessons-only
 *   bun scripts/audio/status.ts -- --lemmas-only
 */

import { access } from "node:fs/promises";
import path from "node:path";

import { fetchElevenLabsQuota, formatQuotaSummary } from "./quota";
import {
  AUDIO_DIR,
  audioRelativePath,
  collectAudioTargets,
  hashAudioText,
  listAudioObjectKeys,
  loadConfig,
  loadManifest,
  parseArgs,
} from "./shared";

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const { lemmasOnly, lessonsOnly, levelTestOnly } = parseArgs(process.argv.slice(2));
  const config = await loadConfig();
  const manifest = await loadManifest();
  const targets = collectAudioTargets({ lemmasOnly, lessonsOnly, levelTestOnly }, config);

  let onDisk = 0;
  let inManifest = 0;
  let uploaded = 0;
  let missing = 0;
  let missingCharacters = 0;
  let ungenerated = 0;
  let ungeneratedCharacters = 0;
  let lemmaOnDisk = 0;
  let exampleOnDisk = 0;
  let lessonOnDisk = 0;

  const missingSamples: string[] = [];

  for (const target of targets) {
    const voiceConfig = target.voiceConfig ?? config;
    const hash = hashAudioText(target.text, voiceConfig);
    const relative = audioRelativePath(target.text, target.kind, voiceConfig);
    const disk = await fileExists(path.join(AUDIO_DIR, relative));
    const entry = manifest[hash];

    if (disk) {
      onDisk += 1;
      if (target.kind === "lemma") lemmaOnDisk += 1;
      else if (target.kind === "lesson") lessonOnDisk += 1;
      else exampleOnDisk += 1;
    }
    if (entry) inManifest += 1;
    if (entry?.uploadedAt) uploaded += 1;
    if (!disk) {
      missing += 1;
      missingCharacters += target.text.length;
      if (!entry?.uploadedAt) {
        ungenerated += 1;
        ungeneratedCharacters += target.text.length;
      }
      if (missingSamples.length < 8) {
        const who = target.characterId ? `/${target.characterId}` : "";
        missingSamples.push(`${target.kind}${who}: ${target.text} → ${relative}`);
      }
    }
  }

  const fileCount = (await listAudioObjectKeys()).length;
  const scope = lessonsOnly ? " (lessons only)" : lemmasOnly ? " (lemmas only)" : "";

  console.log(`Default voice: ${config.voiceName} (${config.voiceId})`);
  console.log(`Model: ${config.modelId}`);
  console.log(`Layout: static/audio/{lemma|example|lesson}/{hash}.mp3`);
  console.log(`Targets: ${targets.length}${scope}`);
  console.log(
    `On disk (matched): ${onDisk} (lemma=${lemmaOnDisk}, example=${exampleOnDisk}, lesson=${lessonOnDisk})`,
  );
  console.log(
    `Missing on disk: ${missing} (${missingCharacters.toLocaleString("en-US")} chars)`,
  );
  console.log(
    `Ungenerated (not uploaded): ${ungenerated} (${ungeneratedCharacters.toLocaleString("en-US")} chars)`,
  );
  console.log(
    `Manifest entries: ${Object.keys(manifest).length} (matched ${inManifest})`,
  );
  console.log(`Uploaded (manifest): ${uploaded}`);
  console.log(`Files in static/audio/{lemma,example,lesson}: ${fileCount}`);

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (apiKey) {
    try {
      const quota = await fetchElevenLabsQuota(apiKey);
      console.log(formatQuotaSummary(quota, ungeneratedCharacters));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.log(`ElevenLabs quota: unavailable (${message})`);
    }
  } else {
    console.log("ElevenLabs quota: ELEVENLABS_API_KEY not set");
  }

  if (missingSamples.length > 0) {
    console.log("Missing samples:");
    for (const sample of missingSamples) console.log(`  - ${sample}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
