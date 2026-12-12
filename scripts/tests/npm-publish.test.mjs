import assert from "node:assert/strict";
import test from "node:test";
import {
  discoverPublicPackages,
  parseArgs,
  selectTargets,
} from "../npm-publish.ts";

test("discoverPublicPackages orders core -> topologically sorted plugins -> adapters", () => {
  const packages = discoverPublicPackages();
  assert.equal(packages.length, 35);
  assert.equal(packages[0]?.expectedName, "@zealakit/quill");
  assert.equal(packages[1]?.expectedName, "@zealakit/quill-viewer");
  assert.equal(packages[2]?.expectedName, "@zealakit/quill-viewer-react");
  assert.equal(packages[3]?.expectedName, "@zealakit/quill-viewer-vue");
  assert.equal(packages[4]?.expectedName, "@zealakit/quill-viewer-svelte");

  const names = packages.map((pkg) => pkg.expectedName);
  assert.ok(
    names.indexOf("@zealakit/quill-plugin-link") <
      names.indexOf("@zealakit/quill-plugin-autolink"),
    "plugin-link must publish before plugin-autolink",
  );
  assert.ok(
    names.indexOf("@zealakit/quill-plugin-list") <
      names.indexOf("@zealakit/quill-plugin-task-list"),
    "plugin-list must publish before plugin-task-list",
  );
  assert.deepEqual(names.slice(-4), [
    "@zealakit/quill-vanilla",
    "@zealakit/quill-react",
    "@zealakit/quill-vue",
    "@zealakit/quill-svelte",
  ]);
});

test("parseArgs handles pnpm '--' separator, flags, and rejects invalid combinations", () => {
  const packages = discoverPublicPackages();

  const parsed = parseArgs(
    ["core", "--", "--dry-run", "--tag", "next", "--skip-published"],
    packages,
  );
  assert.deepEqual(parsed, {
    command: "core",
    tagOverride: "next",
    dryRun: true,
    skipPublished: true,
    help: false,
  });

  const helpParsed = parseArgs(["core", "--", "--help"], packages);
  assert.equal(helpParsed.help, true);

  assert.throws(
    () => parseArgs(["core", "plugins"], packages),
    /multiple commands/,
  );
  assert.throws(
    () => parseArgs(["core", "--tag"], packages),
    /--tag requires a value/,
  );
  assert.throws(
    () => parseArgs(["core", "--bogus"], packages),
    /unknown argument/,
  );
});

test("selectTargets resolves groups and single plugin directory names", () => {
  const packages = discoverPublicPackages();
  assert.equal(selectTargets("core", packages).length, 1);
  assert.equal(selectTargets("plugins", packages).length, 26);
  assert.equal(selectTargets("react", packages).length, 1);
  assert.equal(selectTargets("plugin-datagrid", packages).length, 1);
  assert.equal(selectTargets("all", packages).length, 35);
  assert.equal(selectTargets("quill-viewer", packages).length, 1);
  assert.equal(selectTargets("quill-viewer-react", packages).length, 1);
  assert.equal(selectTargets("quill-viewer-vue", packages).length, 1);
  assert.equal(selectTargets("quill-viewer-svelte", packages).length, 1);
});
