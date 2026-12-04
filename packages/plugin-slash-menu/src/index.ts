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
  /** Maximum scrollable height of the palette list in px. */
  readonly maxHeight?: number;
};

export const SLASH_MENU_PLUGIN_NAME = "slash-menu";
const DEFAULT_CONFIG: SlashMenuPluginConfig = {};

export function buildSlashMenuDefinition(
  config: SlashMenuPluginConfig,
): PluginDefinition {
  const triggerChar = config.triggerChar ?? "/";
  const items = config.items ?? DEFAULT_SLASH_COMMANDS;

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
