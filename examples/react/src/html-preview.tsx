import { useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import type { HighlighterCore, ThemedToken } from "shiki/core";

const BLOCK_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "hr",
  "img",
  "div",
  "figure",
  "audio",
  "video",
]);

const VOID_TAGS = new Set(["img", "hr", "br", "source", "track"]);
const CONTAINER_TAGS = new Set([
  "ul",
  "ol",
  "li",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tr",
]);

const SHIKI_THEME = "github-dark";
let highlighterPromise: Promise<HighlighterCore> | null = null;
let cachedHighlighter: HighlighterCore | null = null;

/**
 * Lazily loads only `shiki/core`, the pure-JS regex engine, the `html` grammar,
 * and `github-dark` theme on first use so rich-text editing pays zero Shiki cost.
 */
export function getHtmlHighlighter(): Promise<HighlighterCore> {
  if (highlighterPromise === null) {
    highlighterPromise = Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
      import("shiki/langs/html.mjs"),
      import("shiki/themes/github-dark.mjs"),
    ]).then(
      async ([
        { createHighlighterCore },
        { createJavaScriptRegexEngine },
        htmlLang,
        githubDarkTheme,
      ]) => {
        const instance = await createHighlighterCore({
          themes: [githubDarkTheme.default],
          langs: [htmlLang.default],
          engine: createJavaScriptRegexEngine(),
        });
        cachedHighlighter = instance;
        return instance;
      },
    );
  }
  return highlighterPromise;
}

export function getCachedHtmlHighlighter(): HighlighterCore | null {
  return cachedHighlighter;
}

export function tokenizeHtmlWithShiki(
  highlighter: HighlighterCore,
  html: string,
): readonly (readonly ThemedToken[])[] {
  return highlighter.codeToTokens(html, {
    lang: "html",
    theme: SHIKI_THEME,
  }).tokens;
}

/**
 * Truncates long `data:image/...;base64,...` URIs for preview readability so
 * surrounding attributes remain visible.
 */
export function truncateBase64DataUris(html: string): string {
  return html.replace(
    /(data:image\/[a-zA-Z0-9+.-]+;base64,)([A-Za-z0-9+/=]{28,})/g,
    (_match, prefix: string, payload: string) =>
      `${prefix}${payload.slice(0, 20)}...`,
  );
}

/**
 * Formats Quill's compact Data HTML into cleanly indented lines while keeping
 * inline markup compact and preserving `<pre>` content verbatim.
 */
export function formatHtmlForPreview(
  rawHtml: string,
  options: { readonly truncateDataUris?: boolean } = {},
): string {
  const source =
    options.truncateDataUris === false
      ? rawHtml
      : truncateBase64DataUris(rawHtml);
  const tokens = source.match(/<[^>]+>|[^<]+/g);
  if (tokens === null) {
    return "";
  }

  const lines: string[] = [];
  let currentLine = "";
  let depth = 0;
  let insidePre = false;

  const flushLine = (): void => {
    const trimmed = currentLine.trim();
    if (trimmed !== "") {
      lines.push(`${"  ".repeat(Math.max(0, depth))}${trimmed}`);
    }
    currentLine = "";
  };

  for (const token of tokens) {
    if (insidePre) {
      currentLine += token;
      if (/^<\/pre>/i.test(token)) {
        insidePre = false;
        lines.push(`${"  ".repeat(Math.max(0, depth))}${currentLine.trim()}`);
        currentLine = "";
      }
      continue;
    }

    if (token.startsWith("<")) {
      const closingMatch = /^<\/([a-zA-Z0-9-]+)/.exec(token);
      if (closingMatch !== null) {
        const tag = (closingMatch[1] ?? "").toLowerCase();
        if (CONTAINER_TAGS.has(tag)) {
          flushLine();
          depth = Math.max(0, depth - 1);
          lines.push(`${"  ".repeat(depth)}${token}`);
        } else if (BLOCK_TAGS.has(tag)) {
          currentLine += token;
          flushLine();
        } else {
          currentLine += token;
        }
        continue;
      }

      const openMatch = /^<([a-zA-Z0-9-]+)/.exec(token);
      const tag = (openMatch?.[1] ?? "").toLowerCase();
      if (tag === "pre") {
        flushLine();
        insidePre = true;
        currentLine = token;
        continue;
      }
      if (CONTAINER_TAGS.has(tag)) {
        flushLine();
        lines.push(`${"  ".repeat(depth)}${token}`);
        depth += 1;
        continue;
      }
      if (VOID_TAGS.has(tag) && BLOCK_TAGS.has(tag)) {
        flushLine();
        lines.push(`${"  ".repeat(depth)}${token}`);
        continue;
      }
      if (BLOCK_TAGS.has(tag)) {
        flushLine();
        currentLine = token;
        continue;
      }
      currentLine += token;
      continue;
    }

    if (token.trim() !== "") {
      currentLine += token;
    } else if (currentLine !== "" && !currentLine.endsWith(" ")) {
      currentLine += " ";
    }
  }

  flushLine();
  return lines.join("\n");
}

export function HtmlPreview({
  html,
  revision,
}: {
  readonly html: string;
  readonly revision: number;
}): ReactElement {
  const [highlighter, setHighlighter] = useState<HighlighterCore | null>(() =>
    getCachedHtmlHighlighter(),
  );
  const [debounced, setDebounced] = useState<{
    readonly html: string;
    readonly revision: number;
  }>({ html, revision });

  useEffect(() => {
    let active = true;
    void getHtmlHighlighter().then((instance) => {
      if (active) {
        setHighlighter(instance);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced({ html, revision });
    }, 120);
    return () => {
      window.clearTimeout(timer);
    };
  }, [html, revision]);

  const formatted = useMemo(
    () => formatHtmlForPreview(debounced.html),
    [debounced.html],
  );

  const tokenLines = useMemo<readonly (readonly ThemedToken[])[] | null>(() => {
    if (highlighter === null) {
      return null;
    }
    return tokenizeHtmlWithShiki(highlighter, formatted);
  }, [highlighter, formatted]);

  if (tokenLines === null) {
    return (
      <pre className="shiki-preview">
        <code>{formatted}</code>
      </pre>
    );
  }

  return (
    <pre className="shiki-preview" data-shiki="true">
      <code>
        {tokenLines.map((line, lineIdx) => {
          const lineKey = `l-${String(line[0]?.offset ?? lineIdx)}-${String(line.length)}`;
          return (
            <span key={lineKey} className="shiki-line">
              {line.map((token) => (
                <span
                  key={`t-${String(token.offset)}`}
                  style={
                    token.color === undefined
                      ? undefined
                      : { color: token.color }
                  }
                >
                  {token.content}
                </span>
              ))}
              {lineIdx < tokenLines.length - 1 ? "\n" : ""}
            </span>
          );
        })}
      </code>
    </pre>
  );
}
