#!/usr/bin/env node
// Verifies the 9-locale README & docs system across root, guide, specs, core/adapter packages, and 26 plugins.
import { existsSync, lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { finish, readPackages, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const base = "https://github.com/zealakit/quill/blob/main";
const locales = [
  "en-US",
  "vi-VN",
  "zh-CN",
  "ru-RU",
  "es-ES",
  "ja-JP",
  "lo-LA",
  "fr-FR",
  "de-DE",
];
const coreAndAdapters = ["quill", "react", "vue", "svelte", "vanilla"];
const specNames = ["brd", "spec", "embed-api-design"];

const allPackages = readPackages(rootDir).filter(
  ({ manifest }) => manifest.private !== true,
);
const pluginPackages = allPackages
  .filter(({ name }) => name.startsWith("plugin-"))
  .sort((a, b) => a.name.localeCompare(b.name));

const errors = [];
const fail = (message) => errors.push(message);

const strip = (text) =>
  text.replace(/^```[^\n]*\n[\s\S]*?^```/gm, (block) =>
    block.replace(/[^\n]/g, ""),
  );
const headings = (text) =>
  [...text.matchAll(/^(#{1,6}) (.+)$/gm)].map(
    (match) => `${match[1]} ${match[2]}`,
  );
const codeBlocks = (text) =>
  [...text.matchAll(/```(\w*)\n([\s\S]*?)```/g)].map((m) => m[0]);
const tableShapes = (text) =>
  strip(text)
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => (line.match(/(?<!\\)\|/g) ?? []).length);

const FIXED_CELL = /^[\s\p{N}\p{P}]*$/u;
const codeSpans = (text) =>
  [...text.matchAll(/`([^`]*)`/g)].map((match) => match[1]);

const tableCells = (text) =>
  strip(text)
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => {
      const cells = line
        .split(/(?<!\\)\|/)
        .slice(1, -1)
        .map((cell) => cell.trim());
      return cells.map((cell) => {
        const spans = codeSpans(cell).sort();
        const rest = cell.replace(/`[^`]*`/g, "");
        return FIXED_CELL.test(rest) ? { fixed: cell } : { spans };
      });
    });

