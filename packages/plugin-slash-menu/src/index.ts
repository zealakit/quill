import { definePlugin } from "@zealakit/quill";
import type { PluginDefinition, QuillPlugin } from "@zealakit/quill";
import {
  DEFAULT_SLASH_COMMANDS,
  filterSlashCommands,
  SLASH_GROUP_LABELS,
  type SlashCommandGroup,
  type SlashCommandItem,
} from "./catalog.js";
import { mountSlashPalette } from "./slash-palette.js";
import { detectSlashTrigger, type SlashTriggerMatch } from "./trigger.js";

export type SlashMenuPluginConfig = {
  /** Trigger character. Defaults to `"/"`. */
  readonly triggerChar?: string;
  /** Custom slash items. Defaults to `DEFAULT_SLASH_COMMANDS` filtered by registered commands. */
  readonly items?: readonly SlashCommandItem[];
  /** Additional slash items appended to the base catalog. */
  readonly extraItems?: readonly SlashCommandItem[];
  /** Slash item IDs to exclude from the resolved catalog. */
  readonly excludeCommandIds?: readonly string[];
  /** Maximum scrollable height of the palette list in px. */
  readonly maxHeight?: number;
  /** Placeholder text for the slash palette filter input. */
  readonly placeholder?: string;
  /** Accessible label for the close button. */
  readonly closeLabel?: string;
};

export const SLASH_MENU_PLUGIN_NAME = "slash-menu";
const DEFAULT_CONFIG: SlashMenuPluginConfig = {};

export function buildSlashMenuDefinition(
  config: SlashMenuPluginConfig,
): PluginDefinition {
  const triggerChar = config.triggerChar ?? "/";
  const baseItems = config.items ?? DEFAULT_SLASH_COMMANDS;
  const combined =
    config.extraItems !== undefined
      ? [...baseItems, ...config.extraItems]
      : baseItems;
  const excluded =
    config.excludeCommandIds !== undefined
      ? new Set(config.excludeCommandIds)
      : null;
  const items =
    excluded !== null
      ? combined.filter((item) => !excluded.has(item.id))
      : combined;

  return {
    name: SLASH_MENU_PLUGIN_NAME,
    version: "1.0.0-beta.1",
    requires: ["paragraph"],
    mount: (viewCtx) =>
      mountSlashPalette(viewCtx, {
        triggerChar,
        items,
        ...(config.maxHeight !== undefined
          ? { maxHeight: config.maxHeight }
          : {}),
        ...(config.placeholder !== undefined
          ? { placeholder: config.placeholder }
          : {}),
        ...(config.closeLabel !== undefined
          ? { closeLabel: config.closeLabel }
          : {}),
      }),
  };
}

/** Opt-in `/` slash command palette filtered dynamically by registered plugins. */
export const slashMenu: (
  config?: SlashMenuPluginConfig,
) => QuillPlugin<SlashMenuPluginConfig> = definePlugin<SlashMenuPluginConfig>(
  buildSlashMenuDefinition,
  DEFAULT_CONFIG,
);

export {
  DEFAULT_SLASH_COMMANDS,
  detectSlashTrigger,
  filterSlashCommands,
  SLASH_GROUP_LABELS,
};
export type { SlashCommandGroup, SlashCommandItem, SlashTriggerMatch };
