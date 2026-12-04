#!/usr/bin/env node
/**
 * Packs every published package into `artifacts/`, then rewrites each tarball
 * manifest so nothing workspace-only ships:
 *
 *  - `devDependencies` is removed entirely (it carries the `link:` engine and the
 *    `workspace:` core link);
 *  - a `workspace:` peer range becomes the concrete `^<version>` it points at;
 *  - the rebuilt tarball keeps its original file name.
 *
 * Finally the manifest of every tarball is re-read and asserted clean.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPackages, resolveRoot } from "./lib/workspace.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const rootDir = resolveRoot(defaultRoot);
const rootVersion = JSON.parse(
  readFileSync(path.join(rootDir, "package.json"), "utf8"),
).version;
const output = path.join(rootDir, "artifacts");

const published = readPackages(rootDir).filter(
  ({ manifest }) => manifest.private !== true && manifest.name !== undefined,
);
const versions = new Map(
  published.map(({ manifest }) => [manifest.name, manifest.version]),
);
const names = published.map(({ manifest }) => manifest.name);

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });

for (const name of names) {
  const result = spawnSync(
    "pnpm",
    ["--filter", name, "pack", "--pack-destination", output],
    { cwd: rootDir, stdio: "inherit" },
  );
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const tarballs = readdirSync(output).filter((file) => file.endsWith(".tgz"));
const problems = [];

for (const file of tarballs) {
  const tarball = path.join(output, file);
  const staging = mkdtempSync(path.join(output, ".repack-"));
  try {
    const extracted = spawnSync("tar", ["-xzf", tarball, "-C", staging], {
      cwd: rootDir,
    });
    if (extracted.status !== 0) {
      problems.push(`${file}: could not extract`);
      continue;
    }
    const manifestPath = path.join(staging, "package", "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    delete manifest.devDependencies;
    for (const field of [
      "peerDependencies",
      "dependencies",
      "optionalDependencies",
    ]) {
      for (const [dependency, range] of Object.entries(manifest[field] ?? {})) {
        if (typeof range === "string" && range.startsWith("workspace:")) {
          const version = versions.get(dependency);
          if (version === undefined) {
            problems.push(
              `${file}: ${field}.${dependency} points outside the workspace`,
            );
            continue;
          }
          manifest[field][dependency] = `^${version}`;
        }
      }
    }
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    rmSync(tarball);
    const packed = spawnSync(
      "npm",
      [
        "pack",
        path.join(staging, "package"),
        "--ignore-scripts",
        "--pack-destination",
        output,
      ],
      { cwd: rootDir, encoding: "utf8" },
    );
    if (packed.status !== 0) {
      problems.push(`${file}: npm pack failed (${packed.stderr.trim()})`);
      continue;
    }
    const packedName = packed.stdout.trim().split("\n").pop();
    if (packedName !== file) {
      problems.push(`${file}: repacked as ${packedName}`);
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

// Audit what will actually ship.
for (const file of readdirSync(output).filter((entry) =>
  entry.endsWith(".tgz"),
)) {
  const staging = mkdtempSync(path.join(output, ".audit-"));
  try {
    spawnSync("tar", ["-xzf", path.join(output, file), "-C", staging], {
      cwd: rootDir,
    });
    const manifestPath = path.join(staging, "package", "package.json");
    if (!existsSync(manifestPath)) {
      problems.push(`${file}: no package.json in the tarball`);
      continue;
    }
    const text = readFileSync(manifestPath, "utf8");
    const manifest = JSON.parse(text);
    for (const marker of ["link:", "workspace:", "file:"]) {
      if (text.includes(`"${marker}`)) {
        problems.push(
          `${file}: manifest still contains a "${marker}" specifier`,
        );
      }
    }
    if (manifest.devDependencies !== undefined) {
      problems.push(`${file}: manifest still contains devDependencies`);
    }
    if (manifest.version !== rootVersion) {
      problems.push(
        `${file}: version is "${manifest.version}" (expected "${rootVersion}")`,
      );
    }
    if (JSON.stringify(manifest).includes("@zealakit/ui-engine/internal")) {
      problems.push(`${file}: manifest mentions /internal`);
    }
    if (manifest.exports?.["./dom"] !== undefined) {
      problems.push(`${file}: exports a private ./dom subpath`);
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

if (problems.length > 0) {
  for (const problem of problems) {
    console.error(problem);
  }
  console.error(
    `\npack-packages: ${problems.length} problem(s) in ${tarballs.length} tarball(s).`,
  );
  process.exit(1);
}

console.log(
  `pack-packages: ${tarballs.length} tarball(s) in artifacts/ with clean manifests.`,
);
