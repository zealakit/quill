import assert from "node:assert/strict";
import test from "node:test";
import {
  createEditor,
  createTextNode,
  createTransaction,
  definePlugin,
  getBlockText,
  pointToPos,
} from "../../dist/index.js";
import type { Editor, QuillPlugin, Transaction } from "../../dist/index.js";

const paragraphPlugin: QuillPlugin = definePlugin(() => ({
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
  sanitize: { tags: ["p"], attrs: { p: [] } },
}))();

/**
 * A real plugin shortcut so the IME key guard is observable: `Mod+B` would
 * append "!" unless the keydown is ignored while a composition is open or just
 * ended.
 */
const shortcutPlugin: QuillPlugin = definePlugin(() => ({
  name: "test-shortcut",
  commands: {
    "test.append": {
      run: (context) => {
        const block = context.state.doc.content[0];
        const blockId = block?.id;
        if (block === undefined || blockId === undefined) {
          return false;
        }
        const text = getBlockText(block);
        const from = pointToPos(
          context.state.doc,
          { blockId, offset: 0 },
          context.schema,
        );
        return context.dispatch(
          createTransaction()
            .replace(from, from + text.length, [createTextNode(`${text}!`)])
            .setMeta({ origin: "command" })
            .build(),
        );
      },
    },
  },
  keymap: [{ key: "Mod-b", command: "test.append" }],
}))();

type Harness = {
  readonly editor: Editor;
  readonly root: HTMLElement;
  readonly transactions: Transaction[];
};

function capturePlugin(transactions: Transaction[]): QuillPlugin {
  return definePlugin(() => ({
    name: "test-capture",
    setup: (context) =>
      context.onTransaction({
        filter: (transaction) => {
          // Initial content is applied through a transaction too; these tests count
          // only the transactions the view/IME controller produces afterwards.
          if (transaction.meta?.initial !== true) {
            transactions.push(transaction);
          }
          return true;
        },
      }),
  }))();
}

function editorWith(html: string): Harness {
  const transactions: Transaction[] = [];
  const editor = createEditor({
    plugins: [paragraphPlugin, shortcutPlugin, capturePlugin(transactions)],
    content: html,
  });
  const root = document.createElement("div");
  document.body.append(root);
  return { editor, root, transactions };
}

function select(
  editor: Editor,
  blockId: string,
  from: number,
  to = from,
): void {
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId, offset: from },
      focus: { blockId, offset: to },
    },
    meta: { origin: "api", addToHistory: false },
  });
}

function firstBlockId(editor: Editor): string {
  return editor.getState().doc.content[0]?.id ?? "";
}

function blockText(editor: Editor, index: number): string {
  const block = editor.getState().doc.content[index];
  return block === undefined ? "" : getBlockText(block);
}

/**
 * happy-dom ignores the `data` member of `CompositionEventInit`, so the test
 * pins it explicitly, exactly as a browser would report it.
 */
function compositionEvent(type: string, data = ""): Event {
  const event = new window.CompositionEvent(type, {
    bubbles: true,
    cancelable: false,
  });
  Object.defineProperty(event, "data", { configurable: true, value: data });
  return event;
}

function shortcut(): KeyboardEvent {
  return new KeyboardEvent("keydown", {
    key: "b",
    metaKey: true,
    bubbles: true,
    cancelable: true,
  });
}

function beforeInput(inputType: string, data?: string): InputEvent {
  return new InputEvent("beforeinput", {
    inputType,
    cancelable: true,
    ...(data === undefined ? {} : { data }),
  });
}

function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function countVersionBumps(editor: Editor): () => number {
  let count = 0;
  editor.subscribe((state, previous) => {
    if (state.version !== previous.version) {
      count += 1;
    }
  });
  return () => count;
}

function composingTransactions(transactions: Transaction[]): Transaction[] {
  return transactions.filter(
    (transaction) =>
      transaction.steps.length > 0 && transaction.meta?.composing === true,
  );
}

function mustElement(root: HTMLElement, index: number): HTMLElement {
  const element = root.querySelectorAll("p")[index];
  assert.ok(element instanceof HTMLElement, `expected paragraph ${index}`);
  return element;
}

