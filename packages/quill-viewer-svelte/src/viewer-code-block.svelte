<script lang="ts">
  import type {
    ViewerCodeHighlighter,
    ViewerCodeToken,
  } from "@zealakit/quill-viewer";

  const PLAIN_TEXT_LANGUAGES = new Set(["", "text", "plaintext", "txt"]);
  function isPlainLang(lang: string): boolean {
    return PLAIN_TEXT_LANGUAGES.has(lang.trim().toLowerCase());
  }

  export type ViewerCodeBlockProps = {
    readonly language: string;
    readonly code: string;
    readonly title?: string | undefined;
    readonly highlightLines?: readonly number[] | undefined;
    readonly enableShiki?: boolean | undefined;
    readonly shikiTheme?: string | undefined;
    readonly highlighter?: ViewerCodeHighlighter | undefined;
    readonly showCopyButton?: boolean | undefined;
  };

  let {
    language,
    code,
    title,
    highlightLines,
    enableShiki = false,
    shikiTheme = "github-dark",
    highlighter,
    showCopyButton = false,
  }: ViewerCodeBlockProps = $props();

  let tokenState = $state<{
    readonly key: string;
    readonly tokens: readonly (readonly ViewerCodeToken[])[];
  } | null>(null);
  let copied = $state(false);

  const activeKey = $derived(`${shikiTheme}:${language}:${code}`);
  const tokens = $derived(
    enableShiki &&
      !isPlainLang(language) &&
      tokenState?.key === activeKey
      ? tokenState.tokens
      : null,
  );
  const highlightSet = $derived(
    highlightLines !== undefined && highlightLines.length > 0
      ? new Set(highlightLines)
      : null,
  );
  const lines = $derived(code.split("\n"));
  const showHeader = $derived(
    language !== "" || title !== undefined || showCopyButton,
  );

  $effect(() => {
    if (!enableShiki || isPlainLang(language)) {
      return;
    }
    const keySnapshot = activeKey;
    let cancelled = false;
    void import("@zealakit/quill-viewer")
      .then(({ highlightCodeTokens }) =>
        highlightCodeTokens(code, language, {
          theme: shikiTheme,
          ...(highlighter !== undefined ? { highlighter } : {}),
        }),
      )
      .then((res) => {
        if (!cancelled && res !== null) {
          tokenState = { key: keySnapshot, tokens: res };
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  });

  let isMounted = true;
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    isMounted = true;
    return () => {
      isMounted = false;
      if (copyTimer !== undefined) {
        globalThis.clearTimeout(copyTimer);
        copyTimer = undefined;
      }
    };
  });

  function handleCopy(): void {
    const nav = globalThis.navigator;
    if (nav?.clipboard?.writeText) {
      void nav.clipboard
        .writeText(code)
        .then(() => {
          if (!isMounted) return;
          copied = true;
          if (copyTimer !== undefined) globalThis.clearTimeout(copyTimer);
          copyTimer = globalThis.setTimeout(() => {
            if (!isMounted) return;
            copied = false;
          }, 1500);
        })
        .catch(() => undefined);
    }
  }
</script>

<div
  data-quill-code-block="true"
  data-language={language || "text"}
  data-highlighted-syntax={tokens !== null ? "shiki" : "plain"}
>
  {#if showHeader}
    <div data-quill-code-header="true">
      <span>
        {#if title !== undefined}
          <strong data-quill-code-title="true">{title}</strong>
        {/if}
        {#if language !== ""}
          <span data-quill-code-lang="true">
            {title !== undefined ? ` · ${language}` : language}
          </span>
        {/if}
      </span>
      {#if showCopyButton}
        <button
          type="button"
          data-quill-code-copy="true"
          aria-label={copied ? "Copied" : "Copy code"}
          onclick={handleCopy}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      {/if}
    </div>
  {/if}
  <pre><code class={language !== "" ? `language-${language}` : undefined}
      >{#if tokens !== null}{#each tokens as lineTokens, lineIdx}{@const lineNum = lineIdx + 1}<span
            data-quill-code-line={String(lineNum)}
            data-highlighted={highlightSet?.has(lineNum) ? "true" : undefined}
            >{#each lineTokens as tok}<span
                style:color={tok.color}
                style:font-style={tok.fontStyle !== undefined && (tok.fontStyle & 1) !== 0
                  ? "italic"
                  : undefined}
                style:font-weight={tok.fontStyle !== undefined && (tok.fontStyle & 2) !== 0
                  ? "700"
                  : undefined}
                style:text-decoration={tok.fontStyle !== undefined && (tok.fontStyle & 4) !== 0
                  ? "underline"
                  : undefined}
                >{tok.content}</span
              >{/each}{#if lineIdx < tokens.length - 1}{"\n"}{/if}</span
          >{/each}{:else}{#each lines as lineText, lineIdx}{@const lineNum = lineIdx + 1}<span
            data-quill-code-line={String(lineNum)}
            data-highlighted={highlightSet?.has(lineNum) ? "true" : undefined}
            >{lineText}{#if lineIdx < lines.length - 1}{"\n"}{/if}</span
          >{/each}{/if}</code
    ></pre>
</div>
