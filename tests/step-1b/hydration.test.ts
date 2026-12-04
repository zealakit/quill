import assert from "node:assert/strict";
import test from "node:test";

/**
 * `[FR-8.9]` / `AC-10`: the core and both adapters must import in plain Node, so a
 * server render never touches a browser global. No happy-dom setup is imported here.
 */
test("the core and JS/TS adapters import in plain Node without a DOM", async () => {
  assert.equal("window" in globalThis, false);
  assert.equal("document" in globalThis, false);

  const quill = await import("@zealakit/quill");
  const vanilla = await import("@zealakit/quill-vanilla");
  const react = await import("@zealakit/quill-react");
  const vue = await import("@zealakit/quill-vue");

  assert.equal(typeof quill, "object");
  assert.equal(typeof vanilla, "object");
  assert.equal(typeof react, "object");
  assert.equal(typeof vue, "object");
});
