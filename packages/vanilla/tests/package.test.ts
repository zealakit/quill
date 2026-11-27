import assert from "node:assert/strict";
import test from "node:test";
import * as vanilla from "../dist/index.js";

test("the built vanilla entry loads in plain Node without browser globals", () => {
  assert.equal(typeof vanilla, "object");
  assert.equal("window" in globalThis, false);
});
