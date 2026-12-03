import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import {
  createToolbarIconElement,
  createTransaction,
  findNodeById,
  sanitizeUrl,
} from "@zealakit/quill";
import type {
  Cleanup,
  EditorState,
  PluginViewContext,
  QuillNode,
  ResourceStoreManager,
} from "@zealakit/quill";
import {
  openEditImageDialog,
  type EditImageDialogController,
  type EditedImageRenderResult,
} from "./edit-image-dialog.js";

export type ImageEditUploadResult = {
  readonly src: string;
  readonly width?: number;
  readonly height?: number;
  readonly alt?: string;
};

export type ImageEditCommitHandler = (
  file: File,
  ctx: { readonly nodeId: string; readonly signal: AbortSignal },
) => Promise<ImageEditUploadResult | null>;

export type ImageToolbarOptions = {
  readonly allowDataImage: boolean;
  readonly resourceStore?: ResourceStoreManager | undefined;
  readonly uploadAdapter?:
    | {
        readonly upload: (
          file: File,
          ctx: {
            readonly signal: AbortSignal;
            readonly onProgress: (ratio: number) => void;
          },
        ) => Promise<ImageEditUploadResult>;
      }
    | undefined;
  readonly onEditImage?: ImageEditCommitHandler | undefined;
};

function isImageElement(element: Element): element is HTMLImageElement {
  return element.tagName === "IMG";
}

function findImageElement(
  root: HTMLElement,
  nodeId: string,
): HTMLImageElement | null {
  for (const element of root.querySelectorAll("[data-quill-id]")) {
    if (isImageElement(element) && element.dataset["quillId"] === nodeId) {
      return element;
    }
  }
  return null;
}

function selectedImageNode(state: EditorState): QuillNode | null {
  if (state.selection.kind !== "node") {
    return null;
  }
  const node = findNodeById(state.doc, state.selection.nodeId);
  return node !== null && node.type === "image" ? node : null;
}

