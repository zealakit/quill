#!/usr/bin/env node
/**
 * Size baseline and regression check (X31).
 *
 * Records the gzip size of every published package's built output in
 * `size-baseline.json` and fails when an entry grows past **1 KB OR 10 %** of its
 * baseline, whichever is smaller.
 *
 * Usage:
 *   node scripts/check-size-regression.mjs          # check against the baseline
 *   node scripts/check-size-regression.mjs --write  # rewrite the baseline
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { sizeBudget } from "./lib/size-budget.mjs";
import { finish, readPackages, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const baselinePath = path.join(rootDir, "size-baseline.json");
const WRITE = process.argv.includes("--write");

/** Gzip of the whole built entry graph: every `.js` file under `dist`. */
function gzipSize(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of readdirSync(current)) {
      const full = path.join(current, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else if (entry.endsWith(".js")) {
        files.push(full);
      }
    }
  };
  walk(dir);
  const source = files
    .sort()
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  return gzipSync(source, { level: 9 }).length;
}

const measured = {};
const missing = [];
for (const { dir, manifest } of readPackages(rootDir)) {
  if (manifest.private === true) {
    continue;
  }
  const entry = path.join(dir, "dist", "index.js");
  if (!existsSync(entry)) {
    missing.push(
      `${path.relative(rootDir, entry)}: missing — run the build first`,
    );
    continue;
  }
  measured[manifest.name] = { gzip: gzipSize(path.join(dir, "dist")) };
}
if (missing.length > 0) {
  finish(rootDir, missing, "check-size-regression");
}

if (WRITE) {
  const previous = existsSync(baselinePath)
    ? (JSON.parse(readFileSync(baselinePath, "utf8")).packages ?? {})
    : {};
  const packages = { ...previous, ...measured };
  writeFileSync(
    baselinePath,
    `${JSON.stringify(
      {
        note: "gzip bytes of each published entry (X31). Regenerate with size:baseline.",
        packages,
      },
      null,
      2,
    )}\n`,
  );
  console.log(
    `check-size-regression: wrote ${Object.keys(measured).length} baseline entries.`,
  );
  process.exit(0);
}

if (!existsSync(baselinePath)) {
  console.error(
    "check-size-regression: size-baseline.json is missing. Run size:baseline.",
  );
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf8")).packages ?? {};
const failures = [];
for (const [name, { gzip }] of Object.entries(measured)) {
  const reference = baseline[name]?.gzip;
  if (typeof reference !== "number") {
    continue;
  }
  const budget = reference + sizeBudget(reference);
  if (gzip > budget) {
    failures.push(
      `${name}: ${gzip} B gzip, baseline ${reference} B, budget ${budget} B (${(((gzip - reference) / reference) * 100).toFixed(1)} % growth)`,
    );
  }
}

finish(
  rootDir,
  failures,
  "check-size-regression (X31: an entry grew past 1 KB or 10 %; shrink it or regenerate the baseline deliberately)",
);
