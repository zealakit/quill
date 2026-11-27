/**
 * Shared helpers for the Quill guard scripts.
 *
 * Every guard accepts `--root <dir>` so its own test can point it at a temporary
 * fixture that contains a deliberate violation.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/** @param {string} defaultRoot @returns {string} */
export function resolveRoot(defaultRoot) {
  const index = process.argv.indexOf("--root");
  return index === -1 ? defaultRoot : path.resolve(process.argv[index + 1]);
}

/** @param {string} root @returns {Array<{ dir: string, name: string, manifest: Record<string, unknown> }>} */
export function readPackages(root) {
  const packagesDir = path.join(root, "packages");
  if (!existsSync(packagesDir)) {
    return [];
  }
  const packages = [];
  for (const entry of readdirSync(packagesDir)) {
    const dir = path.join(packagesDir, entry);
    const manifestPath = path.join(dir, "package.json");
    if (!existsSync(manifestPath) || !statSync(dir).isDirectory()) {
      continue;
    }
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      packages.push({ dir, name: entry, manifest });
    } catch {
      // A malformed manifest is reported by check:deps, not here.
    }
  }
  return packages;
}

const CODE = /\.(ts|tsx|js|mjs|cjs|svelte)$/;
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "coverage",
  ".git",
  "artifacts",
]);

/** @param {string} dir @param {(file: string) => boolean} [filter] @returns {string[]} */
export function walkSources(dir, filter = (file) => CODE.test(file)) {
  if (!existsSync(dir)) {
    return [];
  }
  const files = [];
  const visit = (current) => {
    for (const entry of readdirSync(current)) {
      if (SKIP_DIRS.has(entry)) {
        continue;
      }
      const full = path.join(current, entry);
      if (statSync(full).isDirectory()) {
        visit(full);
      } else if (filter(entry)) {
        files.push(full);
      }
    }
  };
  visit(dir);
  return files;
}

/** Strip block and line comments so documentation may name a banned pattern. */
export function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
}

/** @param {string} root @param {string[]} failures @param {string} title */
export function finish(root, failures, title) {
  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(failure);
    }
    console.error(
      `\n${title}: ${failures.length} violation(s) under ${path.relative(process.cwd(), root) || "."}.`,
    );
    process.exit(1);
  }
  console.log(`${title}: OK.`);
}
