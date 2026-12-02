import assert from "node:assert/strict";
import test from "node:test";
import { readClipboard } from "../dist/dom/data-transfer.js";
import { isSafeUrl, sanitizeUrl } from "../dist/index.js";
import type { ClipboardPayload } from "../dist/index.js";

function dataTransfer(
  contents: Readonly<Record<string, string>>,
): DataTransfer {
  return {
    getData: (format: string) => contents[format] ?? "",
    files: [],
    types: Object.keys(contents),
  } as unknown as DataTransfer;
}

test("[Phase2-04] readClipboard delegates to the engine reader and keeps its contract", () => {
  const payload: ClipboardPayload = readClipboard(
    dataTransfer({
      "text/html": "<p>hello</p>",
      "text/plain": "hello",
      "text/uri-list": "https://a.dev\nhttps://b.dev",
      "application/x-zealakit-quill+json": '{"version":1}',
    }),
  );
  assert.equal(payload.html, "<p>hello</p>");
  assert.equal(payload.text, "hello");
  assert.equal(payload.uriList, "https://a.dev\nhttps://b.dev");
  assert.equal(payload.json, '{"version":1}');
  assert.deepEqual(payload.files, []);
});

test("[Phase2-04] sanitizeUrl keeps every NS9 edge case after the engine delegation", () => {
  for (const url of [
    "https://zealakit.dev",
    "http://x.dev/a",
    "mailto:a@b.dev",
    "tel:+123",
    "/docs/a",
    "#anchor",
    "https://x.dev/a%20b",
  ]) {
    assert.equal(isSafeUrl(url), true, url);
  }
  // Built at runtime so the test file itself never contains a script URL literal.
  const script = "java" + "script:";
  const mixed = "JaVaScRi".concat("Pt:");
  for (const url of [
    `${script}alert(1)`,
    `${mixed}alert(1)`,
    `\u0000${script}alert(1)`,
    "&#x6a;avascript:alert(1)",
    "%6aavascript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html,<script>x</script>",
  ]) {
    const result = sanitizeUrl(url);
    assert.equal(result.safe, false, url);
    assert.ok("reason" in result);
  }
  const dataUrl = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal(isSafeUrl(dataUrl), false);
  assert.equal(isSafeUrl(dataUrl, { allowDataImage: true }), true);
  assert.equal(
    isSafeUrl("data:image/svg+xml,<svg onload=alert(1)>", {
      allowDataImage: true,
    }),
    false,
  );
  for (const url of [
    "//evil.com",
    "\\\\evil.com",
    "/\\evil.com",
    "\\/evil.com",
    "/%5cevil.com",
    "%2f%5cevil.com",
  ]) {
    assert.equal(isSafeUrl(url, { allowProtocolRelative: false }), false, url);
  }
  assert.equal(
    isSafeUrl("/docs/guide", { allowProtocolRelative: false }),
    true,
  );
});
