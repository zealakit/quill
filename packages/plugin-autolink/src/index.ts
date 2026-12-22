/**
 * `@zealakit/quill-plugin-autolink` — turns typed or pasted URLs into safe links
 * (`FR-2.3a`).
 *
 * `requires: ["link"]`: the plugin never defines a mark of its own. It contributes
 * one input rule (a URL before Space/Enter) and one paste rule (a URL inside pasted
 * text), both producing the `link` mark owned by `@zealakit/quill-plugin-link`.
 * The link mark is `inclusive: false`, so typing immediately after an autolink
 * starts plain text instead of extending the link.
 */

import {
  createTransaction,
  definePlugin,
  findNodeById,
  getBlockText,
  pointToPos,
  sanitizeUrl,
} from "@zealakit/quill";
import type { CommandContext } from "@zealakit/quill";
import type { InputRule, Mark, PasteRule } from "@zealakit/quill";
import { LINK_MARK, LINK_PLUGIN_NAME } from "@zealakit/quill-plugin-link";

/** `enableInputRules` / `enablePasteRules` default to `true`. */
export type AutolinkConfig = {
  readonly enableInputRules?: boolean;
  readonly enablePasteRules?: boolean;
};

/**
 * The URL body: `http://`, `https://` or `mailto:` followed by at least one
 * non-space character, ending on a character that is not sentence punctuation.
 * The trailing-punctuation guard is what keeps a closing `)` or `.` out of the
 * link.
 */
const URL_AT_END =
  /\b(?:https?:\/\/|mailto:)[^\s<>"'()[\]{}]*[^\s<>"'()[\]{}.,;:!?]$/i;

const URL_IN_TEXT =
  /\b(?:https?:\/\/|mailto:)[^\s<>"'()[\]{}]*[^\s<>"'()[\]{}.,;:!?]/i;

const URL_BEFORE_SPACE =
  /\b(?:https?:\/\/|mailto:)[^\s<>"'()[\]{}]*[^\s<>"'()[\]{}.,;:!?][ \t\n]$/i;

/** `autolink.apply` — marks the URL the caret just finished. */
function applyAutolink(context: CommandContext): boolean {
  const { state, schema } = context;
  const selection = state.selection;
  if (selection.kind !== "text") {
    return false;
  }
  if (
    selection.anchor.blockId !== selection.focus.blockId ||
    selection.anchor.offset !== selection.focus.offset
  ) {
    return false;
  }
  const block = findNodeById(state.doc, selection.focus.blockId);
  if (block === null) {
    return false;
  }
  const text = getBlockText(block);
  if (selection.focus.offset > text.length) {
    return false;
  }
  const before = text.slice(0, selection.focus.offset);
  const trimmed = before.replace(/[ \t\n]+$/, "");
  const match = URL_AT_END.exec(trimmed);
  if (match === null) {
    return false;
  }
  const safe = sanitizeUrl(match[0]);
  if (!safe.safe) {
    return false;
  }
  const start = trimmed.length - match[0].length;
  const from = pointToPos(
    state.doc,
    { blockId: selection.focus.blockId, offset: start },
    schema,
  );
  const to = pointToPos(
    state.doc,
    { blockId: selection.focus.blockId, offset: trimmed.length },
    schema,
  );
  const mark: Mark = {
    type: LINK_MARK,
    attrs: {
      href: safe.url,
      target: null,
      rel: null,
    },
  };
  return context.dispatch(
    createTransaction()
      .removeMark(from, to, { type: LINK_MARK, attrs: {} })
      .addMark(from, to, mark)
      .setMeta({ origin: "input" })
      .build(),
  );
}

const INPUT_RULE: InputRule = {
  pattern: URL_BEFORE_SPACE,
  command: "autolink.apply",
  priority: 100,
  preserveText: true,
};

const PASTE_RULE: PasteRule = {
  pattern: URL_IN_TEXT,
  mark: LINK_MARK,
  attrs: (match) => {
    const safe = sanitizeUrl(match[0]);
    return {
      href: safe.safe ? safe.url : "",
      target: null,
      rel: null,
    };
  },
  priority: 100,
};

const DEFAULT_CONFIG: AutolinkConfig = {
  enableInputRules: true,
  enablePasteRules: true,
};

/**
 * `FR-2.3a` — typed and pasted URL detection. Disabling `enablePasteRules` still
 * keeps the `link` mark itself available; it only removes the automatic rule.
 */
export const autolink = definePlugin<AutolinkConfig>(
  (config) => ({
    name: "autolink",
    version: "1.0.0-beta.3",
    requires: [LINK_PLUGIN_NAME],
    commands: {
      "autolink.apply": {
        run: applyAutolink,
      },
    },
    inputRules: config.enableInputRules === false ? [] : [INPUT_RULE],
    pasteRules: config.enablePasteRules === false ? [] : [PASTE_RULE],
  }),
  DEFAULT_CONFIG,
);
