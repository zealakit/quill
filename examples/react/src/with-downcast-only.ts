import type { DowncastRule, QuillPlugin } from "@zealakit/quill";

/**
 * Keeps only the listed downcast rules for a plugin, so two plugins can contribute
 * to the same node without the registry rejecting a duplicate `downcast` entry.
 * The plugin's schema, commands, upcast and sanitize contributions are untouched.
 */
export function withDowncastOnly(
  plugin: QuillPlugin,
  nodes: readonly string[],
): QuillPlugin {
  const source = plugin.definition.downcast ?? {};
  const downcast: Record<string, DowncastRule> = {};
  for (const node of nodes) {
    const rule = source[node];
    if (rule !== undefined) {
      downcast[node] = rule;
    }
  }
  return {
    ...plugin,
    definition: { ...plugin.definition, downcast },
  };
}
