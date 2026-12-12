import { parseViewerContent, type ViewerParseOptions } from "./parse.js";
import type {
  ViewerBlockNode,
  ViewerContentInput,
  ViewerHeading,
  ViewerInlineNode,
  ViewerMetadata,
} from "./types.js";

function inlineText(nodes: readonly ViewerInlineNode[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") out += node.text;
    else if (node.type === "hard_break") out += " ";
    else if (node.type === "merge_field") out += node.label;
    else if (node.type === "image") out += node.alt;
    else out += inlineText(node.children);
  }
  return out;
}

function collectFromBlocks(
  blocks: readonly ViewerBlockNode[],
  headings: ViewerHeading[],
  words: string[],
): void {
  for (const block of blocks) {
    switch (block.type) {
      case "heading": {
        const text = inlineText(block.children).trim();
        headings.push({
          id: block.id,
          level: block.level,
          text,
        });
        for (const w of text.split(/\s+/)) {
          if (w !== "") words.push(w);
        }
        break;
      }
      case "paragraph": {
        const text = inlineText(block.children).trim();
        for (const w of text.split(/\s+/)) {
          if (w !== "") words.push(w);
        }
        break;
      }
      case "blockquote":
        collectFromBlocks(block.blocks, headings, words);
        break;
      case "list":
        for (const item of block.items) {
          collectFromBlocks(item.blocks, headings, words);
        }
        break;
      case "code_block":
        for (const w of block.code.split(/\s+/)) {
          if (w !== "") words.push(w);
        }
        break;
      case "table":
        for (const h of block.headers) {
          const text = inlineText(h).trim();
          for (const w of text.split(/\s+/)) {
            if (w !== "") words.push(w);
          }
        }
        for (const row of block.rows) {
          for (const cell of row) {
            const text = inlineText(cell).trim();
            for (const w of text.split(/\s+/)) {
              if (w !== "") words.push(w);
            }
          }
        }
        break;
      case "mdx_component":
        collectFromBlocks(block.children, headings, words);
        break;
      default:
        break;
    }
  }
}

export function extractTableOfContents(
  content: ViewerContentInput,
  options: ViewerParseOptions = {},
): readonly ViewerHeading[] {
  const ast = parseViewerContent(content, options);
  const headings: ViewerHeading[] = [];
  const words: string[] = [];
  collectFromBlocks(ast.blocks, headings, words);
  return headings;
}

export function extractViewerMetadata(
  content: ViewerContentInput,
  options: ViewerParseOptions = {},
): ViewerMetadata {
  const ast = parseViewerContent(content, options);
  const headings: ViewerHeading[] = [];
  const words: string[] = [];
  collectFromBlocks(ast.blocks, headings, words);

  const fmTitle =
    typeof ast.frontmatter["title"] === "string"
      ? ast.frontmatter["title"]
      : null;
  const h1 = headings.find((h) => h.level === 1)?.text ?? null;
  const wordCount = words.length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

  return {
    format: ast.format,
    frontmatter: ast.frontmatter,
    title: fmTitle ?? h1,
    headings,
    wordCount,
    readingTimeMinutes,
  };
}
