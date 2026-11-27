import assert from "node:assert/strict";
import test from "node:test";
import {
  createNode,
  createReconciler,
  createSchema,
  createTextNode,
} from "../../dist/index.js";
import type { QuillNode } from "../../dist/index.js";

const nodes = {
  paragraph: {
    group: "block",
    content: "inline*",
    marks: "_",
    attrs: { align: { default: "left" }, indent: { default: 0 } },
  },
  heading: {
    group: "block",
    content: "inline*",
    marks: "_",
    attrs: {
      level: { default: 1 },
      align: { default: "left" },
      indent: { default: 0 },
    },
  },
  bullet_list: { group: "block", content: "list_item+" },
  list_item: { group: "block", content: "paragraph+" },
  hard_break: { group: "inline", atom: true },
};

const schema = createSchema({ nodes });

let counter = 0;
const id = (): string => {
  counter += 1;
  return `r${counter}`;
};

const paragraph = (
  text: string,
  blockId: string,
  attrs: Readonly<Record<string, unknown>> = {},
): QuillNode =>
  createNode("paragraph", {
    id: blockId,
    attrs,
    content: text === "" ? [] : [createTextNode(text)],
  });

const docOf = (...content: QuillNode[]): QuillNode =>
  createNode("doc", { id: id(), content });

const root = (): HTMLElement => {
  const element = document.createElement("div");
  document.body.append(element);
  return element;
};

test("[Phase2-01] a tag change keeps sibling DOM identity and prunes stale nodes", () => {
  const element = root();
  const reconciler = createReconciler({ root: element, schema });
  const first = docOf(
    paragraph("one", "a"),
    paragraph("two", "b"),
    paragraph("three", "c"),
  );
  reconciler.render(first);
  const [one, two, three] = element.children;
  assert.ok(one !== undefined && two !== undefined && three !== undefined);
  assert.equal(element.children.length, 3);

  const second = docOf(
    createNode("heading", {
      id: "a",
      attrs: { level: 2 },
      content: [createTextNode("one")],
    }),
    paragraph("two", "b"),
    paragraph("three", "c"),
  );
  reconciler.render(second);

  assert.equal(element.children.length, 3);
  assert.equal(element.children[0]?.tagName, "H2");
  assert.ok(element.children[1] === two, "block 1 keeps its DOM node");
  assert.ok(element.children[2] === three, "block 2 keeps its DOM node");
  const ids = [...element.querySelectorAll("[data-quill-id]")].map(
    (child) => (child as HTMLElement).dataset.quillId,
  );
  assert.deepEqual(ids, ["a", "b", "c"]);
  reconciler.destroy();
  element.remove();
});

test("[Phase2-01] align and indent render through CSSOM and clear cleanly", () => {
  const element = root();
  const reconciler = createReconciler({ root: element, schema });
  reconciler.render(docOf(paragraph("x", "p", { align: "center", indent: 2 })));
  const block = element.firstElementChild as HTMLElement;
  assert.equal(block.style.getPropertyValue("text-align"), "center");
  assert.equal(block.dataset.indent, "2");
  assert.equal(block.style.getPropertyValue("--quill-indent"), "2");

  reconciler.render(docOf(paragraph("x", "p", { align: "left", indent: 0 })));
  const reset = element.firstElementChild as HTMLElement;
  assert.ok(reset === block, "the same element is reused");
  assert.equal(reset.style.getPropertyValue("text-align"), "");
  assert.equal(reset.dataset.indent, undefined);
  assert.equal(reset.style.getPropertyValue("--quill-indent"), "");
  reconciler.destroy();
  element.remove();
});

test("[Phase2-01] empty text blocks and trailing hard breaks get a sentinel br", () => {
  const element = root();
  const reconciler = createReconciler({ root: element, schema });
  reconciler.render(docOf(paragraph("", "empty"), paragraph("text", "full")));
  const empty = element.children[0] as HTMLElement;
  assert.equal(empty.childNodes.length, 1);
  const sentinel = empty.firstChild as HTMLElement;
  assert.equal(sentinel.tagName, "BR");
  assert.equal(sentinel.dataset.quillBr, "true");
  const full = element.children[1] as HTMLElement;
  assert.equal(full.querySelector("[data-quill-br]"), null);

  const withBreak = createNode("paragraph", {
    id: "breaks",
    content: [createTextNode("line"), createNode("hard_break", { id: "hb" })],
  });
  reconciler.render(docOf(withBreak));
  const breaks = element.firstElementChild as HTMLElement;
  const children = [...breaks.childNodes] as HTMLElement[];
  assert.equal(children.length, 3);
  assert.equal(children[1]?.tagName, "BR");
  assert.equal(children[2]?.dataset.quillBr, "true");
  reconciler.destroy();
  element.remove();
});

test("[Phase2-01] nested blocks keep ids and align inside list items", () => {
  const element = root();
  const reconciler = createReconciler({ root: element, schema });
  const list = createNode("bullet_list", {
    id: "list",
    content: [
      createNode("list_item", {
        id: "item",
        content: [
          paragraph("nested", "nested-p", { align: "right", indent: 1 }),
        ],
      }),
    ],
  });
  reconciler.render(docOf(list));
  for (const blockId of ["list", "item", "nested-p"]) {
    assert.ok(
      element.querySelector(`[data-quill-id="${blockId}"]`) !== null,
      `nested block ${blockId} keeps its id`,
    );
  }
  const nested = element.querySelector(
    '[data-quill-id="nested-p"]',
  ) as HTMLElement;
  assert.equal(nested.style.getPropertyValue("text-align"), "right");
  assert.equal(nested.dataset.indent, "1");
  reconciler.destroy();
  element.remove();
});

test("[Phase2-01] custom nodeViews are honored and keyed", () => {
  const element = root();
  const reconciler = createReconciler({
    root: element,
    schema,
    nodeViews: {
      paragraph: () => {
        const custom = document.createElement("div");
        custom.dataset.custom = "true";
        return custom;
      },
    },
  });
  reconciler.render(docOf(paragraph("custom", "view-p")));
  const custom = element.querySelector('[data-custom="true"]') as HTMLElement;
  assert.ok(custom !== null);
  assert.equal(custom.dataset.quillId, "view-p");
  assert.equal(reconciler.elementFor("view-p"), custom);
  reconciler.destroy();
  element.remove();
});
