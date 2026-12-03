import { createFocusScope, createLayer } from "@zealakit/ui-engine";
import type { FocusScopeHandle, LayerHandle } from "@zealakit/ui-engine";
import { autoUpdate, computePosition } from "@zealakit/ui-engine/position";
import type { Cleanup } from "@zealakit/quill";
import type {
  DatagridAlign,
  DatagridBorderStyle,
  DatagridCellStyle,
  DatagridTableStyle,
  DatagridTextAlign,
  DatagridVerticalAlign,
} from "./schema.js";

export type DatagridPropertiesController = {
  openTableProperties(anchor: HTMLElement): void;
  openCellProperties(
    anchor: HTMLElement,
    rowId: string,
    columnId: string,
  ): void;
  close(): void;
  isOpen(): boolean;
  contains(target: Node | null): boolean;
  destroy(): void;
};

type PropertiesCallbacks = {
  readonly getTableStyle: () => DatagridTableStyle | undefined;
  readonly getCellStyle: (
    rowId: string,
    columnId: string,
  ) => DatagridCellStyle | undefined;
  readonly onApplyTableStyle: (style: DatagridTableStyle | undefined) => void;
  readonly onApplyCellStyle: (
    rowId: string,
    columnId: string,
    style: DatagridCellStyle | undefined,
  ) => void;
  readonly onCloseRestoreFocus: (trigger: HTMLElement | null) => void;
  readonly onOpenChange?: (kind: "table" | "cell" | null) => void;
};

const BORDER_OPTIONS: readonly DatagridBorderStyle[] = [
  "solid",
  "dashed",
  "dotted",
  "double",
  "none",
];

function createField(
  doc: Document,
  labelText: string,
  control: HTMLElement,
): HTMLLabelElement {
  const label = doc.createElement("label");
  label.style.setProperty("display", "flex");
  label.style.setProperty("flex-direction", "column");
  label.style.setProperty("gap", "2px");
  label.style.setProperty("font-size", "12px");
  const span = doc.createElement("span");
  span.textContent = labelText;
  label.append(span, control);
  return label;
}

function createSelect(
  doc: Document,
  name: string,
  options: readonly { readonly value: string; readonly label: string }[],
  initialValue: string,
): HTMLSelectElement {
  const select = doc.createElement("select");
  select.dataset.datagridPropField = name;
  for (const opt of options) {
    const option = doc.createElement("option");
    option.value = opt.value;
    option.textContent = opt.label;
    select.append(option);
  }
  select.value = initialValue;
  return select;
}

function createTextInput(
  doc: Document,
  name: string,
  placeholder: string,
  initialValue: string,
): HTMLInputElement {
  const input = doc.createElement("input");
  input.type = "text";
  input.dataset.datagridPropField = name;
  input.placeholder = placeholder;
  input.value = initialValue;
  return input;
}

