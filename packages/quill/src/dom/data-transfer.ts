/**
 * Private `DataTransfer` reader/writer (`D35`, `A.6`).
 *
 * Never exported: the public surface reaches it only through a mounted view
 * handle, so no adapter or plugin re-exports a `dom/` symbol. Reads are raw, by
 * design — the sanitizer and `[NS10]` validator are the only gates before the
 * model (`NFR-S1`). No HTML sink lives here.
 */

import { readDataTransfer } from "@zealakit/ui-engine/clipboard";
import {
  CLIPBOARD_JSON_FORMAT,
  type ClipboardPayload,
} from "../plugins/types.js";

const HTML_FORMAT = "text/html";
const TEXT_FORMAT = "text/plain";

/**
 * Reads raw `text/html`, `text/plain`, `text/uri-list`, `Files` and the internal
 * JSON. The values are untouched, so the caller must sanitize before the model.
 */
export function readClipboard(data: DataTransfer | null): ClipboardPayload {
  // The engine reader owns the DataTransfer quirks (missing formats, throwing
  // getters, truncated payloads); Quill keeps its raw, unsanitized contract.
  const payload = readDataTransfer(data, {
    customTypes: [CLIPBOARD_JSON_FORMAT],
  });
  return {
    html: payload.html,
    text: payload.text,
    uriList: payload.uriList.join("\n"),
    json: payload.custom[CLIPBOARD_JSON_FORMAT] ?? "",
    files: payload.files,
  };
}

/**
 * Writes the three formats copy/cut own: Data HTML, plain text and the internal
 * JSON. A missing payload field is simply not written.
 */
export function writeClipboard(
  data: DataTransfer | null,
  payload: ClipboardPayload,
): void {
  if (data === null) {
    return;
  }
  try {
    if (payload.html !== "") {
      data.setData(HTML_FORMAT, payload.html);
    }
    data.setData(TEXT_FORMAT, payload.text);
    if (payload.json !== "") {
      data.setData(CLIPBOARD_JSON_FORMAT, payload.json);
    }
  } catch {
    // A browser may refuse a write outside a trusted clipboard event.
  }
}
