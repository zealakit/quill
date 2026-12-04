import assert from "node:assert/strict";
import test from "node:test";
import {
  collectBlockPositions,
  createEditor,
  createHistory,
  createNodeIdGenerator,
  createPluginRegistry,
  definePlugin,
  downcastDoc,
  getBlockText,
  parseHtmlNodes,
  upcastHtml,
} from "@zealakit/quill";
import type {
  ClipboardPayload,
  DocumentJSON,
  Editor,
  PluginViewContext,
  PluginViewHandle,
  QuillNode,
  QuillPlugin,
  Selection,
} from "@zealakit/quill";
import clipboard, {
  CLIPBOARD_JSON_FORMAT,
  decidePaste,
  DEFAULT_MAX_HTML_BYTES,
} from "../dist/index.js";

/** Assembled so the test file never carries a literal script URL. */
const SCRIPT_URL = ["java", "script:alert(3)"].join("");

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p", "br"] },
}));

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

class FakeRoot {
  readonly listeners = new Map<string, Set<(event: Event) => void>>();

  addEventListener(type: string, listener: EventListener): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener as (event: Event) => void);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener as (event: Event) => void);
  }

  fire(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event as Event);
    }
  }

  listenerCount(): number {
    let total = 0;
    for (const set of this.listeners.values()) {
      total += set.size;
    }
    return total;
  }
}

const readFake = (data: DataTransfer | null): ClipboardPayload => {
  const target = data as unknown as FakeDataTransfer | null;
  return {
    html: target?.getData("text/html") ?? "",
    text: target?.getData("text/plain") ?? "",
    uriList: target?.getData("text/uri-list") ?? "",
    json: target?.getData(CLIPBOARD_JSON_FORMAT) ?? "",
    files: target?.files ?? [],
  };
};

const writeFake = (
  data: DataTransfer | null,
  payload: ClipboardPayload,
): void => {
  const target = data as unknown as FakeDataTransfer | null;
  if (target === null) {
    return;
  }
  target.setData("text/html", payload.html);
  target.setData("text/plain", payload.text);
  if (payload.json !== "") {
    target.setData(CLIPBOARD_JSON_FORMAT, payload.json);
  }
};

type Harness = {
  readonly editor: Editor;
  readonly root: FakeRoot;
  readonly data: FakeDataTransfer;
  fire(type: "copy" | "cut" | "paste"): boolean;
  destroy(): void;
};

/**
 * Builds the plugin context by hand: the real `mount` paths attach DOM listeners,
 * so the harness supplies the same shape the view layer supplies in a browser.
 */
function harness(
  editor: Editor,
  plugin = clipboard(),
  extraPlugins: readonly QuillPlugin[] = [],
  onDispatch?: (
    tx: Parameters<Editor["dispatch"]>[0],
    before: ReturnType<Editor["getState"]>,
    after: ReturnType<Editor["getState"]>,
  ) => void,
): Harness {
  const registry = createPluginRegistry([paragraph(), ...extraPlugins, plugin]);
  const root = new FakeRoot();
  const data = new FakeDataTransfer();
  const view: PluginViewHandle = {
    root: root as unknown as HTMLElement,
    focus() {},
    getSelection: () => editor.getState().selection,
    setSelection(selection: Selection) {
      editor.dispatch({
        steps: [],
        selection,
        meta: { origin: "api", addToHistory: false },
      });
    },
    caretRect: () => null,
    getHTML: (doc) =>
      doc === undefined ? editor.getHTML() : downcastDoc(doc, registry),
    parseHTML: (html: string): QuillNode =>
      upcastHtml(parseHtmlNodes(html), registry, {
        nextId: createNodeIdGenerator("paste"),
      }),
    readClipboard: readFake,
    writeClipboard: writeFake,
  };
  const definition = plugin.definition;
  const context: PluginViewContext = {
    schema: editor.schema,
    storage: {},
    commands: registry.commands,
    onTransaction: () => () => {},
    dispatch: (transaction) => {
      const before = editor.getState();
      const applied = editor.dispatch(transaction);
      if (applied && onDispatch !== undefined) {
        onDispatch(transaction, before, editor.getState());
      }
      return applied;
    },
    root: root as unknown as HTMLElement,
    view,
    subscribe: (listener) => editor.subscribe(listener),
    getState: () => editor.getState(),
  };
  const cleanup = definition.mount?.(context);
  assert.equal(typeof cleanup, "function");

  return {
    editor,
    root,
    data,
    fire(type) {
      let prevented = false;
      root.fire(type, {
        clipboardData: data,
        preventDefault() {
          prevented = true;
        },
      });
      return prevented;
    },
    destroy() {
      if (typeof cleanup === "function") {
        cleanup();
      }
    },
  };
}

