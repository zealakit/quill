import assert from "node:assert/strict";
import test from "node:test";
import * as quill from "../dist/index.js";

test("the built core entry loads in plain Node without browser globals", () => {
  assert.equal(typeof quill, "object");
  assert.equal("window" in globalThis, false);
  assert.equal("document" in globalThis, false);
});
