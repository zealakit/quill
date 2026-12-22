/**
 * `@zealakit/quill-plugin-link` — a safe inline `link` mark (`FR-2.3a`, `[NS9]`).
 *
 * The plugin owns the `link` mark, its commands, its `Mod-k` keymap and the
 * `<a href target rel>` upcast/downcast/sanitize contract. Every href passes
 * `sanitizeUrl` from the core: `javascript:`, `vbscript:` and `data:text/html`
 * never reach the document. The engine-backed popover is not built here; the
 * `link.openPopover` command delegates to a view helper and reports `false`
 * until a view attaches one (the popover itself belongs to the view layer).
 */

import {
  collectBlockPositions,
  createTransaction,
  definePlugin,
  findNodeById,
  isSafeUrl,
  nodeSize,
  pointToPos,
  sanitizeUrl,
} from "@zealakit/quill";
import type { CommandContext } from "@zealakit/quill";
import type {
  EditorState,
  HtmlElementNode,
  Mark,
  MarkSpec,
  Point,
  QuillNode,
  Schema,
} from "@zealakit/quill";

/** The plugin name other plugins declare in `requires`. */
export const LINK_PLUGIN_NAME = "link";

/** The mark this plugin contributes. */
export const LINK_MARK = "link";

/** `rel` forced on every `target="_blank"` link (`FR-2.3a`). */
export const LINK_REL_NOOPENER = "noopener noreferrer";

/** The href/target/rel payload of a link mark. */
export type LinkAttrs = {
  readonly href: string;
  readonly target: string | null;
  readonly rel: string | null;
};

/**
 * The optional view helper `link.openPopover` delegates to. The view layer
 * attaches an object with this shape as `CommandContext.view`; until then the
 * command reports `false`.
 */
export type LinkPopoverView = {
  readonly openLinkPopover?: (attrs: LinkAttrs | null) => boolean;
};

/** `@returns true` when `value` is an object exposing `openLinkPopover()`. */
export function isLinkPopoverView(value: unknown): value is LinkPopoverView {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (
    typeof (value as { readonly openLinkPopover?: unknown }).openLinkPopover ===
    "function"
  );
}

/** `@returns a mark carrying the validated attributes. */
export function createLinkMark(attrs: LinkAttrs): Mark {
  return {
    type: LINK_MARK,
    attrs: {
      href: attrs.href,
      target: attrs.target,
      rel: attrs.rel,
    },
  };
}

/** Removes any link mark by type; `removeMark` matches on `type` only. */
const ANY_LINK_MARK: Mark = { type: LINK_MARK, attrs: {} };

const linkMarkSpec: MarkSpec = {
  attrs: {
    href: {
      validate: (value: unknown): boolean =>
        typeof value === "string" && isSafeUrl(value),
    },
    target: { default: null },
    rel: { default: null },
  },
  inclusive: false,
};

type OptionalString = {
  readonly valid: boolean;
  readonly value: string | null;
};

