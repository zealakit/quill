import assert from "node:assert/strict";
import test from "node:test";
import { expectedEnginePeer } from "../lib/engine-peer.mjs";
import { sizeBudget } from "../lib/size-budget.mjs";

test("[X23] /internal importers pin the exact beta; public importers use the caret range", () => {
  assert.equal(expectedEnginePeer(false), "^1.0.0-beta.2");
  assert.equal(expectedEnginePeer(true), "1.0.0-beta.2");
});

test("[X31] the allowance is the smaller of 1 KB and 10 %", () => {
  assert.equal(sizeBudget(2_000), 2_200);
  assert.equal(sizeBudget(20_000), 21_024);
});
