#!/usr/bin/env node
/**
 * Manual npm publish for Zealakit Quill packages.
 *
 *   pnpm npm:publish:check
 *   pnpm npm:publish:core
 *   pnpm npm:publish:viewers
 *   pnpm npm:publish:plugins
 *   pnpm npm:publish:vanilla | npm:publish:react | npm:publish:vue | npm:publish:svelte
 *   pnpm npm:publish:all
 *
 * Or publish a single plugin by directory name:
 *   node --strip-types scripts/npm-publish.ts plugin-datagrid
 *
 * Every public package is validated, built, typechecked, tested, packed via
 * `pnpm pack:packages` (which strips devDependencies and rewrites `workspace:`
 * peer ranges), and inspected before any upload.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPackages, resolveRoot } from "./lib/workspace.mjs";

const PROJECT_ROOT = resolveRoot(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
);
const ARTIFACT_DIR = path.join(PROJECT_ROOT, "artifacts");

type AdapterId = "vanilla" | "react" | "vue" | "svelte";
type GroupCommand =
  | "check"
  | "core"
  | "plugins"
  | "viewers"
  | AdapterId
  | "all";

type PackageJson = {
  readonly name?: string;
  readonly version?: string;
  readonly private?: boolean;
  readonly license?: string;
  readonly files?: readonly string[];
  readonly exports?: unknown;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly publishConfig?: {
    readonly access?: string;
  };
};

export type PublicPackage = {
  readonly id: string;
  readonly kind: "core" | "viewer" | "plugin" | "adapter";
  readonly dirName: string;
  readonly packageDir: string;
  readonly expectedName: string;
  readonly manifest: PackageJson;
};

const ADAPTER_ORDER: readonly AdapterId[] = [
  "vanilla",
  "react",
  "vue",
  "svelte",
];

const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const REQUIRED_ENTRIES = [
  "package/package.json",
  "package/README.md",
  "package/LICENSE",
  "package/dist/index.js",
  "package/dist/index.d.ts",
] as const;
const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /\/src\//,
  /\/tests\//,
  /\.map$/,
  /(^|\/)node_modules\//,
  /(^|\/)\.npmrc$/,
  /(^|\/)\.env(?:\.|$)/,
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)\.tsbuildinfo$/,
];

function fail(message: string): never {
  throw new Error(message);
}

function runInherited(command: string, args: readonly string[]): void {
  const res = spawnSync(command, args, {
    cwd: PROJECT_ROOT,
    stdio: "inherit",
    env: process.env,
  });
  if (res.error) {
    fail(`could not run ${command}: ${res.error.message}`);
  }
  if (res.status !== 0) {
    fail(
      `\`${command} ${args.join(" ")}\` failed with exit code ${res.status ?? 1}.`,
    );
  }
}

function runCapture(command: string, args: readonly string[]): string {
  const res = spawnSync(command, args, {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
    env: process.env,
  });
  if (res.error) {
    fail(`could not run ${command}: ${res.error.message}`);
  }
  if (res.status !== 0) {
    fail(
      `\`${command} ${args.join(" ")}\` failed (${res.status ?? 1}): ${res.stderr || res.stdout}`,
    );
  }
  return res.stdout;
}

export function discoverPublicPackages(
  rootDir = PROJECT_ROOT,
): readonly PublicPackage[] {
  const entries = readPackages(rootDir).filter(
    ({ manifest }) => manifest.private !== true && manifest.name !== undefined,
  );

  const byDir = new Map<string, PublicPackage>();
  for (const entry of entries) {
    const dirName = entry.name;
    const manifest = entry.manifest as PackageJson;
    const kind: PublicPackage["kind"] =
      dirName === "quill"
        ? "core"
        : dirName === "quill-viewer" || dirName.startsWith("quill-viewer-")
          ? "viewer"
          : dirName.startsWith("plugin-")
            ? "plugin"
            : "adapter";
    const id = dirName === "quill" ? "core" : dirName;
    byDir.set(dirName, {
      id,
      kind,
      dirName,
      packageDir: entry.dir,
      expectedName: manifest.name ?? "",
      manifest,
    });
  }

  const ordered: PublicPackage[] = [];
  const core = byDir.get("quill");
  if (!core) {
    fail("packages/quill not found among publishable packages.");
  }
  ordered.push(core);

  const viewer = byDir.get("quill-viewer");
  if (viewer) {
    ordered.push(viewer);
  }
  for (const viewerAdapterId of [
    "quill-viewer-react",
    "quill-viewer-vue",
    "quill-viewer-svelte",
  ]) {
    const viewerAdapter = byDir.get(viewerAdapterId);
    if (viewerAdapter) {
      ordered.push(viewerAdapter);
    }
  }

  // Topologically order plugins so peer-depended plugins (e.g. plugin-link, plugin-list)
  // publish before dependents (plugin-autolink, plugin-task-list).
  const plugins = [...byDir.values()]
    .filter((pkg) => pkg.kind === "plugin")
    .sort((a, b) => a.dirName.localeCompare(b.dirName));
  const pluginByPkgName = new Map(
    plugins.map((pkg) => [pkg.expectedName, pkg]),
  );
  const visited = new Set<string>();
  const visiting = new Set<string>();

  function visitPlugin(pkg: PublicPackage): void {
    if (visited.has(pkg.dirName)) return;
    if (visiting.has(pkg.dirName)) {
      fail(`cyclic plugin peerDependency detected at ${pkg.expectedName}`);
    }
    visiting.add(pkg.dirName);
    const peers = Object.keys(pkg.manifest.peerDependencies ?? {});
    for (const peerName of peers) {
      const dep = pluginByPkgName.get(peerName);
      if (dep) {
        visitPlugin(dep);
      }
    }
    visiting.delete(pkg.dirName);
    visited.add(pkg.dirName);
    ordered.push(pkg);
  }

  for (const plugin of plugins) {
    visitPlugin(plugin);
  }

  for (const adapterId of ADAPTER_ORDER) {
    const adapter = byDir.get(adapterId);
    if (!adapter) {
      fail(`packages/${adapterId} not found among publishable packages.`);
    }
    ordered.push(adapter);
  }

  if (ordered.length !== entries.length) {
    const included = new Set(ordered.map((pkg) => pkg.dirName));
    const missing = entries
      .map((entry) => entry.name)
      .filter((dirName) => !included.has(dirName));
    fail(
      `uncategorized publishable package(s) in packages/: ${missing.join(", ")}`,
    );
  }

  return ordered;
}

function printHelp(): void {
  console.log(`Usage:
  pnpm npm:publish:check
  pnpm npm:publish:core [-- --tag <tag>] [-- --dry-run]
  pnpm npm:publish:viewers [-- --tag <tag>] [-- --dry-run] [-- --skip-published]
  pnpm npm:publish:plugins [-- --tag <tag>] [-- --dry-run] [-- --skip-published]
  pnpm npm:publish:vanilla | npm:publish:react | npm:publish:vue | npm:publish:svelte
  pnpm npm:publish:all [-- --tag <tag>] [-- --dry-run] [-- --skip-published]
  node --strip-types scripts/npm-publish.ts <plugin-dir> [--tag <tag>] [--dry-run]

Commands:
  check      Validate, build, test, pack, and inspect all publishable packages
  core       Publish @zealakit/quill
  viewers    Publish @zealakit/quill-viewer and viewer framework adapters in dependency order
  plugins    Publish all @zealakit/quill-plugin-* packages in dependency order
  vanilla    Publish @zealakit/quill-vanilla
  react      Publish @zealakit/quill-react
  vue        Publish @zealakit/quill-vue
  svelte     Publish @zealakit/quill-svelte
  all        Publish core -> viewers -> plugins -> adapters in topological order

Flags:
  --tag <tag>       Override npm dist-tag (defaults to "beta" for prerelease versions)
  --dry-run         Run preflight, pack, and npm publish --dry-run without uploading
  --skip-published  Skip packages whose current version is already on npm (useful to resume)`);
}

export function parseArgs(
  argv: readonly string[],
  packages: readonly PublicPackage[],
): {
  readonly command: GroupCommand | string;
  readonly tagOverride: string | undefined;
  readonly dryRun: boolean;
  readonly skipPublished: boolean;
  readonly help: boolean;
} {
  let command: string | undefined;
  let tagOverride: string | undefined;
  let dryRun = false;
  let skipPublished = false;
  let help = false;

  const validTargets = new Set<string>([
    "check",
    "core",
    "plugins",
    "viewers",
    "all",
    ...ADAPTER_ORDER,
    ...packages.map((pkg) => pkg.dirName),
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      continue;
    }
    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--skip-published") {
      skipPublished = true;
    } else if (arg === "--tag") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        fail("--tag requires a value (for example `--tag beta`).");
      }
      tagOverride = next;
      i += 1;
    } else if (validTargets.has(arg)) {
      if (command !== undefined) {
        fail(
          `multiple commands provided ("${command}" and "${arg}"). Pass only one target.`,
        );
      }
      command = arg;
    } else {
      fail(`unknown argument "${arg}". Run with --help for usage.`);
    }
  }

  if (help) {
    return {
      command: command ?? "check",
      tagOverride,
      dryRun,
      skipPublished,
      help: true,
    };
  }

  if (!command) {
    fail("missing command. Run with --help for usage.");
  }

  return { command, tagOverride, dryRun, skipPublished, help: false };
}

export function selectTargets(
  command: string,
  packages: readonly PublicPackage[],
): readonly PublicPackage[] {
  if (command === "check" || command === "all") return packages;
  if (command === "core") return packages.filter((pkg) => pkg.kind === "core");
  if (command === "plugins") {
    return packages.filter((pkg) => pkg.kind === "plugin");
  }
  if (command === "viewers") {
    return packages.filter((pkg) => pkg.kind === "viewer");
  }
  if (ADAPTER_ORDER.includes(command as AdapterId)) {
    return packages.filter((pkg) => pkg.dirName === command);
  }
  return packages.filter((pkg) => pkg.dirName === command);
}

function validateTargets(targets: readonly PublicPackage[]): void {
  for (const target of targets) {
    const m = target.manifest;
    if (m.name !== target.expectedName || !m.name) {
      fail(`packages/${target.dirName}: missing or unexpected package name.`);
    }
    if (m.private === true) {
      fail(`packages/${target.dirName}: cannot publish with private: true.`);
    }
    if (!m.version || !VERSION_RE.test(m.version)) {
      fail(`packages/${target.dirName}: invalid version "${m.version ?? ""}".`);
    }
    if (!m.files?.length || !m.exports) {
      fail(`packages/${target.dirName}: must define both files and exports.`);
    }
    if (m.publishConfig?.access !== "public") {
      fail(
        `packages/${target.dirName}: publishConfig.access must be "public".`,
      );
    }
    if (!fs.existsSync(path.join(target.packageDir, "README.md"))) {
      fail(`packages/${target.dirName}: missing README.md.`);
    }
    if (!fs.existsSync(path.join(target.packageDir, "LICENSE"))) {
      fail(`packages/${target.dirName}: missing LICENSE.`);
    }
  }
}

function tarballPathFor(pkgName: string, version: string): string {
  const slug = pkgName.replace(/^@/, "").replaceAll("/", "-");
  return path.join(ARTIFACT_DIR, `${slug}-${version}.tgz`);
}

function inspectTarball(pkg: PublicPackage, tarball: string): void {
  if (!fs.existsSync(tarball)) {
    fail(`missing packed tarball: ${tarball}`);
  }
  const entries = runCapture("tar", ["-tzf", tarball])
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (const req of REQUIRED_ENTRIES) {
    if (!entries.includes(req)) {
      fail(`${pkg.expectedName} tarball missing required entry "${req}".`);
    }
  }
  for (const entry of entries) {
    for (const bad of FORBIDDEN_PATTERNS) {
      if (bad.test(entry)) {
        fail(
          `${pkg.expectedName} tarball contains forbidden entry "${entry}".`,
        );
      }
    }
  }
}

function checkNpmAuth(): string {
  const res = spawnSync("npm", ["whoami"], {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
  });
  if (res.status !== 0) {
    fail(
      "not authenticated with npm (`npm whoami` failed). Run `npm login` first.",
    );
  }
  return res.stdout.trim();
}

function findAlreadyPublished(
  targets: readonly PublicPackage[],
): ReadonlySet<string> {
  const existing = new Set<string>();
  for (const pkg of targets) {
    const version = pkg.manifest.version ?? "";
    const view = spawnSync(
      "npm",
      ["view", `${pkg.expectedName}@${version}`, "version"],
      {
        cwd: PROJECT_ROOT,
        encoding: "utf8",
      },
    );
    if (view.status === 0 && view.stdout.trim() === version) {
      existing.add(pkg.expectedName);
    }
  }
  return existing;
}

function main(): void {
  const packages = discoverPublicPackages();
  const { command, tagOverride, dryRun, skipPublished, help } = parseArgs(
    process.argv.slice(2),
    packages,
  );
  if (help) {
    printHelp();
    return;
  }

  let targets = selectTargets(command, packages);
  if (targets.length === 0) {
    fail(`no publishable packages matched "${command}".`);
  }

  validateTargets(targets);

  const skipped: string[] = [];
  if (command !== "check" && !dryRun) {
    const user = checkNpmAuth();
    console.log(`npm-publish: authenticated as ${user}`);
    const alreadyPublished = findAlreadyPublished(targets);
    if (alreadyPublished.size > 0) {
      if (!skipPublished) {
        const list = targets
          .filter((pkg) => alreadyPublished.has(pkg.expectedName))
          .map((pkg) => `${pkg.expectedName}@${pkg.manifest.version ?? ""}`);
        fail(
          `already published on npm: ${list.join(", ")}. Pass --skip-published to resume.`,
        );
      }
      for (const pkg of targets) {
        if (alreadyPublished.has(pkg.expectedName)) {
          skipped.push(`${pkg.expectedName}@${pkg.manifest.version ?? ""}`);
        }
      }
      targets = targets.filter(
        (pkg) => !alreadyPublished.has(pkg.expectedName),
      );
      if (targets.length === 0) {
        console.log(
          `npm-publish: all ${skipped.length} target package(s) are already published. Nothing to do.`,
        );
        return;
      }
    }
  }

  console.log("npm-publish: running pnpm check and pnpm pack:packages...");
  runInherited("pnpm", ["check"]);
  runInherited("pnpm", ["pack:packages"]);

  const tarballs = new Map<
    string,
    { readonly tarball: string; readonly version: string }
  >();
  for (const pkg of targets) {
    const version = pkg.manifest.version ?? "";
    const tarball = tarballPathFor(pkg.expectedName, version);
    inspectTarball(pkg, tarball);
    tarballs.set(pkg.expectedName, { tarball, version });
  }

  if (command === "check") {
    console.log(
      `\nnpm-publish: preflight passed for ${targets.length} package(s). Nothing was published.`,
    );
    return;
  }

  const published: string[] = [];
  for (const pkg of targets) {
    const info = tarballs.get(pkg.expectedName);
    if (!info) {
      fail(`missing tarball metadata for ${pkg.expectedName}`);
    }
    const distTag =
      tagOverride ?? (info.version.includes("-") ? "beta" : undefined);
    const args = [
      "publish",
      info.tarball,
      "--access",
      "public",
      ...(distTag ? ["--tag", distTag] : []),
      ...(dryRun ? ["--dry-run"] : []),
    ];
    console.log(
      `\n=== ${dryRun ? "[dry-run] " : ""}Publishing ${pkg.expectedName}@${info.version}${distTag ? ` (--tag ${distTag})` : ""} ===`,
    );
    try {
      runInherited("npm", args);
      published.push(`${pkg.expectedName}@${info.version}`);
    } catch (err) {
      console.error("\n=== npm publish summary (partial failure) ===");
      if (skipped.length > 0) {
        console.error(`Skipped (${skipped.length}): ${skipped.join(", ")}`);
      }
      console.error(
        `Published (${published.length}): ${published.join(", ") || "(none)"}`,
      );
      console.error(`Failed: ${pkg.expectedName}@${info.version}`);
      throw err;
    }
  }

  console.log("\n=== npm publish summary ===");
  if (skipped.length > 0) {
    console.log(`Skipped (${skipped.length}): ${skipped.join(", ")}`);
  }
  console.log(
    `${dryRun ? "Dry-run checked" : "Published"} (${published.length}): ${published.join(", ")}`,
  );
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  try {
    main();
  } catch (err) {
    console.error(
      `npm-publish: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  }
}
