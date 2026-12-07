import { describe, expect, it } from "vitest";

import { leastBox, renderedScale, stageView } from "./backdrop-geometry";
import { arrowOrder, tapBox, tapOrder, verticalNeighbour } from "./thing-order";

const hit = (id: string, x: number, y: number, width = 20, height = 20) => ({
  id,
  box: { x, y, width, height },
});

describe("arrowOrder", () => {
  it("goes along the wall first, then along the floor", () => {
    // The studio in telling-time: a wide clock above, then a lamp and the notebook below it.
    const order = arrowOrder([
      hit("hodiny", 190, 40, 60, 60),
      hit("lampa", 225, 150, 24, 60),
      hit("notebook", 190, 170, 26, 12),
    ]).map(({ id }) => id);
    expect(order).toEqual(["hodiny", "notebook", "lampa"]);
  });

  it("keeps the home's wall and its floor apart", () => {
    // By centre alone it went robot, hrnček, vankúš, obraz, miska, pohovka: up and down the room.
    const order = arrowOrder([
      hit("robot", 400, 120, 40, 110),
      hit("obraz", 560, 30, 60, 50),
      hit("okno", 160, 30, 90, 60),
      hit("pohovka", 516, 148, 132, 86),
      hit("miska", 370, 240, 20, 10),
      hit("koberec", 256, 248, 360, 52),
    ]).map(({ id }) => id);
    expect(order).toEqual(["okno", "obraz", "koberec", "miska", "robot", "pohovka"]);
  });

  it("goes along the café's top row before coming down", () => {
    const order = arrowOrder([
      hit("rastlina", 186, 30, 30, 70),
      hit("okno", 42, 24, 192, 186),
      hit("lampa", 450, 40, 32, 20),
      hit("stol", 420, 194, 60, 84),
      hit("lavicka", 392, 174, 180, 54),
    ]).map(({ id }) => id);
    expect(order).toEqual(["okno", "rastlina", "lampa", "lavicka", "stol"]);
  });

  it("puts the higher of two stacked boxes first", () => {
    const order = arrowOrder([hit("rastlina", 300, 200), hit("polica", 300, 100)]).map(
      ({ id }) => id,
    );
    expect(order).toEqual(["polica", "rastlina"]);
  });

  it("never steps left within a row", () => {
    const hits = Array.from({ length: 40 }, (_, index) =>
      hit(
        `t${index}`,
        (index * 137) % 900,
        (index * 53) % 250,
        10 + (index % 7) * 30,
        20,
      ),
    );
    const ordered = arrowOrder(hits);
    const high = (box: { y: number; height: number }) => box.y + box.height / 2 < 150;
    ordered.slice(1).forEach((next, index) => {
      const was = ordered[index];
      if (high(was.box) === high(next.box))
        expect(next.box.x).toBeGreaterThanOrEqual(was.box.x);
      else expect(high(was.box)).toBe(true);
    });
  });
});

describe("verticalNeighbour", () => {
  const ordered = arrowOrder([
    hit("polica", 300, 100),
    hit("rastlina", 302, 200),
    hit("okno", 500, 90),
  ]);
  it("goes down to the nearest box below and back up", () => {
    const shelf = ordered.findIndex(({ id }) => id === "polica");
    const plant = verticalNeighbour(ordered, shelf, 1);
    expect(ordered[plant].id).toBe("rastlina");
    expect(verticalNeighbour(ordered, plant, -1)).toBe(shelf);
  });
  it("stays put with nothing above", () => {
    const shelf = ordered.findIndex(({ id }) => id === "polica");
    expect(verticalNeighbour(ordered, shelf, -1)).toBe(shelf);
  });
});

