import assert from "node:assert/strict";
import test from "node:test";
import {
  applyModelSelection,
  domPointToModel,
  modelPointToDom,
  readModelSelection,
} from "../../dist/view/dom-selection.js";

function root(): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("contenteditable", "true");
  document.body.append(element);
  return element;
}

function paragraph(id: string, content: Node | string): HTMLElement {
  const element = document.createElement("p");
  element.dataset.quillId = id;
  if (typeof content === "string") {
    element.textContent = content;
  } else {
    element.append(content);
  }
  return element;
}

test("[Phase2-02] an element boundary at offset 0 maps to offset 0, not end of text", () => {
  const host = root();
  const strong = document.createElement("strong");
  strong.textContent = "Hello";
  const block = paragraph("p1", strong);
  host.append(block);
  assert.deepEqual(domPointToModel(host, block, 0), {
    blockId: "p1",
    offset: 0,
  });
  assert.deepEqual(domPointToModel(host, block, 1), {
    blockId: "p1",
    offset: 5,
  });
  host.remove();
});

test("[Phase2-02] an empty block with a sentinel br maps to offset 0 both ways", () => {
  const host = root();
  const block = paragraph("p2", "");
  const sentinel = document.createElement("br");
  sentinel.dataset.quillBr = "true";
  block.append(sentinel);
  host.append(block);
  assert.deepEqual(domPointToModel(host, block, 0), {
    blockId: "p2",
    offset: 0,
  });
  assert.deepEqual(modelPointToDom(host, { blockId: "p2", offset: 0 }), {
    node: block,
    offset: 0,
  });
  host.remove();
});

test("[Phase2-02] a container boundary resolves the nested leaf block", () => {
  const host = root();
  const list = document.createElement("ul");
  list.dataset.quillId = "ul1";
  const item = document.createElement("li");
  item.dataset.quillId = "li1";
  const block = paragraph("p3", "Item");
  item.append(block);
  list.append(item);
  host.append(list);
  assert.deepEqual(domPointToModel(host, block, 1), {
    blockId: "p3",
    offset: 4,
  });
  assert.deepEqual(domPointToModel(host, item, 1), {
    blockId: "p3",
    offset: 4,
  });
  host.remove();
});

test("[Phase2-02] a backward DOM selection keeps its anchor/focus direction", () => {
  const host = root();
  const block = paragraph("p4", "abcdef");
  host.append(block);
  applyModelSelection(host, {
    kind: "text",
    anchor: { blockId: "p4", offset: 5 },
    focus: { blockId: "p4", offset: 1 },
  });
  const selection = readModelSelection(host);
  assert.ok(selection !== null && selection.kind === "text");
  if (selection !== null && selection.kind === "text") {
    assert.equal(selection.anchor.offset, 5);
    assert.equal(selection.focus.offset, 1);
  }
  host.remove();
});
