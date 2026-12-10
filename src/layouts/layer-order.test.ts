import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("SiteLayout cascade layer order", () => {
  const layout = read("./SiteLayout.astro");
  const head = layout.slice(layout.indexOf("<head>"), layout.indexOf("</head>"));
  const declared = head
    .match(/@layer\s+([a-z,\s]+);/)?.[1]
    .split(",")
    .map((name) => name.trim());

  it("declares the order inline before any stylesheet loads", () => {
    expect(declared).toBeDefined();
    const statement = head.indexOf("@layer");
    expect(statement).toBeLessThan(
      head.search(/<link[^>]*stylesheet|<style(?![^>]*is:inline)/) >>> 0,
    );
  });

  it("matches Tailwind's own layer order", () => {
    const tailwind = read("../../node_modules/tailwindcss/index.css")
      .match(/^@layer\s+([a-z,\s]+);/m)?.[1]
      .split(",")
      .map((name) => name.trim());
    expect(declared).toEqual(["properties", ...(tailwind ?? [])]);
  });
});
