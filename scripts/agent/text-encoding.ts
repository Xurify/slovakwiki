/**
 * Finds text that went through the wrong encoding in tracked files:
 * mojibake and replacement characters anywhere, and "letter?letter" inside
 * content JSON strings.
 *
 *   bun run check:encoding               # this checkout
 *   bun run check:encoding --root <dir>  # another checkout (the evals use this)
 *
 * Exits 1 on any hit. `text-encoding.test.ts` runs the same scan in `bun run test`.
 */
import path from "node:path";

import { ROOT } from "../lib/paths";
import { scanTrackedText } from "./lib/scan-encoding";

const args = process.argv.slice(2);
const rootFlag = args.indexOf("--root");
const root =
  rootFlag >= 0 && args[rootFlag + 1] ? path.resolve(args[rootFlag + 1]) : ROOT;

const report = await scanTrackedText(root);
for (const finding of report.findings.slice(0, 40)) {
  console.log(`${finding.file}:${finding.line}  ${finding.kind}  ${finding.text}`);
}
if (report.findings.length > 40) console.log(`… and ${report.findings.length - 40} more`);

const total = report.sequences;
console.log(
  total
    ? `check:encoding: ${total} broken string(s) in ${new Set(report.findings.map((f) => f.file)).size} file(s), ${report.files} files scanned`
    : `check:encoding: clean, ${report.files} files scanned`,
);
process.exit(total ? 1 : 0);
