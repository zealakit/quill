// Upload progress arrives from the adapter's subscription callbacks, not from a
// synchronous effect body; the heuristic flags the listener's setState calls.
// oxlint-disable react/set-state-in-effect
import { useEffect, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import type { QuillNode } from "@zealakit/quill";
import {
  Quill,
  QuillBubble,
  QuillContent,
  QuillDialog,
  QuillMenu,
  QuillMenuItem,
  QuillPopover,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
  useQuillCommand,
  useQuillState,
} from "@zealakit/quill-react";
import { editor } from "./create-example-editor.js";
import { subscribeUploadEvents } from "./mock-upload.js";

const COLORS = [
  "#111111",
  "#434343",
  "#666666",
  "#999999",
  "#ffffff",
  "#ff0000",
  "#ff9900",
  "#ffff00",
  "#00aa00",
  "#00cccc",
  "#4a86e8",
  "#0000ff",
  "#9900ff",
  "#ff00ff",
] as const;

const HIGHLIGHTS = [
  "#ffff00",
  "#00ff00",
  "#00ffff",
  "#ff00ff",
  "#ff0000",
  "#fce5cd",
  "#fff2cc",
  "#d9ead3",
  "#d0e0e3",
  "#cfe2f3",
  "#d9d2e9",
] as const;

function ColorControl({
  kind,
}: {
  readonly kind: "color" | "background";
}): ReactElement {
  const [open, setOpen] = useState(false);
  const palette = kind === "color" ? COLORS : HIGHLIGHTS;
  const setCommand = kind === "color" ? "font.setColor" : "font.setBackground";
  const unsetCommand =
    kind === "color" ? "font.unsetColor" : "font.unsetBackground";
  return (
    <QuillPopover
      trigger={
        <button
          type="button"
          className="quill-toolbar-trigger"
          aria-label={kind === "color" ? "Text color" : "Highlight"}
        >
          {kind === "color" ? "A" : "▮"}
        </button>
      }
      open={open}
      onOpenChange={setOpen}
      label={kind === "color" ? "Text color" : "Highlight"}
    >
      <div className="swatches">
        {palette.map((value) => (
          <button
            key={value}
            type="button"
            className="swatch"
            style={{ backgroundColor: value }}
            aria-label={`${kind === "color" ? "Color" : "Highlight"} ${value}`}
            onClick={() => {
              editor.commands.run(setCommand, { value });
              setOpen(false);
            }}
          />
        ))}
      </div>
      <button
        type="button"
        className="popover-action"
        onClick={() => {
          editor.commands.run(unsetCommand);
          setOpen(false);
        }}
      >
        Remove {kind === "color" ? "color" : "highlight"}
      </button>
    </QuillPopover>
  );
}

function LinkControl(): ReactElement {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState("");
  const link = useQuillCommand(editor, "link.set");

  useEffect(() => {
    if (open) {
      setHref(typeof link.value === "string" ? link.value : "");
    }
  }, [open, link.value]);

  return (
    <QuillPopover
      trigger={
        <button
          type="button"
          className="quill-toolbar-trigger"
          aria-label="Link"
        >
          🔗
        </button>
      }
      open={open}
      onOpenChange={setOpen}
      label="Link"
    >
      <label className="field">
        <span>URL</span>
        <input
          type="url"
          value={href}
          placeholder="https://example.com"
          onChange={(event) => setHref(event.target.value)}
        />
      </label>
      <div className="popover-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (href.trim() === "") {
              return;
            }
            editor.commands.run("link.set", {
              href,
              target: "_blank",
              rel: "noopener noreferrer",
            });
            setOpen(false);
          }}
        >
          Apply
        </button>
        <button
          type="button"
          onClick={() => {
            editor.commands.run("link.unset");
            setOpen(false);
          }}
        >
          Remove
        </button>
      </div>
    </QuillPopover>
  );
}

type FailedUpload = { readonly nodeId: string; readonly message: string };

