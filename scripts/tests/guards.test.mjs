import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scriptsDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/** @param {Record<string, string | object>} files */
function fixture(files) {
  const root = mkdtempSync(path.join(tmpdir(), "quill-guard-"));
  for (const [relative, content] of Object.entries(files)) {
    const file = path.join(root, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      typeof content === "string"
        ? content
        : `${JSON.stringify(content, null, 2)}\n`,
    );
  }
  return root;
}

/** @param {string} script @param {string} root */
function run(script, root) {
  try {
    const stdout = execFileSync(
      process.execPath,
      [path.join(scriptsDir, script), "--root", root],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    return { status: 0, stdout, stderr: "" };
  } catch (error) {
    return {
      status: error.status ?? 1,
      stdout: error.stdout ?? "",
      stderr: error.stderr ?? "",
    };
  }
}

const manifest = (name, extra = {}) => ({
  name,
  version: "1.0.0-beta.1",
  private: false,
  type: "module",
  exports: { ".": { types: "./dist/index.d.ts", import: "./dist/index.js" } },
  ...extra,
});

test("[G5] check-html-sinks fails on innerHTML and passes on a safe builder", () => {
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts":
      "export const render = (el: Element, html: string) => { el.innerHTML = html; };\n",
  });
  const good = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts":
      "export const render = (el: Element, text: string) => { el.textContent = text; };\n",
  });
  try {
    assert.equal(run("check-html-sinks.mjs", bad).status, 1);
    assert.equal(run("check-html-sinks.mjs", good).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(good, { recursive: true, force: true });
  }
});

test("[G5] check-html-sinks allow-lists only the inert parser file", () => {
  const allowed = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/dom/html-parse.ts":
      'export const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");\n',
  });
  const elsewhere = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/view/render.ts":
      'export const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");\n',
  });
  try {
    assert.equal(run("check-html-sinks.mjs", allowed).status, 0);
    assert.equal(run("check-html-sinks.mjs", elsewhere).status, 1);
  } finally {
    rmSync(allowed, { recursive: true, force: true });
    rmSync(elsewhere, { recursive: true, force: true });
  }
});

test("[G4] check-dom-private fails when exports reach dom/", () => {
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill", {
      exports: {
        "./dom": {
          types: "./dist/dom/index.d.ts",
          import: "./dist/dom/index.js",
        },
      },
    }),
    "packages/quill/src/index.ts": "export {};\n",
    "packages/quill/src/dom/caret-rect.ts": "export const caret = 1;\n",
  });
  try {
    const result = run("check-dom-private.mjs", bad);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /private dom path/);
  } finally {
    rmSync(bad, { recursive: true, force: true });
  }
});

test("[G8] check-file-names fails on a non-kebab file and passes on kebab", () => {
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/CaretRect.ts": "export {};\n",
  });
  const good = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/caret-rect.ts": "export {};\n",
    "packages/quill/src/model-schema.test.ts": "export {};\n",
  });
  try {
    assert.equal(run("check-file-names.mjs", bad).status, 1);
    assert.equal(run("check-file-names.mjs", good).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(good, { recursive: true, force: true });
  }
});

test("[G6] check-internal-leak fails when a public .d.ts mentions /internal", () => {
  const bad = fixture({
    "packages/react/package.json": manifest("@zealakit/quill-react"),
    "packages/react/src/index.ts": "export {};\n",
    "packages/react/dist/index.d.ts":
      'import type { RegionHandle } from "@zealakit/ui-engine/internal";\n',
  });
  const good = fixture({
    "packages/react/package.json": manifest("@zealakit/quill-react"),
    "packages/react/src/index.ts": "export {};\n",
    "packages/react/dist/index.d.ts":
      "export type QuillRegion = { readonly id: string };\n",
  });
  try {
    assert.equal(run("check-internal-leak.mjs", bad).status, 1);
    assert.equal(run("check-internal-leak.mjs", good).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(good, { recursive: true, force: true });
  }
});

test("[domains] a DOM-free folder may not import dom/", () => {
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/model/types.ts": "export type A = 1;\n",
    "packages/quill/src/model/position.ts":
      'import { caret } from "../dom/caret-rect.js";\nexport const p = caret;\n',
    "packages/quill/src/dom/caret-rect.ts": "export const caret = 1;\n",
  });
  const good = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/model/position.ts": "export const p = 1;\n",
  });
  try {
    assert.equal(run("check-domains.mjs", bad).status, 1);
    assert.equal(run("check-domains.mjs", good).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(good, { recursive: true, force: true });
  }
});

test("[domains] a plugin may not import an adapter", () => {
  const bad = fixture({
    "packages/plugin-link/package.json": manifest(
      "@zealakit/quill-plugin-link",
      {
        peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" },
        devDependencies: { "@zealakit/quill": "workspace:^" },
      },
    ),
    "packages/plugin-link/src/index.ts":
      'import type { Quill } from "@zealakit/quill-react";\nexport type X = Quill;\n',
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": "export {};\n",
  });
  try {
    assert.equal(run("check-domains.mjs", bad).status, 1);
  } finally {
    rmSync(bad, { recursive: true, force: true });
  }
});

test("[X36] check-isolation fails when another component is named", () => {
  // Built at runtime so this test file itself never names the forbidden package.
  const forbidden = ["@zealakit", "overlay-core"].join("/");
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": `export const x = "${forbidden}";\n`,
  });
  const docs = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": "export {};\n",
    "packages/quill/skills/quill-react.md": `Never import \`${["@zealakit", "overlay"].join("/")}\`.\n`,
  });
  try {
    assert.equal(run("check-isolation.mjs", bad).status, 1);
    assert.equal(run("check-isolation.mjs", docs).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(docs, { recursive: true, force: true });
  }
});

