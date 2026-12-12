import type { QuillNode } from "@zealakit/quill";

export function extractPlainText(node: QuillNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  if (node.type === "hard_break") {
    return "\n";
  }
  const parts: string[] = [];
  for (const child of node.content) {
    parts.push(extractPlainText(child));
  }
  return node.type === "doc" ? parts.join("\n") : parts.join("");
}

export function countCodePoints(text: string): number {
  let count = 0;
  for (const _cp of text) {
    count += 1;
  }
  return count;
}

export function isComposerDocumentEmpty(doc: QuillNode): boolean {
  return extractPlainText(doc).trim().length === 0;
}
