import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "../../plugin-paragraph/dist/index.js";
import { mediaVideo } from "../dist/video.js";

test("[TEST-QL-08] blob: URLs on video nodes are revoked on node delete and editor.destroy()", () => {
  const originalRevoke = URL.revokeObjectURL;
  const revoked: string[] = [];
  URL.revokeObjectURL = (url: string) => {
    revoked.push(url);
  };
  try {
    const editor = createEditor({
      plugins: [paragraph(), mediaVideo()],
      content: "<p></p>",
    });
    assert.equal(
      editor.commands.run("media.insertVideo", {
        src: "blob:http://localhost/vid-1",
      }),
      true,
    );
    assert.equal(
      editor.commands.run("media.insertVideo", {
        src: "blob:http://localhost/vid-2",
      }),
      true,
    );
    const vid1 = editor
      .getState()
      .doc.content.find(
        (n) =>
          n.type === "video" &&
          n.attrs["src"] === "blob:http://localhost/vid-1",
      );
    assert.ok(vid1?.id !== undefined);
    assert.equal(
      editor.commands.run("media.removeVideo", { nodeId: vid1.id }),
      true,
    );
    assert.deepEqual(revoked, ["blob:http://localhost/vid-1"]);

    editor.destroy();
    assert.deepEqual(revoked, [
      "blob:http://localhost/vid-1",
      "blob:http://localhost/vid-2",
    ]);
  } finally {
    URL.revokeObjectURL = originalRevoke;
  }
});
