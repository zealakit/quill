#!/usr/bin/env node
// Verifies the README system described in .agents/skills/readme-system/SKILL.md.
// The MVP is English-only; the checker grows a language list when a translation lands.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, readPackages, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const base = "https://github.com/zealakit/quill/blob/main";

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

for (const { dir, name } of units) {
  const file = path.join(rootDir, dir, "README.md");
  if (!existsSync(file)) {
    fail(`${dir ? `${dir}/` : ""}README.md is missing`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const prose = strip(text);
  const where = `${dir ? `${dir}/` : ""}README.md`;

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
}

finish(rootDir, errors, `check-readmes (${units.length} units)`);