function cleanVal(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

export function createDatagridPropertiesPopover(
  doc: Document,
  callbacks: PropertiesCallbacks,
): DatagridPropertiesController {
  let layer: LayerHandle | null = null;
  let scope: FocusScopeHandle | null = null;
  let stopAutoUpdate: Cleanup | null = null;
  let panel: HTMLElement | null = null;
  let activeTrigger: HTMLElement | null = null;
  let openKind: "table" | "cell" | null = null;
  let openCellKey: string | null = null;
  let destroyed = false;

  const closeInternal = (restoreFocus: boolean): void => {
    stopAutoUpdate?.();
    stopAutoUpdate = null;
    scope?.deactivate();
    scope = null;
    const prevLayer = layer;
    layer = null;
    prevLayer?.release();
    panel?.remove();
    panel = null;
    const wasOpen = openKind !== null;
    openKind = null;
    openCellKey = null;
    if (wasOpen) {
      callbacks.onOpenChange?.(null);
    }
    const trigger = activeTrigger;
    activeTrigger = null;
    if (restoreFocus && !destroyed) {
      callbacks.onCloseRestoreFocus(trigger);
    }
  };

  const openPanel = (
    kind: "table" | "cell",
    title: string,
    anchor: HTMLElement,
    buildForm: (container: HTMLElement) => void,
    cellKey: string | null = null,
  ): void => {
    if (destroyed) return;
    closeInternal(false);
    activeTrigger = anchor;
    openKind = kind;
    openCellKey = cellKey;
    callbacks.onOpenChange?.(kind);

    const root = doc.createElement("div");
    root.className = "quill-popover quill-datagrid-properties-popover";
    root.dataset.quillUi = "true";
    root.dataset.datagridPropertiesPopover = kind;
    root.setAttribute("role", "dialog");
    root.setAttribute("tabindex", "-1");
    root.setAttribute("aria-label", title);
    root.style.setProperty("position", "fixed");
    root.style.setProperty("z-index", "1001");
    root.style.setProperty("background", "#ffffff");
    root.style.setProperty("border", "1px solid #cbd5e1");
    root.style.setProperty("border-radius", "8px");
    root.style.setProperty("padding", "10px");
    root.style.setProperty("display", "flex");
    root.style.setProperty("flex-direction", "column");
    root.style.setProperty("gap", "8px");
    root.style.setProperty("min-width", "220px");
    root.style.setProperty("box-shadow", "0 8px 24px rgba(15, 23, 42, 0.14)");

    const heading = doc.createElement("div");
    heading.textContent = title;
    heading.style.setProperty("font-weight", "600");
    heading.style.setProperty("font-size", "13px");
    root.append(heading);

    buildForm(root);
    doc.body.append(root);
    panel = root;

    const updatePos = (): void => {
      const pos = computePosition(anchor, root, {
        placement: "bottom-start",
        strategy: "fixed",
        offset: 6,
        flip: true,
        shift: true,
        padding: 8,
      });
      if (panel === root) {
        root.style.setProperty("position", pos.strategy);
        root.style.setProperty("top", `${String(pos.y)}px`);
        root.style.setProperty("left", `${String(pos.x)}px`);
      }
    };
    updatePos();
    stopAutoUpdate = autoUpdate(anchor, root, updatePos);

    scope = createFocusScope({
      container: root,
      trap: false,
      returnFocus: false,
    });
    scope.activate();

    layer = createLayer({
      element: root,
      inside: [anchor],
      modal: false,
      dismiss: { escapeKey: true, outsidePress: true },
      onDismiss: (reason) => {
        closeInternal(reason === "escape-key");
      },
    });
  };

  return {
    openTableProperties(anchor) {
      if (openKind === "table") {
        closeInternal(true);
        return;
      }
      const current = callbacks.getTableStyle();
      openPanel("table", "Grid/Table properties", anchor, (root) => {
        const borderStyle = createSelect(
          doc,
          "borderStyle",
          [
            { value: "", label: "Default" },
            ...BORDER_OPTIONS.map((v) => ({ value: v, label: v })),
          ],
          current?.borderStyle ?? "",
        );
        const borderColor = createTextInput(
          doc,
          "borderColor",
          "#cbd5e1",
          current?.borderColor ?? "",
        );
        const borderWidth = createTextInput(
          doc,
          "borderWidth",
          "1px",
          current?.borderWidth ?? "",
        );
        const backgroundColor = createTextInput(
          doc,
          "backgroundColor",
          "#ffffff",
          current?.backgroundColor ?? "",
        );
        const width = createTextInput(
          doc,
          "width",
          "100% or 480px",
          current?.width ?? "",
        );
        const align = createSelect(
          doc,
          "align",
          [
            { value: "", label: "Default" },
            { value: "left", label: "Left" },
            { value: "center", label: "Center" },
            { value: "right", label: "Right" },
          ],
          current?.align ?? "",
        );

        root.append(
          createField(doc, "Border style", borderStyle),
          createField(doc, "Border color", borderColor),
          createField(doc, "Border width", borderWidth),
          createField(doc, "Background color", backgroundColor),
          createField(doc, "Width", width),
          createField(doc, "Alignment", align),
        );

        const actions = doc.createElement("div");
        actions.style.setProperty("display", "flex");
        actions.style.setProperty("justify-content", "flex-end");
        actions.style.setProperty("gap", "6px");

        const cancel = doc.createElement("button");
        cancel.type = "button";
        cancel.textContent = "Cancel";
        cancel.dataset.datagridPropAction = "cancel";
        cancel.addEventListener("click", () => closeInternal(true));

        const apply = doc.createElement("button");
        apply.type = "button";
        apply.textContent = "Apply";
        apply.dataset.datagridPropAction = "apply";
        apply.addEventListener("click", () => {
          const bColor = cleanVal(borderColor.value);
          const bWidth = cleanVal(borderWidth.value);
          const bg = cleanVal(backgroundColor.value);
          const w = cleanVal(width.value);
          const next: DatagridTableStyle = {
            ...(borderStyle.value !== ""
              ? { borderStyle: borderStyle.value as DatagridBorderStyle }
              : {}),
            ...(bColor !== undefined ? { borderColor: bColor } : {}),
            ...(bWidth !== undefined ? { borderWidth: bWidth } : {}),
            ...(bg !== undefined ? { backgroundColor: bg } : {}),
            ...(w !== undefined ? { width: w } : {}),
            ...(align.value !== ""
              ? { align: align.value as DatagridAlign }
              : {}),
          };
          callbacks.onApplyTableStyle(
            Object.keys(next).length > 0 ? next : undefined,
          );
          closeInternal(true);
        });

        actions.append(cancel, apply);
        root.append(actions);
      });
    },
    openCellProperties(anchor, rowId, columnId) {
      const cellKey = `${rowId}:${columnId}`;
      if (openKind === "cell" && openCellKey === cellKey) {
        closeInternal(true);
        return;
      }
      const current = callbacks.getCellStyle(rowId, columnId);
      openPanel(
        "cell",
        "Cell properties",
        anchor,
        (root) => {
          const backgroundColor = createTextInput(
            doc,
            "backgroundColor",
            "#f8fafc",
            current?.backgroundColor ?? "",
          );
          const borderStyle = createSelect(
            doc,
            "borderStyle",
            [
              { value: "", label: "Default" },
              ...BORDER_OPTIONS.map((v) => ({ value: v, label: v })),
            ],
            current?.borderStyle ?? "",
          );
          const borderColor = createTextInput(
            doc,
            "borderColor",
            "#cbd5e1",
            current?.borderColor ?? "",
          );
          const borderWidth = createTextInput(
            doc,
            "borderWidth",
            "1px",
            current?.borderWidth ?? "",
          );
          const textAlign = createSelect(
            doc,
            "textAlign",
            [
              { value: "", label: "Default" },
              { value: "left", label: "Left" },
              { value: "center", label: "Center" },
              { value: "right", label: "Right" },
              { value: "justify", label: "Justify" },
            ],
            current?.textAlign ?? "",
          );
          const verticalAlign = createSelect(
            doc,
            "verticalAlign",
            [
              { value: "", label: "Default" },
              { value: "top", label: "Top" },
              { value: "middle", label: "Middle" },
              { value: "bottom", label: "Bottom" },
            ],
            current?.verticalAlign ?? "",
          );
          const padding = createTextInput(
            doc,
            "padding",
            "6px",
            current?.padding ?? "",
          );

          root.append(
            createField(doc, "Background color", backgroundColor),
            createField(doc, "Border style", borderStyle),
            createField(doc, "Border color", borderColor),
            createField(doc, "Border width", borderWidth),
            createField(doc, "Text align", textAlign),
            createField(doc, "Vertical align", verticalAlign),
            createField(doc, "Padding", padding),
          );

          const actions = doc.createElement("div");
          actions.style.setProperty("display", "flex");
          actions.style.setProperty("justify-content", "flex-end");
          actions.style.setProperty("gap", "6px");

          const cancel = doc.createElement("button");
          cancel.type = "button";
          cancel.textContent = "Cancel";
          cancel.dataset.datagridPropAction = "cancel";
          cancel.addEventListener("click", () => closeInternal(true));

          const apply = doc.createElement("button");
          apply.type = "button";
          apply.textContent = "Apply";
          apply.dataset.datagridPropAction = "apply";
          apply.addEventListener("click", () => {
            const bg = cleanVal(backgroundColor.value);
            const bColor = cleanVal(borderColor.value);
            const bWidth = cleanVal(borderWidth.value);
            const pad = cleanVal(padding.value);
            const next: DatagridCellStyle = {
              ...(bg !== undefined ? { backgroundColor: bg } : {}),
              ...(borderStyle.value !== ""
                ? { borderStyle: borderStyle.value as DatagridBorderStyle }
                : {}),
              ...(bColor !== undefined ? { borderColor: bColor } : {}),
              ...(bWidth !== undefined ? { borderWidth: bWidth } : {}),
              ...(textAlign.value !== ""
                ? { textAlign: textAlign.value as DatagridTextAlign }
                : {}),
              ...(verticalAlign.value !== ""
                ? {
                    verticalAlign: verticalAlign.value as DatagridVerticalAlign,
                  }
                : {}),
              ...(pad !== undefined ? { padding: pad } : {}),
            };
            callbacks.onApplyCellStyle(
              rowId,
              columnId,
              Object.keys(next).length > 0 ? next : undefined,
            );
            closeInternal(true);
          });

          actions.append(cancel, apply);
          root.append(actions);
        },
        cellKey,
      );
    },
    close() {
      closeInternal(false);
    },
    isOpen() {
      return panel !== null;
    },
    contains(target) {
      return panel !== null && target !== null && panel.contains(target);
    },
    destroy() {
      destroyed = true;
      closeInternal(false);
    },
  };
}
