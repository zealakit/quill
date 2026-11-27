import assert from "node:assert/strict";
import test from "node:test";
import * as svelteAdapter from "../dist/index.js";

test("the built svelte entry exposes the runes and Base Components", () => {
  assert.equal(typeof svelteAdapter, "object");
  assert.equal(typeof svelteAdapter.createQuillEditor, "function");
  assert.equal(typeof svelteAdapter.quillState, "function");
  assert.equal(typeof svelteAdapter.quillCommand, "function");
  assert.equal(typeof svelteAdapter.quillSelection, "function");
  assert.equal(typeof svelteAdapter.quillEditable, "function");
  assert.equal(typeof svelteAdapter.Quill, "function");
  assert.equal(typeof svelteAdapter.QuillContent, "function");
  assert.equal(typeof svelteAdapter.QuillToolbar, "function");
  assert.equal(typeof svelteAdapter.QuillToolbarGroup, "function");
  assert.equal(typeof svelteAdapter.QuillToolbarButton, "function");
  assert.equal(typeof svelteAdapter.QuillToolbarSeparator, "function");
  assert.equal(typeof svelteAdapter.QuillPopover, "function");
  assert.equal(typeof svelteAdapter.QuillBubble, "function");
  assert.equal(typeof svelteAdapter.QuillDialog, "function");
  assert.equal(typeof svelteAdapter.QuillMenu, "function");
  assert.equal(typeof svelteAdapter.QuillMenuItem, "function");
});