/** Reads an own property only; an inherited value is never trusted (`[NS10]`). */
function own(record: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function parseOptionalString(value: unknown): OptionalString {
  if (value === undefined || value === null) {
    return { valid: true, value: null };
  }
  if (typeof value !== "string") {
    return { valid: false, value: null };
  }
  return { valid: true, value: value === "" ? null : value };
}

/**
 * Validates `link.set` arguments through `sanitizeUrl` (`[NS9]`).
 *
 * @returns normalized attributes, or `null` when the href is missing/unsafe or
 * an optional attribute has the wrong type.
 */
function parseSetArgs(args: unknown): LinkAttrs | null {
  if (typeof args !== "object" || args === null) {
    return null;
  }
  const record = args as Readonly<Record<string, unknown>>;
  const rawHref = own(record, "href");
  if (typeof rawHref !== "string") {
    return null;
  }
  const safe = sanitizeUrl(rawHref);
  if (!safe.safe) {
    return null;
  }
  const target = parseOptionalString(own(record, "target"));
  const rel = parseOptionalString(own(record, "rel"));
  if (!target.valid || !rel.valid) {
    return null;
  }
  return {
    href: safe.url,
    target: target.value,
    rel: target.value === "_blank" ? LINK_REL_NOOPENER : rel.value,
  };
}

/** Absolute document range for a selection; `null` for a non-text selection. */
type AbsoluteRange = { readonly from: number; readonly to: number };

function selectionRange(
  state: EditorState,
  schema: Schema,
): AbsoluteRange | null {
  const selection = state.selection;
  if (selection.kind === "all") {
    const blocks = collectBlockPositions(state.doc, schema);
    const first = blocks[0];
    const last = blocks[blocks.length - 1];
    if (first === undefined || last === undefined) {
      return null;
    }
    return { from: first.start, to: last.end };
  }
  if (selection.kind !== "text") {
    return null;
  }
  const anchor = pointToPos(state.doc, selection.anchor, schema);
  const focus = pointToPos(state.doc, selection.focus, schema);
  return { from: Math.min(anchor, focus), to: Math.max(anchor, focus) };
}

function pointsEqual(a: Point, b: Point): boolean {
  return a.blockId === b.blockId && a.offset === b.offset;
}

/** One inline piece of a block, with block-local offsets and its link mark. */
type TextPiece = {
  readonly start: number;
  readonly end: number;
  readonly link: Mark | null;
};

function textPieces(block: QuillNode): readonly TextPiece[] {
  const pieces: TextPiece[] = [];
  let cursor = 0;
  for (const child of block.content) {
    const size = nodeSize(child);
    const start = cursor;
    cursor += size;
    const link =
      child.type === "text"
        ? (child.marks?.find((mark) => mark.type === LINK_MARK) ?? null)
        : null;
    pieces.push({ start, end: cursor, link });
  }
  return pieces;
}

type LinkRun = {
  readonly mark: Mark;
  readonly from: number;
  readonly to: number;
};

/**
 * `@returns` the contiguous link run a caret at `offset` sits inside, with
 * block-local offsets. A caret at the run's right edge is outside the run,
 * matching `inclusive: false`.
 */
function linkRunAtOffset(block: QuillNode, offset: number): LinkRun | null {
  const pieces = textPieces(block);
  const index = pieces.findIndex(
    (piece) =>
      piece.link !== null && offset >= piece.start && offset < piece.end,
  );
  if (index === -1) {
    return null;
  }
  const found = pieces[index];
  if (found === undefined || found.link === null) {
    return null;
  }
  let from = found.start;
  let to = found.end;
  for (let before = index - 1; before >= 0; before -= 1) {
    const piece = pieces[before];
    if (piece === undefined || piece.link === null) {
      break;
    }
    from = piece.start;
  }
  for (let after = index + 1; after < pieces.length; after += 1) {
    const piece = pieces[after];
    if (piece === undefined || piece.link === null) {
      break;
    }
    to = piece.end;
  }
  return { mark: found.link, from, to };
}

/** `@returns true` when a block-local text range carries a link mark. */
function blockHasLink(block: QuillNode, from: number, to: number): boolean {
  return textPieces(block).some(
    (piece) => piece.link !== null && piece.end > from && piece.start < to,
  );
}

/** `@returns true` when an absolute document range carries a link mark. */
function rangeHasLink(
  doc: QuillNode,
  schema: Schema,
  range: AbsoluteRange,
): boolean {
  if (range.to <= range.from) {
    return false;
  }
  for (const entry of collectBlockPositions(doc, schema)) {
    const from = Math.max(range.from, entry.start);
    const to = Math.min(range.to, entry.end);
    if (to <= from) {
      continue;
    }
    if (blockHasLink(entry.block, from - entry.start, to - entry.start)) {
      return true;
    }
  }
  return false;
}

/** `@returns` the first link mark in an absolute range. */
function firstLinkMarkInRange(
  doc: QuillNode,
  schema: Schema,
  range: AbsoluteRange,
): Mark | null {
  for (const entry of collectBlockPositions(doc, schema)) {
    const from = Math.max(range.from, entry.start);
    const to = Math.min(range.to, entry.end);
    if (to <= from) {
      continue;
    }
    for (const piece of textPieces(entry.block)) {
      if (
        piece.link !== null &&
        piece.end > from - entry.start &&
        piece.start < to - entry.start
      ) {
        return piece.link;
      }
    }
  }
  return null;
}

/** `@returns` the block node that owns `blockId`, or `null`. */
function blockOf(state: EditorState, blockId: string): QuillNode | null {
  return findNodeById(state.doc, blockId);
}

function nodeHasLink(node: QuillNode): boolean {
  if ((node.marks ?? []).some((mark) => mark.type === LINK_MARK)) {
    return true;
  }
  return node.content.some(nodeHasLink);
}

/** `@returns` the first link mark in a block subtree. */
function firstLinkMarkInBlock(block: QuillNode): Mark | null {
  for (const mark of block.marks ?? []) {
    if (mark.type === LINK_MARK) {
      return mark;
    }
  }
  for (const child of block.content) {
    const found = firstLinkMarkInBlock(child);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/** Schema-free `isActive` probe for the command bus snapshot. */
function selectionHasLink(state: EditorState): boolean {
  const selection = state.selection;
  if (selection.kind === "all") {
    return nodeHasLink(state.doc);
  }
  if (selection.kind !== "text") {
    return false;
  }
  const anchorBlock = blockOf(state, selection.anchor.blockId);
  const focusBlock = blockOf(state, selection.focus.blockId);
  if (anchorBlock === null || focusBlock === null) {
    return false;
  }
  if (selection.anchor.blockId === selection.focus.blockId) {
    const from = Math.min(selection.anchor.offset, selection.focus.offset);
    const to = Math.max(selection.anchor.offset, selection.focus.offset);
    return from === to
      ? linkRunAtOffset(anchorBlock, from) !== null
      : blockHasLink(anchorBlock, from, to);
  }
  return nodeHasLink(anchorBlock) || nodeHasLink(focusBlock);
}

/** Schema-free `value` probe returning the href of the selection's link. */
function linkHrefAtSelection(state: EditorState): string | null {
  const selection = state.selection;
  if (selection.kind !== "text") {
    return null;
  }
  const block = blockOf(state, selection.focus.blockId);
  if (block === null) {
    return null;
  }
  const mark =
    linkRunAtOffset(block, selection.focus.offset)?.mark ??
    firstLinkMarkInBlock(block);
  const href = mark?.attrs["href"];
  return typeof href === "string" ? href : null;
}

/** Schema-aware selection probe used by the commands themselves. */
function selectionHasLinkNow(state: EditorState, schema: Schema): boolean {
  const range = selectionRange(state, schema);
  if (range === null) {
    return false;
  }
  if (range.from !== range.to) {
    return rangeHasLink(state.doc, schema, range);
  }
  const selection = state.selection;
  if (selection.kind !== "text") {
    return false;
  }
  const block = blockOf(state, selection.focus.blockId);
  return (
    block !== null && linkRunAtOffset(block, selection.focus.offset) !== null
  );
}

/** `@returns` the link mark covering the selection, if any. */
function selectionLinkMark(state: EditorState, schema: Schema): Mark | null {
  const range = selectionRange(state, schema);
  if (range === null) {
    return null;
  }
  if (range.from !== range.to) {
    return firstLinkMarkInRange(state.doc, schema, range);
  }
  const selection = state.selection;
  if (selection.kind !== "text") {
    return null;
  }
  const block = blockOf(state, selection.focus.blockId);
  return block === null
    ? null
    : (linkRunAtOffset(block, selection.focus.offset)?.mark ?? null);
}

function attrsOfMark(mark: Mark): LinkAttrs {
  const href = mark.attrs["href"];
  const target = mark.attrs["target"];
  const rel = mark.attrs["rel"];
  return {
    href: typeof href === "string" ? href : "",
    target: typeof target === "string" && target !== "" ? target : null,
    rel: typeof rel === "string" && rel !== "" ? rel : null,
  };
}

/** Marks a collapsed caret with the link so the next typed text inherits it. */
function setStoredLink(context: CommandContext, attrs: LinkAttrs): boolean {
  const stored = (context.state.storedMarks ?? []).filter(
    (mark) => mark.type !== LINK_MARK,
  );
  return context.dispatch(
    createTransaction()
      .setStoredMarks([...stored, createLinkMark(attrs)])
      .build(),
  );
}

/** Applies link attributes to the selection, or to the whole link run at a caret. */
function setLink(context: CommandContext, attrs: LinkAttrs): boolean {
  const { state, schema } = context;
  const selection = state.selection;
  if (
    selection.kind === "text" &&
    pointsEqual(selection.anchor, selection.focus)
  ) {
    const block = blockOf(state, selection.focus.blockId);
    if (block === null) {
      return false;
    }
    const run = linkRunAtOffset(block, selection.focus.offset);
    if (run === null) {
      return setStoredLink(context, attrs);
    }
    const from = pointToPos(
      state.doc,
      { blockId: selection.focus.blockId, offset: run.from },
      schema,
    );
    const to = pointToPos(
      state.doc,
      { blockId: selection.focus.blockId, offset: run.to },
      schema,
    );
    return context.dispatch(
      createTransaction()
        .removeMark(from, to, ANY_LINK_MARK)
        .addMark(from, to, createLinkMark(attrs))
        .build(),
    );
  }
  const range = selectionRange(state, schema);
  if (range === null || range.to <= range.from) {
    return false;
  }
  return context.dispatch(
    createTransaction()
      .removeMark(range.from, range.to, ANY_LINK_MARK)
      .addMark(range.from, range.to, createLinkMark(attrs))
      .build(),
  );
}

/** Removes the link mark from the selection (or the link run at a caret). */
function unsetLink(context: CommandContext): boolean {
  const { state, schema } = context;
  const selection = state.selection;
  if (
    selection.kind === "text" &&
    pointsEqual(selection.anchor, selection.focus)
  ) {
    const block = blockOf(state, selection.focus.blockId);
    if (block === null) {
      return false;
    }
    const run = linkRunAtOffset(block, selection.focus.offset);
    if (run === null) {
      return false;
    }
    const from = pointToPos(
      state.doc,
      { blockId: selection.focus.blockId, offset: run.from },
      schema,
    );
    const to = pointToPos(
      state.doc,
      { blockId: selection.focus.blockId, offset: run.to },
      schema,
    );
    return context.dispatch(
      createTransaction().removeMark(from, to, ANY_LINK_MARK).build(),
    );
  }
  const range = selectionRange(state, schema);
  if (range === null || range.to <= range.from) {
    return false;
  }
  if (!rangeHasLink(state.doc, schema, range)) {
    return false;
  }
  return context.dispatch(
    createTransaction().removeMark(range.from, range.to, ANY_LINK_MARK).build(),
  );
}

/**
 * A mark becomes an `<a>`; the converter escapes every attribute value, so the
 * plugin passes raw (already URL-validated) strings. The wrapper is dropped when
 * the href is empty or unsafe, leaving the text in place.
 */
function linkDowncast(
  _text: string,
  mark: Mark,
): {
  readonly tag: string;
  readonly attrs?: Readonly<Record<string, string>>;
} | null {
  const rawHref = mark.attrs["href"];
  if (typeof rawHref !== "string") {
    return null;
  }
  const safe = sanitizeUrl(rawHref);
  if (!safe.safe || safe.url === "") {
    return null;
  }
  const attrs: Record<string, string> = { href: safe.url };
  const target = mark.attrs["target"];
  const targetValue =
    typeof target === "string" && target !== "" ? target : null;
  if (targetValue !== null) {
    attrs["target"] = targetValue;
  }
  const rawRel = mark.attrs["rel"];
  const rel =
    targetValue === "_blank"
      ? LINK_REL_NOOPENER
      : typeof rawRel === "string" && rawRel !== ""
        ? rawRel
        : null;
  if (rel !== null) {
    attrs["rel"] = rel;
  }
  return { tag: "a", attrs };
}

/**
 * `<a>` becomes a `link` mark. The sanitizer already removed an unsafe `href`,
 * so a missing href maps to an empty string and the downcast drops the wrapper.
 * An authored `target="_blank"` without `rel` is hardened on the way in.
 */
function linkUpcastAttrs(
  element: HtmlElementNode,
): Readonly<Record<string, unknown>> {
  const rawHref = element.attrs["href"];
  const safe = typeof rawHref === "string" ? sanitizeUrl(rawHref) : null;
  const href = safe !== null && safe.safe ? safe.url : "";
  const rawTarget = element.attrs["target"];
  const target =
    typeof rawTarget === "string" && rawTarget !== "" ? rawTarget : null;
  const rawRel = element.attrs["rel"];
  const rel =
    target === "_blank"
      ? LINK_REL_NOOPENER
      : typeof rawRel === "string" && rawRel !== ""
        ? rawRel
        : null;
  return { href, target, rel };
}

/**
 * `FR-2.3a` / `[NS9]` — the link mark, its four commands, the `Mod-k` binding
 * and the `<a>` HTML contract.
 */
export const link = definePlugin(() => {
  let closeActivePopover: (() => void) | null = null;
  return {
    name: LINK_PLUGIN_NAME,
    version: "1.0.0-beta.3",
    schema: {
      marks: {
        [LINK_MARK]: linkMarkSpec,
      },
    },
    commands: {
      "link.set": {
        run(context: CommandContext, args?: unknown): boolean {
          const attrs = parseSetArgs(args);
          if (attrs === null) {
            return false;
          }
          return setLink(context, attrs);
        },
        isActive: (state: EditorState): boolean => selectionHasLink(state),
        value: (state: EditorState): unknown => linkHrefAtSelection(state),
      },
      "link.unset": {
        run(context: CommandContext): boolean {
          return unsetLink(context);
        },
        isActive: (state: EditorState): boolean => selectionHasLink(state),
      },
      "link.toggle": {
        run(context: CommandContext, args?: unknown): boolean {
          if (selectionHasLinkNow(context.state, context.schema)) {
            return unsetLink(context);
          }
          const attrs = parseSetArgs(args);
          if (attrs === null) {
            return false;
          }
          return setLink(context, attrs);
        },
        isActive: (state: EditorState): boolean => selectionHasLink(state),
        value: (state: EditorState): unknown => linkHrefAtSelection(state),
      },
      "link.openPopover": {
        run(context: CommandContext): boolean {
          const view = context.view;
          if (!isLinkPopoverView(view)) {
            return false;
          }
          const mark = selectionLinkMark(context.state, context.schema);
          return (
            view.openLinkPopover?.(mark === null ? null : attrsOfMark(mark)) ??
            false
          );
        },
        isActive: (state: EditorState): boolean => selectionHasLink(state),
      },
    },
    keymap: [{ key: "Mod-k", command: "link.openPopover" }],
    toolbar: [
      {
        command: "link.openPopover",
        label: "Link",
        icon: "link",
        group: "link",
      },
      {
        command: "link.unset",
        label: "Remove link",
        icon: "unlink",
        group: "link",
      },
    ],
    contextMenu: [
      {
        id: "link",
        priority: 10,
        targets: ["text"],
        resolve: (ctx) => {
          const mark = selectionLinkMark(ctx.state, ctx.schema);
          const href = mark === null ? null : attrsOfMark(mark).href;
          return [
            {
              id: "text-link",
              priority: 10,
              items: [
                {
                  kind: "popover-trigger",
                  id: "link-edit",
                  label: mark !== null ? "Edit link" : "Add link",
                  icon: "link",
                  disabled: ctx.target.readOnly,
                  openPopover: (popCtx) => {
                    if (popCtx.runCommand("link.openPopover")) {
                      return true;
                    }
                    if (typeof document === "undefined") {
                      return false;
                    }
                    closeActivePopover?.();
                    closeActivePopover = null;
                    const doc = document;
                    const popover = doc.createElement("form");
                    popover.noValidate = true;
                    popover.className = "quill-link-popover";
                    popover.dataset["quillUi"] = "true";
                    popover.dataset["quillLinkPopover"] = "true";
                    popover.style.setProperty("position", "fixed");
                    popover.style.setProperty("z-index", "1020");
                    popover.style.setProperty("display", "flex");
                    popover.style.setProperty("gap", "6px");
                    popover.style.setProperty("align-items", "center");
                    popover.style.setProperty("padding", "8px");
                    popover.style.setProperty("border-radius", "6px");
                    popover.style.setProperty("border", "1px solid #cbd5e1");
                    popover.style.setProperty("background", "#ffffff");
                    popover.style.setProperty("color", "#0f172a");
                    popover.style.setProperty(
                      "box-shadow",
                      "0 8px 24px rgba(15, 23, 42, 0.16)",
                    );
                    const anchorObj = popCtx.anchor as
                      | { readonly getBoundingClientRect?: () => DOMRect }
                      | undefined;
                    const rect =
                      typeof anchorObj?.getBoundingClientRect === "function"
                        ? anchorObj.getBoundingClientRect()
                        : { left: 24, bottom: 24 };
                    popover.style.setProperty(
                      "left",
                      `${String(Math.max(8, rect.left))}px`,
                    );
                    popover.style.setProperty(
                      "top",
                      `${String(Math.max(8, rect.bottom + 6))}px`,
                    );

                    const input = doc.createElement("input");
                    input.type = "url";
                    input.placeholder = "https://example.com";
                    input.value = href ?? "";
                    input.dataset["quillUi"] = "true";
                    input.setAttribute("aria-label", "Link URL");
                    input.style.setProperty("min-width", "220px");
                    input.style.setProperty("padding", "4px 8px");

                    const applyBtn = doc.createElement("button");
                    applyBtn.type = "submit";
                    applyBtn.textContent = "Apply";
                    applyBtn.dataset["quillUi"] = "true";

                    const cancelBtn = doc.createElement("button");
                    cancelBtn.type = "button";
                    cancelBtn.textContent = "Cancel";
                    cancelBtn.dataset["quillUi"] = "true";

                    let onKey: (ev: KeyboardEvent) => void = () => {};
                    let onPointerDown: (ev: PointerEvent) => void = () => {};
                    let cleanup: () => void = () => {};
                    let closed = false;
                    const close = (restore: boolean): void => {
                      if (closed) {
                        return;
                      }
                      closed = true;
                      doc.removeEventListener("keydown", onKey);
                      doc.removeEventListener(
                        "pointerdown",
                        onPointerDown,
                        true,
                      );
                      if (closeActivePopover === cleanup) {
                        closeActivePopover = null;
                      }
                      popover.remove();
                      if (restore) {
                        popCtx.restoreFocus();
                      }
                    };
                    cleanup = (): void => close(false);
                    closeActivePopover = cleanup;
                    onKey = (ev: KeyboardEvent): void => {
                      if (ev.key === "Escape") {
                        ev.preventDefault();
                        close(true);
                      }
                    };
                    onPointerDown = (ev: PointerEvent): void => {
                      const target = ev.target;
                      if (target instanceof Node && popover.contains(target)) {
                        return;
                      }
                      close(false);
                    };
                    doc.addEventListener("keydown", onKey);
                    doc.addEventListener("pointerdown", onPointerDown, true);
                    cancelBtn.addEventListener("click", () => close(true));
                    popover.addEventListener("submit", (ev) => {
                      ev.preventDefault();
                      const nextHref = input.value.trim();
                      if (nextHref === "") {
                        popCtx.runCommand("link.unset");
                      } else {
                        popCtx.runCommand("link.set", { href: nextHref });
                      }
                      close(true);
                    });

                    popover.append(input, applyBtn, cancelBtn);
                    doc.body.append(popover);
                    input.focus();
                    return true;
                  },
                },
                ...(href !== null && isSafeUrl(href)
                  ? [
                      {
                        kind: "action" as const,
                        id: "link-open",
                        label: "Open link",
                        icon: "link",
                        run: () => {
                          if (typeof globalThis.open === "function") {
                            globalThis.open(
                              href,
                              "_blank",
                              "noopener,noreferrer",
                            );
                            return true;
                          }
                          return false;
                        },
                      },
                    ]
                  : []),
                ...(mark !== null
                  ? [
                      {
                        kind: "action" as const,
                        id: "link-unset",
                        label: "Remove link",
                        icon: "unlink",
                        command: "link.unset",
                      },
                    ]
                  : []),
              ],
            },
          ];
        },
      },
    ],
    mount() {
      return () => {
        closeActivePopover?.();
        closeActivePopover = null;
      };
    },
    upcast: [{ tag: "a", mark: LINK_MARK, attrs: linkUpcastAttrs }],
    downcastMarks: { [LINK_MARK]: linkDowncast },
    sanitize: {
      tags: ["a"],
      attrs: { a: ["href", "target", "rel"] },
    },
  };
});
