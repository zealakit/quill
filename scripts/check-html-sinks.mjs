#!/usr/bin/env node
/**
 * G5 `check:html-sinks` (P7, NS8).
 *
 * No HTML-string sink, inline-style attribute write, dynamic code, or string timer
 * may appear in the source of a published package. Every one of them is a CSP and
 * Trusted-Types problem and an injection vector.
 *
 * One allow-listed exception: `packages/quill/src/dom/html-parse.ts` parses with an
 * INERT `DOMParser` document that is never attached to the live DOM (`NS8`).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  finish,
  readPackages,
  resolveRoot,
  stripComments,
  walkSources,
} from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);

/** @type {ReadonlyArray<{ file: string; rule: string; reason: string }>} */
const ALLOW_LIST = [
  {
    file: "packages/quill/src/dom/html-parse.ts",
    rule: "DOMParser",
    reason:
      "NS8 inert DOMParser on a detached document; the result is HtmlNode[], never an element",
  },
  {
    file: "packages/quill/src/sanitize/html-sanitizer.ts",
    rule: "srcdoc",
    reason:
      "NS9 blocklist literal: the sanitizer has to name the attribute it removes",
  },
];

const RULES = [
  { name: "dangerouslySetInnerHTML", pattern: /dangerouslySetInnerHTML/ },
  { name: "v-html", pattern: /\bv-html\b/ },
  { name: "svelte-html", pattern: /\{@html\b/ },
  { name: "innerHTML", pattern: /\.innerHTML\s*[+]?=/ },
  { name: "outerHTML", pattern: /\.outerHTML\s*[+]?=/ },
  { name: "insertAdjacentHTML", pattern: /insertAdjacentHTML/ },
  { name: "setHTMLUnsafe", pattern: /\.setHTMLUnsafe\s*\(/ },
  { name: "parseHTMLUnsafe", pattern: /parseHTMLUnsafe\s*\(/ },
  {
    name: "bracket-html-sink",
    pattern: /\[\s*["'](?:innerHTML|outerHTML)["']\s*\]\s*[+]?=/,
  },
  { name: "document.write", pattern: /document\.write(ln)?\s*\(/ },
  { name: "createContextualFragment", pattern: /createContextualFragment/ },
  { name: "DOMParser", pattern: /new\s+DOMParser\s*\(/ },
  { name: "srcdoc", pattern: /\bsrcdoc\b/ },
  { name: "style-attribute", pattern: /setAttribute\(\s*["']style["']/ },
  { name: "cssText", pattern: /\.style\.cssText/ },
  { name: "eval", pattern: /\beval\s*\(/ },
  { name: "new Function", pattern: /new\s+Function\s*\(/ },
  { name: "string-timer", pattern: /(setTimeout|setInterval)\s*\(\s*["'`]/ },
];

const failures = [];

for (const { dir, manifest } of readPackages(rootDir)) {
  if (manifest.private === true) {
    continue;
  }
  for (const file of walkSources(path.join(dir, "src"))) {
    const relative = path.relative(rootDir, file).split(path.sep).join("/");
    const source = stripComments(readFileSync(file, "utf8"));
    for (const rule of RULES) {
      if (!rule.pattern.test(source)) {
        continue;
      }
      const allowed = ALLOW_LIST.some(
        (entry) => entry.file === relative && entry.rule === rule.name,
      );
      if (!allowed) {
        failures.push(`${relative}: ${rule.name}`);
      }
    }
  }
}

finish(
  rootDir,
  failures,
  "check-html-sinks (P7/NS8: build DOM with createElement and textContent)",
);