function makeEditor(plugin = clipboard()): Editor {
  const editor = createEditor({ plugins: [paragraph(), plugin] });
  editor.setContent("<p>hello</p>");
  return editor;
}

/** The whole document's plain text; `getBlockText` marks empty blocks U+FFFC. */
function textOf(editor: Editor): string {
  return editor
    .getJSON()
    .doc.content.map((block) => getBlockText(block).replace(/\uFFFC/gu, ""))
    .join("\n");
}

function selectAll(editor: Editor): void {
  editor.dispatch({
    steps: [],
    selection: { kind: "all" },
    meta: { origin: "api", addToHistory: false },
  });
}

test("copy writes text/html, text/plain and the internal JSON, then unbinds", () => {
  const editor = makeEditor();
  selectAll(editor);
  const harnessed = harness(editor);
  assert.equal(harnessed.fire("copy"), true);

  const html = harnessed.data.getData("text/html");
  const text = harnessed.data.getData("text/plain");
  const json = harnessed.data.getData(CLIPBOARD_JSON_FORMAT);

  assert.equal(html, "<p>hello</p>");
  assert.equal(text, "hello");
  const parsed = JSON.parse(json) as DocumentJSON;
  assert.equal(parsed.version, 1);
  assert.equal(parsed.schema, editor.schema.fingerprint);

  harnessed.destroy();
  assert.equal(harnessed.root.listenerCount(), 0);
});

test("cut writes the same formats and deletes the selection", () => {
  const editor = makeEditor();
  selectAll(editor);
  const harnessed = harness(editor);

  assert.equal(harnessed.fire("cut"), true);
  const payload = readFake(harnessed.data as unknown as DataTransfer);
  assert.equal(payload.text, "hello");
  assert.equal(payload.html, "<p>hello</p>");
  assert.notEqual(payload.json, "");

  assert.equal(textOf(editor), "");
  assert.equal(editor.getHTML(), "<p></p>");
  harnessed.destroy();
});

test("pasting the internal JSON round-trips the document losslessly", () => {
  const source = makeEditor();
  selectAll(source);
  const sourceHarness = harness(source);
  assert.equal(sourceHarness.fire("copy"), true);
  const payload = readFake(sourceHarness.data as unknown as DataTransfer);
  sourceHarness.destroy();

  const target = createEditor({ plugins: [paragraph(), clipboard()] });
  target.setContent("<p>other</p>");
  selectAll(target);
  const targetHarness = harness(target);
  targetHarness.data.setData("text/html", payload.html);
  targetHarness.data.setData("text/plain", payload.text);
  targetHarness.data.setData(CLIPBOARD_JSON_FORMAT, payload.json);

  assert.equal(targetHarness.fire("paste"), true);
  assert.equal(target.getHTML(), source.getHTML());
  assert.equal(textOf(target), "hello");
  targetHarness.destroy();
});

test("XSS HTML is sanitized before it reaches the model", () => {
  const editor = createEditor({ plugins: [paragraph(), clipboard()] });
  const harnessed = harness(editor);
  harnessed.data.setData(
    "text/html",
    `<p onclick="alert(1)">safe<script>alert(2)</script><img src="${SCRIPT_URL}"></p>`,
  );
  harnessed.data.setData("text/plain", "safe");

  assert.equal(harnessed.fire("paste"), true);
  assert.equal(textOf(editor), "safe");
  const html = editor.getHTML();
  assert.equal(html.includes("script"), false);
  assert.equal(html.includes("onclick"), false);
  assert.equal(html.includes(SCRIPT_URL), false);
  harnessed.destroy();
});

