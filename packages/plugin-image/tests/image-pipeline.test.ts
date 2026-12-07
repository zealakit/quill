import assert from "node:assert/strict";
import test from "node:test";
import { wrapUploadAdapter } from "../dist/image-pipeline.js";

test("[Plan06] wrapUploadAdapter transforms image bytes, strips metadata, and validates result URL", async () => {
  let uploadedFile: File | null = null;
  let capturedThumbhash = "";
  const wrapped = wrapUploadAdapter(
    {
      async upload(file) {
        uploadedFile = file;
        return { src: "https://cdn.dev/out.webp" };
      },
    },
    {
      targetFormat: "webp",
      stripMetadata: true,
      onPlaceholder: ({ thumbhash }) => {
        capturedThumbhash = thumbhash;
      },
      runtime: {
        probeImage: async () => ({ width: 800, height: 600, format: "jpeg" }),
        stripImageMetadata: async (b) => ({ data: b }),
        transformImage: async (b) => ({
          data: b,
          width: 800,
          height: 600,
          format: "webp",
        }),
        analyzeImage: async () => ({
          placeholder: { kind: "thumbhash", thumbhashBase64: "th_abc123" },
          width: 800,
          height: 600,
        }),
      },
    },
  );

  const file = new File([new Uint8Array([1, 2, 3, 4])], "photo.jpg", {
    type: "image/jpeg",
  });
  const res = await wrapped.upload(file, {
    signal: new AbortController().signal,
    onProgress: () => {},
  });
  assert.equal(res.src, "https://cdn.dev/out.webp");
  assert.equal(capturedThumbhash, "th_abc123");
  assert.ok(uploadedFile !== null);
  assert.equal((uploadedFile as File).type, "image/webp");
});
