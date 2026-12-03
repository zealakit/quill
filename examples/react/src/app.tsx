// Upload progress arrives from the adapter's subscription callbacks, not from a
// synchronous effect body; the heuristic flags the listener's setState calls.
// oxlint-disable react/set-state-in-effect
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ChangeEvent, ReactElement } from "react";
import type { HighlighterCore } from "shiki/core";
import {
  applyHtmlSource,
  assertSafeResourceStoreConfig,
  findNodeById,
} from "@zealakit/quill";
import type { QuillNode, ResourceStoreType } from "@zealakit/quill";
import {
  createLocalAudioSource,
  uploadAudioToStore,
} from "@zealakit/quill-plugin-audio";
import {
  createLocalVideoSource,
  uploadVideoToStore,
} from "@zealakit/quill-plugin-video";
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
  QuillToolbarIcon,
  QuillToolbarSeparator,
  useQuillCommand,
  useQuillState,
} from "@zealakit/quill-react";
import {
  exportPdf,
  importPdfToEditor,
  uploadPdfToStore,
} from "@zealakit/quill-plugin-pdf";
import type {
  PdfConversionFormat,
  PdfImportMode,
  PdfMarginPreset,
  PdfPageFormat,
  PdfPageOrientation,
} from "@zealakit/quill-plugin-pdf";
import { editor, resourceStoreManager } from "./create-example-editor.js";
import {
  HtmlPreview,
  formatHtmlForPreview,
  getCachedHtmlHighlighter,
  getHtmlHighlighter,
  tokenizeHtmlWithShiki,
} from "./html-preview.js";
import {
  loadExamplePdf,
  registerLocalPdf,
  SAMPLE_PDF_URL,
} from "./mock-pdf.js";
import { subscribeUploadEvents } from "./mock-upload.js";