test("plain paste (Mod-Shift-v) uses text/plain only", () => {
  const plugin = clipboard();
  const editor = createEditor({ plugins: [paragraph(), plugin] });
  const harnessed = harness(editor, plugin);
  harnessed.data.setData("text/html", "<p>html</p>");
  harnessed.data.setData("text/plain", "plain");

  assert.equal(editor.commands.run("clipboard.pastePlain"), true);
  assert.equal(harnessed.fire("paste"), true);
  assert.equal(textOf(editor), "plain");
  harnessed.destroy();
});

test("decidePaste prefers JSON, then HTML, then text", () => {
  const document: DocumentJSON = {
    version: 1,
    schema: "fingerprint",
    doc: {
      attrs: {},
      content: [
        {
          id: "p1",
          attrs: {},
          content: [{ type: "text", attrs: {}, content: [], text: "x" }],
          type: "paragraph",
        },
      ],
      id: "root",
      type: "doc",
    },
  };
  const base = {
    html: "<p>h</p>",
    text: "t",
    uriList: "",
    json: JSON.stringify(document),
    files: [],
  };
  const compatible = decidePaste(base, { schemaFingerprint: "fingerprint" });
  assert.equal(compatible.kind, "json");

  const mismatched = decidePaste(base, { schemaFingerprint: "other" });
  assert.equal(mismatched.kind, "html");

  const plain = decidePaste(base, {
    schemaFingerprint: "fingerprint",
    plain: true,
  });
  assert.equal(plain.kind, "text");
  if (plain.kind === "text") {
    assert.equal(plain.text, "t");
  }

  const textOnly = decidePaste(
    { html: "", text: "t", uriList: "", json: "", files: [] },
    { schemaFingerprint: "fingerprint" },
  );
  assert.equal(textOnly.kind, "text");
});

test("HTML over the 10 MB cap falls back to plain text", () => {
  assert.equal(DEFAULT_MAX_HTML_BYTES, 10 * 1024 * 1024);
  const huge = `<p>${"x".repeat(DEFAULT_MAX_HTML_BYTES + 1)}</p>`;
  const decision = decidePaste(
    { html: huge, text: "small", uriList: "", json: "", files: [] },
    { schemaFingerprint: "fingerprint" },
  );
  assert.equal(decision.kind, "text");
  if (decision.kind === "text") {
    assert.equal(decision.text, "small");
    assert.equal(decision.reason, "oversized-html");
  }

  const smallerCap = decidePaste(
    { html: "<p>xy</p>", text: "xy", uriList: "", json: "", files: [] },
    { schemaFingerprint: "fingerprint", maxHtmlBytes: 4 },
  );
  assert.equal(smallerCap.kind, "text");
});

test("the Mod-Shift-v binding is registered when the keymap is enabled", () => {
  const registry = createPluginRegistry([paragraph(), clipboard()]);
  const binding = registry.keymap.find((entry) => entry.key === "Mod-Shift-v");
  assert.ok(binding !== undefined);
  assert.equal(binding.command, "clipboard.pastePlain");

  const disabled = createPluginRegistry([
    paragraph(),
    clipboard({ enablePlainPasteKeymap: false }),
  ]);
  assert.equal(
    disabled.keymap.some((entry) => entry.key === "Mod-Shift-v"),
    false,
  );
});

const bulletList = definePlugin(() => ({
  name: "bullet-list",
  schema: {
    nodes: {
      bullet_list: { group: "block", content: "list_item+" },
      list_item: { group: "block", content: "paragraph+" },
    },
  },
  upcast: [
    { tag: "ul", node: "bullet_list" },
    { tag: "li", node: "list_item" },
  ],
  downcast: {
    bullet_list: (_node, children) => ({
      kind: "element",
      tag: "ul",
      attrs: {},
      children,
    }),
    list_item: (_node, children) => ({
      kind: "element",
      tag: "li",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["ul", "li"] },
}));

function selectRange(
  editor: Editor,
  anchorBlockId: string,
  anchorOffset: number,
  focusBlockId: string,
  focusOffset: number,
): void {
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: anchorBlockId, offset: anchorOffset },
      focus: { blockId: focusBlockId, offset: focusOffset },
    },
    meta: { origin: "api", addToHistory: false },
  });
}