test("[NQ7] check-engine-usage rejects an unknown engine subpath", () => {
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill", {
      peerDependencies: { "@zealakit/ui-engine": "^1.0.0-beta.1" },
    }),
    "packages/quill/src/index.ts":
      'import { createDndSession } from "@zealakit/ui-engine/dnd";\nexport const x = createDndSession;\n',
  });
  const good = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill", {
      peerDependencies: { "@zealakit/ui-engine": "^1.0.0-beta.1" },
    }),
    "packages/quill/src/index.ts":
      'import { createLayer } from "@zealakit/ui-engine";\nexport const x = createLayer;\n',
  });
  try {
    assert.equal(run("check-engine-usage.mjs", bad).status, 1);
    assert.equal(run("check-engine-usage.mjs", good).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(good, { recursive: true, force: true });
  }
});

test("[X23] check-engine-usage requires the exact peer for /internal imports", () => {
  const bad = fixture({
    "packages/react/package.json": manifest("@zealakit/quill-react", {
      peerDependencies: { "@zealakit/ui-engine": "^1.0.0-beta.1" },
    }),
    "packages/react/src/index.ts":
      'import { createRegion } from "@zealakit/ui-engine/internal";\nexport const x = createRegion;\n',
  });
  try {
    const result = run("check-engine-usage.mjs", bad);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /expected "1\.0\.0-beta\.1"/);
  } finally {
    rmSync(bad, { recursive: true, force: true });
  }
});

test("[Q-B1] check-deps rejects runtime dependencies and a missing quill peer", () => {
  const bad = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": "export {};\n",
    "packages/plugin-link/package.json": manifest(
      "@zealakit/quill-plugin-link",
      {
        dependencies: { "@zealakit/quill": "^1.0.0-beta.1" },
      },
    ),
    "packages/plugin-link/src/index.ts": "export {};\n",
  });
  const good = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": "export {};\n",
    "packages/plugin-link/package.json": manifest(
      "@zealakit/quill-plugin-link",
      {
        peerDependencies: { "@zealakit/quill": "^1.0.0-beta.1" },
        devDependencies: { "@zealakit/quill": "workspace:^" },
      },
    ),
    "packages/plugin-link/src/index.ts": "export {};\n",
  });
  try {
    assert.equal(run("check-deps.mjs", bad).status, 1);
    assert.equal(run("check-deps.mjs", good).status, 0);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(good, { recursive: true, force: true });
  }
});

test("[NS2] check-local-engine rejects a link: peer in a published manifest", () => {
  const bad = fixture({
    "packages/react/package.json": manifest("@zealakit/quill-react", {
      peerDependencies: { "@zealakit/ui-engine": "link:../../../ui-engine" },
    }),
    "packages/react/src/index.ts": "export {};\n",
  });
  try {
    assert.equal(run("check-local-engine.mjs", bad).status, 1);
  } finally {
    rmSync(bad, { recursive: true, force: true });
  }
});

test("[X31] check-size-regression writes a baseline, passes, then fails on growth", () => {
  const root = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": "export {};\n",
    "packages/quill/dist/index.js": "export const x = 1;\n",
  });
  try {
    const write = execFileSync(
      process.execPath,
      [
        path.join(scriptsDir, "check-size-regression.mjs"),
        "--root",
        root,
        "--write",
      ],
      { encoding: "utf8" },
    );
    assert.match(write, /wrote 1 baseline entries/);
    assert.equal(run("check-size-regression.mjs", root).status, 0);

    const noise = Array.from(
      { length: 400 },
      (_, index) => `export const v${index} = ${index * 7919};`,
    ).join("\n");
    writeFileSync(
      path.join(root, "packages/quill/dist/index.js"),
      `${noise}\n`,
    );
    assert.equal(run("check-size-regression.mjs", root).status, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("[Plan02] check-isolation allows approved headless cores in bridge plugins only and still bans UI adapters", () => {
  const datagridCore = `@zealakit/data${"grid"}`;
  const datagridReact = `@zealakit/data${"grid-react"}`;
  const allowed = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": "export {};\n",
    "packages/plugin-datagrid/package.json": manifest(
      "@zealakit/quill-plugin-datagrid",
      {
        peerDependencies: {
          "@zealakit/quill": "^1.0.0-beta.1",
          [datagridCore]: "^1.0.0-beta.1",
        },
        devDependencies: {
          "@zealakit/quill": "workspace:^",
          [datagridCore]: "^1.0.0-beta.1",
        },
      },
    ),
    "packages/plugin-datagrid/src/index.ts": `import { createGridStore } from "${datagridCore}";\nexport { createGridStore };\n`,
  });
  const forbiddenUi = fixture({
    "packages/plugin-datagrid/package.json": manifest(
      "@zealakit/quill-plugin-datagrid",
    ),
    "packages/plugin-datagrid/src/index.ts": `import { DataGrid } from "${datagridReact}";\nexport { DataGrid };\n`,
  });
  const forbiddenCoreInQuill = fixture({
    "packages/quill/package.json": manifest("@zealakit/quill"),
    "packages/quill/src/index.ts": `import { createGridStore } from "${datagridCore}";\nexport { createGridStore };\n`,
  });
  try {
    assert.equal(run("check-isolation.mjs", allowed).status, 0);
    assert.equal(run("check-isolation.mjs", forbiddenUi).status, 1);
    assert.equal(run("check-isolation.mjs", forbiddenCoreInQuill).status, 1);
    assert.equal(run("check-deps.mjs", allowed).status, 0);
  } finally {
    rmSync(allowed, { recursive: true, force: true });
    rmSync(forbiddenUi, { recursive: true, force: true });
    rmSync(forbiddenCoreInQuill, { recursive: true, force: true });
  }
});
