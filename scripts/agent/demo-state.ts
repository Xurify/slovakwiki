/**
 * Prints the localStorage of a demo learner as JSON, for page-check.cjs
 * (`--state`) or for pasting into a browser console:
 *
 *   bun scripts/agent/demo-state.ts returning
 *
 * fresh: nothing saved. returning: three lessons done, every other lesson
 * half-way through. finished: every lesson done.
 */
import { DEMO_STATES, demoStorage, type DemoState } from "./lib/demo-states";

const state = process.argv[2] ?? "returning";
if (!(DEMO_STATES as readonly string[]).includes(state)) {
  console.error(`unknown state ${state}; one of ${DEMO_STATES.join(", ")}`);
  process.exit(2);
}
console.log(JSON.stringify(demoStorage(state as DemoState)));
