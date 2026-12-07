import { createTransaction, findNodeById, sanitizeUrl } from "@zealakit/quill";
import type {
  Cleanup,
  PluginViewContext,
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
  let dialog: EditImageDialogController | null = null;
  let activeAbort: AbortController | null = null;
  let disposed = false;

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

    if (nextSrc === null && !options.allowDataImage) {
      return;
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

  const openEditImage = (nodeId: string): boolean => {
    if (disposed) return false;
    const state = context.getState();
    if (state.readOnly) return false;
    const latest = findNodeById(state.doc, nodeId);
    if (latest === null || latest.type !== "image") return false;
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
      onApply: (rendered) => commitEditedImage(nodeId, rendered),
    });
    return true;
  };

  context.storage["openEditImage"] = openEditImage;

  const unsubscribe = context.subscribe((state) => {
    if (disposed) return;
    if (state.readOnly) {
      dialog?.destroy();
      dialog = null;
    }
  });

  return () => {
    disposed = true;
    delete context.storage["openEditImage"];
    activeAbort?.abort();
    activeAbort = null;
    unsubscribe();
    dialog?.destroy();
    dialog = null;
  };
}
