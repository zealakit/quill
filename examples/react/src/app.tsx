// Upload progress arrives from the adapter's subscription callbacks, not from a
// synchronous effect body; the heuristic flags the listener's setState calls.
// oxlint-disable react/set-state-in-effect
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import type { QuillNode } from "@zealakit/quill";
import { createLocalAudioSource } from "@zealakit/quill-plugin-audio";
import { createLocalVideoSource } from "@zealakit/quill-plugin-video";
import {
  Quill,
  QuillBubble,
  QuillContent,
  QuillDialog,
  QuillMenu,
  QuillMenuItem,
  QuillPluginToolbar,
  QuillPopover,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
  useQuillCommand,
  useQuillState,
} from "@zealakit/quill-react";
import { findNodeById } from "@zealakit/quill";
import { exportPdf, importPdfToEditor } from "@zealakit/quill-plugin-pdf";
import type {
  PdfConversionFormat,
  PdfImportMode,
  PdfMarginPreset,
  PdfPageFormat,
  PdfPageOrientation,
} from "@zealakit/quill-plugin-pdf";
import { editor } from "./create-example-editor.js";
import { HtmlPreview } from "./html-preview.js";
import {
  loadExamplePdf,
  registerLocalPdf,
  SAMPLE_PDF_URL,
} from "./mock-pdf.js";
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

type LocalMediaControlProps = {
  readonly icon: string;
  readonly label: string;
  readonly urlLabel: string;
  readonly urlPlaceholder: string;
  readonly titlePlaceholder: string;
  readonly accept: string;
  readonly defaultSrc: string;
  readonly defaultTitle: string;
  readonly commandName: "media.insertVideo" | "media.insertAudio";
  readonly createLocalSource: (file: File) => {
    readonly src: string;
    readonly title: string;
    readonly revoke: () => void;
  } | null;
};

function LocalMediaControl(props: LocalMediaControlProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState(props.defaultSrc);
  const [title, setTitle] = useState(props.defaultTitle);
  const [error, setError] = useState("");
  const [stagedLocal, setStagedLocal] = useState<{
    readonly src: string;
    readonly title: string;
    readonly revoke: () => void;
  } | null>(null);
  const autoFilledTitleRef = useRef(props.defaultTitle);
  const stagedLocalRef = useRef(stagedLocal);
  const insertedRevokersRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    stagedLocalRef.current = stagedLocal;
  }, [stagedLocal]);

  useEffect(() => {
    return () => {
      stagedLocalRef.current?.revoke();
      for (const revoke of insertedRevokersRef.current) {
        revoke();
      }
      insertedRevokersRef.current = [];
    };
  }, []);

  const discardStagedLocal = (): void => {
    if (stagedLocal === null) return;
    stagedLocal.revoke();
    if (src === stagedLocal.src) {
      setSrc(props.defaultSrc);
    }
    setStagedLocal(null);
  };

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) {
      discardStagedLocal();
      setError("");
    }
    setOpen(nextOpen);
  };

  const onLocalFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file === undefined) return;
    const local = props.createLocalSource(file);
    if (local === null) {
      setError("Selected file is empty or has an unsupported media type.");
      event.target.value = "";
      return;
    }
    stagedLocal?.revoke();
    setStagedLocal(local);
    setSrc(local.src);
    setError("");
    if (title.trim() === "" || title === autoFilledTitleRef.current) {
      setTitle(local.title);
      autoFilledTitleRef.current = local.title;
    }
  };

  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label={props.label}
        onClick={() => setOpen(true)}
      >
        {props.icon}
      </button>
      <QuillDialog
        open={open}
        onOpenChange={handleOpenChange}
        aria-label={props.label}
        className="image-dialog"
      >
        <h2>{props.label}</h2>
        <label className="field">
          <span>{props.urlLabel}</span>
          <input
            type="url"
            value={src}
            placeholder={props.urlPlaceholder}
            onChange={(event) => {
              if (stagedLocal !== null) {
                stagedLocal.revoke();
                setStagedLocal(null);
              }
              setError("");
              setSrc(event.target.value);
            }}
          />
        </label>
        <label className="field">
          <span>From computer</span>
          <input type="file" accept={props.accept} onChange={onLocalFile} />
        </label>
        <label className="field">
          <span>Title (optional)</span>
          <input
            type="text"
            value={title}
            placeholder={props.titlePlaceholder}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {error === "" ? null : <p className="status">{error}</p>}
        <div className="popover-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              const targetSrc =
                stagedLocal !== null ? stagedLocal.src : src.trim();
              if (targetSrc === "") {
                setError("Please enter a media URL or choose a local file.");
                return;
              }
              const ok = editor.commands.run(props.commandName, {
                src: targetSrc,
                ...(title.trim() === "" ? {} : { title: title.trim() }),
              });
              if (!ok) {
                setError("Unable to insert media: invalid source URL.");
                return;
              }
              if (stagedLocal !== null) {
                insertedRevokersRef.current.push(stagedLocal.revoke);
                setStagedLocal(null);
                setSrc(props.defaultSrc);
              }
              setError("");
              setOpen(false);
            }}
          >
            {props.label}
          </button>
          <button type="button" onClick={() => handleOpenChange(false)}>
            Close
          </button>
        </div>
      </QuillDialog>
    </>
  );
}

