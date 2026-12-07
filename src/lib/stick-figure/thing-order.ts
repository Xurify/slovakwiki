import type { SceneThing, ThingBox } from "./thing-words";

/** Boxes starting closer than this across, in backdrop units, count as one above the other. */
const SAME_X = 1;

const centreX = (box: ThingBox) => box.x + box.width / 2;
const centreY = (box: ThingBox) => box.y + box.height / 2;

/**
 * Where the wall stops and the room's floor and furniture begin, in
 * backdrop units down: half way down the 300 of the drawing.
 */
const ROW_SPLIT = 150;

/**
 * The order Left and Right walk the things in: the things up on the wall
 * and in the sky first, then the ones down at the cast's height, each row
 * from left to right by where each box starts. By centres alone the keys
 * went up and down the room (robot, hrnček, vankúš, obraz at home), and
 * from the café's lamp back left to the window it hangs in front of.
 * Boxes that start at the same x go top first.
 */
export function arrowOrder<T extends { box: ThingBox }>(hits: readonly T[]): T[] {
  const row = (box: ThingBox) => (centreY(box) < ROW_SPLIT ? 0 : 1);
  return hits.slice().sort((a, b) => {
    const rows = row(a.box) - row(b.box);
    if (rows) return rows;
    const across = a.box.x - b.box.x;
    return Math.abs(across) >= SAME_X ? across : centreY(a.box) - centreY(b.box);
  });
}

/**
 * The thing Up or Down goes to from `from`, an index in `ordered`: the
 * nearest whose centre lies above (dir -1) or below (dir 1) the centre of
 * this one's box, nearest across first. None there keeps the focus put.
 */
export function verticalNeighbour(
  ordered: readonly { box: ThingBox }[],
  from: number,
  dir: 1 | -1,
): number {
  const here = ordered[from]?.box;
  if (!here) return from;
  let best = from;
  let score = Number.POSITIVE_INFINITY;
  ordered.forEach(({ box }, index) => {
    const down = (centreY(box) - centreY(here)) * dir;
    // A box must clear the half-height of this one, or it sits in the same row.
    if (index === from || down <= here.height / 2) return;
    const cost = Math.abs(centreX(box) - centreX(here)) * 2 + down;
    if (cost < score) {
      score = cost;
      best = index;
    }
  });
  return best;
}

/** Clipping an edge box to `view` can leave it under `least`, so it slides inside `view` instead. */
export function tapBox(
  drawn: ThingBox,
  view: ThingBox,
  pad: number,
  least = 0,
): ThingBox {
  const across = fitSpan(
    drawn.x,
    drawn.width,
    least,
    view.x + pad,
    view.x + view.width - pad,
  );
  const down = fitSpan(
    drawn.y,
    drawn.height,
    least,
    view.y + pad,
    view.y + view.height - pad,
  );
  return { x: across.start, y: down.start, width: across.size, height: down.size };
}

function fitSpan(
  start: number,
  size: number,
  least: number,
  low: number,
  high: number,
): { start: number; size: number } {
  const grown = Math.max(size, least);
  if (grown > high - low) return { start: low, size: high - low };
  const at = start + size / 2 - grown / 2;
  return { start: Math.min(Math.max(at, low), high - grown), size: grown };
}

/**
 * The order the tap targets are laid one over another, bottom first, so a
 * tap where two overlap goes to the one in front: scenery at the back
 * (`behind`) under everything, the set's things (`of`) over the backdrop's,
 * as the set is drawn over it, and otherwise the smaller drawing on top, so
 * a small thing in front of a big one gets its tap. Sizes are the drawn
 * ones: grown rings all come out at the least size, so they would tie.
 */
export function tapOrder<
  T extends { drawn: ThingBox; thing: Pick<SceneThing, "of" | "behind"> },
>(hits: readonly T[]): T[] {
  const layer = ({ thing }: T) => (thing.behind ? 0 : thing.of ? 2 : 1);
  const area = ({ drawn }: T) => drawn.width * drawn.height;
  return hits.slice().sort((a, b) => layer(a) - layer(b) || area(b) - area(a));
}
