import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTransaction,
  definePlugin,
  getBlockText,
} from "../../dist/index.js";
import type { QuillNode } from "../../dist/index.js";

const unicodePlugin = definePlugin(() => ({
  name: "unicode-test",
  schema: {
    nodes: {
      paragraph: { group: "block", content: "inline*" },
    },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcastNodes: {
    paragraph: (_n: QuillNode, children: string) => `<p>${children}</p>`,
  },
  sanitize: { tags: ["p"] },
}));

test("[UNICODE-1] Backspace deletes whole ZWJ emoji, flag emoji, and NFD Vietnamese combining clusters atomically", () => {
  const host = document.createElement("div");
  document.body.append(host);

  const family = "👨‍👩‍👧‍👦";
  const flag = "🇻🇳";
  const vietNfd = "e\u0302\u0301"; // ế in NFD (base + circumflex + acute)
  const initial = `A${family}${flag}${vietNfd}`;

  const editor = createEditor({
    plugins: [unicodePlugin()],
    content: `<p>${initial}</p>`,
  });
  const mounted = editor.mount(host);

  try {
    const block = editor.getState().doc.content[0];
    assert.ok(block?.id);
    const root = host;

    // Place caret at end of block
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: block.id, offset: initial.length },
          focus: { blockId: block.id, offset: initial.length },
        })
        .build(),
    );

    const firstText = (): string => {
      const first = editor.getState().doc.content[0];
      assert.ok(first !== undefined);
      return getBlockText(first);
    };

    // 1st Backspace deletes entire NFD Vietnamese cluster (e + U+0302 + U+0301)
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(firstText(), `A${family}${flag}`);

    // 2nd Backspace deletes entire regional flag emoji (2 regional indicators)
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(firstText(), `A${family}`);

    // 3rd Backspace deletes entire ZWJ family emoji cluster in 1 step
    root.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "deleteContentBackward",
        bubbles: true,
        cancelable: true,
      }),
    );
    assert.equal(firstText(), "A");
  } finally {
    mounted.destroy();
    editor.destroy();
    host.remove();
  }
});
