<script lang="ts">
  import { isSafeCssColor, sanitizeSrcset, sanitizeUrl } from "@zealakit/quill";
  import type { Mark, QuillNode } from "@zealakit/quill";
  import Self from "./quill-static-node.svelte";

  type Props = {
    readonly node: QuillNode;
  };

  let { node }: Props = $props();

  function stringAttr(value: unknown, fallback = ""): string {
    return typeof value === "string" ? value : fallback;
  }

  function safeLinkHref(value: unknown): string | undefined {
    const raw = stringAttr(value);
    if (raw === "") return undefined;
    const checked = sanitizeUrl(raw);
    return checked.safe ? checked.url : undefined;
  }

  function safeImageSrc(value: unknown): string {
    const checked = sanitizeUrl(stringAttr(value), { allowDataImage: true });
    return checked.safe ? checked.url : "";
  }

  function safeImageSrcset(value: unknown): string | undefined {
    const raw = stringAttr(value);
    if (raw === "") return undefined;
    return sanitizeSrcset(raw, { allowDataImage: true }) ?? undefined;
  }

  function plainText(target: QuillNode): string {
    if (target.type === "text") {
      return target.text ?? "";
    }
    let out = "";
    for (const child of target.content) {
      out += plainText(child);
    }
    return out;
  }

  function headingTag(target: QuillNode): string {
    const raw = Number(target.attrs["level"] ?? 1);
    const level = Number.isFinite(raw)
      ? Math.min(6, Math.max(1, Math.trunc(raw)))
      : 1;
    return `h${String(level)}`;
  }

  const BLOCK_TAGS: Readonly<Record<string, string>> = {
    paragraph: "p",
    blockquote: "blockquote",
    bullet_list: "ul",
    ordered_list: "ol",
    list_item: "li",
    horizontal_rule: "hr",
  };

  function blockTag(target: QuillNode): string {
    if (target.type === "heading") {
      return headingTag(target);
    }
    return BLOCK_TAGS[target.type] ?? "div";
  }

  function markWrapped(marks: readonly Mark[], index: number): boolean {
    return index < marks.length;
  }
</script>

{#snippet renderMarks(text: string, marks: readonly Mark[], idx: number)}
  {#if !markWrapped(marks, idx)}
    {text}
  {:else}
    {@const mark = marks[idx]}
    {#if mark?.type === "bold"}
      <strong>{@render renderMarks(text, marks, idx + 1)}</strong>
    {:else if mark?.type === "italic"}
      <em>{@render renderMarks(text, marks, idx + 1)}</em>
    {:else if mark?.type === "underline"}
      <u>{@render renderMarks(text, marks, idx + 1)}</u>
    {:else if mark?.type === "strike"}
      <s>{@render renderMarks(text, marks, idx + 1)}</s>
    {:else if mark?.type === "code"}
      <code>{@render renderMarks(text, marks, idx + 1)}</code>
    {:else if mark?.type === "link"}
      <a href={safeLinkHref(mark.attrs["href"])}>{@render renderMarks(text, marks, idx + 1)}</a>
    {:else if mark?.type === "color"}
      {@const colorVal = stringAttr(mark.attrs["value"])}
      <span style:color={isSafeCssColor(colorVal) ? colorVal : undefined}>{@render renderMarks(text, marks, idx + 1)}</span>
    {:else if mark?.type === "background"}
      {@const bgVal = stringAttr(mark.attrs["value"])}
      <span style:background-color={isSafeCssColor(bgVal) ? bgVal : undefined}>{@render renderMarks(text, marks, idx + 1)}</span>
    {:else}
      <span data-mark={mark?.type}>{@render renderMarks(text, marks, idx + 1)}</span>
    {/if}
  {/if}
{/snippet}

{#if node.type === "text"}
  {@render renderMarks(node.text ?? "", node.marks ?? [], 0)}
{:else if node.type === "hard_break"}
  <br />
{:else if node.type === "horizontal_rule"}
  <hr />
{:else if node.type === "image"}
  <img
    src={safeImageSrc(node.attrs["src"])}
    alt={stringAttr(node.attrs["alt"])}
    srcset={safeImageSrcset(node.attrs["srcset"])}
  />
{:else if node.type === "code_block"}
  <pre><code>{plainText(node)}</code></pre>
{:else if node.type === "merge-field" || node.type === "merge_field"}
  <span data-quill-embed="merge_field" data-merge-field={stringAttr(node.attrs["key"])}
    >{stringAttr(node.attrs["label"]) || stringAttr(node.attrs["key"])}</span
  >
{:else if node.type !== "heading" && BLOCK_TAGS[node.type] === undefined && node.content.length === 0}
  <div data-quill-embed={node.type} role="group"></div>
{:else}
  <svelte:element this={blockTag(node)}>
    {#each node.content as child}
      <Self node={child} />
    {/each}
  </svelte:element>
{/if}
