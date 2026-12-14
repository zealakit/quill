import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
} from "@zealakit/quill";
import {
  composer,
  type ComposerPluginStorage,
} from "@zealakit/quill-plugin-composer";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
}));

const bold = definePlugin(() => ({
  name: "bold",
  schema: { marks: { bold: {} } },
}));

test("P0.3: composer populates getPluginStorage, serializes HTML via downcastDoc, sanitizes attachments, and guards async clearDraft", async () => {
  let submittedHtml = "";
  let resolveSubmit!: () => void;
  const submitPromise = new Promise<void>((r) => {
    resolveSubmit = r;
  });

  const editor = createEditor({
    plugins: [
      paragraph(),
      bold(),
      composer({
        maxAttachments: 1,
        onSubmit(payload) {
          submittedHtml = payload.html;
          return submitPromise;
        },
      }),
    ],
  });

  const storage = editor.getPluginStorage("composer") as ComposerPluginStorage;
  assert.equal(typeof storage.getStatus, "function");
  assert.equal(typeof storage.addAttachment, "function");

  // Attachment URL sanitization & same-ID replacement at maxAttachments
  const jsUrl = `${"javascript"}:alert(1)`;
  const a1 = storage.addAttachment({
    id: "att-1",
    name: "a.png",
    mimeType: "image/png",
    size: 10,
    url: jsUrl,
  });
  assert.ok(a1 !== null);
  assert.equal(a1.url, undefined);

  const a1Replaced = storage.addAttachment({
    id: "att-1",
    name: "a.png",
    mimeType: "image/png",
    size: 12,
    url: "https://example.com/a.png",
  });
  assert.ok(a1Replaced !== null);
  assert.equal(a1Replaced.url, "https://example.com/a.png");

  // Insert bold text and submit
  editor.dispatch(
    createTransaction()
      .replace(1, 1, [createTextNode("hello", [{ type: "bold", attrs: {} }])])
      .build(),
  );
  assert.equal(editor.commands.run("composer.submit"), true);
  assert.ok(submittedHtml.includes("<p>"));

  // User types while async submit is in-flight
  editor.dispatch(
    createTransaction()
      .replace(6, 6, [createTextNode(" world")])
      .build(),
  );
  resolveSubmit();
  await new Promise((r) => setTimeout(r, 10));

  // Draft must NOT be cleared because docVersion advanced after submit
  assert.ok(
    storage.getStatus(editor.getState()).textLength > 5,
    "Async clearDraft must not wipe newly typed text",
  );

  editor.destroy();
  assert.equal(storage.getStatus(editor.getState()).attachments.length, 0);
});

test("P0.3: maxLength accurately accounts for empty blocks before text blocks", () => {
  const blocked: string[] = [];
  const editor = createEditor({
    plugins: [
      paragraph(),
      composer({
        maxLength: 6,
        onSubmit() {},
        onBlocked: (reason) => blocked.push(reason),
      }),
    ],
  });
  // Empty first paragraph (nodeSize 1) + second paragraph "abcd" (pos 1..7)
  // extractPlainText joins doc children with "\n", so "\nabcd" has length 5.
  editor.dispatch(
    createTransaction()
      .replaceDoc({
        id: "d1",
        type: "doc",
        attrs: {},
        content: [
          { id: "p1", type: "paragraph", attrs: {}, content: [] },
          {
            id: "p2",
            type: "paragraph",
            attrs: {},
            content: [createTextNode("abcd")],
          },
        ],
      })
      .build(),
  );
  // Replace "bc" (pos 4..6) with "XYZ" -> "\naXYZd" (length 6, allowed)
  editor.dispatch(
    createTransaction()
      .replace(4, 6, [createTextNode("XYZ")])
      .build(),
  );
  assert.equal(blocked.length, 0);
  assert.equal(editor.getState().doc.content[1]?.content[0]?.text, "aXYZd");
  // Replacing 1 char with 2 chars ("\nWWXYZd" -> 7) must be blocked
  editor.dispatch(
    createTransaction()
      .replace(3, 4, [createTextNode("WW")])
      .build(),
  );
  assert.deepEqual(blocked, ["max-length"]);
  assert.equal(editor.getState().doc.content[1]?.content[0]?.text, "aXYZd");
  editor.destroy();
});
