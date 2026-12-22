import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { createSourceModeBuffer } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
  useQuillState,
} from "@zealakit/quill-react";
import {
  createMarkdownEditor,
  INITIAL_MARKDOWN,
} from "./create-markdown-editor.js";
import {
  applyMarkdownToEditor,
  docToMarkdown,
  inspectMarkdownFidelity,
  splitMarkdownFrontmatter,
} from "./markdown.js";

const editor = createMarkdownEditor();

export function App(): ReactElement {
  const version = useQuillState(editor, (state) => state.version);
  const [buffer] = useState(() => {
    const initial = splitMarkdownFrontmatter(INITIAL_MARKDOWN);
    return createSourceModeBuffer({
      initialDoc: editor.getState().doc,
      initialVersion: editor.getState().version,
      initialSource: docToMarkdown(editor.getState().doc, initial.frontmatter),
      initialFrontmatter: initial.frontmatter,
      initialMode: "visual",
    });
  });
  const [snap, setSnap] = useState(() => buffer.getSnapshot());
  const [liveSync, setLiveSync] = useState(false);
  const [error, setError] = useState("");
  const [pendingForce, setPendingForce] = useState(false);
  const lastAppliedVersionRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = buffer.subscribe(setSnap);
    return () => {
      unsubscribe();
      buffer.dispose();
    };
  }, [buffer]);

  useEffect(() => {
    if (lastAppliedVersionRef.current === version) {
      return;
    }
    buffer.recordVisualChange(editor.getState().doc, version);
    // Do not clobber dirty raw source or locked buffers during visual edits.
    const current = buffer.getSnapshot();
    if (!current.sourceDirty && !current.locked) {
      buffer.revertSource((doc) => docToMarkdown(doc, current.rawFrontmatter));
    }
  }, [buffer, version]);

  const handleApplyMarkdown = (force = false): void => {
    const epoch = buffer.currentEpoch();
    const result = buffer.applySourceToVisual({
      inspect: (source) => inspectMarkdownFidelity(editor, source),
      apply: (source) => {
        const applied = applyMarkdownToEditor(editor, source, {
          allowLossy: force,
        });
        if (!applied.ok) {
          return { ok: false, message: applied.message };
        }
        lastAppliedVersionRef.current = editor.getState().version;
        return {
          ok: true,
          doc: editor.getState().doc,
          version: editor.getState().version,
          ...(liveSync ? {} : { normalizedSource: applied.markdown }),
        };
      },
      force,
      expectedEpoch: epoch,
    });
    if (!result.ok) {
      setError(result.message);
      setPendingForce(
        result.reason === "fidelity" || result.reason === "locked",
      );
      return;
    }
    setError("");
    setPendingForce(false);
  };

  const handleRevert = (): void => {
    const current = buffer.getSnapshot();
    buffer.revertSource((doc) => docToMarkdown(doc, current.rawFrontmatter));
    setError("");
    setPendingForce(false);
  };

  return (
    <main>
      <header>
        <h1>Zealakit Quill — Opt-In Markdown Editor (Vite + React)</h1>
        <p>
          Headless dual-buffer Markdown ↔ rich-text editor composing only the 14
          Markdown-relevant plugins.
        </p>
      </header>
      <div className="layout">
        <section className="pane">
          <Quill instance={editor}>
            <QuillToolbar aria-label="Markdown formatting">
              <QuillToolbarGroup aria-label="Inline styles">
                <QuillToolbarButton
                  command="bold.toggle"
                  label="Bold"
                  icon="bold"
                />
                <QuillToolbarButton
                  command="italic.toggle"
                  label="Italic"
                  icon="italic"
                />
                <QuillToolbarButton
                  command="strike.toggle"
                  label="Strikethrough"
                  icon="strike"
                />
                <QuillToolbarButton
                  command="code.toggle"
                  label="Inline code"
                  icon="code"
                />
              </QuillToolbarGroup>
              <QuillToolbarSeparator />
              <QuillToolbarGroup aria-label="Blocks">
                <QuillToolbarButton
                  command="heading.set"
                  args={{ level: 1 }}
                  label="Heading 1"
                  icon="heading-1"
                />
                <QuillToolbarButton
                  command="heading.set"
                  args={{ level: 2 }}
                  label="Heading 2"
                  icon="heading-2"
                />
                <QuillToolbarButton
                  command="blockquote.toggle"
                  label="Blockquote"
                  icon="blockquote"
                />
                <QuillToolbarButton
                  command="codeBlock.toggle"
                  label="Code block"
                  icon="code-block"
                />
                <QuillToolbarButton
                  command="horizontalRule.insert"
                  label="Horizontal rule"
                  icon="horizontal-rule"
                />
              </QuillToolbarGroup>
              <QuillToolbarSeparator />
              <QuillToolbarGroup aria-label="Lists & table">
                <QuillToolbarButton
                  command="list.toggleBullet"
                  label="Bullet list"
                  icon="bullet-list"
                />
                <QuillToolbarButton
                  command="list.toggleOrdered"
                  label="Ordered list"
                  icon="ordered-list"
                />
                <QuillToolbarButton
                  command="datagrid.insert"
                  label="Insert data grid"
                  icon="datagrid"
                />
              </QuillToolbarGroup>
              <QuillToolbarSeparator />
              <QuillToolbarGroup aria-label="History">
                <QuillToolbarButton
                  command="history.undo"
                  label="Undo"
                  icon="undo"
                />
                <QuillToolbarButton
                  command="history.redo"
                  label="Redo"
                  icon="redo"
                />
              </QuillToolbarGroup>
            </QuillToolbar>
            <QuillContent placeholder="Write Markdown or rich text…" />
          </Quill>
        </section>

        <section className="pane">
          <div className="md-header">
            <strong>
              Markdown Source
              {snap.sourceDirty ? " (unsaved)" : ""}
              {snap.locked ? " (locked)" : ""}
            </strong>
            <div className="md-actions">
              <label>
                <input
                  type="checkbox"
                  checked={liveSync}
                  onChange={(event) => setLiveSync(event.target.checked)}
                />{" "}
                Live sync
              </label>
              <button type="button" onClick={() => handleApplyMarkdown()}>
                Apply
              </button>
              {pendingForce ? (
                <button type="button" onClick={() => handleApplyMarkdown(true)}>
                  Apply anyway
                </button>
              ) : null}
              <button type="button" onClick={handleRevert}>
                Revert
              </button>
            </div>
          </div>
          {error === "" ? null : (
            <div className="md-error" role="alert">
              {error}
            </div>
          )}
          <textarea
            className="md-textarea"
            aria-label="Markdown source"
            spellCheck={false}
            value={snap.rawSource}
            onChange={(event) => {
              const next = event.target.value;
              const split = splitMarkdownFrontmatter(next);
              buffer.recordSourceChange(next, split.frontmatter);
              setError("");
              setPendingForce(false);
              if (liveSync) {
                handleApplyMarkdown();
              }
            }}
          />
        </section>
      </div>
    </main>
  );
}
