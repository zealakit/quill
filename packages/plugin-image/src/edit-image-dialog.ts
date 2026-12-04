import { announce, createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import type { Cleanup } from "@zealakit/quill";

export type ImageEditAspect = "free" | "1:1" | "4:3" | "16:9";
export type ImageCropHandle = "nw" | "ne" | "sw" | "se";

export type ImageCropRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type ImageEditState = {
  readonly rotation: 0 | 90 | 180 | 270;
  readonly flipH: boolean;
  readonly flipV: boolean;
  readonly aspect: ImageEditAspect;
  readonly crop: ImageCropRect;
};

export type EditedImageRenderResult = {
  readonly blob: Blob | null;
  readonly dataUrl: string | null;
  readonly width: number;
  readonly height: number;
};

export type EditImageDialogOptions = {
  readonly src: string;
  readonly alt: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly onApply: (result: EditedImageRenderResult) => Promise<void> | void;
  readonly onCancel?: () => void;
};

export type EditImageDialogController = {
  isOpen(): boolean;
  close(restoreFocus?: boolean): void;
  destroy(): void;
};

const MIN_CROP_SIZE = 0.1;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function createInitialImageEditState(): ImageEditState {
  return {
    rotation: 0,
    flipH: false,
    flipV: false,
    aspect: "free",
    crop: { x: 0, y: 0, width: 1, height: 1 },
  };
}

export function rotateImageEditState(
  state: ImageEditState,
  deltaDeg: 90 | -90,
): ImageEditState {
  const next = (((state.rotation + deltaDeg) % 360) + 360) % 360;
  const rotation =
    next === 90 || next === 180 || next === 270 ? next : (0 as const);
  return { ...state, rotation };
}

export function flipImageEditState(
  state: ImageEditState,
  axis: "h" | "v",
): ImageEditState {
  return axis === "h"
    ? { ...state, flipH: !state.flipH }
    : { ...state, flipV: !state.flipV };
}

export function aspectRatioValue(aspect: ImageEditAspect): number | null {
  switch (aspect) {
    case "1:1":
      return 1;
    case "4:3":
      return 4 / 3;
    case "16:9":
      return 16 / 9;
    case "free":
      return null;
  }
}

export function setImageEditAspect(
  state: ImageEditState,
  aspect: ImageEditAspect,
  naturalWidth: number,
  naturalHeight: number,
): ImageEditState {
  const ratio = aspectRatioValue(aspect);
  if (ratio === null || naturalWidth <= 0 || naturalHeight <= 0) {
    return { ...state, aspect };
  }
  const rotated = state.rotation === 90 || state.rotation === 270;
  const effW = rotated ? naturalHeight : naturalWidth;
  const effH = rotated ? naturalWidth : naturalHeight;
  const imageRatio = effW / effH;

  let width = 1;
  let height = 1;
  if (ratio > imageRatio) {
    height = clamp01(imageRatio / ratio);
  } else {
    width = clamp01(ratio / imageRatio);
  }
  width = Math.max(MIN_CROP_SIZE, width);
  height = Math.max(MIN_CROP_SIZE, height);
  return {
    ...state,
    aspect,
    crop: {
      x: (1 - width) / 2,
      y: (1 - height) / 2,
      width,
      height,
    },
  };
}

export function moveImageCropRect(
  crop: ImageCropRect,
  dxNorm: number,
  dyNorm: number,
): ImageCropRect {
  const x = Math.min(1 - crop.width, Math.max(0, crop.x + dxNorm));
  const y = Math.min(1 - crop.height, Math.max(0, crop.y + dyNorm));
  return { x, y, width: crop.width, height: crop.height };
}

export function resizeImageCropRect(
  crop: ImageCropRect,
  handle: ImageCropHandle,
  dxNorm: number,
  dyNorm: number,
  aspectRatio?: number | null,
): ImageCropRect {
  let left = crop.x;
  let top = crop.y;
  let right = crop.x + crop.width;
  let bottom = crop.y + crop.height;

  if (handle.includes("w")) {
    left = Math.min(right - MIN_CROP_SIZE, clamp01(left + dxNorm));
  } else {
    right = Math.max(left + MIN_CROP_SIZE, clamp01(right + dxNorm));
  }

  if (handle.includes("n")) {
    top = Math.min(bottom - MIN_CROP_SIZE, clamp01(top + dyNorm));
  } else {
    bottom = Math.max(top + MIN_CROP_SIZE, clamp01(bottom + dyNorm));
  }

  let width = Math.max(MIN_CROP_SIZE, right - left);
  let height = Math.max(MIN_CROP_SIZE, bottom - top);

  if (
    aspectRatio !== undefined &&
    aspectRatio !== null &&
    Number.isFinite(aspectRatio) &&
    aspectRatio > 0
  ) {
    height = Math.max(MIN_CROP_SIZE, width / aspectRatio);
    if (handle.includes("n")) {
      top = bottom - height;
      if (top < 0) {
        top = 0;
        height = Math.max(MIN_CROP_SIZE, bottom);
        width = Math.max(MIN_CROP_SIZE, height * aspectRatio);
        left = handle.includes("w") ? right - width : left;
        right = handle.includes("w") ? right : left + width;
      }
    } else {
      bottom = top + height;
      if (bottom > 1) {
        bottom = 1;
        height = Math.max(MIN_CROP_SIZE, 1 - top);
        width = Math.max(MIN_CROP_SIZE, height * aspectRatio);
        left = handle.includes("w") ? right - width : left;
        right = handle.includes("w") ? right : left + width;
      }
    }
    if (left < 0) {
      left = 0;
      width = Math.max(MIN_CROP_SIZE, right);
      height = Math.max(MIN_CROP_SIZE, width / aspectRatio);
    }
    if (right > 1) {
      right = 1;
      width = Math.max(MIN_CROP_SIZE, 1 - left);
      height = Math.max(MIN_CROP_SIZE, width / aspectRatio);
    }
  }

  return {
    x: left,
    y: top,
    width,
    height,
  };
}

export async function renderEditedImage(
  doc: Document,
  imgEl: HTMLImageElement,
  state: ImageEditState,
  fallbackWidth: number | null,
  fallbackHeight: number | null,
): Promise<EditedImageRenderResult> {
  const natW =
    imgEl.naturalWidth > 0 ? imgEl.naturalWidth : (fallbackWidth ?? 320);
  const natH =
    imgEl.naturalHeight > 0 ? imgEl.naturalHeight : (fallbackHeight ?? 200);
  const rotated = state.rotation === 90 || state.rotation === 270;
  const orientedW = rotated ? natH : natW;
  const orientedH = rotated ? natW : natH;

  const cropX = Math.round(state.crop.x * orientedW);
  const cropY = Math.round(state.crop.y * orientedH);
  const cropW = Math.max(1, Math.round(state.crop.width * orientedW));
  const cropH = Math.max(1, Math.round(state.crop.height * orientedH));

  const canvas = doc.createElement("canvas");
  canvas.width = cropW;
  canvas.height = cropH;

  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    ctx = null;
  }

  if (ctx === null) {
    return {
      blob: null,
      dataUrl: null,
      width: cropW,
      height: cropH,
    };
  }

  ctx.save();
  ctx.translate(-cropX, -cropY);
  ctx.translate(orientedW / 2, orientedH / 2);
  ctx.rotate((state.rotation * Math.PI) / 180);
  ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
  ctx.drawImage(imgEl, -natW / 2, -natH / 2, natW, natH);
  ctx.restore();

  let dataUrl: string | null = null;
  try {
    dataUrl = canvas.toDataURL("image/png");
  } catch {
    dataUrl = null;
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      if (typeof canvas.toBlob === "function") {
        canvas.toBlob((b) => resolve(b), "image/png");
      } else {
        resolve(null);
      }
    } catch {
      resolve(null);
    }
  });

  return {
    blob,
    dataUrl,
    width: cropW,
    height: cropH,
  };
}