function findFailedUpload(node: QuillNode): FailedUpload | null {
  if (node.type === "image" && node.attrs["uploadError"] !== null) {
    const error = node.attrs["uploadError"];
    if (error !== undefined) {
      return {
        nodeId: node.id ?? "",
        message:
          typeof error === "string" ? error : "The upload failed; press Retry",
      };
    }
  }
  for (const child of node.content) {
    const found = findFailedUpload(child);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

function ImageControl(): ReactElement {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  useQuillState(editor, (state) => state.version);

  useEffect(
    () =>
      subscribeUploadEvents((event) => {
        if (event.kind === "progress") {
          setProgress(event.ratio);
          setStatus(
            `Uploading ${event.name}: ${String(Math.round(event.ratio * 100))}%`,
          );
          return;
        }
        setProgress(null);
        setStatus(event.message);
      }),
    [],
  );

  const failed = findFailedUpload(editor.getJSON().doc);

  const onFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    setProgress(0);
    setStatus(`Uploading ${file.name}…`);
    editor.commands.run("image.upload", { file });
    event.target.value = "";
  };

  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label="Insert image"
        onClick={() => setOpen(true)}
      >
        🖼
      </button>
      <QuillDialog
        open={open}
        onOpenChange={setOpen}
        aria-label="Insert image"
        className="image-dialog"
      >
        <h2>Insert image</h2>
        <label className="field">
          <span>Image URL</span>
          <input
            type="url"
            value={url}
            placeholder="https://…/photo.png"
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
        <div className="popover-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              if (url.trim() === "") {
                return;
              }
              editor.commands.run("image.insert", {
                src: url,
                alt: "Inserted image",
              });
              setUrl("");
              setOpen(false);
            }}
          >
            Insert from URL
          </button>
        </div>
        <label className="field">
          <span>Upload a file (mock adapter with progress and retry)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={onFile}
          />
        </label>
        {progress === null ? null : (
          <progress max={1} value={progress} aria-label="Upload progress" />
        )}
        {status === "" ? null : <p className="status">{status}</p>}
        {failed === null ? null : (
          <button
            type="button"
            onClick={() => {
              editor.commands.run("image.retryUpload", {
                nodeId: failed.nodeId,
              });
            }}
          >
            Retry failed upload
          </button>
        )}
        <div className="popover-actions">
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </QuillDialog>
    </>
  );
}

function Inspector(): ReactElement {
  const version = useQuillState(editor, (state) => state.version);
  return (
    <section className="inspector" data-revision={version}>
      <h2>Live output</h2>
      <h3>HTML</h3>
      <pre>{editor.getHTML()}</pre>
      <h3>JSON</h3>
      <pre>{JSON.stringify(editor.getJSON(), null, 2)}</pre>
    </section>
  );
}

function ReadOnlyToggle(): ReactElement {
  const readOnly = useQuillState(editor, (state) => state.readOnly);
  return (
    <button
      type="button"
      className="read-only-toggle"
      aria-pressed={readOnly ? "true" : "false"}
      onClick={() => {
        editor.setReadOnly(!readOnly);
      }}
    >
      {readOnly ? "Read-only" : "Editable"}
    </button>
  );
}

