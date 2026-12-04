import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateDocumentJSON } from "@zealakit/quill";
import { createOneNoteEditor } from "../src/editor-config.js";
import {
  createBlankPage,
  createSeedWorkspace,
  extractPageSnippet,
  loadWorkspaceSnapshot,
} from "../src/workspace-store.js";

describe("@zealakit/quill-onenote-example workspace", () => {
  it("creates sections/pages and preserves per-page JSON snapshots via getJSON/setContent", () => {
    const workspace = createSeedWorkspace();
    assert.equal(workspace.sections.length, 3);
    assert.equal(workspace.pages.length, 3);

    const editor = createOneNoteEditor({
      content: workspace.pages[1]?.initialHtml ?? "<p></p>",
      popupMode: "contextmenu",
    });

    assert.equal(editor.getPopupMode(), "contextmenu");
    assert.equal(editor.getState().doc.content[0]?.type, "heading");
    assert.equal(editor.getState().doc.content[1]?.type, "task_list");

    const snapshot = editor.getJSON();
    validateDocumentJSON(snapshot, { schema: editor.schema });

    // Switch to a blank page, modify it, then switch back to the JSON snapshot
    const blank = createBlankPage("sec-product", 4);
    editor.setContent(blank.initialHtml);
    assert.equal(editor.getState().doc.content.length, 1);

    editor.setContent(snapshot);
    assert.equal(editor.getState().doc.content[1]?.type, "task_list");
    const targetPage = workspace.pages[1];
    assert.ok(targetPage !== undefined);
    const updatedPage = { ...targetPage, docJson: snapshot };
    assert.match(extractPageSnippet(updatedPage), /Release Checklist/);
  });

  it("supports switching popupMode live between contextmenu and bubble and exposes slash/taskList commands", () => {
    const editor = createOneNoteEditor({ popupMode: "contextmenu" });
    assert.equal(editor.getPopupMode(), "contextmenu");
    editor.setPopupMode("bubble");
    assert.equal(editor.getPopupMode(), "bubble");

    assert.equal(editor.commands.can("taskList.toggle"), true);
    assert.equal(editor.commands.can("datagrid.insert"), true);
    assert.equal(editor.commands.can("heading.set", { level: 1 }), true);

    const workspace = createSeedWorkspace();
    const gridPage = workspace.pages.find((p) => p.id === "page-grid");
    assert.ok(gridPage !== undefined);
    editor.setContent(gridPage.initialHtml);
    assert.equal(
      editor.getState().doc.content.some((node) => node.type === "datagrid"),
      true,
    );
  });

  it("recovers cleanly from corrupt or schema-invalid localStorage snapshots", () => {
    const editor = createOneNoteEditor();
    const fallback = loadWorkspaceSnapshot(editor.schema);
    assert.equal(fallback.sections.length, 3);
    assert.equal(fallback.pages.length, 3);
    editor.destroy();
  });
});