const BLOCK_START =
  /^(#{1,6}\s|>|\s*[-*+]\s|\s*\d+\.\s|\||---|\*\*\*|___|!\[|<)/;

function findWrappedParagraphLines(text) {
  const lines = strip(text).split("\n");
  const wrapped = [];
  for (let i = 1; i < lines.length; i += 1) {
    const prev = lines[i - 1].trim();
    const curr = lines[i].trim();
    if (!prev || !curr) continue;
    if (BLOCK_START.test(prev) || BLOCK_START.test(curr)) continue;
    wrapped.push(i + 1);
  }
  return wrapped;
}

function checkCommon(
  file,
  text,
  expectedH1,
  {
    requireNote = true,
    requireInstall = false,
    requireLicense = false,
    allowRelative = false,
  } = {},
) {
  const prose = strip(text);
  if (expectedH1 && !text.startsWith(`# ${expectedH1}\n`)) {
    fail(`${file}: H1 must start with "# ${expectedH1}"`);
  }
  if (!allowRelative && /\]\((?!https?:\/\/|#|mailto:)/.test(prose)) {
    fail(`${file}: relative link found`);
  }
  if (/!\[[^\]]*\]\((?!https?:\/\/)/.test(prose)) {
    fail(`${file}: image must use an absolute URL`);
  }
  if (
    /\]\(https:\/\/github\.com\/zealakit\/quill\/blob\/main[^)]*\.(png|jpe?g|gif|svg)(?!\?raw=true)/.test(
      prose,
    )
  ) {
    fail(`${file}: image URL must end with ?raw=true`);
  }
  if (requireNote && !prose.includes("> **Note**")) {
    fail(`${file}: missing > **Note**`);
  }
  if (requireInstall && !/^## Install/m.test(prose)) {
    fail(`${file}: missing ## Install`);
  }
  if (requireLicense && !/^## License/m.test(prose)) {
    fail(`${file}: missing ## License`);
  }
  if (/\bTODO\b/.test(prose)) {
    fail(`${file}: contains TODO`);
  }
  const wrapped = findWrappedParagraphLines(text);
  if (wrapped.length > 0) {
    fail(`${file}: wrapped paragraph at line(s) ${wrapped.join(", ")}`);
  }
}

function checkTranslatedGroup(
  files,
  sourceFile,
  expectedH1,
  { requireNote = true, requireInstall = false, requireLicense = false } = {},
) {
  const texts = {};
  for (const file of files) {
    const abs = path.join(rootDir, file);
    if (!existsSync(abs)) {
      fail(`${file} is missing`);
      continue;
    }
    texts[file] = readFileSync(abs, "utf8");
  }

  const source = texts[sourceFile];
  if (!source) return texts;

  for (const file of files) {
    const text = texts[file];
    if (!text) continue;
    const prose = strip(text);
    checkCommon(file, text, expectedH1, {
      requireNote,
      requireInstall,
      requireLicense,
    });

    for (const target of files) {
      if (!text.includes(`](${base}/${target})`)) {
        fail(`${file}: language switcher misses ${target}`);
      }
    }

    if (file === sourceFile) continue;

    const same = (label, left, right) => {
      if (JSON.stringify(left) !== JSON.stringify(right)) {
        fail(`${file}: ${label} differ from ${sourceFile}`);
      }
    };
    same("headings", headings(strip(source)), headings(prose));
    same("code blocks", codeBlocks(source), codeBlocks(text));
    same("table shapes", tableShapes(source), tableShapes(prose));

    const sourceRows = tableCells(source);
    const rows = tableCells(text);
    for (const [index, sourceRow] of sourceRows.entries()) {
      const row = rows[index];
      if (!row) continue;
      for (const [cellIndex, sourceCell] of sourceRow.entries()) {
        const cell = row[cellIndex];
        if (!cell) continue;
        if (JSON.stringify(sourceCell) !== JSON.stringify(cell)) {
          fail(
            `${file}: table row ${index + 1} cell ${cellIndex + 1} differs from ${sourceFile}`,
          );
        }
      }
    }
  }
  return texts;
}

function checkSingleLineSwitcher(file, text, targets) {
  const line = text
    .split("\n")
    .find((candidate) =>
      targets.every((target) => candidate.includes(`](${base}/${target}`)),
    );
  if (!line) {
    fail(`${file}: language links must be on a single line`);
    return;
  }
  const expectedSeparatorCount = targets.length - 1;
  const actualSeparatorCount = (line.match(/ · /g) ?? []).length;
  if (actualSeparatorCount < expectedSeparatorCount) {
    fail(`${file}: language links on switcher line must be separated by " · "`);
  }
}

// 1. Legacy files must be removed
for (const legacy of [
  "README_VI.md",
  "README_CN.md",
  "docs/guide.md",
  "docs/BRD.md",
  "docs/SPEC.md",
  "specs",
  ...allPackages.flatMap(({ name }) => [
    `packages/${name}/README_VI.md`,
    `packages/${name}/README_CN.md`,
  ]),
]) {
  if (existsSync(path.join(rootDir, legacy))) {
    fail(`${legacy}: legacy file or directory must be removed`);
  }
}

// 2. Root README.md regular file (no docs/README.md)
const rootOverviewFiles = locales.map(
  (locale) => `docs/overview/overview.${locale}.md`,
);
const guideFiles = locales.map((locale) => `docs/guide/guide.${locale}.md`);
const pluginCatalogFiles = locales.map(
  (locale) => `docs/plugins/plugins.${locale}.md`,
);

const rootReadme = path.join(rootDir, "README.md");
if (!existsSync(rootReadme)) {
  fail("README.md is missing");
} else {
  const stat = lstatSync(rootReadme);
  if (existsSync(path.join(rootDir, "docs/README.md"))) {
    fail("docs/README.md must not exist (keep README.md at root only)");
  }
  if (stat.isSymbolicLink() || !stat.isFile()) {
    fail("README.md must be a regular file at root (not a symlink)");
  }
  const readmeText = readFileSync(rootReadme, "utf8");
  checkCommon("README.md", readmeText, "Zealakit Quill", {
    requireNote: true,
    requireInstall: true,
    requireLicense: true,
  });
  for (const file of [
    ...rootOverviewFiles,
    "docs/guide/guide.en-US.md",
    "docs/plugins/plugins.en-US.md",
    ...coreAndAdapters.map((pkg) => `docs/packages/${pkg}/overview.en-US.md`),
  ]) {
    if (!readmeText.includes(`](${base}/${file})`)) {
      fail(`README.md: missing link to ${file}`);
    }
  }
  checkSingleLineSwitcher("README.md", readmeText, rootOverviewFiles);
  if (!readmeText.includes(`${base}/docs/specs/`)) {
    fail("docs/README.md: missing link to docs/specs/");
  }
}

// 3. Root overviews (9 locales)
checkTranslatedGroup(
  rootOverviewFiles,
  "docs/overview/overview.en-US.md",
  "Zealakit Quill",
  { requireNote: true, requireInstall: true, requireLicense: true },
);

// 4. Developer guides (9 locales) + current-locale Further Reading check
const guideTexts = checkTranslatedGroup(
  guideFiles,
  "docs/guide/guide.en-US.md",
  "Zealakit Quill Developer Guide",
  { requireNote: false, requireInstall: false, requireLicense: false },
);
for (const locale of locales) {
  const file = `docs/guide/guide.${locale}.md`;
  const text = guideTexts[file];
  if (!text) continue;
  const idx = text.indexOf("## Further Reading");
  if (idx === -1) {
    fail(`${file}: missing ## Further Reading`);
    continue;
  }
  const section = text.slice(idx);
  if (!section.includes(`${base}/docs/overview/overview.${locale}.md`)) {
    fail(`${file}: ## Further Reading must link to overview.${locale}.md`);
  }
  for (const otherLocale of locales) {
    if (otherLocale === locale) continue;
    if (section.includes(`.${otherLocale}.md`)) {
      fail(
        `${file}: ## Further Reading must not link to other locale (${otherLocale})`,
      );
    }
  }
}

// 5. Specs (27 files) + docs/specs/README.md
const specReadmePath = path.join(rootDir, "docs/specs/README.md");
if (!existsSync(specReadmePath)) {
  fail("docs/specs/README.md is missing");
} else {
  const specReadme = readFileSync(specReadmePath, "utf8");
  for (const spec of specNames) {
    for (const locale of locales) {
      const rel = `docs/specs/${spec}/${spec}.${locale}.md`;
      const abs = path.join(rootDir, rel);
      if (!existsSync(abs)) {
        fail(`${rel}: missing`);
        continue;
      }
      const text = readFileSync(abs, "utf8");
      if (text.trim().length === 0) {
        fail(`${rel}: empty`);
      } else {
        checkCommon(rel, text, null, {
          requireNote: false,
          allowRelative: false,
        });
      }
      if (!specReadme.includes(`(${spec}/${spec}.${locale}.md)`)) {
        fail(
          `docs/specs/README.md: missing link to ${spec}/${spec}.${locale}.md`,
        );
      }
    }
  }
}

// 6. Core & 4 adapters (45 package overviews + 5 real npm cards)
for (const pkg of coreAndAdapters) {
  const manifest = JSON.parse(
    readFileSync(path.join(rootDir, "packages", pkg, "package.json"), "utf8"),
  );
  const pkgOverviews = locales.map(
    (locale) => `docs/packages/${pkg}/overview.${locale}.md`,
  );
  checkTranslatedGroup(
    pkgOverviews,
    `docs/packages/${pkg}/overview.en-US.md`,
    manifest.name,
    { requireNote: true, requireInstall: true, requireLicense: true },
  );

  const cardRel = `packages/${pkg}/README.md`;
  const cardAbs = path.join(rootDir, cardRel);
  if (!existsSync(cardAbs)) {
    fail(`${cardRel} is missing`);
  } else {
    if (lstatSync(cardAbs).isSymbolicLink()) {
      fail(`${cardRel}: must be a real file, not a symlink`);
    }
    const cardText = readFileSync(cardAbs, "utf8");
    checkCommon(cardRel, cardText, manifest.name, {
      requireNote: true,
      requireInstall: true,
      requireLicense: true,
    });
    for (const file of pkgOverviews) {
      if (!cardText.includes(`](${base}/${file})`)) {
        fail(`${cardRel}: missing link to ${file}`);
      }
    }
    checkSingleLineSwitcher(cardRel, cardText, pkgOverviews);
  }
}

// 7. Centralized 9-locale plugin catalog (docs/plugins/plugins.<locale>.md)
const pluginCatalogTexts = checkTranslatedGroup(
  pluginCatalogFiles,
  "docs/plugins/plugins.en-US.md",
  "Zealakit Quill Plugins",
  { requireNote: true, requireInstall: true, requireLicense: true },
);
for (const file of pluginCatalogFiles) {
  const text = pluginCatalogTexts[file];
  if (!text) continue;
  for (const { manifest } of pluginPackages) {
    if (!text.includes(`## ${manifest.name}`)) {
      fail(`${file}: missing section for ${manifest.name}`);
    }
  }
}

// 8. 26 plugin npm cards (packages/plugin-*/README.md)
for (const { name, manifest } of pluginPackages) {
  const cardRel = `packages/${name}/README.md`;
  const cardAbs = path.join(rootDir, cardRel);
  if (!existsSync(cardAbs)) {
    fail(`${cardRel} is missing`);
    continue;
  }
  if (lstatSync(cardAbs).isSymbolicLink()) {
    fail(`${cardRel}: must be a real file, not a symlink`);
  }
  const cardText = readFileSync(cardAbs, "utf8");
  checkCommon(cardRel, cardText, manifest.name, {
    requireNote: true,
    requireInstall: true,
    requireLicense: true,
  });
  for (const locale of locales) {
    if (!cardText.includes(`${base}/docs/plugins/plugins.${locale}.md`)) {
      fail(`${cardRel}: missing link to docs/plugins/plugins.${locale}.md`);
    }
  }
  checkSingleLineSwitcher(
    cardRel,
    cardText,
    locales.map((locale) => `docs/plugins/plugins.${locale}.md`),
  );
}

finish(
  rootDir,
  errors,
  `check-readmes (${rootOverviewFiles.length} root overviews, ${guideFiles.length} guides, ${specNames.length * locales.length} specs, ${coreAndAdapters.length * locales.length} pkg overviews, ${pluginCatalogFiles.length} plugin catalogs, ${coreAndAdapters.length + pluginPackages.length} npm cards)`,
);
