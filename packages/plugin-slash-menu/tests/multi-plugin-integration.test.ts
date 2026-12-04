import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
  type QuillNode,
} from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { slashMenu } from "../dist/index.js";

const mockCodeBlock = definePlugin(() => ({
  name: "mock-code-block",
  schema: {
    nodes: {
      code_block: { group: "block", content: "text*", marks: "" },
    },
  },
  upcast: [{ tag: "pre", node: "code_block" }],
  downcastNodes: {
    code_block: (_n: QuillNode, children: string) => `<pre>${children}</pre>`,
  },
  sanitize: { tags: ["pre"] },
}));

describe("@zealakit/quill-plugin-slash-menu integration edge cases", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    document.body.innerHTML = "";
  });

  it("never opens inside a code_block and closes immediately when editor becomes readOnly", () => {
    const host = document.createElement("div");
    document.body.append(host);

    const editor = createEditor({
      plugins: [paragraph(), mockCodeBlock(), slashMenu()],
      content: "<pre>/comment</pre><p>/</p>",
    });
    const mounted = editor.mount(host);
    cleanups.push(() => {
      mounted.destroy();
      editor.destroy();
    });

    const codeBlock = editor.getState().doc.content[0];
    const para = editor.getState().doc.content[1];
    assert.ok(codeBlock?.id && para?.id);

    // Caret inside code_block after `/` must NOT open slash menu
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: codeBlock.id, offset: 1 },
          focus: { blockId: codeBlock.id, offset: 1 },
        })
        .build(),
    );
    assert.equal(
      document.body.querySelector('[data-quill-slash-menu="true"]'),
      null,
    );

    // Caret in paragraph after `/` opens slash menu
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: para.id, offset: 1 },
          focus: { blockId: para.id, offset: 1 },
        })
        .build(),
    );
    assert.notEqual(
      document.body.querySelector('[data-quill-slash-menu="true"]'),
      null,
    );

    // Switching to readOnly dismisses the open slash palette immediately
    editor.setReadOnly(true);
    assert.equal(
      document.body.querySelector('[data-quill-slash-menu="true"]'),
      null,
    );
  });
});
