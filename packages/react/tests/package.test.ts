import assert from "node:assert/strict";
import test from "node:test";
import * as react from "../dist/index.js";

test("the built react entry exposes the hooks and Base Components", () => {
  assert.equal(typeof react, "object");
  assert.equal(typeof react.createQuillEditor, "function");
  assert.equal(typeof react.useQuillState, "function");
  assert.equal(typeof react.useQuillCommand, "function");
  assert.equal(typeof react.useQuillSelection, "function");
  assert.equal(typeof react.useQuillEditable, "function");
  assert.equal(typeof react.Quill, "function");
  assert.equal(typeof react.QuillContent, "function");
  assert.equal(typeof react.QuillToolbar, "function");
  assert.equal(typeof react.QuillToolbarButton, "function");
  assert.equal(typeof react.QuillPopover, "function");
  assert.equal(typeof react.QuillDialog, "function");
  assert.equal(typeof react.QuillMenu, "function");
  assert.equal(typeof react.QuillMenuItem, "function");
});