const HtmlModeContext = createContext(false);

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
  const htmlMode = useContext(HtmlModeContext);
  const unsetCommand =
    kind === "color" ? "font.unsetColor" : "font.unsetBackground";
  return (
    <QuillPopover
      trigger={
        <button
          type="button"
          className="quill-toolbar-trigger"
          aria-label={kind === "color" ? "Text color" : "Highlight"}
          title={kind === "color" ? "Text color" : "Highlight"}
          disabled={htmlMode}
        >
          <QuillToolbarIcon
            icon={kind === "color" ? "text-color" : "highlight"}
          />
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

  const htmlMode = useContext(HtmlModeContext);
  return (
    <QuillPopover
      trigger={
        <button
          type="button"
          className="quill-toolbar-trigger"
          aria-label="Link"
          title="Link"
          disabled={htmlMode}
        >
          <QuillToolbarIcon icon="link" />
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

  const htmlMode = useContext(HtmlModeContext);
  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label="Insert image"
        title="Insert image"
        disabled={htmlMode}
        onClick={() => setOpen(true)}
      >
        <QuillToolbarIcon icon="image" />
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
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const uploadAbortRef = useRef<AbortController | null>(null);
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
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = null;
      setUploading(false);
      setUploadProgress(0);
      discardStagedLocal();
      setError("");
    }
    setOpen(nextOpen);
  };

  const onLocalFile = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    if (file === undefined) return;
    if (resourceStoreManager.isConnected()) {
      uploadAbortRef.current?.abort();
      const controller = new AbortController();
      uploadAbortRef.current = controller;
      setUploading(true);
      setUploadProgress(0);
      setError("");
      try {
        const result =
          props.commandName === "media.insertVideo"
            ? await uploadVideoToStore(file, {
                resourceStore: resourceStoreManager,
                signal: controller.signal,
                onProgress: (ratio) =>
                  setUploadProgress(Math.round(ratio * 100)),
              })
            : await uploadAudioToStore(file, {
                resourceStore: resourceStoreManager,
                signal: controller.signal,
                onProgress: (ratio) =>
                  setUploadProgress(Math.round(ratio * 100)),
              });
        stagedLocal?.revoke();
        setStagedLocal(null);
        setSrc(result.src);
        if (title.trim() === "" || title === autoFilledTitleRef.current) {
          setTitle(result.title);
          autoFilledTitleRef.current = result.title;
        }
      } catch (uploadError) {
        if (!controller.signal.aborted) {
          setError(
            uploadError instanceof Error
              ? uploadError.message
              : "Failed to upload media to connected store.",
          );
        }
      } finally {
        if (uploadAbortRef.current === controller) {
          uploadAbortRef.current = null;
        }
        setUploading(false);
      }
      return;
    }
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

  const htmlMode = useContext(HtmlModeContext);
  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label={props.label}
        title={props.label}
        disabled={htmlMode}
        onClick={() => setOpen(true)}
      >
        <QuillToolbarIcon icon={props.icon} />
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
          <input
            type="file"
            accept={props.accept}
            disabled={uploading}
            onChange={(event) => {
              void onLocalFile(event);
            }}
          />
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
        {uploading ? (
          <p className="status">
            Uploading to connected store… {String(uploadProgress)}%
          </p>
        ) : null}
        {error === "" ? null : <p className="status">{error}</p>}
        <div className="popover-actions">
          <button
            type="button"
            className="primary"
            disabled={uploading}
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
      icon="video"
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
      icon="audio"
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
        title="Export PDF"
        onClick={() => {
          setStatus("");
          setOpen(true);
        }}
      >
        <QuillToolbarIcon icon="pdf-export" />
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
  const [pdfError, setPdfError] = useState("");
  const [pdfUploading, setPdfUploading] = useState(false);

  const onFile = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) return;
    setPdfError("");
    if (mode === "view") {
      if (resourceStoreManager.isConnected()) {
        setPdfUploading(true);
        try {
          const uploaded = await uploadPdfToStore(file, {
            resourceStore: resourceStoreManager,
          });
          if (uploaded !== null) {
            editor.commands.run("pdf.insertEmbed", {
              src: uploaded.url,
              title: uploaded.title,
              page: 1,
              zoom: 1,
            });
            setOpen(false);
            return;
          }
        } catch (error) {
          setPdfError(
            error instanceof Error
              ? error.message
              : "Failed to upload PDF to connected store.",
          );
          return;
        } finally {
          setPdfUploading(false);
        }
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const localUrl = registerLocalPdf(file.name, bytes);
      editor.commands.run("pdf.insertEmbed", {
        src: localUrl,
        title: file.name,
        page: 1,
        zoom: 1,
      });
    } else {
      const bytes = new Uint8Array(await file.arrayBuffer());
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

  const htmlMode = useContext(HtmlModeContext);
  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label="Insert PDF"
        title="Insert PDF"
        disabled={htmlMode}
        onClick={() => setOpen(true)}
      >
        <QuillToolbarIcon icon="pdf" />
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
            disabled={pdfUploading}
            onChange={(event) => {
              void onFile(event);
            }}
          />
        </label>
        {pdfUploading ? (
          <p className="status">Uploading PDF to connected store…</p>
        ) : null}
        {pdfError === "" ? null : <p className="status">{pdfError}</p>}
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

function ResourceStoreControl(): ReactElement {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState(() =>
    resourceStoreManager.getSnapshot(),
  );
  const [storeType, setStoreType] = useState<ResourceStoreType>("aws");
  const [endpoint, setEndpoint] = useState(
    "https://storage.example.com/upload",
  );
  const [bucket, setBucket] = useState("quill-media");
  const [prefix, setPrefix] = useState("uploads");
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    return resourceStoreManager.subscribe(setSnapshot);
  }, []);

  const buildProvider = () => {
    const cleanEndpoint = endpoint.trim().replace(/\/+$/, "");
    const cleanBucket = bucket.trim() || "default";
    const cleanPrefix = prefix.trim().replace(/^\/+|\/+$/g, "");
    const id = `demo-${storeType}`;
    const label = `${storeType.toUpperCase()} (${cleanBucket})`;
    const config = {
      id,
      type: storeType,
      label,
      endpoint: cleanEndpoint,
      containerOrBucket: cleanBucket,
      ...(cleanPrefix === "" ? {} : { pathPrefix: cleanPrefix }),
    };
    assertSafeResourceStoreConfig(config);
    return {
      id,
      type: storeType,
      label,
      config,
      testConnection: async () => {
        if (!cleanEndpoint.startsWith("https://")) {
          return {
            ok: false,
            status: "error" as const,
            message: "Store endpoint must use https://",
          };
        }
        return {
          ok: true,
          status: "connected" as const,
          message: `Connected to ${label}`,
        };
      },
      upload: async (
        file: File,
        ctx: {
          readonly kind: "image" | "video" | "audio" | "pdf";
          readonly signal: AbortSignal;
          readonly onProgress: (ratio: number) => void;
        },
      ) => {
        ctx.onProgress(0.25);
        if (ctx.signal.aborted) {
          throw new Error("Upload aborted");
        }
        const key = [cleanPrefix, ctx.kind, file.name]
          .filter((part) => part !== "")
          .join("/");
        ctx.onProgress(1);
        return {
          url: `${cleanEndpoint}/${cleanBucket}/${encodeURI(key)}`,
          key,
          size: file.size,
          ...(file.type !== "" ? { mimeType: file.type } : {}),
        };
      },
    };
  };

  const handleConnect = async (): Promise<void> => {
    setBusy(true);
    setStatusMessage("");
    try {
      const provider = buildProvider();
      const ok = await resourceStoreManager.connect(provider);
      const next = resourceStoreManager.getSnapshot();
      setStatusMessage(
        ok
          ? `Connected to ${provider.config.label}`
          : (next.lastError ?? "Connection failed"),
      );
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Invalid store configuration",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = (): void => {
    resourceStoreManager.disconnect();
    setStatusMessage("Disconnected (using local fallback)");
  };

  return (
    <>
      <button
        type="button"
        className="quill-toolbar-trigger"
        aria-label="Resource store"
        title="Resource store"
        data-active={snapshot.status === "connected" ? "true" : "false"}
        onClick={() => setOpen(true)}
      >
        <QuillToolbarIcon icon="resource-store" />
      </button>
      <QuillDialog
        open={open}
        onOpenChange={setOpen}
        aria-label="Resource store"
        className="image-dialog"
      >
        <h2>Resource Store Connection</h2>
        <p className="status">
          Status: <strong>{snapshot.status}</strong>
          {snapshot.activeStore === null
            ? " (local fallback active)"
            : ` — ${snapshot.activeStore.label}`}
        </p>
        <label className="field">
          <span>Provider</span>
          <select
            value={storeType}
            onChange={(event) =>
              setStoreType(event.target.value as ResourceStoreType)
            }
          >
            <option value="aws">AWS S3 (aws)</option>
            <option value="azure">Azure Blob (azure)</option>
            <option value="vps">VPS Storage (vps)</option>
            <option value="custom">Custom Adapter (custom)</option>
          </select>
        </label>
        <label className="field">
          <span>Presign / Upload Endpoint (HTTPS)</span>
          <input
            type="url"
            value={endpoint}
            onChange={(event) => setEndpoint(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Bucket / Container</span>
          <input
            type="text"
            value={bucket}
            onChange={(event) => setBucket(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Key Prefix (optional)</span>
          <input
            type="text"
            value={prefix}
            onChange={(event) => setPrefix(event.target.value)}
          />
        </label>
        {statusMessage === "" ? null : (
          <p className="status">{statusMessage}</p>
        )}
        <div className="popover-actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => {
              void handleConnect();
            }}
          >
            {snapshot.status === "connected" ? "Reconnect" : "Connect"}
          </button>
          <button
            type="button"
            disabled={busy || snapshot.status !== "connected"}
            onClick={handleDisconnect}
          >
            Disconnect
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
  const htmlMode = useContext(HtmlModeContext);
  return (
    <QuillMenu
      trigger={
        <button
          type="button"
          className="quill-toolbar-trigger"
          aria-label="Insert Data Grid"
          title="Insert Data Grid"
          disabled={htmlMode}
        >
          <QuillToolbarIcon icon="datagrid" />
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

function StatusBar({
  viewMode,
  htmlReadOnly,
}: {
  readonly viewMode: "text" | "html";
  readonly htmlReadOnly: boolean;
}): ReactElement {
  const selectionKind = useQuillState(editor, (state) => state.selection.kind);
  const readOnly = useQuillState(editor, (state) => state.readOnly);
  useQuillState(editor, (state) => state.version);
  const text = extractText(editor.getJSON().doc);
  const words = countWords(text);
  const modeLabel =
    viewMode === "html"
      ? htmlReadOnly
        ? "HTML source (read-only)"
        : "HTML source"
      : readOnly
        ? "Read-only"
        : "Editable";

  return (
    <div className="status-bar" aria-live="polite">
      <span>
        {words} {words === 1 ? "word" : "words"} · {text.length} chars
      </span>
      <span>
        Selection: <code>{selectionKind}</code> · {modeLabel}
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
  const htmlMode = useContext(HtmlModeContext);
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

  if (htmlMode || selectedMedia === null) {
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
  const htmlMode = useContext(HtmlModeContext);
  return (
    <button
      type="button"
      className="read-only-toggle"
      aria-pressed={readOnly ? "true" : "false"}
      disabled={htmlMode}
      onClick={() => {
        editor.setReadOnly(!readOnly);
      }}
    >
      {readOnly ? "Read-only" : "Editable"}
    </button>
  );
}

type HtmlModeToggleProps = {
  readonly viewMode: "text" | "html";
  readonly onToggle: () => void;
};

function HtmlModeToggle({
  viewMode,
  onToggle,
}: HtmlModeToggleProps): ReactElement {
  const isHtml = viewMode === "html";
  return (
    <button
      type="button"
      className="quill-toolbar-button html-source-toggle"
      aria-label="Toggle HTML source mode"
      title="Toggle HTML source mode"
      aria-pressed={isHtml ? "true" : "false"}
      data-active={isHtml ? "" : undefined}
      onClick={onToggle}
    >
      <QuillToolbarIcon icon="html-source" />
      <span>{isHtml ? "Rich Text" : "HTML"}</span>
    </button>
  );
}

type HtmlSourceEditorProps = {
  readonly html: string;
  readonly readOnly: boolean;
  readonly error: string;
  readonly onChange: (nextHtml: string) => void;
  readonly onRevert: () => void;
  readonly onDiscard: () => void;
};

const LARGE_HTML_DEBOUNCE_THRESHOLD = 8_000;
const LARGE_HTML_DEBOUNCE_MS = 80;

function HtmlSourceEditor({
  html,
  readOnly,
  error,
  onChange,
  onRevert,
  onDiscard,
}: HtmlSourceEditorProps): ReactElement {
  const [highlighter, setHighlighter] = useState<HighlighterCore | null>(() =>
    getCachedHtmlHighlighter(),
  );
  const [debouncedHtml, setDebouncedHtml] = useState(html);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    void getHtmlHighlighter().then((instance) => {
      if (active) {
        setHighlighter(instance);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (html.length <= LARGE_HTML_DEBOUNCE_THRESHOLD) {
      setDebouncedHtml(html);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedHtml(html);
    }, LARGE_HTML_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [html]);

  const highlightTarget =
    html.length <= LARGE_HTML_DEBOUNCE_THRESHOLD ? html : debouncedHtml;
  const isStaleHighlight = highlightTarget !== html;

  const tokenLines = useMemo(() => {
    if (highlighter === null || isStaleHighlight) {
      return null;
    }
    return tokenizeHtmlWithShiki(highlighter, highlightTarget);
  }, [highlighter, highlightTarget, isStaleHighlight]);

  const lineCount = useMemo(() => Math.max(1, html.split("\n").length), [html]);

  const handleScroll = (): void => {
    const textarea = textareaRef.current;
    if (textarea === null) return;
    if (preRef.current !== null) {
      preRef.current.scrollTop = textarea.scrollTop;
      preRef.current.scrollLeft = textarea.scrollLeft;
    }
    if (gutterRef.current !== null) {
      gutterRef.current.scrollTop = textarea.scrollTop;
    }
  };

  return (
    <section
      className="html-source-panel"
      aria-label="HTML source editor panel"
    >
      <div className="html-source-header">
        <strong>HTML Source Mode</strong>
        <span>
          {readOnly
            ? "Read-only source preview."
            : 'Edit raw HTML below, then click "</> Rich Text" to sync back.'}
        </span>
      </div>
      {error === "" ? null : (
        <div className="html-source-error" role="alert">
          <p>{error}</p>
          <div className="html-source-error-actions">
            <button type="button" onClick={onRevert}>
              Revert to last valid HTML
            </button>
            <button type="button" onClick={onDiscard}>
              Discard &amp; return to Rich Text
            </button>
          </div>
        </div>
      )}
      <div className="html-source-editor-shell">
        <div ref={gutterRef} className="html-source-gutter" aria-hidden="true">
          {Array.from({ length: lineCount }, (_, index) => (
            <span key={`ln-${String(index + 1)}`}>{String(index + 1)}</span>
          ))}
        </div>
        <div className="html-source-viewport">
          <pre
            ref={preRef}
            className="html-source-highlight-layer"
            aria-hidden="true"
            data-shiki={tokenLines === null ? "false" : "true"}
          >
            <code>
              {tokenLines === null
                ? html
                : tokenLines.map((line, lineIdx) => {
                    return (
                      <span key={`l-${String(lineIdx)}`} className="shiki-line">
                        {line.map((token) => (
                          <span
                            key={`t-${String(token.offset)}`}
                            style={
                              token.color === undefined
                                ? undefined
                                : { color: token.color }
                            }
                          >
                            {token.content}
                          </span>
                        ))}
                        {lineIdx < tokenLines.length - 1 ? "\n" : ""}
                      </span>
                    );
                  })}
              {html.endsWith("\n") ? " " : ""}
            </code>
          </pre>
          <textarea
            ref={textareaRef}
            className="html-source-textarea"
            aria-label="HTML source editor"
            value={html}
            readOnly={readOnly}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            onScroll={handleScroll}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </div>
    </section>
  );
}

type ToolbarProps = {
  readonly viewMode: "text" | "html";
  readonly onToggleViewMode: () => void;
};

function Toolbar({ viewMode, onToggleViewMode }: ToolbarProps): ReactElement {
  const htmlMode = viewMode === "html";
  return (
    <QuillToolbar aria-label="Formatting">
      <QuillToolbarGroup aria-label="Basic styles">
        <QuillToolbarButton command="bold.toggle" label="Bold" icon="bold" />
        <QuillToolbarButton
          command="italic.toggle"
          label="Italic"
          icon="italic"
        />
        <QuillToolbarButton
          command="underline.toggle"
          label="Underline"
          icon="underline"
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
      <QuillToolbarGroup aria-label="Colour and format">
        <ColorControl kind="color" />
        <ColorControl kind="background" />
        <QuillToolbarButton
          command="removeFormat.clear"
          label="Remove format"
          icon="remove-format"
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
          command="heading.set"
          args={{ level: 3 }}
          label="Heading 3"
          icon="heading-3"
        />
        <QuillToolbarButton
          command="paragraph.set"
          label="Paragraph"
          icon="paragraph"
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
      <QuillToolbarGroup aria-label="Alignment and indentation">
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "left" }}
          label="Align left"
          icon="align-left"
        />
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "center" }}
          label="Align center"
          icon="align-center"
        />
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "right" }}
          label="Align right"
          icon="align-right"
        />
        <QuillToolbarButton
          command="alignment.set"
          args={{ align: "justify" }}
          label="Justify"
          icon="align-justify"
        />
        <QuillToolbarButton
          command="indent.increase"
          label="Increase indent"
          icon="indent"
        />
        <QuillToolbarButton
          command="indent.decrease"
          label="Decrease indent"
          icon="outdent"
        />
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Lists, links, embeds and tables">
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
        <LinkControl />
        <ImageControl />
        <VideoControl />
        <AudioControl />
        <PdfControl />
        <ExportPdfControl />
        <ResourceStoreControl />
        <DatagridControl />
        <QuillMenu
          trigger={
            <button
              type="button"
              className="quill-toolbar-trigger"
              aria-label="Insert table"
              title="Insert table"
              disabled={htmlMode}
            >
              <QuillToolbarIcon icon="table" />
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
        <QuillToolbarButton command="history.undo" label="Undo" icon="undo" />
        <QuillToolbarButton command="history.redo" label="Redo" icon="redo" />
      </QuillToolbarGroup>
      <QuillToolbarSeparator />
      <QuillToolbarGroup aria-label="Document">
        <ReadOnlyToggle />
        <HtmlModeToggle viewMode={viewMode} onToggle={onToggleViewMode} />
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
  const [viewMode, setViewMode] = useState<"text" | "html">("text");
  const [htmlDraft, setHtmlDraft] = useState("");
  const [htmlError, setHtmlError] = useState("");
  const [htmlReadOnly, setHtmlReadOnly] = useState(false);
  const wasReadOnlyRef = useRef(false);

  const handleToggleViewMode = (): void => {
    if (viewMode === "text") {
      const priorReadOnly = editor.isReadOnly();
      wasReadOnlyRef.current = priorReadOnly;
      setHtmlReadOnly(priorReadOnly);
      editor.setReadOnly(true);
      setHtmlDraft(
        formatHtmlForPreview(editor.getHTML(), { truncateDataUris: false }),
      );
      setHtmlError("");
      setViewMode("html");
      return;
    }

    if (!wasReadOnlyRef.current) {
      const result = applyHtmlSource(editor, htmlDraft);
      if (!result.ok) {
        setHtmlError(result.message);
        return;
      }
      editor.setReadOnly(false);
    } else {
      editor.setReadOnly(true);
    }
    setHtmlError("");
    setViewMode("text");
  };

  const handleRevertHtml = (): void => {
    setHtmlDraft(
      formatHtmlForPreview(editor.getHTML(), { truncateDataUris: false }),
    );
    setHtmlError("");
  };

  const handleDiscardHtml = (): void => {
    editor.setReadOnly(wasReadOnlyRef.current);
    setHtmlError("");
    setViewMode("text");
  };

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
      <HtmlModeContext.Provider value={viewMode === "html"}>
        <Quill instance={editor}>
          <Toolbar
            viewMode={viewMode}
            onToggleViewMode={handleToggleViewMode}
          />
          <TableContextMenu />
          {viewMode === "text" ? (
            <QuillBubble>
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
                command="underline.toggle"
                label="Underline"
                icon="underline"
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
              <QuillToolbarButton
                command="removeFormat.clear"
                label="Clear formatting"
                icon="remove-format"
              />
            </QuillBubble>
          ) : null}
          {viewMode === "text" ? (
            <QuillContent placeholder="Start writing…" />
          ) : (
            <HtmlSourceEditor
              html={htmlDraft}
              readOnly={htmlReadOnly}
              error={htmlError}
              onChange={(next) => {
                setHtmlDraft(next);
                if (htmlError !== "") {
                  setHtmlError("");
                }
              }}
              onRevert={handleRevertHtml}
              onDiscard={handleDiscardHtml}
            />
          )}
          <StatusBar viewMode={viewMode} htmlReadOnly={htmlReadOnly} />
        </Quill>
      </HtmlModeContext.Provider>
      <Inspector />
    </main>
  );
}