function VideoControl(): ReactElement {
  return (
    <LocalMediaControl
      icon="🎬"
      label="Insert video"
      urlLabel="Video URL (https://)"
      urlPlaceholder="https://…/clip.mp4"
      titlePlaceholder="Video title"
      accept="video/*"
      defaultSrc="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"
      defaultTitle="Sample flower video"
      commandName="media.insertVideo"
      createLocalSource={createLocalVideoSource}
    />
  );
}

function AudioControl(): ReactElement {
  return (
    <LocalMediaControl
      icon="🔊"
      label="Insert audio"
      urlLabel="Audio URL (https://)"
      urlPlaceholder="https://…/audio.mp3"
      titlePlaceholder="Audio title"
      accept="audio/*"
      defaultSrc="https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3"
      defaultTitle="Sample audio clip"
      commandName="media.insertAudio"
      createLocalSource={createLocalAudioSource}
    />
  );
}

function ExportPdfControl(): ReactElement {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<PdfPageFormat>("A4");
  const [orientation, setOrientation] =
    useState<PdfPageOrientation>("portrait");
  const [margin, setMargin] = useState<PdfMarginPreset>("normal");
  const [filename, setFilename] = useState("document.pdf");
  const [isEmbeddedHidden, setIsEmbeddedHidden] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");

  const handleExport = async (): Promise<void> => {
    setExporting(true);
    setStatus("");
    try {
      const result = await exportPdf(editor, {
        format,
        orientation,
        margin,
        filename,
        isEmbeddedHidden,
        download: true,
        onError: (err) => {
          setStatus(err instanceof Error ? err.message : String(err));
        },
      });
      if (result !== null) {
        setStatus(
          `Exported ${result.filename} (${String(result.pageCount)} page(s), ${result.format} ${result.orientation}).`,
        );
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label="Export PDF"
        onClick={() => {
          setStatus("");
          setOpen(true);
        }}
      >
        ⤓ PDF
      </button>
      <QuillDialog
        open={open}
        onOpenChange={setOpen}
        aria-label="Export PDF"
        className="image-dialog"
      >
        <h2>Export PDF</h2>
        <label className="field">
          <span>Page format</span>
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value as PdfPageFormat)}
          >
            <option value="A4">A4 (210 × 297 mm)</option>
            <option value="A5">A5 (148 × 210 mm)</option>
            <option value="A3">A3 (297 × 420 mm)</option>
            <option value="Letter">Letter (8.5 × 11 in)</option>
            <option value="Legal">Legal (8.5 × 14 in)</option>
          </select>
        </label>
        <label className="field">
          <span>Orientation</span>
          <select
            value={orientation}
            onChange={(event) =>
              setOrientation(event.target.value as PdfPageOrientation)
            }
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
        <label className="field">
          <span>Margins</span>
          <select
            value={margin}
            onChange={(event) =>
              setMargin(event.target.value as PdfMarginPreset)
            }
          >
            <option value="normal">Normal (15mm)</option>
            <option value="narrow">Narrow (8mm)</option>
            <option value="wide">Wide (25mm)</option>
          </select>
        </label>
        <label className="field">
          <span>Filename</span>
          <input
            type="text"
            value={filename}
            placeholder="document.pdf"
            onChange={(event) => setFilename(event.target.value)}
          />
        </label>
        <label className="field checkbox-field">
          <input
            type="checkbox"
            checked={isEmbeddedHidden}
            onChange={(event) => setIsEmbeddedHidden(event.target.checked)}
          />
          <span>Hide embedded media (video, audio, PDF)</span>
        </label>
        {status === "" ? null : <p className="status">{status}</p>}
        <div className="popover-actions">
          <button
            type="button"
            className="primary"
            disabled={exporting}
            onClick={() => {
              void handleExport();
            }}
          >
            {exporting ? "Exporting…" : "Export PDF"}
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </QuillDialog>
    </>
  );
}