function currentLayoutOf(node: QuillNode): {
  readonly layout: "inline" | "wrap" | "break";
  readonly align: "left" | "right" | null;
} {
  const rawLayout = node.attrs["layout"];
  const layout =
    rawLayout === "inline" || rawLayout === "wrap" || rawLayout === "break"
      ? rawLayout
      : "break";
  const align =
    layout === "wrap"
      ? node.attrs["align"] === "right"
        ? "right"
        : "left"
      : null;
  return { layout, align };
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(dataUrl);
  if (match === null) return null;
  const mime = match[1] ?? "image/png";
  const b64 = match[2] ?? "";
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export function mountImageToolbar(
  context: PluginViewContext,
  options: ImageToolbarOptions,
): Cleanup {
  const doc = context.root.ownerDocument;
  let bar: HTMLElement | null = null;
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let stopAutoUpdate: Cleanup | null = null;
  let dialog: EditImageDialogController | null = null;
  let activeNodeId: string | null = null;
  let activeImg: HTMLImageElement | null = null;
  let activeAbort: AbortController | null = null;
  let disposed = false;

  const buttons = new Map<string, HTMLButtonElement>();

  const makeBtn = (
    action: string,
    label: string,
    iconName?: string,
  ): HTMLButtonElement => {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "quill-toolbar-button";
    btn.dataset["imageAction"] = action;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.style.setProperty("display", "inline-flex");
    btn.style.setProperty("align-items", "center");
    btn.style.setProperty("gap", "4px");
    btn.style.setProperty("padding", "4px 8px");
    btn.style.setProperty("border", "1px solid transparent");
    btn.style.setProperty("border-radius", "4px");
    btn.style.setProperty("background", "transparent");
    btn.style.setProperty("cursor", "pointer");
    btn.style.setProperty("font-size", "12px");
    if (iconName !== undefined) {
      const svg = createToolbarIconElement(doc, iconName);
      if (svg !== null) {
        btn.append(svg);
      }
    }
    const span = doc.createElement("span");
    span.textContent = label;
    btn.append(span);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
    });
    buttons.set(action, btn);
    return btn;
  };

  const setActiveBtn = (action: string, active: boolean): void => {
    const btn = buttons.get(action);
    if (btn === undefined) return;
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    if (active) {
      btn.dataset["active"] = "true";
    } else {
      delete btn.dataset["active"];
    }
  };

  const syncButtons = (node: QuillNode): void => {
    const { layout, align } = currentLayoutOf(node);
    setActiveBtn("layout-inline", layout === "inline");
    setActiveBtn("layout-wrap-left", layout === "wrap" && align === "left");
    setActiveBtn("layout-wrap-right", layout === "wrap" && align === "right");
    setActiveBtn("layout-break", layout === "break");
  };

  const closeToolbar = (): void => {
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    scope?.deactivate();
    scope = null;
    const prevLayer = layer;
    layer = null;
    prevLayer?.release();
    bar?.remove();
    bar = null;
    buttons.clear();
    activeNodeId = null;
    activeImg = null;
  };

  const applyLayout = (
    layout: "inline" | "wrap" | "break",
    align: "left" | "right" | null,
  ): void => {
    if (activeNodeId === null) return;
    const state = context.getState();
    if (state.readOnly) return;
    const node = findNodeById(state.doc, activeNodeId);
    if (node === null || node.type !== "image") return;
    context.dispatch(
      createTransaction()
        .setNodeAttrs(activeNodeId, { ...node.attrs, layout, align })
        .setMeta({ origin: "command" })
        .build(),
    );
  };

  const commitEditedImage = async (
    nodeId: string,
    rendered: EditedImageRenderResult,
  ): Promise<void> => {
    const state = context.getState();
    if (state.readOnly) return;
    const node = findNodeById(state.doc, nodeId);
    if (node === null || node.type !== "image") return;

    const blob =
      rendered.blob ??
      (rendered.dataUrl !== null ? dataUrlToBlob(rendered.dataUrl) : null);
    let nextSrc: string | null = null;
    let nextWidth = rendered.width;
    let nextHeight = rendered.height;

    activeAbort?.abort();
    const controller = new AbortController();
    activeAbort = controller;
    if (blob !== null) {
      const file = new File([blob], "edited-image.png", { type: "image/png" });
      if (options.onEditImage !== undefined) {
        const res = await options.onEditImage(file, {
          nodeId,
          signal: controller.signal,
        });
        if (res !== null) {
          nextSrc = res.src;
          nextWidth = res.width ?? nextWidth;
          nextHeight = res.height ?? nextHeight;
        }
      } else if (options.resourceStore?.isConnected() === true) {
        const res = await options.resourceStore.upload(file, {
          kind: "image",
          signal: controller.signal,
          onProgress: () => {},
        });
        nextSrc = res.url;
      } else if (options.uploadAdapter !== undefined) {
        const res = await options.uploadAdapter.upload(file, {
          signal: controller.signal,
          onProgress: () => {},
        });
        nextSrc = res.src;
        nextWidth = res.width ?? nextWidth;
        nextHeight = res.height ?? nextHeight;
      }
    }
    if (controller.signal.aborted || disposed) {
      return;
    }

    if (
      nextSrc === null &&
      rendered.dataUrl !== null &&
      options.allowDataImage
    ) {
      nextSrc = rendered.dataUrl;
    }

    if (nextSrc !== null) {
      const checked = sanitizeUrl(nextSrc, {
        allowDataImage: options.allowDataImage,
      });
      if (!checked.safe) {
        nextSrc = null;
      } else {
        nextSrc = checked.url;
      }
    }

    if (disposed) return;
    const latest = findNodeById(context.getState().doc, nodeId);
    if (latest === null || latest.type !== "image") return;

    context.dispatch(
      createTransaction()
        .setNodeAttrs(nodeId, {
          ...latest.attrs,
          ...(nextSrc !== null
            ? { src: nextSrc, srcset: null, sizes: null }
            : {}),
          width: nextWidth,
          height: nextHeight,
        })
        .setMeta({ origin: "command" })
        .build(),
    );
  };

  const openToolbar = (node: QuillNode, img: HTMLImageElement): void => {
    const nodeId = node.id;
    if (nodeId === undefined) return;
    if (bar !== null && activeNodeId === nodeId && activeImg === img) {
      syncButtons(node);
      return;
    }
    closeToolbar();
    activeNodeId = nodeId;
    activeImg = img;

    const el = doc.createElement("div");
    el.className = "quill-bubble quill-image-toolbar";
    el.dataset["quillUi"] = "true";
    el.dataset["imageToolbar"] = "true";
    el.setAttribute("contenteditable", "false");
    el.setAttribute("role", "toolbar");
    el.setAttribute("aria-label", "Image actions");
    el.style.setProperty("position", "fixed");
    el.style.setProperty("z-index", "1000");
    el.style.setProperty("display", "flex");
    el.style.setProperty("align-items", "center");
    el.style.setProperty("gap", "4px");
    el.style.setProperty("padding", "4px 6px");
    el.style.setProperty("background", "#ffffff");
    el.style.setProperty("border", "1px solid #cbd5e1");
    el.style.setProperty("border-radius", "6px");
    el.style.setProperty("box-shadow", "0 4px 16px rgba(15, 23, 42, 0.12)");

    const inlineBtn = makeBtn("layout-inline", "Inline", "align-left");
    inlineBtn.addEventListener("click", () => applyLayout("inline", null));

    const wrapLBtn = makeBtn("layout-wrap-left", "Wrap L", "align-left");
    wrapLBtn.addEventListener("click", () => applyLayout("wrap", "left"));

    const wrapRBtn = makeBtn("layout-wrap-right", "Wrap R", "align-right");
    wrapRBtn.addEventListener("click", () => applyLayout("wrap", "right"));

    const breakBtn = makeBtn("layout-break", "Break", "align-center");
    breakBtn.addEventListener("click", () => applyLayout("break", null));

    const editBtn = makeBtn("edit-image", "Edit image", "image");
    editBtn.setAttribute("aria-haspopup", "dialog");
    editBtn.addEventListener("click", () => {
      if (activeNodeId === null) return;
      const targetId = activeNodeId;
      const latest = findNodeById(context.getState().doc, targetId);
      if (latest === null || latest.type !== "image") return;
      dialog?.destroy();
      dialog = openEditImageDialog(doc, {
        src: String(latest.attrs["src"] ?? ""),
        alt: String(latest.attrs["alt"] ?? ""),
        width:
          typeof latest.attrs["width"] === "number"
            ? latest.attrs["width"]
            : null,
        height:
          typeof latest.attrs["height"] === "number"
            ? latest.attrs["height"]
            : null,
        onApply: (rendered) => commitEditedImage(targetId, rendered),
      });
    });

    el.append(inlineBtn, wrapLBtn, wrapRBtn, breakBtn, editBtn);
    doc.body.append(el);
    bar = el;
    syncButtons(node);

    const updatePos = (): void => {
      const pos = computePosition(img, el, {
        placement: "top-start",
        strategy: "fixed",
        offset: 8,
        flip: true,
        shift: true,
        padding: 8,
      });
      if (bar === el) {
        el.style.setProperty("position", pos.strategy);
        el.style.setProperty("top", `${String(pos.y)}px`);
        el.style.setProperty("left", `${String(pos.x)}px`);
      }
    };
    updatePos();
    stopAutoUpdate = autoUpdate(img, el, updatePos);

    scope = createFocusScope({
      container: el,
      trap: false,
      returnFocus: false,
    });
    scope.activate();

    layer = createLayer({
      element: el,
      inside: [img],
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: () => {
        closeToolbar();
      },
    });
  };

  const sync = (): void => {
    if (disposed) return;
    const state = context.getState();
    if (state.readOnly) {
      dialog?.destroy();
      dialog = null;
      closeToolbar();
      return;
    }
    const node = selectedImageNode(state);
    if (node === null || node.id === undefined) {
      if (dialog === null || !dialog.isOpen()) {
        closeToolbar();
      }
      return;
    }
    const img = findImageElement(context.root, node.id);
    if (img === null) {
      closeToolbar();
      return;
    }
    openToolbar(node, img);
  };

  const onRootClick = (event: MouseEvent): void => {
    if (disposed || bar !== null) return;
    const target = event.target;
    if (!(target instanceof Element) || !isImageElement(target)) {
      return;
    }
    const state = context.getState();
    if (state.readOnly) return;
    const node = selectedImageNode(state);
    if (
      node !== null &&
      node.id !== undefined &&
      target.dataset["quillId"] === node.id
    ) {
      openToolbar(node, target);
    }
  };

  context.root.addEventListener("click", onRootClick);
  const unsubscribe = context.subscribe(sync);
  sync();

  return () => {
    disposed = true;
    activeAbort?.abort();
    activeAbort = null;
    context.root.removeEventListener("click", onRootClick);
    unsubscribe();
    dialog?.destroy();
    dialog = null;
    closeToolbar();
  };
}
