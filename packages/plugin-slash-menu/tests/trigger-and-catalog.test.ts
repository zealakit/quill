import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEditor, createTransaction } from "@zealakit/quill";
import type { CommandSpec } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  DEFAULT_SLASH_COMMANDS,
  detectSlashTrigger,
  filterSlashCommands,
  slashMenu,
} from "../dist/index.js";

describe("@zealakit/quill-plugin-slash-menu trigger and catalog", () => {
  it("detects / at block start and after whitespace with filter query", () => {
    const editor = createEditor({
      plugins: [paragraph(), slashMenu()],
      content: "<p>/ta</p>",
    });
    const block = editor.getState().doc.content[0];
    assert.ok(block?.id);
    editor.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: block.id, offset: 3 },
          focus: { blockId: block.id, offset: 3 },
        })
        .build(),
    );

    const match = detectSlashTrigger(editor.getState());
    assert.deepEqual(match, {
      blockId: block.id,
      startOffset: 0,
      endOffset: 3,
      query: "ta",
    });

    const editor2 = createEditor({
      plugins: [paragraph(), slashMenu()],
      content: "<p>hello /im</p>",
    });
    const block2 = editor2.getState().doc.content[0];
    assert.ok(block2?.id);
    editor2.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: block2.id, offset: 9 },
          focus: { blockId: block2.id, offset: 9 },
        })
        .build(),
    );
    const match2 = detectSlashTrigger(editor2.getState());
    assert.deepEqual(match2, {
      blockId: block2.id,
      startOffset: 6,
      endOffset: 9,
      query: "im",
    });

    // Mid-word slash like https:// should NOT trigger
    const editor3 = createEditor({
      plugins: [paragraph(), slashMenu()],
      content: "<p>https://example</p>",
    });
    const block3 = editor3.getState().doc.content[0];
    assert.ok(block3?.id);
    editor3.dispatch(
      createTransaction()
        .setSelection({
          kind: "text",
          anchor: { blockId: block3.id, offset: 16 },
          focus: { blockId: block3.id, offset: 16 },
        })
        .build(),
    );
    assert.equal(detectSlashTrigger(editor3.getState()), null);
  });

  it("filters commands strictly by registered editor commands and query", () => {
    const noopSpec: CommandSpec = { run: () => true };
    const registered = new Map<string, CommandSpec>([
      ["taskList.toggle", noopSpec],
      ["paragraph.set", noopSpec],
    ]);

    const allRegistered = filterSlashCommands(
      DEFAULT_SLASH_COMMANDS,
      registered,
      "",
    );
    assert.deepEqual(
      allRegistered.map((item) => item.id),
      ["task-list", "paragraph"],
    );

    const byKeyword = filterSlashCommands(
      DEFAULT_SLASH_COMMANDS,
      registered,
      "check",
    );
    assert.deepEqual(
      byKeyword.map((item) => item.id),
      ["task-list"],
    );
  });
});
