#!/usr/bin/env node
/**
 * `check:deps` — the packaging contract of every workspace package.
 *
 *  - every package matches the root `package.json` version;
 *  - a published package has zero runtime `dependencies` and no `optionalDependencies`;
 *  - `@zealakit/quill` is public (`Q-B1`) and never a dependency of its own plugins;
 *  - every plugin and adapter peers `@zealakit/quill` at `^<version>` (and every viewer
 *    adapter peers `@zealakit/quill-viewer` at `^<version>`), keeping the workspace link
 *    in `devDependencies` only;
 *  - `@zealakit/ui-engine` is a peer, never a dependency, and uses the range `X23`
 *    requires (exact when the package imports `/internal`);
 *  - `@zealakit/quill-conformance` is private and never published.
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
const versionManifestPath = existsSync(path.join(rootDir, "package.json"))
  ? path.join(rootDir, "package.json")
  : path.join(defaultRoot, "package.json");
const rootManifest = JSON.parse(readFileSync(versionManifestPath, "utf8"));
const VERSION = rootManifest.version;
const QUILL = "@zealakit/quill";
const QUILL_RANGE = `^${VERSION}`;
const VIEWER = "@zealakit/quill-viewer";
const VIEWER_RANGE = `^${VERSION}`;
const ENGINE = "@zealakit/ui-engine";
const EXTERNAL_HEADLESS_CORES = new Map([
  ["@zealakit/quill-plugin-datagrid", new Set(["@zealakit/datagrid"])],
  ["@zealakit/quill-plugin-pdf", new Set(["@zealakit/pdf"])],
  ["@zealakit/quill-plugin-image", new Set(["@zealakit/media-image"])],
  ["@zealakit/quill-plugin-video", new Set(["@zealakit/media-video"])],
  ["@zealakit/quill-plugin-audio", new Set(["@zealakit/media-audio"])],
]);
const failures = [];

const packages = readPackages(rootDir);
const byName = new Map(packages.map((entry) => [entry.manifest.name, entry]));

const isPlugin = (name) => name.startsWith("@zealakit/quill-plugin-");
const isAdapter = (name) =>
  name === "@zealakit/quill-react" ||
  name === "@zealakit/quill-vue" ||
  name === "@zealakit/quill-svelte" ||
  name === "@zealakit/quill-vanilla";
const isViewerAdapter = (name) =>
  name === "@zealakit/quill-viewer-react" ||
  name === "@zealakit/quill-viewer-vue" ||
  name === "@zealakit/quill-viewer-svelte";

for (const { dir, manifest, name } of packages) {
  const label = manifest.name ?? name;
  if (manifest.version !== VERSION) {
    failures.push(
      `${label}: version is "${manifest.version}", expected "${VERSION}"`,
    );
  }
  if (Object.keys(manifest.dependencies ?? {}).length > 0) {
    failures.push(
      `${label}: has runtime dependencies; published packages declare peers only`,
    );
  }
  if (Object.keys(manifest.optionalDependencies ?? {}).length > 0) {
    failures.push(`${label}: has optionalDependencies`);
  }

  if (label === "@zealakit/quill-conformance") {
    if (manifest.private !== true) {
      failures.push(`${label}: the conformance package must stay private`);
    }
    continue;
  }
  if (label === QUILL) {
    if (manifest.private !== false) {
      failures.push(`${label}: Q-B1 requires "private": false`);
    }
  } else if (manifest.private !== false) {
    failures.push(
      `${label}: a published plugin or adapter must set "private": false`,
    );
  }

  if (isPlugin(label) || isAdapter(label)) {
    if (manifest.peerDependencies?.[QUILL] !== QUILL_RANGE) {
      failures.push(
        `${label}: peerDependencies["${QUILL}"] must be "${QUILL_RANGE}" (found "${manifest.peerDependencies?.[QUILL]}")`,
      );
    }
    if (manifest.devDependencies?.[QUILL] !== "workspace:^") {
      failures.push(
        `${label}: devDependencies["${QUILL}"] must be "workspace:^" during workspace dev`,
      );
    }
    for (const [peerName, peerRange] of Object.entries(
      manifest.peerDependencies ?? {},
    )) {
      if (isPlugin(peerName) && peerRange !== QUILL_RANGE) {
        failures.push(
          `${label}: peerDependencies["${peerName}"] must be "${QUILL_RANGE}" (found "${peerRange}")`,
        );
      }
    }
  }
  if (isViewerAdapter(label)) {
    if (manifest.peerDependencies?.[VIEWER] !== VIEWER_RANGE) {
      failures.push(
        `${label}: peerDependencies["${VIEWER}"] must be "${VIEWER_RANGE}" (found "${manifest.peerDependencies?.[VIEWER]}")`,
      );
    }
    if (manifest.devDependencies?.[VIEWER] !== "workspace:^") {
      failures.push(
        `${label}: devDependencies["${VIEWER}"] must be "workspace:^" during workspace dev`,
      );
    }
  }

  const sources = walkSources(path.join(dir, "src"))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const usesEngine = sources.includes(ENGINE);
  if (usesEngine) {
    const internal = sources.includes(`${ENGINE}/internal`);
    const expected = expectedEnginePeer(internal);
    const peer = manifest.peerDependencies?.[ENGINE];
    if (peer === undefined) {
      failures.push(
        `${label}: imports ${ENGINE} but has no peerDependencies entry`,
      );
    } else if (peer !== expected) {
      failures.push(
        `${label}: engine peer is "${peer}", expected "${expected}"${internal ? " (imports /internal)" : ""}`,
      );
    }
    if (manifest.dependencies?.[ENGINE] !== undefined) {
      failures.push(
        `${label}: lists ${ENGINE} in dependencies; it must be a peer`,
      );
    }
  }

  for (const [dependency, range] of Object.entries(
    manifest.devDependencies ?? {},
  )) {
    if (typeof range === "string" && range.startsWith("file:")) {
      failures.push(
        `${label}: devDependencies.${dependency} uses a file: path`,
      );
    }
    if (dependency.startsWith("@zealakit/") && byName.size > 0) {
      const target = byName.get(dependency);
      const linked =
        typeof range === "string" && range.startsWith("workspace:");
      const externalLink = range === "link:../../../ui-engine";
      if (target !== undefined && !linked) {
        failures.push(
          `${label}: devDependencies.${dependency} must use workspace:^`,
        );
      }
      const allowedExternal =
        EXTERNAL_HEADLESS_CORES.get(label)?.has(dependency) === true;
      if (
        target === undefined &&
        dependency !== ENGINE &&
        !externalLink &&
        !allowedExternal
      ) {
        failures.push(
          `${label}: devDependencies.${dependency} is not resolvable in the workspace`,
        );
      }
    }
  }
}

finish(rootDir, failures, "check-deps (Q-B1, X23, zero runtime dependencies)");
