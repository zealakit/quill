import assert from "node:assert/strict";
import test from "node:test";
import * as react from "../dist/index.js";

test("the built react entry loads in plain Node during SSR", () => {
  assert.equal(typeof react, "object");
  assert.equal("window" in globalThis, false);
});