function PdfControl(): ReactElement {
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState(SAMPLE_PDF_URL);
  const [title, setTitle] = useState("Sample PDF document");
  const [page, setPage] = useState("1");
  const [mode, setMode] = useState<PdfImportMode>("view");
  const [format, setFormat] = useState<PdfConversionFormat>("html");

  const onFile = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (mode === "view") {
      const localUrl = registerLocalPdf(file.name, bytes);
      editor.commands.run("pdf.insertEmbed", {
        src: localUrl,
        title: file.name,
        page: 1,
        zoom: 1,
      });
    } else {
      await importPdfToEditor(editor, bytes, { mode, format });
    }
    setOpen(false);
  };

  const onInsertFromUrl = async (): Promise<void> => {
    if (src.trim() === "") return;
    if (mode === "view") {
      const parsedPage = Number.parseInt(page, 10);
      editor.commands.run("pdf.insertEmbed", {
        src: src.trim(),
        ...(title.trim() === "" ? {} : { title: title.trim() }),
        page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
        zoom: 1,
      });
    } else {
      const controller = new AbortController();
      const bytes = await loadExamplePdf(src.trim(), controller.signal);
      await importPdfToEditor(editor, bytes, { mode, format });
    }
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label="Insert PDF"
        onClick={() => setOpen(true)}
      >
        📄
      </button>
      <QuillDialog
        open={open}
        onOpenChange={setOpen}
        aria-label="Insert PDF"
        className="image-dialog"
      >
        <h2>Import or embed PDF</h2>
        <label className="field">
          <span>Mode</span>
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value as PdfImportMode)}
          >
            <option value="view">Embed PDF viewer (view)</option>
            <option value="insert-content">
              Insert extracted content at caret (insert-content)
            </option>
            <option value="replace-content">
              Replace document content (replace-content)
            </option>
          </select>
        </label>
        {mode !== "view" ? (
          <label className="field">
            <span>Conversion format</span>
            <select
              value={format}
              onChange={(event) =>
                setFormat(event.target.value as PdfConversionFormat)
              }
            >
              <option value="html">HTML</option>
              <option value="markdown">Markdown</option>
              <option value="latex">LaTeX</option>
            </select>
          </label>
        ) : null}
        <label className="field">
          <span>Upload a local PDF file</span>
          <input
            type="file"
            accept="application/pdf"
            onChange={(event) => {
              void onFile(event);
            }}
          />
        </label>
        <label className="field">
          <span>Or PDF URL (https://)</span>
          <input
            type="url"
            value={src}
            placeholder="https://…/document.pdf"
            onChange={(event) => setSrc(event.target.value)}
          />
        </label>
        {mode === "view" ? (
          <>
            <label className="field">
              <span>Title (optional)</span>
              <input
                type="text"
                value={title}
                placeholder="Document title"
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Initial page</span>
              <input
                type="number"
                min={1}
                value={page}
                onChange={(event) => setPage(event.target.value)}
              />
            </label>
          </>
        ) : null}
        <div className="popover-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              void onInsertFromUrl();
            }}
          >
            {mode === "view"
              ? "Insert PDF"
              : mode === "insert-content"
                ? "Insert Content"
                : "Replace Content"}
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </QuillDialog>
    </>
  );
}

function DatagridControl(): ReactElement {
  return (
    <QuillMenu
      trigger={
        <button
          type="button"
          className="quill-toolbar-trigger"
          aria-label="Insert Data Grid"
        >
          ⊞
        </button>
      }
      label="Insert Data Grid"
    >
      <QuillMenuItem command="datagrid.insert">
        Insert blank 2 × 2 Data Grid
      </QuillMenuItem>
      <QuillMenuItem
        command="datagrid.insert"
        args={{
          columns: [
            { id: "pkg", header: "Package", width: 160 },
            { id: "version", header: "Version", width: 120 },
            { id: "status", header: "Status", width: 120 },
          ],
          rows: [
            {
              id: "r1",
              cells: {
                pkg: "@zealakit/quill",
                version: "1.0.0-beta.1",
                status: "Ready",
              },
            },
            {
              id: "r2",
              cells: {
                pkg: "@zealakit/datagrid",
                version: "1.0.0-beta.2",
                status: "Ready",
              },
            },
            {
              id: "r3",
              cells: {
                pkg: "@zealakit/ui-engine",
                version: "1.0.0-beta.1",
                status: "Ready",
              },
            },
          ],
        }}
      >
        Insert sample 3 × 3 Data Grid
      </QuillMenuItem>
    </QuillMenu>
  );
}

