import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { mediaAudio, validateAudioAttrs } from "../dist/index.js";

test("[Plan06] validateAudioAttrs enforces NS9 and NS10", () => {
  const jsUrl = `${"java"}${"script:"}alert(1)`;
  assert.equal(validateAudioAttrs({ src: jsUrl }), null);
  assert.equal(
    validateAudioAttrs({
      src: "https://cdn.dev/a.mp3",
      peaks: Array.from({ length: 257 }, () => 0.5),
    }),
    null,
  );
  assert.equal(
    validateAudioAttrs({
      src: "https://cdn.dev/a.mp3",
      peaks: [0.1, 0.9],
    })?.peaks?.length,
    2,
  );
});

test("[Plan06] mediaAudio mounts cleanly and cleans up on destroy", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
    content: "<p>Audio</p>",
  });
  editor.commands.run("media.insertAudio", {
    src: "https://cdn.dev/audio.mp3",
    peaks: [0.2, 0.8, 0.4],
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    assert.ok(root.querySelector("audio") !== null);
    assert.ok(root.querySelector("canvas[data-media-waveform]") !== null);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});
