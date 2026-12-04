#!/usr/bin/env node
/**
 * X36: a component repo never names another component.
 *
 * Forbidden: `@zealakit/<other component>` in any manifest, workspace YAML, source,
 * test, fixture, example, or script. Agent and user documentation may name a
 * forbidden package in order to forbid it (`skills/`, `.agents/`), and README /
 * CHANGELOG / lockfiles are out of scope. Symlinks are followed, never skipped.
 */
import {
  readFileSync,
  readdirSync,
  realpathSync,
  lstatSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, resolveRoot } from "./lib/workspace.mjs";

const SELF = "quill";
const COMPONENTS = [
  "overlay",
  "disclosure",
  "omniselect",
  "chrono",
  "notice",
  "pattern-input",
  "datagrid",
  "treeview",
  "quill",
].filter((name) => name !== SELF);
const NAMES = COMPONENTS.join("|");
const PATTERN = new RegExp(`@zealakit/(?:${NAMES})(?![a-zA-Z0-9])`, "g");
const SIBLING_PATH = new RegExp(
  `(?:^|[^\\w.-])(?:\\.\\./)+(?:${NAMES})(?=[/\\\\\\s"'\x60),;]|$)`,
  "g",
);
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  "artifacts",
  "test-results",
  ".turbo",
  ".pnpm-store",
]);
const SKIP_FILE =
  /(^|\/)(README[^/]*|CHANGELOG[^/]*|AGENTS\.md|CLAUDE\.md|pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb|.*\.tsbuildinfo)$/i;
/** Documentation that legitimately names a forbidden package in order to forbid it. */
const DOC_DIR = /(^|\/)(plans|docs|_plans|skills|\.agents)(\/|$)/;
const DOC_FILE = /\.(md|mdc)$/;
const HEADLESS_CORE_ALLOW = [
  {
    dirPrefix: "packages/plugin-datagrid/",
    packages: new Set(["@zealakit/datagrid"]),
  },
  {
    dirPrefix: "packages/plugin-pdf/",
    packages: new Set(["@zealakit/pdf"]),
  },
  {
    dirPrefix: "packages/plugin-image/",
    packages: new Set(["@zealakit/media-image"]),
  },
  {
    dirPrefix: "packages/plugin-video/",
    packages: new Set(["@zealakit/media-video"]),
  },
  {
    dirPrefix: "packages/plugin-audio/",
    packages: new Set(["@zealakit/media-audio"]),
  },
  {
    dirPrefix: "scripts/check-",
    packages: new Set([
      "@zealakit/datagrid",
      "@zealakit/pdf",
      "@zealakit/media-image",
      "@zealakit/media-video",
      "@zealakit/media-audio",
    ]),
  },
  {
    dirPrefix: "examples/",
    packages: new Set([
      "@zealakit/datagrid",
      "@zealakit/pdf",
      "@zealakit/media-image",
      "@zealakit/media-video",
      "@zealakit/media-audio",
    ]),
  },
  {
    dirPrefix: "pnpm-workspace.yaml",
    packages: new Set([
      "@zealakit/datagrid",
      "@zealakit/pdf",
      "@zealakit/media-image",
      "@zealakit/media-video",
      "@zealakit/media-audio",
    ]),
  },
];
const TOKEN_PATTERN = /^@zealakit\/[a-z0-9-]+/;

function isAllowedHeadlessCore(relative, text, index) {
  const token = TOKEN_PATTERN.exec(text.slice(index))?.[0];
  if (token === undefined) {
    return false;
  }
  return HEADLESS_CORE_ALLOW.some(
    (rule) => relative.startsWith(rule.dirPrefix) && rule.packages.has(token),
  );
}

function* walk(dir, seen = new Set()) {
  let real;
  try {
    real = realpathSync(dir);
  } catch {
    return;
  }
  if (seen.has(real)) return;
  seen.add(real);
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stats = lstatSync(full);
    if (stats.isSymbolicLink()) {
      let target;
      try {
        target = realpathSync(full);
      } catch {
        continue;
      }
      const targetStats = statSync(target);
      if (targetStats.isDirectory()) {
        yield* walk(full, seen);
      } else if (targetStats.isFile()) {
        yield { file: full, read: target };
      }
      continue;
    }
    if (stats.isDirectory()) {
      if (SKIP_DIRS.has(entry)) continue;
      yield* walk(full, seen);
      continue;
    }
    if (stats.isFile()) yield { file: full, read: full };
  }
}

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const failures = [];

for (const { file, read } of walk(rootDir)) {
  const relative = path.relative(rootDir, file).split(path.sep).join("/");
  if (SKIP_FILE.test(relative)) continue;
  if (DOC_DIR.test(relative) && DOC_FILE.test(relative)) continue;
  let text;
  try {
    text = readFileSync(read, "utf8");
  } catch {
    continue;
  }
  for (const match of text.matchAll(PATTERN)) {
    const index = match.index ?? 0;
    if (isAllowedHeadlessCore(relative, text, index)) continue;
    const line = text.slice(0, index).split("\n").length;
    failures.push(`${relative}:${line}: ${match[0]}`);
  }
  for (const match of text.matchAll(SIBLING_PATH)) {
    const index = match.index ?? 0;
    const line = text.slice(0, index).split("\n").length;
    failures.push(`${relative}:${line}: sibling path ${match[0].trim()}`);
  }
}

finish(
  rootDir,
  failures,
  "check-isolation (X36: only @zealakit/ui-engine is shared; no other component is named)",
);
