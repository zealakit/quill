import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { image, imageUpload } from "../dist/index.js";

const JS = "java" + "script";

test("[SEC-IMG] rejects unsafe src URLs and SVG data URIs on image.insert and HTML upcast", () => {
  const editor = createEditor({
    plugins: [paragraph(), image({ allowDataImage: true })],
    content: "<p>Text</p>",
  });
  try {
    for (const badSrc of [
      `${JS}:alert(1)`,
      "vbscript:msgbox(1)",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
      "data:text/html,<script>alert(1)</script>",
      "%256aavascript:alert(1)",
    ]) {
      assert.equal(
        editor.commands.run("image.insert", { src: badSrc, alt: "bad" }),
        false,
        `must reject ${badSrc}`,
      );
    }

    editor.setContent(
      `<p>Before</p><img src="data:image/svg+xml,<svg onload=alert(1)>" alt="svg" onerror="alert(1)"><p>After</p>`,
    );
    const html = editor.getHTML();
    assert.doesNotMatch(html, /svg|onerror|alert/i);
  } finally {
    editor.destroy();
  }
});

test("[SEC-IMG] imageUpload rejects SVG MIME types and oversized files cleanly", () => {
  let uploadCalls = 0;
  const editor = createEditor({
    plugins: [
      paragraph(),
      image({ allowDataImage: true }),
      imageUpload({
        maxBytes: 10,
        adapter: {
          upload: async () => {
            uploadCalls += 1;
            return { src: "https://cdn.example.com/ok.png" };
          },
        },
      }),
    ],
    content: "<p>Upload test</p>",
  });
  try {
    const svgFile = new File(["<svg onload=alert(1)>"], "evil.svg", {
      type: "image/svg+xml",
    });
    assert.equal(editor.commands.run("image.uploadFiles", [svgFile]), false);

    const oversizedFile = new File(["0123456789abcdef"], "huge.png", {
      type: "image/png",
    });
    assert.equal(
      editor.commands.run("image.uploadFiles", [oversizedFile]),
      false,
    );
    assert.equal(uploadCalls, 0);
  } finally {
    editor.destroy();
  }
});
