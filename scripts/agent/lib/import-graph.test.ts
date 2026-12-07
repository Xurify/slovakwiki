import { describe, expect, it } from "vitest";

import { ROOT } from "../../lib/paths";
import {
  affectedPages,
  buildImportGraph,
  pageRoute,
  pagesReaching,
  routeForPath,
} from "./import-graph";

const graph = buildImportGraph(ROOT);
const routes = graph.pages.map(pageRoute);

describe("import graph", () => {
  it("finds the home page behind the Up next card (#147 checked only /lessons)", () => {
    const reached = [
      ...pagesReaching(
        graph,
        "src/lib/components/lessons/LessonsContinueCard.svelte",
      ).keys(),
    ].map(pageRoute);
    expect(reached).toEqual(expect.arrayContaining(["/", "/lessons"]));
  });

  it("calls the site layout site-wide instead of listing every page", () => {
    const result = affectedPages(graph, ["src/layouts/SiteLayout.astro"]);
    expect(result.siteWide).toEqual(["src/layouts/SiteLayout.astro"]);
    expect(result.pages.size).toBe(0);
  });
});

describe("routes", () => {
  it("maps page files to routes", () => {
    expect(pageRoute("src/pages/index.astro")).toBe("/");
    expect(pageRoute("src/pages/lessons/[track]/[lesson].astro")).toBe(
      "/lessons/[track]/[lesson]",
    );
    expect(pageRoute("src/pages/w/[...word].ts")).toBe("/w/[...word]");
  });

  it("matches URL paths to routes, static before dynamic", () => {
    expect(routeForPath("/lessons/grammar/demonstratives", routes)).toBe(
      "/lessons/[track]/[lesson]",
    );
    expect(routeForPath("/lessons/grammar", routes)).toBe("/lessons/[track]");
    expect(routeForPath("/dictionary/common", routes)).toBe("/dictionary/common");
    expect(routeForPath("/", routes)).toBe("/");
    expect(routeForPath("/no/such/page/here/at/all", routes)).toBeNull();
  });
});
