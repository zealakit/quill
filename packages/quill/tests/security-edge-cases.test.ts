import assert from "node:assert/strict";
import test from "node:test";
import {
  assertSafeResourceStoreConfig,
  createPresignedResourceStore,
  createSchema,
  createSanitizePolicy,
  sanitizeHtmlTree,
  validateDocumentJSON,
} from "../dist/index.js";
import { isSafeUrl } from "../dist/sanitize/url.js";

const JS_URL = "java" + "script:alert(1)";

test("[TEST-QL-08] validateDocumentJSON strips unsafe link marks via markSpec.attrs.validate", () => {
  const schema = createSchema({
    nodes: {
      paragraph: { group: "block", content: "inline*", marks: "_" },
    },
    marks: {
      link: {
        attrs: {
          href: {
            validate: (v) => typeof v === "string" && isSafeUrl(v),
          },
        },
      },
    },
  });

  const validated = validateDocumentJSON(
    {
      version: 1,
      schema: schema.fingerprint,
      doc: {
        type: "doc",
        id: "doc",
        content: [
          {
            type: "paragraph",
            id: "p1",
            content: [
              {
                type: "text",
                text: "click",
                marks: [{ type: "link", attrs: { href: JS_URL } }],
              },
            ],
          },
        ],
      },
    },
    { schema },
  );
  const marks = validated.doc.content[0]?.content[0]?.marks ?? [];
  assert.equal(marks.length, 0);
});

test("[TEST-QL-08] img[srcset] sanitizes candidates and respects allowDataImage", () => {
  const policyNoData = createSanitizePolicy(
    [{ tags: ["img"], attrs: { img: ["src", "srcset"] } }],
    { allowDataImage: false },
  );
  const res1 = sanitizeHtmlTree(
    [
      {
        kind: "element",
        tag: "img",
        attrs: {
          src: "https://cdn.example.com/a.png",
          srcset:
            "data:image/svg+xml,<svg/> 1x, file:///etc/passwd 2x, data:image/png;base64,AAA 3x, https://cdn.example.com/b.png 4x",
        },
        children: [],
      },
    ],
    policyNoData,
  );
  const img1 = res1.nodes[0];
  assert.equal(img1?.kind, "element");
  if (img1?.kind === "element") {
    assert.equal(img1.attrs["srcset"], "https://cdn.example.com/b.png 4x");
  }

  const policyWithData = createSanitizePolicy(
    [{ tags: ["img"], attrs: { img: ["src", "srcset"] } }],
    { allowDataImage: true },
  );
  const res2 = sanitizeHtmlTree(
    [
      {
        kind: "element",
        tag: "img",
        attrs: {
          src: "https://cdn.example.com/a.png",
          srcset: "data:image/png;base64,AAA 1x, data:image/svg+xml,<svg/> 2x",
        },
        children: [],
      },
    ],
    policyWithData,
  );
  const img2 = res2.nodes[0];
  assert.equal(img2?.kind, "element");
  if (img2?.kind === "element") {
    assert.equal(img2.attrs["srcset"], "data:image/png;base64,AAA 1x");
  }
});

test("[TEST-QL-08] assertSafeResourceStoreConfig and createPresignedResourceStore reject secrets, headers, userinfo, and signed query params", () => {
  for (const type of ["aws", "azure", "vps", "custom"] as const) {
    assert.throws(() =>
      assertSafeResourceStoreConfig({
        type,
        headers: { Authorization: "Bearer secret" },
      }),
    );
    assert.throws(() =>
      assertSafeResourceStoreConfig({
        type,
        endpoint: "https://user:pass@storage.example.com/upload",
      }),
    );
    assert.throws(() =>
      assertSafeResourceStoreConfig({
        type,
        endpoint: "https://storage.example.com/upload?X-Amz-Signature=deadbeef",
      }),
    );
    assert.throws(() =>
      assertSafeResourceStoreConfig({
        type,
        endpoint: "https://storage.example.com/upload?sig=abc",
      }),
    );
    assert.throws(() =>
      createPresignedResourceStore({
        type,
        presignEndpoint: JS_URL,
      }),
    );
    assert.throws(() =>
      createPresignedResourceStore({
        type,
        uploadEndpoint: JS_URL,
      }),
    );
    assert.throws(() =>
      createPresignedResourceStore({
        type,
        pingEndpoint: JS_URL,
      }),
    );
    assert.throws(() =>
      assertSafeResourceStoreConfig({
        type,
        ...({ apiKey: "secret-key" } as Record<string, unknown>),
      }),
    );
  }
});
