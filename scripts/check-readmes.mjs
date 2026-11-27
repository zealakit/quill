#!/usr/bin/env node
// Verifies the README system across root, 4 trilingual adapters, and all 24 publishable packages.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, readPackages, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const base = "https://github.com/zealakit/quill/blob/main";
const TRILINGUAL_DIRS = new Set([
  "",
  "packages/react",
  "packages/vue",
  "packages/svelte",
  "packages/vanilla",
]);
const TRILINGUAL_FILES = ["README.md", "README_VI.md", "README_CN.md"];

const units = [
  { dir: "", name: "Zealakit Quill" },
  ...readPackages(rootDir)
    .filter(({ manifest }) => manifest.private !== true)
    .map(({ name, manifest }) => ({
      dir: `packages/${name}`,
      name: manifest.name,
    })),
];

const errors = [];
const fail = (message) => errors.push(message);

const strip = (text) =>
  text.replace(/```[\s\S]*?```/g, (block) => block.replace(/[^\n]/g, ""));
const headings = (text) =>
  [...text.matchAll(/^(#{1,6}) (.+)$/gm)].map(
    (match) => `${match[1]} ${match[2]}`,
  );

for (const { dir, name } of units) {
  const files = TRILINGUAL_DIRS.has(dir) ? TRILINGUAL_FILES : ["README.md"];
  const texts = {};

  for (const fileName of files) {
    const file = path.join(rootDir, dir, fileName);
    const where = `${dir ? `${dir}/` : ""}${fileName}`;
    if (!existsSync(file)) {
      fail(`${where} is missing`);
      continue;
    }
    const text = readFileSync(file, "utf8");
    texts[fileName] = text;
    const prose = strip(text);

    if (!text.startsWith(`# ${name}\n`)) {
      fail(`${where}: H1 must be "# ${name}"`);
    }
    if (/\]\((?!https?:\/\/|#|mailto:)/.test(prose)) {
      fail(`${where}: relative link found`);
    }
    if (/!\[[^\]]*\]\((?!https?:\/\/)/.test(prose)) {
      fail(`${where}: image must use an absolute URL`);
    }
    if (!prose.includes("> **Note**")) {
      fail(`${where}: missing > **Note**`);
    }
    if (/\bTODO\b/.test(prose)) {
      fail(`${where}: contains TODO`);
    }
    if (!/^## Install/m.test(prose)) {
      fail(`${where}: missing ## Install`);
    }
    if (!/^## License/m.test(prose)) {
      fail(`${where}: missing ## License`);
    }
    if (!text.includes(base)) {
      fail(`${where}: no absolute link to ${base}`);
    }
    if (TRILINGUAL_DIRS.has(dir)) {
      const prefix = dir ? `${base}/${dir}` : base;
      for (const target of TRILINGUAL_FILES) {
        if (!text.includes(`${prefix}/${target}`)) {
          fail(
            `${where}: missing language switcher link to ${prefix}/${target}`,
          );
        }
      }
    }
  }

  const english = texts["README.md"];
  if (english && TRILINGUAL_DIRS.has(dir)) {
    const enHeadings = JSON.stringify(headings(strip(english)));
    for (const alt of ["README_VI.md", "README_CN.md"]) {
      const altText = texts[alt];
      if (!altText) continue;
      if (JSON.stringify(headings(strip(altText))) !== enHeadings) {
        fail(`${dir ? `${dir}/` : ""}${alt}: headings differ from README.md`);
      }
    }
  }
}

finish(rootDir, errors, `check-readmes (${units.length} units)`);
