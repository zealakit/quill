#!/usr/bin/env node
/**
 * G3 `check:local-engine` (NS2).
 *
 * Refuse to publish while a Zealakit package resolves through `link:`/`file:`.
 * The engine is developed as a local link, so a release must switch those to a
 * published range first. Deliberately **not** part of `pnpm check`.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, readPackages, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const LOCAL_PREFIXES = ["link:", "file:"];
const failures = [];

const isLinked = (value) =>
  typeof value === "string" &&
  LOCAL_PREFIXES.some((prefix) => value.startsWith(prefix));

for (const { manifest, name } of readPackages(rootDir)) {
  if (manifest.private === true) {
    continue;
  }
  for (const field of [
    "dependencies",
    "peerDependencies",
    "optionalDependencies",
  ]) {
    for (const [dependency, value] of Object.entries(manifest[field] ?? {})) {
      if (isLinked(value)) {
        failures.push(`${name}: ${field}.${dependency} is "${value}"`);
      }
    }
  }
}

const lockfilePath = path.join(rootDir, "pnpm-lock.yaml");
if (existsSync(lockfilePath)) {
  for (const line of readFileSync(lockfilePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (
      trimmed.startsWith("specifier:") &&
      LOCAL_PREFIXES.some((prefix) =>
        trimmed.includes(`specifier: ${prefix}`),
      ) &&
      trimmed.includes("ui-engine")
    ) {
      failures.push(`pnpm-lock.yaml: ${trimmed}`);
    }
  }
}

finish(
  rootDir,
  failures,
  "check-local-engine (NS2: a publishable manifest must not resolve through link:/file:)",
);
