#!/usr/bin/env node
/**
 * G8 `check:file-names` (X30).
 *
 * Code files and folders are kebab-case everywhere a contributor looks:
 * `packages/<name>/src`, `tests`, `e2e`, `scripts`, `examples`. Documentation keeps
 * its conventional uppercase name.
 */
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const SCAN = ["packages", "scripts", "tests", "e2e", "examples", "skills"];
const PACKAGE_DIRS = ["src", "tests", "e2e"];
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "coverage",
  ".git",
  "fixtures",
  "snapshots",
  "test-results",
  "playwright-report",
]);

/** Documentation keeps its conventional uppercase name. */
function exempt(name) {
  return /^(README|CHANGELOG|LICENSE|MIGRATION|AGENTS|CONTRIBUTING|SKILL)(\.[a-z]+)?$/i.test(
    name,
  );
}

const failures = [];

function check(dir, name) {
  if (SKIP_DIRS.has(name) || name.startsWith(".")) {
    return;
  }
  if (!exempt(name) && !KEBAB.test(name)) {
    failures.push(
      `${path.relative(rootDir, dir)}: "${name}" is not kebab-case`,
    );
    return;
  }
  const full = path.join(dir, name);
  if (statSync(full).isDirectory()) {
    for (const entry of readdirSync(full)) {
      check(full, entry);
    }
  }
}

function checkPackageDir(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) {
      continue;
    }
    const full = path.join(dir, entry);
    if (!statSync(full).isDirectory()) {
      continue;
    }
    if (PACKAGE_DIRS.includes(entry)) {
      for (const child of readdirSync(full)) {
        check(full, child);
      }
    }
  }
}

for (const top of SCAN) {
  const dir = path.join(rootDir, top);
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    continue;
  }
  if (top === "packages") {
    for (const entry of entries) {
      const full = path.join(dir, entry);
      if (!SKIP_DIRS.has(entry) && statSync(full).isDirectory()) {
        checkPackageDir(full);
      }
    }
  } else {
    for (const entry of entries) {
      check(dir, entry);
    }
  }
}

finish(rootDir, failures, "check-file-names (X30: kebab-case)");
