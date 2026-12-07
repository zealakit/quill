import assert from "node:assert/strict";
import test from "node:test";
import { resizeImageCropRect } from "../dist/edit-image-dialog.js";
import { wrapUploadAdapter } from "../dist/image-pipeline.js";

test("[TEST-QL-04] resizeImageCropRect preserves locked aspect ratio on corner drag", () => {
  const initial = { x: 0.1, y: 0.1, width: 0.4, height: 0.4 };
  const resized = resizeImageCropRect(initial, "se", 0.2, 0.05, 1);
  assert.ok(Math.abs(resized.width - resized.height) < 1e-6);
  assert.ok(resized.width > 0.4);
});

test("[TEST-QL-04] wrapUploadAdapter works with real @zealakit/media-image return and option shapes", async () => {
  let receivedResize: unknown = null;
  let capturedThumbhash = "";
  const wrapped = wrapUploadAdapter(
    {
      async upload(file) {
        return { src: `https://cdn.example.com/${file.name}` };
      },
    },
    {
      maxWidth: 400,
      targetFormat: "webp",
      onPlaceholder: ({ thumbhash }) => {
        capturedThumbhash = thumbhash;
      },
      runtime: {
        probeImage: async () => ({ width: 800, height: 600, format: "png" }),
        stripImageMetadata: async (bytes) => ({ data: bytes }),
        transformImage: async (bytes, opts) => {
          receivedResize = opts?.resize;
          return { data: bytes, width: 400, height: 300, format: "webp" };
        },
        analyzeImage: async () => ({
          placeholder: { kind: "thumbhash", thumbhashBase64: "th_real_base64" },
          width: 400,
          height: 300,
        }),
      },
    },
  );

  const file = new File([new Uint8Array([1, 2, 3])], "pic.png", {
    type: "image/png",
  });
  const res = await wrapped.upload(file, {
    signal: new AbortController().signal,
    onProgress: () => {},
  });
  assert.deepEqual(receivedResize, { width: 400 });
  assert.equal(capturedThumbhash, "th_real_base64");
  assert.equal(res.width, 400);
  assert.equal(res.height, 300);
});
