#!/usr/bin/env node
/**
 * G1 `check:engine-usage` (Q-B7, X23, X36).
 *
 * Fails when a published Quill package:
 *  - imports an engine subpath that does not exist (`/drag`, `/clipboard`, a deep
 *    `dist/` path, or any entry outside the verified set);
 *  - imports `/internal` while its peer is not the exact `1.0.0-beta.1`;
 *  - duplicates engine-owned behaviour: its own page-global state, live region, or
 *    document-level dismissal listener;
 *  - uses an HTML/CSS sink the engine bans.
 *
 * Allow-list entries name the decision that keeps them; the list shrinks, never grows.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expectedEnginePeer } from "./lib/engine-peer.mjs";
import {
  finish,
  readPackages,
  resolveRoot,
  walkSources,
} from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const ENGINE = "@zealakit/ui-engine";

/** The only engine entries that exist (00-ui-engine-ref.md). */
const PUBLIC_SUBPATHS = new Set([
  ENGINE,
  `${ENGINE}/keyboard`,
  `${ENGINE}/pointer`,
  `${ENGINE}/position`,
  `${ENGINE}/floating`,
  `${ENGINE}/presence`,
  `${ENGINE}/internal`,
  `${ENGINE}/package.json`,
]);

/** @type {ReadonlyArray<{ file: string; rule: string; reason: string }>} */
const ALLOW_LIST = [
  {
    file: "packages/quill/src/dom/html-parse.ts",
    rule: "DOMParser",
    reason:
      "NS8 inert DOMParser on a detached document; the result is HtmlNode[], never an element (the same single exception check-html-sinks allow-lists)",
  },
];

const SOURCE_BANS = [
  {
    pattern: /dangerouslySetInnerHTML|v-html|\{@html/g,
    code: "NS3",
    what: "framework HTML sink",
  },
  {
    pattern: /\.(inner|outer)HTML\s*=/g,
    code: "NS3",
    what: "innerHTML/outerHTML sink",
  },
  {
    pattern:
      /insertAdjacentHTML|createContextualFragment|new DOMParser|\.srcdoc\s*=/g,
    code: "NS3",
    rule: "DOMParser",
    what: "HTML parsing sink",
  },
  {
    pattern: /document\.write\(|new Function\(|\beval\(/g,
    code: "NS3",
    what: "eval-family sink",
  },
  {
    pattern: /setAttribute\(\s*["']style["']/g,
    code: "NS3",
    what: "style attribute sink",
  },
  { pattern: /\.style\.cssText\s*=/g, code: "NS3", what: "style.cssText sink" },
];

const failures = [];

function allowed(relative, rule) {
  return ALLOW_LIST.some(
    (entry) => entry.file === relative && entry.rule === rule,
  );
}

for (const { dir, manifest, name } of readPackages(rootDir)) {
  if (manifest.private === true) {
    continue;
  }
  const sources = walkSources(path.join(dir, "src"));
  const sourceText = sources
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const distText = existsSync(path.join(dir, "dist"))
    ? walkSources(path.join(dir, "dist"), (file) => file.endsWith(".js"))
        .map((file) => readFileSync(file, "utf8"))
        .join("\n")
    : "";

  if (sourceText.includes(ENGINE)) {
    const internal = sourceText.includes(`${ENGINE}/internal`);
    const expected = expectedEnginePeer(internal);
    const peer = manifest.peerDependencies?.[ENGINE];
    if (peer !== expected) {
      failures.push(
        `[X23] ${name}: peer ${ENGINE} is "${peer}", expected "${expected}"${internal ? " (imports /internal)" : ""}`,
      );
    }
  }

  for (const file of sources) {
    const relative = path.relative(rootDir, file).split(path.sep).join("/");
    const source = readFileSync(file, "utf8");

    for (const match of source.matchAll(
      /(?:from\s+|import\s*\()\s*["']([^"']*@zealakit\/ui-engine[^"']*)["']/g,
    )) {
      const specifier = match[1];
      if (specifier !== undefined && !PUBLIC_SUBPATHS.has(specifier)) {
        failures.push(
          `[NQ7] ${relative}: imports "${specifier}" (not a verified public engine entry)`,
        );
      }
    }

    if (/Symbol\.for\(\s*["']@zealakit\/ui-engine/.test(source)) {
      failures.push(`[NS5] ${relative}: reads an engine protocol key directly`);
    }
    if (
      /(?:export\s+)?function\s+getGlobalState/.test(source) &&
      !allowed(relative, "get-global-state")
    ) {
      failures.push(`[NQ2] ${relative}: defines its own getGlobalState`);
    }
    if (
      /Symbol\.for\(\s*["']@zealakit\/(?!ui-engine)/.test(source) &&
      !allowed(relative, "own-symbol-key")
    ) {
      failures.push(
        `[NQ2] ${relative}: defines its own page-global Symbol.for key`,
      );
    }
    if (
      /setAttribute\(\s*["']aria-live["']/.test(source) ||
      /setAttribute\(\s*["']role["']\s*,\s*["'](?:status|alert)["']/.test(
        source,
      ) ||
      /["']aria-live["']\s*:/.test(source)
    ) {
      failures.push(
        `[NQ2] ${relative}: creates its own announcement live region (use the engine announce)`,
      );
    }
    if (
      /document\.addEventListener\(\s*["'](keydown|pointerdown|mousedown)["']/.test(
        source,
      ) &&
      !allowed(relative, "document-dismiss")
    ) {
      failures.push(
        `[NQ2] ${relative}: adds a document-level dismissal listener; register a layer instead`,
      );
    }

    for (const ban of SOURCE_BANS) {
      if (
        ban.pattern.test(source) &&
        !allowed(relative, ban.rule ?? ban.code)
      ) {
        failures.push(`[${ban.code}] ${relative}: ${ban.what}`);
      }
      ban.pattern.lastIndex = 0;
    }
  }

  // A peer may be declared before the first import lands (the scaffold step assigns it),
  // but a runtime dependency the package never uses is always wrong.
  if (
    !sourceText.includes(ENGINE) &&
    manifest.dependencies?.[ENGINE] !== undefined
  ) {
    failures.push(
      `[NS1] ${name}: never imports ${ENGINE} but lists it in dependencies`,
    );
  }
  if (
    distText.includes(`${ENGINE}/drag`) ||
    distText.includes(`${ENGINE}/clipboard`)
  ) {
    failures.push(
      `[NQ7] ${name}: the built output imports an unbuilt engine subpath`,
    );
  }
}

finish(rootDir, failures, "check-engine-usage (Q-B7, X23)");
