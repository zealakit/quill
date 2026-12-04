#!/usr/bin/env node
/**
 * G4 `check:dom-private` (D35).
 *
 * `packages/quill/src/dom/` holds private, stateless DOM helpers. They are never
 * part of a published surface: no `exports` key and no `files` glob may reach one,
 * the public entry may not re-export from it, and no adapter may re-export a core
 * `dom` subpath.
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
const failures = [];

const DOM_PATH = /(^|\/)dom(\/|$)/;

for (const { dir, manifest, name } of readPackages(rootDir)) {
  for (const [key, target] of Object.entries(manifest.exports ?? {})) {
    const values =
      typeof target === "string" ? [target] : Object.values(target ?? {});
    for (const value of values) {
      if (
        typeof value === "string" &&
        DOM_PATH.test(value.replace(/^\.\//, ""))
      ) {
        failures.push(
          `${name}: exports["${key}"] reaches a private dom path (${value})`,
        );
      }
    }
  }

  for (const glob of manifest.files ?? []) {
    if (typeof glob === "string" && DOM_PATH.test(glob)) {
      failures.push(`${name}: files includes a private dom path (${glob})`);
    }
  }

  for (const file of walkSources(path.join(dir, "src"))) {
    const relative = path.relative(rootDir, file).split(path.sep).join("/");
    const source = readFileSync(file, "utf8");
    const fromDom = /from\s+["'][^"']*\/dom\/[^"']*["']/.test(source);
    const entry = /(^|\/)index\.ts$/.test(relative);
    const srcDom = /^(packages\/quill\/src\/dom\/)/.test(relative);
    if (name === "quill" && entry && fromDom) {
      failures.push(
        `${relative}: the public entry re-exports a private dom module`,
      );
    }
    for (const match of source.matchAll(
      /export\s+(?:\*|\{[^}]*\})\s+from\s+["']([^"']+)["']/g,
    )) {
      const specifier = match[1];
      if (specifier !== undefined && /(^|\/)dom\//.test(specifier) && !srcDom) {
        failures.push(
          `${relative}: re-exports a private dom module (${specifier})`,
        );
      }
    }
  }

  if (existsSync(path.join(dir, "src", "dom")) && manifest.private !== true) {
    if (manifest.exports?.["./dom"] !== undefined) {
      failures.push(`${name}: exports a "./dom" subpath`);
    }
  }
}

finish(
  rootDir,
  failures,
  "check-dom-private (D35: dom/ never reaches a public surface)",
);
