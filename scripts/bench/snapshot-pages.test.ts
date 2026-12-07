import { describe, expect, it } from "vitest";

import { diffSnapshots, extractPageSnapshot } from "./snapshot-pages";

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>dobrý — good | Slovak Wiki</title>
    <meta name="description" content="good &amp; kind" />
    <link rel="canonical" href="https://www.slovak.wiki/dictionary/dobry" />
    <link rel="alternate" hreflang="sk" href="https://www.slovak.wiki/dictionary/dobry" />
    <script type="application/ld+json">{"@type":"DefinedTerm","name":"dobrý"}</script>
  </head>
  <body>
    <script>var hiddenScript = "ignore me";</script>
    <style>.hidden { color: red; }</style>
    <nav id="mobile-navigation" inert=""><a href="/lessons">Drawer Only</a></nav>
    <main>
      <h1>dobrý</h1>
      <p>dom<b>ov</b> &mdash; house</p>
    </main>
  </body>
</html>`;

describe("snapshot-pages", () => {
  it("extracts head tags, JSON-LD, and visible text while skipping script/style/inert", () => {
    const snapshot = extractPageSnapshot("/dictionary/dobry", SAMPLE_HTML);

    expect(snapshot.title).toBe("dobrý — good | Slovak Wiki");
    expect(snapshot.canonical).toBe("https://www.slovak.wiki/dictionary/dobry");
    expect(snapshot.hreflang).toEqual([
      { hreflang: "sk", href: "https://www.slovak.wiki/dictionary/dobry" },
    ]);
    expect(snapshot.jsonLd).toEqual([{ "@type": "DefinedTerm", name: "dobrý" }]);
    expect(snapshot.meta).toContainEqual({
      attributes: { content: "good & kind", name: "description" },
    });
    expect(snapshot.visibleText).toBe("dobrý domov — house");
  });

  it("reports differences when title or visible text changes", () => {
    const baseline = extractPageSnapshot("/dictionary/dobry", SAMPLE_HTML);
    const changed = extractPageSnapshot(
      "/dictionary/dobry",
      SAMPLE_HTML.replace("dobrý</h1>", "zlý</h1>"),
    );

    const diffs = diffSnapshots(
      {
        pageCount: 1,
        nonDictionaryCount: 0,
        dictionaryCount: 1,
        routes: [baseline.route],
        pages: [baseline],
      },
      {
        pageCount: 1,
        nonDictionaryCount: 0,
        dictionaryCount: 1,
        routes: [changed.route],
        pages: [changed],
      },
    );

    expect(diffs).toHaveLength(1);
    expect(diffs[0]?.route).toBe("/dictionary/dobry");
    expect(diffs[0]?.differences[0]).toContain("visibleText changed");
  });
});
