import assert from "node:assert/strict";
import test from "node:test";
import * as vue from "../dist/index.js";

test("the built vue entry exposes the composables and Base Components", () => {
  assert.equal(typeof vue, "object");
  assert.equal(typeof vue.createQuillEditor, "function");
  assert.equal(typeof vue.useQuillState, "function");
  assert.equal(typeof vue.useQuillCommand, "function");
  assert.equal(typeof vue.useQuillSelection, "function");
  assert.equal(typeof vue.useQuillEditable, "function");
  assert.equal(typeof vue.Quill, "object");
  assert.equal(typeof vue.QuillContent, "object");
  assert.equal(typeof vue.QuillToolbar, "object");
  assert.equal(typeof vue.QuillToolbarGroup, "object");
  assert.equal(typeof vue.QuillToolbarButton, "object");
  assert.equal(typeof vue.QuillToolbarSeparator, "object");
  assert.equal(typeof vue.QuillPopover, "object");
  assert.equal(typeof vue.QuillBubble, "object");
  assert.equal(typeof vue.QuillDialog, "object");
  assert.equal(typeof vue.QuillMenu, "object");
  assert.equal(typeof vue.QuillMenuItem, "object");
});
