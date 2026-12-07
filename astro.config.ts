import svelte from "@astrojs/svelte";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, passthroughImageService } from "astro/config";

import { audioDevFallback } from "./src/integrations/audio-dev-fallback";
import { dictionaryDownloads } from "./src/integrations/dictionary-downloads";
import { dictionaryIndex } from "./src/integrations/dictionary-index";
import { dictionaryPrewarm } from "./src/integrations/dictionary-prewarm";
import { frequencyStatic } from "./src/integrations/frequency-static";
import { groupedSitemap } from "./src/integrations/grouped-sitemap";
import { pagefindSearch } from "./src/integrations/pagefind-search";
import { searchShards } from "./src/integrations/search-shards";
import { SITE_ORIGIN } from "./src/lib/seo/site";

// Production prewarms the top 500 dictionary words as static CDN files and
// serves the remaining ~9.7k rare words through Vercel ISR (cached indefinitely
// per deploy). Previews skip prewarm so preview storage stays minimal.
const isPreview = process.env.VERCEL_ENV === "preview";

export default defineConfig({
  adapter: vercel({
    // Dictionary ISR pages read the audio index from disk at request time.
    includeFiles: ["content/audio/runtime-index.json"],
    isr: {
      expiration: false,
      exclude: [
        "/api/level-test/score",
        "/api/level-test/status",
        "/api/level-test/transcribe",
        "/dictionary",
        "/w/[...word]",
      ],
    },
  }),
  image: {
    service: passthroughImageService(),
  },
  site: SITE_ORIGIN,
  experimental: {
    incrementalBuild: true,
  },
  integrations: [
    svelte(),
    audioDevFallback(),
    groupedSitemap(),
    pagefindSearch(),
    dictionaryDownloads(),
    dictionaryIndex(),
    searchShards(),
    frequencyStatic(),
    ...(isPreview ? [] : [dictionaryPrewarm(500)]),
  ],
  publicDir: "./static",
  vite: {
    plugins: [tailwindcss()],
    server: {
      watch: {
        ignored: [
          "**/.vercel/**",
          "**/dist/**",
          "**/static/audio/**",
          "**/static/images/**",
          "**/static/pagefind/**",
          "**/static/downloads/**",
          "**/tmp/**",
          "**/content/audio/manifest.json",
          "**/content/audio/runtime-index.json",
        ],
      },
    },
  },
});
