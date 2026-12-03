import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
  useQuillState,
} from "@zealakit/quill-react";
import { createMarkdownEditor } from "./create-markdown-editor.js";
import { applyMarkdownToEditor, docToMarkdown } from "./markdown.js";

const editor = createMarkdownEditor();

export function App(): ReactElement {
  const version = useQuillState(editor, (state) => state.version);
  const [markdown, setMarkdown] = useState(() =>
    docToMarkdown(editor.getState().doc),
  );
  const [liveSync, setLiveSync] = useState(true);
  const [error, setError] = useState("");
  const applyingFromMarkdownRef = useRef(false);

  useEffect(() => {
    if (applyingFromMarkdownRef.current) {
      return;
    }
    setMarkdown(docToMarkdown(editor.getState().doc));
    setError("");
  }, [version]);

  const handleApplyMarkdown = (nextMarkdown: string): void => {
    applyingFromMarkdownRef.current = true;
    try {
      const result = applyMarkdownToEditor(editor, nextMarkdown);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError("");
    } finally {
      applyingFromMarkdownRef.current = false;
    }
  };

  const handleRevert = (): void => {
    setMarkdown(docToMarkdown(editor.getState().doc));
    setError("");
  };

  return (
    <main>
      <header>
        <h1>Zealakit Quill — Opt-In Markdown Editor (Vite + React)</h1>
        <p>
          Headless two-way Markdown ↔ rich-text editor composing only the 14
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
                  command="table.insert"
                  args={{ rows: 2, cols: 2, headerRow: true }}
                  label="Insert 2x2 table"
                  icon="table"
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
            <strong>Markdown Source</strong>
            <div className="md-actions">
              <label>
                <input
                  type="checkbox"
                  checked={liveSync}
                  onChange={(event) => setLiveSync(event.target.checked)}
                />{" "}
                Live sync
              </label>
              <button
                type="button"
                onClick={() => handleApplyMarkdown(markdown)}
              >
                Apply
              </button>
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
            value={markdown}
            onChange={(event) => {
              const next = event.target.value;
              setMarkdown(next);
              if (liveSync) {
                handleApplyMarkdown(next);
              }
            }}
          />
        </section>
      </div>
    </main>
  );
}
