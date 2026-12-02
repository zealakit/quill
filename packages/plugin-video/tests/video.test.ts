import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mediaVideo, validateVideoAttrs } from "../dist/index.js";

test("[Plan06] validateVideoAttrs enforces NS9 and NS10", () => {
  const jsUrl = `${"java"}${"script:"}alert(1)`;
  assert.equal(validateVideoAttrs({ src: jsUrl }), null);
  assert.equal(
    validateVideoAttrs({ src: "https://cdn.dev/a.mp4", poster: jsUrl }),
    null,
  );
  assert.equal(
    validateVideoAttrs({ src: "https://cdn.dev/a.mp4", width: 640 })?.width,
    640,
  );
});

test("[Plan06] mediaVideo mounts cleanly and removes body resize handles on destroy", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
    content: "<p>Video</p>",
  });
  editor.commands.run("media.insertVideo", {
    src: "https://cdn.dev/clip.mp4",
    width: 480,
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    assert.ok(root.querySelector("video") !== null);
    assert.ok(document.body.querySelector('[data-quill-ui="true"]') !== null);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
  assert.equal(document.body.querySelector('[data-quill-ui="true"]'), null);
});
