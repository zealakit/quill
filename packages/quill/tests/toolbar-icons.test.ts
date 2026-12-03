import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import {
  createToolbarIconElement,
  DEFAULT_TOOLBAR_ICONS,
  getToolbarIconPaths,
  renderToolbarIconSvg,
  TOOLBAR_ICON_SVG_ATTRS,
} from "../dist/index.js";

const EXPECTED_ICON_KEYS = [
  "paragraph",
  "heading-1",
  "heading-2",
  "heading-3",
  "heading-4",
  "heading-5",
  "heading-6",
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "text-color",
  "highlight",
  "remove-format",
  "link",
  "unlink",
  "blockquote",
  "code-block",
  "horizontal-rule",
  "align-left",
  "align-center",
  "align-right",
  "align-justify",
  "indent",
  "outdent",
  "bullet-list",
  "ordered-list",
  "table",
  "datagrid",
  "image",
  "video",
  "audio",
  "pdf",
  "pdf-export",
  "undo",
  "redo",
  "html-source",
  "resource-store",
] as const;

test("DEFAULT_TOOLBAR_ICONS includes every canonical plugin and utility icon", () => {
  for (const key of EXPECTED_ICON_KEYS) {
    const paths = getToolbarIconPaths(key);
    assert.ok(
      paths !== null && paths.length > 0,
      `Expected DEFAULT_TOOLBAR_ICONS["${key}"] to define SVG path data`,
    );
    assert.equal(paths, DEFAULT_TOOLBAR_ICONS[key]);
  }
  assert.equal(getToolbarIconPaths("non-existent-icon"), null);
  assert.equal(getToolbarIconPaths(undefined), null);
});

test("renderToolbarIconSvg outputs crisp Lucide-style SVG markup and escapes attr values", () => {
  const svg = renderToolbarIconSvg("bold");
  assert.ok(svg !== null);
  assert.ok(svg.includes(`viewBox="${TOOLBAR_ICON_SVG_ATTRS.viewBox}"`));
  assert.ok(svg.includes(`stroke="${TOOLBAR_ICON_SVG_ATTRS.stroke}"`));
  assert.ok(
    svg.includes(`stroke-width="${TOOLBAR_ICON_SVG_ATTRS.strokeWidth}"`),
  );
  assert.ok(svg.includes('data-quill-toolbar-icon="bold"'));
  assert.ok(svg.includes('aria-hidden="true"'));
  assert.ok(svg.includes("<path d="));

  const sized = renderToolbarIconSvg("italic", {
    size: 18,
    className: 'custom"icon',
  });
  assert.ok(sized !== null);
  assert.ok(sized.includes('width="18" height="18"'));
  assert.ok(sized.includes("custom&quot;icon"));
  assert.equal(renderToolbarIconSvg("unknown"), null);
});

test("createToolbarIconElement creates an SVGSVGElement with <path> children", () => {
  const win = new Window({ url: "http://localhost/" });
  const svg = createToolbarIconElement(
    win.document as unknown as Document,
    "heading-2",
  );
  assert.ok(svg !== null);
  assert.equal(svg.tagName.toLowerCase(), "svg");
  assert.equal(svg.getAttribute("viewBox"), TOOLBAR_ICON_SVG_ATTRS.viewBox);
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.equal(svg.getAttribute("data-quill-toolbar-icon"), "heading-2");
  assert.equal(
    svg.querySelectorAll("path").length,
    DEFAULT_TOOLBAR_ICONS["heading-2"]?.length,
  );
  assert.equal(
    createToolbarIconElement(win.document as unknown as Document, "missing"),
    null,
  );
});
