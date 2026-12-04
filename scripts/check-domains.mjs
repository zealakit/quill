#!/usr/bin/env node
/**
 * `check:domains` — the two boundaries the architecture depends on.
 *
 * 1. Inside `packages/quill/src/`, the folders `model/`, `commands/`, `plugins/`,
 *    `convert/`, `sanitize/`, and `history/` are DOM-free: no browser global and no
 *    import of `view/` or `dom/`. `dom/` also stays below `view/`.
 * 2. Across `packages/*`, the graph is one-way and acyclic:
 *    adapter → plugin → @zealakit/quill → @zealakit/ui-engine.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import {
  finish,
  readPackages,
  resolveRoot,
  stripComments,
  walkSources,
} from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);

const DOM_FREE = new Set([
  "model",
  "commands",
  "plugins",
  "convert",
  "sanitize",
  "history",
]);
const BROWSER_GLOBALS =
  /\b(window|document|navigator|matchMedia|DOMParser|MutationObserver|localStorage|sessionStorage|requestAnimationFrame)\b/;
const failures = [];

const importPattern =
  /\b(?:import|export)\s+(?:type\s+)?(?:[^;"']*?\bfrom\s+)?["']([^"']+)["']/g;
const dynamicPattern = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

/** Removes string literals so a message may mention a browser global without a false hit. */
function stripStrings(source) {
  return source.replace(
    /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g,
    '""',
  );
}

function importsOf(source) {
  const comments = stripComments(source);
  const specifiers = [];
  for (const match of comments.matchAll(importPattern)) {
    if (match[1] !== undefined) specifiers.push(match[1]);
  }
  for (const match of comments.matchAll(dynamicPattern)) {
    if (match[1] !== undefined) specifiers.push(match[1]);
  }
  return specifiers;
}

const packages = readPackages(rootDir);
const corePackage = packages.find(
  (entry) => entry.manifest.name === "@zealakit/quill",
);

if (corePackage !== undefined) {
  const srcRoot = path.join(corePackage.dir, "src");
  for (const file of walkSources(srcRoot)) {
    const relative = path.relative(srcRoot, file).split(path.sep).join("/");
    const folder = relative.split("/")[0] ?? "";
    const source = readFileSync(file, "utf8");
    const specifiers = importsOf(source);

    if (DOM_FREE.has(folder)) {
      if (BROWSER_GLOBALS.test(stripStrings(stripComments(source)))) {
        failures.push(
          `${path.relative(rootDir, file)}: ${folder}/ is DOM-free but reads a browser global`,
        );
      }
      for (const specifier of specifiers) {
        if (!specifier.startsWith(".")) continue;
        const target = path.posix.normalize(path.posix.join(folder, specifier));
        if (
          /^(\.\.\/)*(view|dom)\//.test(target) ||
          /(^|\/)(view|dom)\//.test(target)
        ) {
          failures.push(
            `${path.relative(rootDir, file)}: ${folder}/ imports ${specifier} (view/ and dom/ are above the DOM-free layer)`,
          );
        }
      }
    }

    if (folder === "dom") {
      for (const specifier of specifiers) {
        if (!specifier.startsWith(".")) continue;
        const target = path.posix.normalize(path.posix.join(folder, specifier));
        if (/(^|\/)view\//.test(target)) {
          failures.push(
            `${path.relative(rootDir, file)}: dom/ imports ${specifier} (dom/ stays below view/)`,
          );
        }
      }
    }
  }
}

// Package graph from real imports.
const byName = new Map(packages.map((entry) => [entry.manifest.name, entry]));
const edges = new Map();
const adapterOf = (specifier) =>
  specifier === "@zealakit/quill-react" ||
  specifier.startsWith("@zealakit/quill-react/")
    ? "react"
    : specifier === "@zealakit/quill-vue" ||
        specifier.startsWith("@zealakit/quill-vue/")
      ? "vue"
      : specifier === "@zealakit/quill-svelte" ||
          specifier.startsWith("@zealakit/quill-svelte/")
        ? "svelte"
        : specifier === "@zealakit/quill-vanilla" ||
            specifier.startsWith("@zealakit/quill-vanilla/")
          ? "vanilla"
          : null;

for (const { dir, manifest, name } of packages) {
  const isPlugin = name.startsWith("plugin-");
  const isAdapter =
    name === "react" ||
    name === "vue" ||
    name === "svelte" ||
    name === "vanilla";
  const targets = new Set();

  for (const file of walkSources(path.join(dir, "src"))) {
    for (const specifier of importsOf(readFileSync(file, "utf8"))) {
      if (!specifier.startsWith("@zealakit/quill")) continue;
      const where = path.relative(rootDir, file).split(path.sep).join("/");

      const importedAdapter = adapterOf(specifier);
      if (isPlugin && importedAdapter !== null) {
        failures.push(`${where}: a plugin imports an adapter (${specifier})`);
      }
      if (isAdapter && importedAdapter !== null && importedAdapter !== name) {
        failures.push(
          `${where}: an adapter imports another adapter (${specifier})`,
        );
      }
      if (manifest.name === "@zealakit/quill") {
        failures.push(
          `${where}: the core imports a higher layer (${specifier})`,
        );
      }
      if (isPlugin && specifier.startsWith("@zealakit/quill-plugin-")) {
        const peer = specifier.split("/")[1] ?? "";
        const peerName = `@zealakit/${peer}`;
        if (manifest.peerDependencies?.[peerName] === undefined) {
          failures.push(
            `${where}: imports ${peerName} without declaring it in peerDependencies`,
          );
        }
      }

      const target = [...byName.keys()]
        .filter(
          (candidate) =>
            specifier === candidate || specifier.startsWith(`${candidate}/`),
        )
        .sort((a, b) => b.length - a.length)[0];
      if (target !== undefined && target !== manifest.name) {
        targets.add(target);
      }
    }
  }
  edges.set(manifest.name, targets);
}

// Cycle detection over source imports.
const state = new Map();
const stack = [];
function visit(node) {
  state.set(node, "active");
  stack.push(node);
  for (const next of edges.get(node) ?? []) {
    if (state.get(next) === "active") {
      const cycle = [...stack.slice(stack.indexOf(next)), next].join(" -> ");
      failures.push(`import cycle: ${cycle}`);
    } else if (!state.has(next)) {
      visit(next);
    }
  }
  stack.pop();
  state.set(node, "done");
}
for (const name of edges.keys()) {
  if (!state.has(name)) visit(name);
}

finish(
  rootDir,
  failures,
  "check:domains (DOM-free core folders, one-way acyclic package graph)",
);