test("copy copies only the selected text within a block, not the whole document", () => {
  const editor = createEditor({ plugins: [paragraph(), clipboard()] });
  editor.setContent("<p>hello world</p><p>second paragraph</p>");
  const p1 = editor.getState().doc.content[0];
  assert.ok(p1?.id !== undefined);
  selectRange(editor, p1.id, 6, p1.id, 11);

  const harnessed = harness(editor);
  assert.equal(harnessed.fire("copy"), true);
  assert.equal(harnessed.data.getData("text/plain"), "world");
  assert.equal(harnessed.data.getData("text/html"), "<p>world</p>");
  const parsed = JSON.parse(
    harnessed.data.getData(CLIPBOARD_JSON_FORMAT),
  ) as DocumentJSON;
  assert.equal(parsed.doc.content.length, 1);
  harnessed.destroy();
});

test("copy and cut ignore collapsed carets without preventing default", () => {
  const editor = createEditor({ plugins: [paragraph(), clipboard()] });
  editor.setContent("<p>hello world</p>");
  const p1 = editor.getState().doc.content[0];
  assert.ok(p1?.id !== undefined);
  selectRange(editor, p1.id, 3, p1.id, 3);

  const harnessed = harness(editor);
  assert.equal(harnessed.fire("copy"), false);
  assert.equal(harnessed.data.getData("text/plain"), "");
  assert.equal(harnessed.fire("cut"), false);
  assert.equal(textOf(editor), "hello world");
  harnessed.destroy();
});

test("cut deletes only the selected substring within a block and collapses selection", () => {
  const editor = createEditor({ plugins: [paragraph(), clipboard()] });
  editor.setContent("<p>hello world</p><p>keep me</p>");
  const p1 = editor.getState().doc.content[0];
  assert.ok(p1?.id !== undefined);
  selectRange(editor, p1.id, 5, p1.id, 11);

  const harnessed = harness(editor);
  assert.equal(harnessed.fire("cut"), true);
  assert.equal(harnessed.data.getData("text/plain"), " world");
  assert.equal(harnessed.data.getData("text/html"), "<p> world</p>");
  assert.equal(editor.getHTML(), "<p>hello</p><p>keep me</p>");
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: p1.id, offset: 5 },
    focus: { blockId: p1.id, offset: 5 },
  });
  harnessed.destroy();
});

test("copy and cut work across list items without copying or deleting unrelated blocks", () => {
  const listPlugin = bulletList();
  const editor = createEditor({
    plugins: [paragraph(), listPlugin, clipboard()],
  });
  editor.setContent(
    "<p>intro</p><ul><li><p>alpha one</p></li><li><p>beta two</p></li><li><p>gamma three</p></li></ul><p>outro</p>",
  );
  const blocks = collectBlockPositions(editor.getState().doc, editor.schema);
  const li1 = blocks[1]?.block;
  const li3 = blocks[3]?.block;
  assert.ok(li1?.id !== undefined && li3?.id !== undefined);
  selectRange(editor, li1.id, 6, li3.id, 6);

  const harnessed = harness(editor, clipboard(), [listPlugin]);
  assert.equal(harnessed.fire("copy"), true);
  assert.equal(harnessed.data.getData("text/plain"), "one\nbeta two\ngamma ");
  assert.equal(
    harnessed.data.getData("text/html"),
    "<ul><li><p>one</p></li><li><p>beta two</p></li><li><p>gamma </p></li></ul>",
  );

  assert.equal(harnessed.fire("cut"), true);
  assert.equal(
    editor.getHTML(),
    "<p>intro</p><ul><li><p>alpha three</p></li></ul><p>outro</p>",
  );
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: li1.id, offset: 6 },
    focus: { blockId: li1.id, offset: 6 },
  });
  harnessed.destroy();
});