function makeButton(
  doc: Document,
  label: string,
  action: string,
): HTMLButtonElement {
  const btn = doc.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.dataset["imageEditAction"] = action;
  return btn;
}

export function openEditImageDialog(
  doc: Document,
  options: EditImageDialogOptions,
): EditImageDialogController {
  let state = createInitialImageEditState();
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let destroyed = false;
  let closed = false;
  let applying = false;
  let dragCleanup: Cleanup | null = null;

  const backdrop = doc.createElement("div");
  backdrop.className = "quill-dialog-backdrop quill-image-edit-backdrop";
  backdrop.dataset["quillUi"] = "true";
  backdrop.dataset["imageEditBackdrop"] = "true";
  backdrop.style.setProperty("position", "fixed");
  backdrop.style.setProperty("inset", "0");
  backdrop.style.setProperty("z-index", "1100");
  backdrop.style.setProperty("display", "flex");
  backdrop.style.setProperty("align-items", "center");
  backdrop.style.setProperty("justify-content", "center");
  backdrop.style.setProperty("background", "rgba(15, 23, 42, 0.48)");

  const dialog = doc.createElement("div");
  dialog.className = "quill-dialog quill-image-edit-dialog";
  dialog.dataset["quillUi"] = "true";
  dialog.dataset["imageEditDialog"] = "true";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", "Edit image");
  dialog.setAttribute("tabindex", "-1");
  dialog.style.setProperty("background", "#ffffff");
  dialog.style.setProperty("border-radius", "10px");
  dialog.style.setProperty("padding", "16px");
  dialog.style.setProperty("width", "min(560px, calc(100vw - 32px))");
  dialog.style.setProperty("display", "flex");
  dialog.style.setProperty("flex-direction", "column");
  dialog.style.setProperty("gap", "12px");
  dialog.style.setProperty("box-shadow", "0 16px 40px rgba(15, 23, 42, 0.22)");

  const header = doc.createElement("div");
  header.style.setProperty("display", "flex");
  header.style.setProperty("align-items", "center");
  header.style.setProperty("justify-content", "space-between");

  const title = doc.createElement("h2");
  title.textContent = "Edit image";
  title.style.setProperty("margin", "0");
  title.style.setProperty("font-size", "16px");

  const closeBtn = makeButton(doc, "×", "close");
  closeBtn.setAttribute("aria-label", "Close Edit image");
  header.append(title, closeBtn);

  const stage = doc.createElement("div");
  stage.className = "quill-image-edit-stage";
  stage.dataset["imageEditStage"] = "true";
  stage.style.setProperty("position", "relative");
  stage.style.setProperty("display", "flex");
  stage.style.setProperty("align-items", "center");
  stage.style.setProperty("justify-content", "center");
  stage.style.setProperty("background", "#0f172a");
  stage.style.setProperty("border-radius", "8px");
  stage.style.setProperty("overflow", "hidden");
  stage.style.setProperty("min-height", "240px");
  stage.style.setProperty("max-height", "360px");

  const frame = doc.createElement("div");
  frame.className = "quill-image-edit-frame";
  frame.dataset["imageEditFrame"] = "true";
  frame.style.setProperty("position", "relative");
  frame.style.setProperty("display", "inline-block");
  frame.style.setProperty("line-height", "0");

  const previewImg = doc.createElement("img");
  previewImg.src = options.src;
  previewImg.alt = options.alt;
  previewImg.crossOrigin = "anonymous";
  previewImg.style.setProperty("max-width", "100%");
  previewImg.style.setProperty("max-height", "340px");
  previewImg.style.setProperty("display", "block");
  previewImg.style.setProperty("user-select", "none");

  const cropBox = doc.createElement("div");
  cropBox.className = "quill-image-edit-crop-box";
  cropBox.dataset["imageEditCropBox"] = "true";
  cropBox.style.setProperty("position", "absolute");
  cropBox.style.setProperty("border", "2px solid #ffffff");
  cropBox.style.setProperty("cursor", "move");
  cropBox.style.setProperty("touch-action", "none");
  cropBox.style.setProperty(
    "box-shadow",
    "0 0 0 9999px rgba(15, 23, 42, 0.45)",
  );
  cropBox.style.setProperty("box-sizing", "border-box");

  const grid = doc.createElement("div");
  grid.className = "quill-image-edit-grid";
  grid.dataset["imageEditGrid"] = "true";
  grid.style.setProperty("position", "absolute");
  grid.style.setProperty("inset", "0");
  grid.style.setProperty("pointer-events", "none");

  for (const pct of ["33.333%", "66.666%"]) {
    const hLine = doc.createElement("div");
    hLine.style.setProperty("position", "absolute");
    hLine.style.setProperty("left", "0");
    hLine.style.setProperty("right", "0");
    hLine.style.setProperty("top", pct);
    hLine.style.setProperty("height", "1px");
    hLine.style.setProperty("background", "rgba(255, 255, 255, 0.55)");

    const vLine = doc.createElement("div");
    vLine.style.setProperty("position", "absolute");
    vLine.style.setProperty("top", "0");
    vLine.style.setProperty("bottom", "0");
    vLine.style.setProperty("left", pct);
    vLine.style.setProperty("width", "1px");
    vLine.style.setProperty("background", "rgba(255, 255, 255, 0.55)");
    grid.append(hLine, vLine);
  }
  cropBox.append(grid);

  const rotateLeftBtn = makeButton(doc, "Rotate -90°", "rotate-left");
  const rotateRightBtn = makeButton(doc, "Rotate +90°", "rotate-right");
  const flipHBtn = makeButton(doc, "Flip H", "flip-h");
  const flipVBtn = makeButton(doc, "Flip V", "flip-v");
  const resetBtn = makeButton(doc, "Reset", "reset");

  const aspectSelect = doc.createElement("select");
  aspectSelect.dataset["imageEditAspect"] = "true";
  aspectSelect.setAttribute("aria-label", "Aspect ratio");
  for (const [val, text] of [
    ["free", "Free"],
    ["1:1", "1:1"],
    ["4:3", "4:3"],
    ["16:9", "16:9"],
  ] as const) {
    const opt = doc.createElement("option");
    opt.value = val;
    opt.textContent = text;
    aspectSelect.append(opt);
  }

  const getOrientedDimensions = (): {
    readonly width: number;
    readonly height: number;
    readonly natW: number;
    readonly natH: number;
  } => {
    const natW =
      previewImg.naturalWidth > 0
        ? previewImg.naturalWidth
        : (options.width ?? 320);
    const natH =
      previewImg.naturalHeight > 0
        ? previewImg.naturalHeight
        : (options.height ?? 200);
    const rotated = state.rotation === 90 || state.rotation === 270;
    return {
      width: rotated ? natH : natW,
      height: rotated ? natW : natH,
      natW,
      natH,
    };
  };

  const syncView = (): void => {
    const dims = getOrientedDimensions();
    const rotated = state.rotation === 90 || state.rotation === 270;
    if (rotated && dims.natW > 0 && dims.natH > 0) {
      const scale = Math.min(340 / dims.height, 480 / dims.width, 1);
      const boxW = Math.max(1, Math.round(dims.width * scale));
      const boxH = Math.max(1, Math.round(dims.height * scale));
      frame.style.setProperty("width", `${String(boxW)}px`);
      frame.style.setProperty("height", `${String(boxH)}px`);
      previewImg.style.setProperty("position", "absolute");
      previewImg.style.setProperty("left", "50%");
      previewImg.style.setProperty("top", "50%");
      previewImg.style.setProperty(
        "width",
        `${String(Math.max(1, Math.round(dims.natW * scale)))}px`,
      );
      previewImg.style.setProperty(
        "height",
        `${String(Math.max(1, Math.round(dims.natH * scale)))}px`,
      );
      previewImg.style.setProperty("max-width", "none");
      previewImg.style.setProperty("max-height", "none");
    } else {
      frame.style.removeProperty("width");
      frame.style.removeProperty("height");
      previewImg.style.removeProperty("position");
      previewImg.style.removeProperty("left");
      previewImg.style.removeProperty("top");
      previewImg.style.removeProperty("width");
      previewImg.style.removeProperty("height");
      previewImg.style.setProperty("max-width", "100%");
      previewImg.style.setProperty("max-height", "340px");
    }
    const transforms = [
      ...(rotated ? ["translate(-50%, -50%)"] : []),
      `rotate(${String(state.rotation)}deg)`,
      `scaleX(${state.flipH ? "-1" : "1"})`,
      `scaleY(${state.flipV ? "-1" : "1"})`,
    ];
    previewImg.style.setProperty("transform", transforms.join(" "));
    cropBox.style.setProperty("left", `${String(state.crop.x * 100)}%`);
    cropBox.style.setProperty("top", `${String(state.crop.y * 100)}%`);
    cropBox.style.setProperty("width", `${String(state.crop.width * 100)}%`);
    cropBox.style.setProperty("height", `${String(state.crop.height * 100)}%`);
    aspectSelect.value = state.aspect;
    flipHBtn.setAttribute("aria-pressed", state.flipH ? "true" : "false");
    flipVBtn.setAttribute("aria-pressed", state.flipV ? "true" : "false");
  };

  cropBox.addEventListener("pointerdown", (startEvent: PointerEvent) => {
    if (startEvent.target !== cropBox) return;
    startEvent.preventDefault();
    startEvent.stopPropagation();
    dragCleanup?.();
    const frameRect = frame.getBoundingClientRect();
    const frameW = frameRect.width > 0 ? frameRect.width : 300;
    const frameH = frameRect.height > 0 ? frameRect.height : 200;
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    const initialCrop = state.crop;

    const onMove = (moveEvent: PointerEvent): void => {
      const dx = (moveEvent.clientX - startX) / frameW;
      const dy = (moveEvent.clientY - startY) / frameH;
      state = Object.assign({}, state, {
        crop: moveImageCropRect(initialCrop, dx, dy),
      });
      syncView();
    };
    const onUp = (): void => {
      dragCleanup?.();
      dragCleanup = null;
    };
    doc.addEventListener("pointermove", onMove);
    doc.addEventListener("pointerup", onUp);
    doc.addEventListener("pointercancel", onUp);
    dragCleanup = () => {
      doc.removeEventListener("pointermove", onMove);
      doc.removeEventListener("pointerup", onUp);
      doc.removeEventListener("pointercancel", onUp);
    };
  });

  const handles: readonly ImageCropHandle[] = ["nw", "ne", "sw", "se"];
  for (const handle of handles) {
    const el = doc.createElement("span");
    el.className = "quill-image-edit-handle";
    el.dataset["imageEditHandle"] = handle;
    el.setAttribute("role", "slider");
    el.setAttribute("aria-label", `Crop handle ${handle}`);
    el.style.setProperty("position", "absolute");
    el.style.setProperty("width", "12px");
    el.style.setProperty("height", "12px");
    el.style.setProperty("background", "#ffffff");
    el.style.setProperty("border", "1px solid #2563eb");
    el.style.setProperty("border-radius", "2px");
    el.style.setProperty("touch-action", "none");
    el.style.setProperty(
      "cursor",
      handle === "nw" || handle === "se" ? "nwse-resize" : "nesw-resize",
    );
    el.style.setProperty(handle.startsWith("n") ? "top" : "bottom", "-6px");
    el.style.setProperty(handle.endsWith("w") ? "left" : "right", "-6px");

    el.addEventListener("pointerdown", (startEvent: PointerEvent) => {
      startEvent.preventDefault();
      startEvent.stopPropagation();
      dragCleanup?.();
      const frameRect = frame.getBoundingClientRect();
      const frameW = frameRect.width > 0 ? frameRect.width : 300;
      const frameH = frameRect.height > 0 ? frameRect.height : 200;
      const startX = startEvent.clientX;
      const startY = startEvent.clientY;
      const initialCrop = state.crop;

      const onMove = (moveEvent: PointerEvent): void => {
        const dx = (moveEvent.clientX - startX) / frameW;
        const dy = (moveEvent.clientY - startY) / frameH;
        const targetRatio =
          state.aspect === "1:1"
            ? 1
            : state.aspect === "4:3"
              ? 4 / 3
              : state.aspect === "16:9"
                ? 16 / 9
                : null;
        const dims = getOrientedDimensions();
        const normAspect =
          targetRatio !== null && dims.width > 0 && dims.height > 0
            ? targetRatio * (dims.height / dims.width)
            : targetRatio;
        state = Object.assign({}, state, {
          crop: resizeImageCropRect(initialCrop, handle, dx, dy, normAspect),
        });
        syncView();
      };
      const onUp = (): void => {
        dragCleanup?.();
        dragCleanup = null;
      };
      doc.addEventListener("pointermove", onMove);
      doc.addEventListener("pointerup", onUp);
      doc.addEventListener("pointercancel", onUp);
      dragCleanup = () => {
        doc.removeEventListener("pointermove", onMove);
        doc.removeEventListener("pointerup", onUp);
        doc.removeEventListener("pointercancel", onUp);
      };
    });

    cropBox.append(el);
  }

  frame.append(previewImg, cropBox);
  stage.append(frame);

  const controls = doc.createElement("div");
  controls.className = "quill-image-edit-controls";
  controls.style.setProperty("display", "flex");
  controls.style.setProperty("flex-wrap", "wrap");
  controls.style.setProperty("align-items", "center");
  controls.style.setProperty("gap", "8px");

  controls.append(
    rotateLeftBtn,
    rotateRightBtn,
    flipHBtn,
    flipVBtn,
    aspectSelect,
    resetBtn,
  );

  const errorBanner = doc.createElement("div");
  errorBanner.dataset["imageEditError"] = "true";
  errorBanner.style.setProperty("display", "none");
  errorBanner.style.setProperty("color", "#dc2626");
  errorBanner.style.setProperty("font-size", "12px");

  const footer = doc.createElement("div");
  footer.style.setProperty("display", "flex");
  footer.style.setProperty("justify-content", "flex-end");
  footer.style.setProperty("gap", "8px");

  const cancelBtn = makeButton(doc, "Cancel", "cancel");
  const applyBtn = makeButton(doc, "Apply", "apply");
  footer.append(cancelBtn, applyBtn);

  dialog.append(header, stage, controls, errorBanner, footer);
  backdrop.append(dialog);

  const closeInternal = (notifyCancel: boolean): void => {
    if (closed) return;
    closed = true;
    dragCleanup?.();
    dragCleanup = null;
    scope?.deactivate();
    scope = null;
    const prev = layer;
    layer = null;
    prev?.release();
    backdrop.remove();
    if (notifyCancel && !destroyed) {
      options.onCancel?.();
    }
  };

  rotateLeftBtn.addEventListener("click", () => {
    state = rotateImageEditState(state, -90);
    syncView();
  });
  rotateRightBtn.addEventListener("click", () => {
    state = rotateImageEditState(state, 90);
    syncView();
  });
  flipHBtn.addEventListener("click", () => {
    state = flipImageEditState(state, "h");
    syncView();
  });
  flipVBtn.addEventListener("click", () => {
    state = flipImageEditState(state, "v");
    syncView();
  });
  aspectSelect.addEventListener("change", () => {
    const val = aspectSelect.value as ImageEditAspect;
    const natW =
      previewImg.naturalWidth > 0
        ? previewImg.naturalWidth
        : (options.width ?? 320);
    const natH =
      previewImg.naturalHeight > 0
        ? previewImg.naturalHeight
        : (options.height ?? 200);
    state = setImageEditAspect(state, val, natW, natH);
    syncView();
  });
  resetBtn.addEventListener("click", () => {
    state = createInitialImageEditState();
    syncView();
  });
  closeBtn.addEventListener("click", () => closeInternal(true));
  cancelBtn.addEventListener("click", () => closeInternal(true));
  applyBtn.addEventListener("click", () => {
    if (applying || closed) return;
    applying = true;
    applyBtn.disabled = true;
    errorBanner.style.setProperty("display", "none");
    errorBanner.textContent = "";
    void renderEditedImage(
      doc,
      previewImg,
      state,
      options.width,
      options.height,
    )
      .then((rendered) => options.onApply(rendered))
      .then(() => {
        closeInternal(false);
      })
      .catch((err: unknown) => {
        if (!closed && !destroyed) {
          const message =
            err instanceof Error ? err.message : "Failed to apply image edit";
          errorBanner.textContent = message;
          errorBanner.style.setProperty("display", "block");
          announce(message, { politeness: "assertive" });
        }
      })
      .finally(() => {
        applying = false;
        applyBtn.disabled = false;
      });
  });

  doc.body.append(backdrop);
  syncView();

  scope = createFocusScope({
    container: dialog,
    trap: true,
    returnFocus: true,
  });
  scope.activate();

  layer = createLayer({
    element: dialog,
    modal: true,
    dismiss: { escapeKey: true, outsidePress: true },
    onDismiss: () => {
      closeInternal(true);
    },
  });

  return {
    isOpen: () => !closed,
    close: () => closeInternal(false),
    destroy: () => {
      destroyed = true;
      closeInternal(false);
    },
  };
}
