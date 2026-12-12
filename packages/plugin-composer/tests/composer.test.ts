import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  pointToPos,
} from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { composer, type ComposerSubmitPayload } from "../dist/index.js";

describe("@zealakit/quill-plugin-composer", () => {
  test("submits non-empty content, clears on submit, and blocks empty/whitespace", () => {
    const submitted: ComposerSubmitPayload[] = [];
    const blocked: string[] = [];
    const editor = createEditor({
      plugins: [
        paragraph(),
        composer({
          onSubmit: (p) => {
            submitted.push(p);
          },
          onBlocked: (r) => blocked.push(r),
        }),
      ],
    });

    // Empty submit is blocked
    assert.equal(editor.commands.run("composer.submit"), false);
    assert.deepEqual(blocked, ["empty"]);

    // Insert text and submit
    const pos = pointToPos(
      editor.getState().doc,
      { blockId: editor.getState().doc.content[0]!.id!, offset: 0 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(pos, pos, [createTextNode("Hello AI")])
        .build(),
    );
    assert.equal(editor.commands.run("composer.submit"), true);
    assert.equal(submitted.length, 1);
    assert.equal(submitted[0]?.text, "Hello AI");
    assert.equal(editor.getState().doc.content[0]?.content.length, 0);

    editor.destroy();
  });

  test("enforces maxLength code-point cap and attachment guards", () => {
    const blocked: string[] = [];
    const editor = createEditor({
      plugins: [
        paragraph(),
        composer({
          maxLength: 5,
          maxAttachments: 1,
          maxAttachmentBytes: 100,
          onSubmit: () => {},
          onBlocked: (r) => blocked.push(r),
        }),
      ],
    });

    const pos = pointToPos(
      editor.getState().doc,
      { blockId: editor.getState().doc.content[0]!.id!, offset: 0 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(pos, pos, [createTextNode("123456")])
        .build(),
    );
    assert.equal(blocked.includes("max-length"), true);

    assert.equal(
      editor.commands.run("composer.addAttachment", {
        name: "too-big.bin",
        mimeType: "application/octet-stream",
        size: 500,
      }),
      false,
    );
    assert.equal(blocked.includes("attachment-size"), true);

    assert.equal(
      editor.commands.run("composer.addAttachment", {
        name: "ok.txt",
        mimeType: "text/plain",
        size: 50,
      }),
      true,
    );
    assert.equal(
      editor.commands.run("composer.addAttachment", {
        name: "second.txt",
        mimeType: "text/plain",
        size: 10,
      }),
      false,
    );
    assert.equal(blocked.includes("max-attachments"), true);

    editor.destroy();
  });
});