test("cut is recorded in history so undo restores cut content and selection", () => {
  const listPlugin = bulletList();
  const editor = createEditor({
    plugins: [paragraph(), listPlugin, clipboard()],
  });
  editor.setContent(
    "<p>intro</p><ul><li><p>alpha one</p></li><li><p>beta two</p></li></ul>",
  );
  const history = createHistory({ schema: editor.schema });
  const blocks = collectBlockPositions(editor.getState().doc, editor.schema);
  const li1 = blocks[1]?.block;
  const li2 = blocks[2]?.block;
  assert.ok(li1?.id !== undefined && li2?.id !== undefined);
  selectRange(editor, li1.id, 6, li2.id, 4);

  const harnessed = harness(editor, clipboard(), [listPlugin], (tx, b, a) => {
    history.record(tx, b, a);
  });
  assert.equal(harnessed.fire("cut"), true);
  assert.equal(
    editor.getHTML(),
    "<p>intro</p><ul><li><p>alpha  two</p></li></ul>",
  );

  const undoChange = history.undo();
  assert.ok(undoChange !== null);
  assert.equal(
    editor.dispatch({
      steps: undoChange.steps,
      ...(undoChange.selection === undefined
        ? {}
        : { selection: undoChange.selection }),
      meta: { origin: "history", addToHistory: false },
    }),
    true,
  );
  assert.equal(
    editor.getHTML(),
    "<p>intro</p><ul><li><p>alpha one</p></li><li><p>beta two</p></li></ul>",
  );
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: li1.id, offset: 6 },
    focus: { blockId: li2.id, offset: 4 },
  });

  harnessed.destroy();
});

test("copy within a single list item pastes inline into an empty list item without nesting ul", () => {
  const listPlugin = bulletList();
  const editor = createEditor({
    plugins: [paragraph(), listPlugin, clipboard()],
  });
  editor.setContent("<ul><li><p>alpha one</p></li><li><p></p></li></ul>");
  const blocks = collectBlockPositions(editor.getState().doc, editor.schema);
  const li1 = blocks[0]?.block;
  const li2 = blocks[1]?.block;
  assert.ok(li1?.id !== undefined && li2?.id !== undefined);

  selectRange(editor, li1.id, 0, li1.id, 5);
  const harnessed = harness(editor, clipboard(), [listPlugin]);
  assert.equal(harnessed.fire("copy"), true);
  assert.equal(harnessed.data.getData("text/html"), "<p>alpha</p>");

  selectRange(editor, li2.id, 0, li2.id, 0);
  assert.equal(harnessed.fire("paste"), true);
  assert.equal(
    editor.getHTML(),
    "<ul><li><p>alpha one</p></li><li><p>alpha</p></li></ul>",
  );
  harnessed.destroy();
});

test("pasting multiple list items into an empty list item merges sibling items without nesting ul", () => {
  const listPlugin = bulletList();
  const editor = createEditor({
    plugins: [paragraph(), listPlugin, clipboard()],
  });
  editor.setContent(
    "<ul><li><p>first</p></li><li><p>second</p></li><li><p></p></li></ul>",
  );
  const blocks = collectBlockPositions(editor.getState().doc, editor.schema);
  const li1 = blocks[0]?.block;
  const li2 = blocks[1]?.block;
  const li3 = blocks[2]?.block;
  assert.ok(
    li1?.id !== undefined && li2?.id !== undefined && li3?.id !== undefined,
  );

  selectRange(editor, li1.id, 0, li2.id, 6);
  const harnessed = harness(editor, clipboard(), [listPlugin]);
  assert.equal(harnessed.fire("copy"), true);

  selectRange(editor, li3.id, 0, li3.id, 0);
  assert.equal(harnessed.fire("paste"), true);
  assert.equal(
    editor.getHTML(),
    "<ul><li><p>first</p></li><li><p>second</p></li><li><p>first</p></li><li><p>second</p></li></ul>",
  );
  harnessed.destroy();
});