describe("tapBox", () => {
  const river = { x: 180, y: 0, width: 600, height: 300 };
  const whole = { x: 0, y: 0, width: 960, height: 300 };
  const EPSILON = 1e-9;

  it("cuts the park's river to the part of the drawing the stage shows", () => {
    expect(tapBox({ x: -140, y: 200, width: 1240, height: 60 }, river, 5)).toEqual({
      x: 185,
      y: 200,
      width: 590,
      height: 60,
    });
  });
  it("leaves a box inside alone", () => {
    const box = { x: 300, y: 100, width: 40, height: 40 };
    expect(tapBox(box, whole, 5)).toEqual(box);
  });
  it("slides a box at an edge in rather than shrinking it", () => {
    expect(tapBox({ x: 182, y: 100, width: 10, height: 10 }, river, 5)).toEqual({
      x: 185,
      y: 100,
      width: 10,
      height: 10,
    });
  });
  it("slides a box at the bottom up so its ring stays on the stage", () => {
    expect(tapBox({ x: 300, y: 285, width: 30, height: 30 }, whole, 5)).toEqual({
      x: 300,
      y: 265,
      width: 30,
      height: 30,
    });
  });
  it("moves a box in the corner off both edges", () => {
    expect(tapBox({ x: -30, y: -20, width: 40, height: 40 }, whole, 5)).toEqual({
      x: 5,
      y: 5,
      width: 40,
      height: 40,
    });
  });
  it("grows a thin box to the least side, centred on itself", () => {
    expect(tapBox({ x: 100, y: 100, width: 10, height: 4 }, whole, 5, 20)).toEqual({
      x: 95,
      y: 92,
      width: 20,
      height: 20,
    });
  });
  it("keeps every ring at 24 px each way and on the stage, on phones and wide stages", () => {
    const stages = Array.from({ length: 56 }, (_, index) => 320 + index * 2).map(
      (width) => ({ width, height: width / 2 }),
    );
    stages.push({ width: 1040, height: 299 });
    for (const stage of stages) {
      for (const align of [0, 0.5, 1]) {
        const view = stageView(stage.width, stage.height, align);
        const scale = renderedScale(stage.width, stage.height, view);
        const least = leastBox(stage.width, stage.height, view, 5, 24);
        for (let index = 0; index < 48; index++) {
          const drawn = {
            x: (index * 197) % 960,
            y: (index * 61) % 290,
            width: 4 + ((index * 13) % 60),
            height: 4 + ((index * 29) % 60),
          };
          const centreX = drawn.x + drawn.width / 2;
          const centreY = drawn.y + drawn.height / 2;
          if (centreX < view.x || centreX > view.x + view.width) continue;
          if (centreY < view.y || centreY > view.y + view.height) continue;

          const box = tapBox(drawn, view, 5, least);
          expect((box.width + 10) * scale).toBeGreaterThanOrEqual(24 - EPSILON);
          expect((box.height + 10) * scale).toBeGreaterThanOrEqual(24 - EPSILON);
          expect(box.x - 5).toBeGreaterThanOrEqual(view.x - EPSILON);
          expect(box.x + box.width + 5).toBeLessThanOrEqual(
            view.x + view.width + EPSILON,
          );
          expect(box.y - 5).toBeGreaterThanOrEqual(view.y - EPSILON);
          expect(box.y + box.height + 5).toBeLessThanOrEqual(
            view.y + view.height + EPSILON,
          );
        }
      }
    }
  });
});

describe("tapOrder", () => {
  const thing = (behind = false, of?: string[]) => ({ behind, of });
  it("puts the houses under the tram shelter in front of them, though each house is smaller", () => {
    const order = tapOrder([
      {
        id: "zastavka",
        drawn: { x: 200, y: 54, width: 160, height: 234 },
        thing: thing(),
      },
      {
        id: "dom",
        drawn: { x: 240, y: 82, width: 130, height: 144 },
        thing: thing(true),
      },
      { id: "kos", drawn: { x: 359, y: 250, width: 16, height: 36 }, thing: thing() },
    ]).map(({ id }) => id);
    expect(order).toEqual(["dom", "zastavka", "kos"]);
  });
  it("lays the set's things over the backdrop's, and the smaller over the bigger", () => {
    const order = tapOrder([
      {
        id: "stolicka",
        drawn: { x: 800, y: 220, width: 20, height: 50 },
        thing: thing(false, ["stool-1"]),
      },
      {
        id: "pult",
        drawn: { x: 782, y: 196, width: 150, height: 82 },
        thing: thing(false, ["bar"]),
      },
      { id: "polica", drawn: { x: 800, y: 28, width: 128, height: 104 }, thing: thing() },
      { id: "kolac", drawn: { x: 843, y: 62, width: 26, height: 32 }, thing: thing() },
    ]).map(({ id }) => id);
    expect(order).toEqual(["polica", "kolac", "pult", "stolicka"]);
  });
  it("stacks a basket by what it draws, not by the ring it is given", () => {
    // Both rings are the same 37-unit square, so only the drawn sizes tell them apart.
    const order = tapOrder([
      {
        id: "kos",
        drawn: { x: 359, y: 250, width: 16, height: 36 },
        box: { x: 349, y: 250, width: 37, height: 37 },
        thing: thing(),
      },
      {
        id: "kolac",
        drawn: { x: 343, y: 251, width: 26, height: 32 },
        box: { x: 338, y: 249, width: 37, height: 37 },
        thing: thing(),
      },
    ]).map(({ id }) => id);
    expect(order).toEqual(["kolac", "kos"]);
  });
});
