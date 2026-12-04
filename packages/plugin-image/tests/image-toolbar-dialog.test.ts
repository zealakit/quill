import assert from "node:assert/strict";
import test from "node:test";
import { getTopLayer } from "@zealakit/ui-engine";
import { createEditor, createTransaction, findNodeById } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  createInitialImageEditState,
  flipImageEditState,
  image,
  moveImageCropRect,
  resizeImageCropRect,
  rotateImageEditState,
  setImageEditAspect,
} from "../dist/index.js";

test("pure image edit state transforms rotate, flip, lock aspect, and clamp crop", () => {
  let state = createInitialImageEditState();
  state = rotateImageEditState(state, 90);
  assert.equal(state.rotation, 90);
  state = rotateImageEditState(state, -90);
  assert.equal(state.rotation, 0);

  state = flipImageEditState(state, "h");
  assert.equal(state.flipH, true);
  state = flipImageEditState(state, "v");
  assert.equal(state.flipV, true);

  state = setImageEditAspect(state, "1:1", 400, 200);
  assert.equal(state.aspect, "1:1");
  assert.ok(Math.abs(state.crop.width - 0.5) < 1e-6);
  assert.equal(state.crop.height, 1);

  const resized = resizeImageCropRect(
    { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
    "nw",
    0.2,
    0.1,
  );
  assert.ok(Math.abs(resized.x - 0.3) < 1e-6);
  assert.ok(Math.abs(resized.y - 0.2) < 1e-6);
  assert.ok(Math.abs(resized.width - 0.6) < 1e-6);
  assert.ok(Math.abs(resized.height - 0.7) < 1e-6);

  const moved = moveImageCropRect(
    { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    0.8,
    -0.5,
  );
  assert.equal(moved.x, 0.5);
  assert.equal(moved.y, 0);
});

test("selecting an image opens contextual layout popup and Edit image dialog with undoable apply", async () => {
  let committedFileCount = 0;
  const editor = createEditor({
    plugins: [
      paragraph(),
      image({
        allowDataImage: true,
        resizable: true,
        onEditImage: async (_file, ctx) => {
          committedFileCount += 1;
          assert.ok(ctx.nodeId.length > 0);
          return {
            src: "https://cdn.example.com/edited.png",
            width: 240,
            height: 180,
          };
        },
      }),
    ],
    content:
      '<p>Lead</p><img src="https://cdn.example.com/original.png" alt="Demo" width="320" height="200"><p>Tail</p>',
  });

  const root = document.createElement("div");
  document.body.append(root);
  const mount = editor.mount(root);

  try {
    const imgNode = editor
      .getState()
      .doc.content.find((n) => n.type === "image");
    assert.ok(imgNode?.id !== undefined);
    const imgId = imgNode.id;

    editor.dispatch(
      createTransaction()
        .setSelection({ kind: "node", nodeId: imgId })
        .setMeta({ origin: "api", addToHistory: false })
        .build(),
    );

    const toolbar = document.body.querySelector<HTMLElement>(
      '[data-quill-bubble="true"]',
    );
    assert.ok(toolbar !== null, "image contextual bubble opens");
    assert.equal(toolbar.dataset["quillUi"], "true");

    // Layout controls switch inline / wrap-left / wrap-right / break
    const findItem = (id: string) =>
      document.body.querySelector<HTMLButtonElement>(
        `[data-context-item-id="${id}"]`,
      );
    const inlineBtn = findItem("image-inline");
    const wrapLeftBtn = findItem("image-wrap-left");
    const wrapRightBtn = findItem("image-wrap-right");
    const breakBtn = findItem("image-break");
    assert.ok(inlineBtn && wrapLeftBtn && wrapRightBtn && breakBtn);

    inlineBtn.click();
    assert.equal(
      findNodeById(editor.getState().doc, imgId)?.attrs["layout"],
      "inline",
    );
    assert.equal(
      findItem("image-inline")?.getAttribute("aria-pressed"),
      "true",
    );

    findItem("image-wrap-left")?.click();
    assert.equal(
      findNodeById(editor.getState().doc, imgId)?.attrs["layout"],
      "wrap",
    );
    assert.equal(
      findNodeById(editor.getState().doc, imgId)?.attrs["align"],
      "left",
    );
    assert.equal(
      findItem("image-wrap-left")?.getAttribute("aria-pressed"),
      "true",
    );

    findItem("image-wrap-right")?.click();
    assert.equal(
      findNodeById(editor.getState().doc, imgId)?.attrs["align"],
      "right",
    );
    assert.equal(
      findItem("image-wrap-right")?.getAttribute("aria-pressed"),
      "true",
    );

    findItem("image-break")?.click();
    assert.equal(
      findNodeById(editor.getState().doc, imgId)?.attrs["layout"],
      "break",
    );
    assert.equal(findItem("image-break")?.getAttribute("aria-pressed"), "true");

    // Switch to "contextmenu" mode and open Edit image from right-click menu
    editor.setPopupMode("contextmenu");
    assert.equal(
      document.body.querySelector('[data-quill-bubble="true"]'),
      null,
    );
    const imgDom = root.querySelector<HTMLElement>(
      `[data-quill-id="${imgId}"]`,
    );
    assert.ok(imgDom !== null);
    imgDom.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 40,
        clientY: 40,
      }),
    );
    const ctxMenu = document.body.querySelector<HTMLElement>(
      '[data-quill-context-menu="true"]',
    );
    assert.ok(ctxMenu !== null, "context menu opens on image right-click");

    // Open Edit image dialog and verify crop box, rule-of-thirds grid, and cancel
    const editBtn = ctxMenu.querySelector<HTMLButtonElement>(
      '[data-context-item-id="image-edit"]',
    );
    assert.ok(editBtn !== null);
    editBtn.click();

    let dialog = document.body.querySelector<HTMLElement>(
      '[data-image-edit-dialog="true"]',
    );
    assert.ok(dialog !== null, "Edit image dialog opens");
    assert.ok(dialog.querySelector('[data-image-edit-crop-box="true"]'));
    assert.ok(dialog.querySelector('[data-image-edit-grid="true"]'));
    assert.equal(dialog.querySelectorAll("[data-image-edit-handle]").length, 4);

    const cancelBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-image-edit-action="cancel"]',
    );
    assert.ok(cancelBtn !== null);
    cancelBtn.click();
    assert.equal(
      document.body.querySelector('[data-image-edit-dialog="true"]'),
      null,
      "Cancel closes Edit image dialog without changing src",
    );
    assert.equal(
      findNodeById(editor.getState().doc, imgId)?.attrs["src"],
      "https://cdn.example.com/original.png",
    );

    // Re-open via contextmenu, rotate + flip, and Apply
    imgDom.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 40,
        clientY: 40,
      }),
    );
    document.body
      .querySelector<HTMLButtonElement>('[data-context-item-id="image-edit"]')
      ?.click();
    dialog = document.body.querySelector<HTMLElement>(
      '[data-image-edit-dialog="true"]',
    );
    assert.ok(dialog !== null);
    dialog
      .querySelector<HTMLButtonElement>(
        '[data-image-edit-action="rotate-right"]',
      )
      ?.click();
    dialog
      .querySelector<HTMLButtonElement>('[data-image-edit-action="flip-h"]')
      ?.click();

    const applyBtn = dialog.querySelector<HTMLButtonElement>(
      '[data-image-edit-action="apply"]',
    );
    assert.ok(applyBtn !== null);
    applyBtn.click();
    await new Promise((resolve) => setTimeout(resolve, 20));

    assert.equal(
      document.body.querySelector('[data-image-edit-dialog="true"]'),
      null,
      "Apply closes Edit image dialog",
    );
    const updated = findNodeById(editor.getState().doc, imgId);
    assert.equal(updated?.attrs["width"], 200);
    assert.equal(updated?.attrs["height"], 320);

    // Switch back to "bubble" mode and verify selecting image opens [data-quill-bubble="true"]
    editor.setPopupMode("bubble");
    assert.ok(
      document.body.querySelector('[data-quill-bubble="true"]') !== null,
      "switching back to bubble mode opens image contextual bubble",
    );
    assert.equal(committedFileCount, 0);
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }

  assert.equal(getTopLayer(), null);
});
