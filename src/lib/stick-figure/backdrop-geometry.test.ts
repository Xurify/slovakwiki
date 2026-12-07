import { describe, expect, it } from "vitest";

import {
  backdropScale,
  leastBox,
  pxToView,
  renderedScale,
  stageView,
} from "./backdrop-geometry";

describe("stageView", () => {
  it("shows the whole drawing on a wide stage", () => {
    const view = stageView(1040, 299, 0.5);
    expect(view.x).toBeCloseTo(0, 9);
    expect(view.width).toBeCloseTo(960, 9);
  });

  it("shows a window of the drawing on a phone, from the alignment's end", () => {
    expect(stageView(366, 182, 0).x).toBe(0);
    expect(stageView(366, 182, 1).x).toBeCloseTo(960 - 366 / (182 / 300), 9);
  });
});

describe("renderedScale", () => {
  it("fits the drawing's height on a wide stage, so the art is letterboxed", () => {
    expect(renderedScale(1040, 299, { width: 960, height: 300 })).toBeCloseTo(
      299 / 300,
      9,
    );
  });

  it("matches the slice on a phone, where nothing is letterboxed", () => {
    expect(renderedScale(366, 182, stageView(366, 182, 0.5))).toBeCloseTo(
      backdropScale(366, 182),
      9,
    );
  });
});

describe("pxToView", () => {
  it("undoes the 41.6 px letterbox on each side of a wide stage", () => {
    const drawn = pxToView(
      { x: 41.6, y: 0, width: 956.8, height: 299 },
      { width: 1040, height: 299 },
      stageView(1040, 299, 0.5),
    );
    expect(drawn.x).toBeCloseTo(0, 6);
    expect(drawn.width).toBeCloseTo(960, 6);
    expect(drawn.height).toBeCloseTo(300, 6);
  });

  it("maps the whole stage, letterbox included, centred on the drawing", () => {
    const stage = pxToView(
      { x: 0, y: 0, width: 1040, height: 299 },
      { width: 1040, height: 299 },
      stageView(1040, 299, 0.5),
    );
    expect(stage.width).toBeCloseTo(1040 / (299 / 300), 6);
    expect(stage.x + stage.width / 2).toBeCloseTo(480, 6);
  });

  it("maps a box on a phone's slice by the slice's scale", () => {
    const view = stageView(366, 182, 0.5);
    const scale = backdropScale(366, 182);
    const drawn = pxToView(
      { x: 100, y: 50, width: 40, height: 20 },
      { width: 366, height: 182 },
      view,
    );
    expect(drawn.x).toBeCloseTo(view.x + 100 / scale, 6);
    expect(drawn.width).toBeCloseTo(40 / scale, 6);
  });
});

describe("leastBox", () => {
  it("sizes the ring to the minimum px each way on a phone", () => {
    const view = stageView(366, 182, 0.5);
    const least = leastBox(366, 182, view, 5, 24);
    expect((least + 10) * renderedScale(366, 182, view)).toBeCloseTo(24, 9);
  });

  it("sizes the ring to the minimum px each way on a wide stage", () => {
    const view = stageView(1040, 299, 0.5);
    const least = leastBox(1040, 299, view, 5, 24);
    expect((least + 10) * renderedScale(1040, 299, view)).toBeCloseTo(24, 9);
  });
});