function extractText(node: QuillNode): string {
  if (typeof node.text === "string") return node.text;
  return node.content.map(extractText).join(" ");
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

function StatusBar(): ReactElement {
  const selectionKind = useQuillState(editor, (state) => state.selection.kind);
  const readOnly = useQuillState(editor, (state) => state.readOnly);
  useQuillState(editor, (state) => state.version);
  const text = extractText(editor.getJSON().doc);
  const words = countWords(text);

  return (
    <div className="status-bar" aria-live="polite">
      <span>
        {words} {words === 1 ? "word" : "words"} · {text.length} chars
      </span>
      <span>
        Selection: <code>{selectionKind}</code> ·{" "}
        {readOnly ? "Read-only" : "Editable"}
      </span>
    </div>
  );
}

function Inspector(): ReactElement {
  const version = useQuillState(editor, (state) => state.version);
  return (
    <section className="inspector" data-revision={version}>
      <h2>Live output</h2>
      <h3>HTML</h3>
      <HtmlPreview html={editor.getHTML()} revision={version} />
      <h3>JSON</h3>
      <pre>{JSON.stringify(editor.getJSON(), null, 2)}</pre>
    </section>
  );
}

function MediaLayoutGroup(): ReactElement | null {
  const selectedMedia = useQuillState(editor, (state) => {
    if (state.selection.kind !== "node") {
      return null;
    }
    const node = findNodeById(state.doc, state.selection.nodeId);
    if (
      node === null ||
      (node.type !== "image" && node.type !== "video" && node.type !== "audio")
    ) {
      return null;
    }
    const layout =
      node.attrs["layout"] === "inline" ||
      node.attrs["layout"] === "wrap" ||
      node.attrs["layout"] === "break"
        ? node.attrs["layout"]
        : "break";
    const align =
      layout === "wrap"
        ? node.attrs["align"] === "right"
          ? "right"
          : "left"
        : null;
    return {
      id: node.id ?? "",
      type: node.type,
      layout,
      align,
    };
  });

  if (selectedMedia === null) {
    return null;
  }

  const command =
    selectedMedia.type === "image"
      ? "image.setLayout"
      : selectedMedia.type === "video"
        ? "media.setVideoLayout"
        : "media.setAudioLayout";

  return (
    <>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Media layout">
        <button
          type="button"
          className="quill-toolbar-button"
          data-active={selectedMedia.layout === "inline" ? "true" : undefined}
          onClick={() =>
            editor.commands.run(command, {
              nodeId: selectedMedia.id,
              layout: "inline",
            })
          }
        >
          Inline
        </button>
        <button
          type="button"
          className="quill-toolbar-button"
          data-active={
            selectedMedia.layout === "wrap" && selectedMedia.align === "left"
              ? "true"
              : undefined
          }
          onClick={() =>
            editor.commands.run(command, {
              nodeId: selectedMedia.id,
              layout: "wrap",
              align: "left",
            })
          }
        >
          Wrap L
        </button>
        <button
          type="button"
          className="quill-toolbar-button"
          data-active={
            selectedMedia.layout === "wrap" && selectedMedia.align === "right"
              ? "true"
              : undefined
          }
          onClick={() =>
            editor.commands.run(command, {
              nodeId: selectedMedia.id,
              layout: "wrap",
              align: "right",
            })
          }
        >
          Wrap R
        </button>
        <button
          type="button"
          className="quill-toolbar-button"
          data-active={selectedMedia.layout === "break" ? "true" : undefined}
          onClick={() =>
            editor.commands.run(command, {
              nodeId: selectedMedia.id,
              layout: "break",
            })
          }
        >
          Break
        </button>
      </QuillToolbarGroup>
    </>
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
      <QuillToolbarGroup aria-label="Lists, links, embeds and tables">
        <QuillToolbarButton command="list.toggleBullet" label="Bullet list">
          ••
        </QuillToolbarButton>
        <QuillToolbarButton command="list.toggleOrdered" label="Ordered list">
          1.
        </QuillToolbarButton>
        <LinkControl />
        <ImageControl />
        <VideoControl />
        <AudioControl />
        <PdfControl />
        <ExportPdfControl />
        <DatagridControl />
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
      <QuillPluginToolbar group="custom" aria-label="Custom plugins" />
      <MediaLayoutGroup />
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
          Full-featured React editor with every Quill plugin (formatting, lists,
          tables, image upload, video, audio, PDF previews, and embedded Data
          Grids) on <code>@zealakit/ui-engine</code>.
        </p>
      </header>
      <Quill instance={editor}>
        <Toolbar />
        <TableContextMenu />
        <QuillBubble>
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
          <QuillToolbarButton
            command="removeFormat.clear"
            label="Clear formatting"
          >
            ⌫
          </QuillToolbarButton>
        </QuillBubble>
        <QuillContent placeholder="Start writing…" />
        <StatusBar />
      </Quill>
      <Inspector />
    </main>
  );
}