test("[QL-IME-1] the composing block stays frozen and shortcuts are ignored", async () => {
  const { editor, root, transactions } = editorWith("<p>one</p><p>two</p>");
  const mount = editor.mount(root);
  try {
    const first = mustElement(root, 0);
    const second = mustElement(root, 1);
    const secondId = editor.getState().doc.content[1]?.id ?? "";
    select(editor, secondId, 2);
    const bumps = countVersionBumps(editor);

    root.dispatchEvent(compositionEvent("compositionstart"));
    assert.equal(root.dataset.composing, "true");

    const duringComposition = shortcut();
    root.dispatchEvent(duringComposition);
    assert.equal(
      duringComposition.defaultPrevented,
      false,
      "a shortcut while composing is not consumed",
    );
    assert.equal(blockText(editor, 0), "one", "no command ran while composing");

    // Another transaction changes the first block while the composition is open.
    const from = pointToPos(
      editor.getState().doc,
      { blockId: firstBlockId(editor), offset: 0 },
      editor.schema,
    );
    editor.dispatch(
      createTransaction()
        .replace(from, from, [createTextNode("X")])
        .setMeta({ origin: "input" })
        .build(),
    );
    assert.equal(blockText(editor, 0), "Xone", "the other block did change");
    assert.equal(
      root.querySelectorAll("p")[1],
      second,
      "the composing block keeps its DOM element",
    );
    assert.equal(
      second.textContent,
      "two",
      "the composing block DOM was not rewritten",
    );
    assert.equal(bumps(), 1);

    root.dispatchEvent(compositionEvent("compositionend"));
    const sameTask = shortcut();
    root.dispatchEvent(sameTask);
    assert.equal(
      sameTask.defaultPrevented,
      false,
      "a shortcut in the composition's ending task belongs to the IME",
    );
    assert.equal(blockText(editor, 0), "Xone");

    await nextTask();
    const afterComposition = shortcut();
    root.dispatchEvent(afterComposition);
    assert.equal(afterComposition.defaultPrevented, true);
    assert.equal(blockText(editor, 0), "Xone!");
    assert.equal(composingTransactions(transactions).length, 0);
    assert.equal(first.isConnected && second.isConnected, true);
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("[QL-IME-2] compositionend commits the composed text in exactly one transaction", async () => {
  const { editor, root, transactions } = editorWith("<p>hello</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstBlockId(editor);
    select(editor, blockId, 5);
    const bumps = countVersionBumps(editor);

    root.dispatchEvent(compositionEvent("compositionstart"));
    const text = mustElement(root, 0).firstChild;
    assert.ok(text !== null, "the paragraph has a text node");
    text.textContent = "hello tiếng";
    root.dispatchEvent(compositionEvent("compositionupdate", "tiếng"));
    root.dispatchEvent(compositionEvent("compositionend", "tiếng"));

    assert.equal(
      blockText(editor, 0),
      "hello",
      "the model is untouched until the microtask runs",
    );
    assert.equal(bumps(), 0);

    await nextTask();

    assert.equal(bumps(), 1, "one document version bump for the whole word");
    assert.equal(blockText(editor, 0), "hello tiếng");
    assert.equal(mustElement(root, 0).textContent, "hello tiếng");
    assert.equal(root.dataset.composing, undefined);
    const commits = composingTransactions(transactions);
    assert.equal(commits.length, 1, "exactly one composing transaction");
    assert.equal(commits[0]?.meta?.origin, "input");
    assert.equal(commits[0]?.steps.length, 1);
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("[QL-IME-3] Safari ordering (compositionend then input) keeps the final text once", async () => {
  const { editor, root, transactions } = editorWith("<p>tie</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstBlockId(editor);
    select(editor, blockId, 3);
    const bumps = countVersionBumps(editor);

    root.dispatchEvent(compositionEvent("compositionstart"));
    const text = mustElement(root, 0).firstChild;
    assert.ok(text !== null);
    text.textContent = "tiế";
    root.dispatchEvent(compositionEvent("compositionend", "tiế"));

    // Safari: the final `input` lands in the same task, after compositionend.
    text.textContent = "tiếng";
    root.dispatchEvent(new Event("input", { bubbles: true }));

    assert.equal(blockText(editor, 0), "tie");
    await nextTask();

    assert.equal(bumps(), 1);
    assert.equal(
      blockText(editor, 0),
      "tiếng",
      "no dropped or doubled diacritic",
    );
    assert.equal(mustElement(root, 0).textContent, "tiếng");
    assert.equal(composingTransactions(transactions).length, 1);
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("[QL-IME-4] insertReplacementText replaces the composed word without moving the caret", () => {
  const { editor, root, transactions } = editorWith("<p>tieeng</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstBlockId(editor);

    // Fallback path: happy-dom has no `getTargetRanges`, so the model selection wins.
    select(editor, blockId, 0, 6);
    const fallback = beforeInput("insertReplacementText", "tiếng");
    root.dispatchEvent(fallback);
    assert.equal(fallback.defaultPrevented, true);
    assert.equal(blockText(editor, 0), "tiếng");
    assert.equal(mustElement(root, 0).textContent, "tiếng");

    // The caret sits after the replacement: the next typed character follows it.
    const typed = beforeInput("insertText", "!");
    root.dispatchEvent(typed);
    assert.equal(blockText(editor, 0), "tiếng!");
    assert.equal(
      transactions.filter((transaction) => transaction.steps.length > 0).length,
      2,
      "replacement and the following character are separate transactions",
    );

    // Target-ranges path: the DOM range wins over a stale/collapsed model selection.
    editor.setContent("<p>tieeng</p>");
    select(editor, firstBlockId(editor), 0);
    const text = mustElement(root, 0).firstChild;
    assert.ok(text !== null);
    const domRange = document.createRange();
    domRange.setStart(text, 0);
    domRange.setEnd(text, 6);
    const targeted = beforeInput("insertReplacementText", "tiếng");
    Object.defineProperty(targeted, "getTargetRanges", {
      configurable: true,
      value: () => [domRange],
    });
    root.dispatchEvent(targeted);
    assert.equal(blockText(editor, 0), "tiếng");
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("[QL-IME-4] a synthetic Backspace + replacement sequence yields the accented word", () => {
  const { editor, root } = editorWith("<p>a</p>");
  const mount = editor.mount(root);
  try {
    const blockId = firstBlockId(editor);
    select(editor, blockId, 1);

    const backspace = beforeInput("deleteContentBackward");
    root.dispatchEvent(backspace);
    assert.equal(backspace.defaultPrevented, true);
    assert.equal(
      mustElement(root, 0).textContent,
      "",
      "the block is empty in the DOM",
    );
    assert.equal(editor.getState().selection.kind, "text");

    const replacement = beforeInput("insertReplacementText", "á");
    root.dispatchEvent(replacement);
    assert.equal(replacement.defaultPrevented, true);
    assert.equal(blockText(editor, 0), "á");
    assert.equal(mustElement(root, 0).textContent, "á");
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});

test("[QL-IME-5] a direct DOM mutation is read back into the model", async () => {
  const { editor, root, transactions } = editorWith("<p>alpha</p>");
  const mount = editor.mount(root);
  try {
    const bumps = countVersionBumps(editor);
    const paragraph = mustElement(root, 0);

    // No beforeinput fired: Android Gboard / spellcheck style DOM edit.
    paragraph.textContent = "alpha beta";
    await nextTask();

    assert.equal(bumps(), 1);
    assert.equal(blockText(editor, 0), "alpha beta");
    assert.equal(paragraph.textContent, "alpha beta");
    const written = transactions.filter(
      (transaction) => transaction.steps.length > 0,
    );
    assert.equal(written.length, 1, "the observer writes one transaction");
    assert.equal(written[0]?.meta?.origin, "input");

    paragraph.textContent = "gamma";
    await nextTask();
    assert.equal(blockText(editor, 0), "gamma");
  } finally {
    mount.destroy();
    editor.destroy();
    root.remove();
  }
});
