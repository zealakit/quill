#!/usr/bin/env node
/**
 * G6 `check:internal-leak` (NQ12).
 *
 * A public type surface must never mention `@zealakit/ui-engine/internal` or the
 * types it exports. `/internal` is a beta on purpose; leaking one of its types
 * would freeze it into the 1.0 contract. Scans every built `.d.ts` and API report
 * of a published package.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  finish,
  readPackages,
  resolveRoot,
  walkSources,
} from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const MARKERS = [
  "@zealakit/ui-engine/internal",
  "RegionHandle",
  "RegionOptions",
];
const failures = [];

for (const { dir, manifest, name } of readPackages(rootDir)) {
  if (manifest.private === true) {
    continue;
  }
  const dist = path.join(dir, "dist");
  if (!existsSync(dist)) {
    failures.push(`${name}: no dist — run the build first`);
    continue;
  }
  const files = walkSources(
    dist,
    (file) => file.endsWith(".d.ts") || file.endsWith(".api.md"),
  );
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const marker of MARKERS) {
      if (text.includes(marker)) {
        failures.push(`${path.relative(rootDir, file)}: mentions ${marker}`);
      }
    }
  }
}

finish(
  rootDir,
  failures,
  "check-internal-leak (NQ12: no /internal type in a public surface)",
);
