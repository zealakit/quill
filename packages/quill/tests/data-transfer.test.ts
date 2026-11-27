import assert from "node:assert/strict";
import test from "node:test";
import { readClipboard, writeClipboard } from "../dist/dom/data-transfer.js";

/**
 * A minimal `DataTransfer` surface. The private helper is deliberately DOM-free,
 * so a Map-backed stand-in exercises it without a browser.
 */
class FakeDataTransfer {
  readonly store = new Map<string, string>();
  files: File[] = [];

  getData(format: string): string {
    return this.store.get(format) ?? "";
  }

  setData(format: string, value: string): void {
    this.store.set(format, value);
  }
}

const asDataTransfer = (value: FakeDataTransfer): DataTransfer =>
  value as unknown as DataTransfer;

test("readClipboard reads every raw format without sanitizing", () => {
  const data = new FakeDataTransfer();
  data.setData("text/html", '<p onclick="alert(1)">hi<script>x</script></p>');
  data.setData("text/plain", "hi");
  data.setData("text/uri-list", "https://example.com/a\r\n");
  data.setData("application/x-zealakit-quill+json", '{"version":1}');
  data.files = [{ name: "a.png" } as unknown as File];

  const payload = readClipboard(asDataTransfer(data));

  assert.equal(payload.text, "hi");
  // The engine reader parses the URI list, so the stored form is normalized.
  assert.equal(payload.uriList, "https://example.com/a");
  assert.equal(payload.json, '{"version":1}');
  // A.6: the reader is raw; the sanitizer is the only gate downstream.
  assert.equal(payload.html, '<p onclick="alert(1)">hi<script>x</script></p>');
  assert.equal(payload.files.length, 1);
});

test("readClipboard tolerates a null DataTransfer and missing formats", () => {
  const empty = readClipboard(null);
  assert.equal(empty.html, "");
  assert.equal(empty.text, "");
  assert.equal(empty.uriList, "");
  assert.equal(empty.json, "");
  assert.deepEqual(empty.files, []);
});

test("writeClipboard writes text/html, text/plain and the internal JSON", () => {
  const data = new FakeDataTransfer();
  writeClipboard(asDataTransfer(data), {
    html: "<p>hi</p>",
    text: "hi",
    uriList: "",
    json: '{"version":1,"schema":"s","doc":{}}',
    files: [],
  });

  assert.equal(data.getData("text/html"), "<p>hi</p>");
  assert.equal(data.getData("text/plain"), "hi");
  assert.equal(
    data.getData("application/x-zealakit-quill+json"),
    '{"version":1,"schema":"s","doc":{}}',
  );
});

test("writeClipboard skips the internal JSON when there is none", () => {
  const data = new FakeDataTransfer();
  writeClipboard(asDataTransfer(data), {
    html: "<p>hi</p>",
    text: "hi",
    uriList: "",
    json: "",
    files: [],
  });

  assert.equal(data.getData("text/html"), "<p>hi</p>");
  assert.equal(data.getData("application/x-zealakit-quill+json"), "");
});