function Toolbar(): ReactElement {
  return (
    <QuillToolbar aria-label="Formatting">
      <QuillToolbarGroup aria-label="Basic styles">
        <QuillToolbarButton command="bold.toggle" label="Bold">
          <strong>B</strong>
        </QuillToolbarButton>
        <QuillToolbarButton command="italic.toggle" label="Italic">
          <em>I</em>
        </QuillToolbarButton>
        <QuillToolbarButton command="underline.toggle" label="Underline">
          <u>U</u>
        </QuillToolbarButton>
        <QuillToolbarButton command="strike.toggle" label="Strikethrough">
          <s>S</s>
        </QuillToolbarButton>
        <QuillToolbarButton command="code.toggle" label="Inline code">
          {"<>"}
        </QuillToolbarButton>
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Colour and format">
        <ColorControl kind="color" />
        <ColorControl kind="background" />
        <QuillToolbarButton command="removeFormat.clear" label="Remove format">
          ⌫
        </QuillToolbarButton>
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Blocks">
        <QuillToolbarButton
          command="heading.set"
          args={{ level: 1 }}
          label="Heading 1"
        >
          H1
        </QuillToolbarButton>
        <QuillToolbarButton
          command="heading.set"
          args={{ level: 2 }}
          label="Heading 2"
        >
          H2
        </QuillToolbarButton>
        <QuillToolbarButton
          command="heading.set"
          args={{ level: 3 }}
          label="Heading 3"
        >
          H3
        </QuillToolbarButton>
        <QuillToolbarButton command="paragraph.set" label="Paragraph">
          P
        </QuillToolbarButton>
        <QuillToolbarButton command="blockQuote.toggle" label="Blockquote">
          ❝
        </QuillToolbarButton>
        <QuillToolbarButton command="codeBlock.toggle" label="Code block">
          {"{ }"}
        </QuillToolbarButton>
        <QuillToolbarButton
          command="horizontalRule.insert"
          label="Horizontal rule"
        >
          ―
        </QuillToolbarButton>
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Alignment and indentation">
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "left" }}
          label="Align left"
        >
          ⇤
        </QuillToolbarButton>
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "center" }}
          label="Align center"
        >
          ⇔
        </QuillToolbarButton>
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "right" }}
          label="Align right"
        >
          ⇥
        </QuillToolbarButton>
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "justify" }}
          label="Justify"
        >
          ≡
        </QuillToolbarButton>
        <QuillToolbarButton command="indent.increase" label="Increase indent">
          →
        </QuillToolbarButton>
        <QuillToolbarButton command="indent.decrease" label="Decrease indent">
          ←
        </QuillToolbarButton>
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Lists, links, images and tables">
        <QuillToolbarButton command="list.toggleBullet" label="Bullet list">
          ••
        </QuillToolbarButton>
        <QuillToolbarButton command="list.toggleOrdered" label="Ordered list">
          1.
        </QuillToolbarButton>
        <LinkControl />
        <ImageControl />
        <QuillMenu
          trigger={
            <button
              type="button"
              className="quill-toolbar-trigger"
              aria-label="Insert table"
            >
              ▦
            </button>
          }
          label="Insert table"
        >
          <QuillMenuItem
            command="table.insert"
            args={{ rows: 3, cols: 3, headerRow: true }}
          >
            Insert 3 × 3 table
          </QuillMenuItem>
          <QuillMenuItem
            command="table.insert"
            args={{ rows: 2, cols: 4, headerRow: false }}
          >
            Insert 2 × 4 table
          </QuillMenuItem>
          <QuillMenuItem command="table.toggleHeaderRow">
            Toggle header row
          </QuillMenuItem>
        </QuillMenu>
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="History">
        <QuillToolbarButton command="history.undo" label="Undo">
          ↶
        </QuillToolbarButton>
        <QuillToolbarButton command="history.redo" label="Redo">
          ↷
        </QuillToolbarButton>
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Document">
        <ReadOnlyToggle />
      </QuillToolbarGroup>
    </QuillToolbar>
  );
}

/** Right-click inside a table for row/column actions. */
function TableContextMenu(): ReactElement {
  return (
    <QuillMenu contextMenu label="Table actions">
      <QuillMenuItem command="table.addRowBefore">Add row above</QuillMenuItem>
      <QuillMenuItem command="table.addRowAfter">Add row below</QuillMenuItem>
      <QuillMenuItem command="table.deleteRow">Delete row</QuillMenuItem>
      <QuillMenuItem command="table.addColumnBefore">
        Add column before
      </QuillMenuItem>
      <QuillMenuItem command="table.addColumnAfter">
        Add column after
      </QuillMenuItem>
      <QuillMenuItem command="table.deleteColumn">Delete column</QuillMenuItem>
      <QuillMenuItem command="table.toggleHeaderRow">
        Toggle header row
      </QuillMenuItem>
    </QuillMenu>
  );
}

export function App(): ReactElement {
  return (
    <main className="app">
      <header className="intro">
        <h1>Zealakit Quill — React</h1>
        <p>
          Base Components, engine-backed popovers, dialogs and menus, and every
          MVP plugin in one runnable editor.
        </p>
      </header>
      <Quill instance={editor}>
        <Toolbar />
        <TableContextMenu />
        <QuillBubble>
          <QuillToolbarButton command="bold.toggle" label="Bold" />
          <QuillToolbarButton command="italic.toggle" label="Italic" />
          <QuillToolbarButton command="underline.toggle" label="Underline" />
          <QuillToolbarButton command="strike.toggle" label="Strikethrough" />
          <QuillToolbarButton command="code.toggle" label="Inline code" />
        </QuillBubble>
        <QuillContent placeholder="Start writing…" />
      </Quill>
      <Inspector />
    </main>
  );
}
