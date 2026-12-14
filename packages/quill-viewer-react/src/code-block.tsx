import { useEffect, useRef, useState } from "react";
import type {
  ViewerCodeHighlighter,
  ViewerCodeToken,
} from "@zealakit/quill-viewer";

const PLAIN_TEXT_LANGUAGES = new Set(["", "text", "plaintext", "txt"]);
function isPlainLang(language: string): boolean {
  return PLAIN_TEXT_LANGUAGES.has(language.trim().toLowerCase());
}

export type ViewerCodeBlockProps = {
  readonly language: string;
  readonly code: string;
  readonly title?: string;
  readonly highlightLines?: readonly number[];
  readonly enableShiki?: boolean;
  readonly shikiTheme?: string;
  readonly highlighter?: ViewerCodeHighlighter;
  readonly showCopyButton?: boolean;
};

export function ViewerCodeBlock({
  language,
  code,
  title,
  highlightLines,
  enableShiki = false,
  shikiTheme = "github-dark",
  highlighter,
  showCopyButton = false,
}: ViewerCodeBlockProps) {
  const [tokenState, setTokenState] = useState<{
    readonly key: string;
    readonly tokens: readonly (readonly ViewerCodeToken[])[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const activeKey = `${shikiTheme}:${language}:${code}`;
  const tokens =
    enableShiki && !isPlainLang(language) && tokenState?.key === activeKey
      ? tokenState.tokens
      : null;

  useEffect(() => {
    if (!enableShiki || isPlainLang(language)) {
      return;
    }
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
          setTokenState({ key: activeKey, tokens: res });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeKey, code, enableShiki, highlighter, language, shikiTheme]);

  const highlightSet =
    highlightLines !== undefined && highlightLines.length > 0
      ? new Set(highlightLines)
      : null;

  const mountedRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== undefined) {
        globalThis.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = (): void => {
    const nav = globalThis.navigator;
    if (nav?.clipboard?.writeText) {
      void nav.clipboard
        .writeText(code)
        .then(() => {
          if (!mountedRef.current) return;
          setCopied(true);
          if (copyTimerRef.current !== undefined) {
            globalThis.clearTimeout(copyTimerRef.current);
          }
          copyTimerRef.current = globalThis.setTimeout(() => {
            if (!mountedRef.current) return;
            setCopied(false);
          }, 1500);
        })
        .catch(() => undefined);
    }
  };

  const lines = code.split("\n");
  const showHeader = language !== "" || title !== undefined || showCopyButton;

  return (
    <div
      data-quill-code-block="true"
      data-language={language || "text"}
      data-highlighted-syntax={tokens !== null ? "shiki" : "plain"}
    >
      {showHeader ? (
        <div data-quill-code-header="true">
          <span>
            {title !== undefined ? (
              <strong data-quill-code-title="true">{title}</strong>
            ) : null}
            {language !== "" ? (
              <span data-quill-code-lang="true">
                {title !== undefined ? ` · ${language}` : language}
              </span>
            ) : null}
          </span>
          {showCopyButton ? (
            <button
              type="button"
              data-quill-code-copy="true"
              aria-label={copied ? "Copied" : "Copy code"}
              onClick={handleCopy}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          ) : null}
        </div>
      ) : null}
      <pre>
        <code className={language !== "" ? `language-${language}` : undefined}>
          {tokens !== null
            ? tokens.map((lineTokens, lineIdx) => {
                const lineNum = lineIdx + 1;
                const isHl = highlightSet?.has(lineNum) ?? false;
                let charOffset = 0;
                return (
                  <span
                    key={`shiki-line-${String(lineNum)}`}
                    data-quill-code-line={String(lineNum)}
                    data-highlighted={isHl ? "true" : undefined}
                  >
                    {lineTokens.map((tok) => {
                      const tokKey = `tok-${String(lineNum)}-${String(charOffset)}`;
                      charOffset += tok.content.length;
                      const fs = tok.fontStyle;
                      const hasStyle =
                        tok.color !== undefined ||
                        (fs !== undefined && fs !== 0);
                      const styleObj = hasStyle
                        ? {
                            ...(tok.color !== undefined
                              ? { color: tok.color }
                              : {}),
                            ...(fs !== undefined && (fs & 1) !== 0
                              ? { fontStyle: "italic" as const }
                              : {}),
                            ...(fs !== undefined && (fs & 2) !== 0
                              ? { fontWeight: 700 }
                              : {}),
                            ...(fs !== undefined && (fs & 4) !== 0
                              ? { textDecoration: "underline" as const }
                              : {}),
                          }
                        : undefined;
                      return (
                        <span key={tokKey} style={styleObj}>
                          {tok.content}
                        </span>
                      );
                    })}
                    {lineIdx < tokens.length - 1 ? "\n" : null}
                  </span>
                );
              })
            : lines.map((lineText, lineIdx) => {
                const lineNum = lineIdx + 1;
                const isHl = highlightSet?.has(lineNum) ?? false;
                return (
                  <span
                    key={`plain-line-${String(lineNum)}`}
                    data-quill-code-line={String(lineNum)}
                    data-highlighted={isHl ? "true" : undefined}
                  >
                    {lineText}
                    {lineIdx < lines.length - 1 ? "\n" : null}
                  </span>
                );
              })}
        </code>
      </pre>
    </div>
  );
}
