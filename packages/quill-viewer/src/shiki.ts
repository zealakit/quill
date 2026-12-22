import type {
  HighlighterCore,
  LanguageRegistration,
  ThemeRegistrationAny,
} from "shiki/core";
import type { ViewerCodeHighlighter, ViewerCodeToken } from "./types.js";

const DEFAULT_THEME = "github-dark";

const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript",
  js: "javascript",
  py: "python",
  rb: "ruby",
  rs: "rust",
  cs: "csharp",
  "c#": "csharp",
  "c++": "cpp",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  shell: "bash",
  shellscript: "bash",
  md: "markdown",
  yml: "yaml",
  jsx: "jsx",
};

const PLAIN_TEXT_LANGUAGES = new Set(["", "plaintext", "text", "txt", "plain"]);

const LANGUAGE_LOADERS: Readonly<
  Record<string, () => Promise<{ readonly default: LanguageRegistration[] }>>
> = {
  c: () => import("shiki/langs/c.mjs"),
  csharp: () => import("shiki/langs/csharp.mjs"),
  cpp: () => import("shiki/langs/cpp.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  php: () => import("shiki/langs/php.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  ruby: () => import("shiki/langs/ruby.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  bash: () => import("shiki/langs/shellscript.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
};

const THEME_LOADERS: Readonly<
  Record<string, () => Promise<{ readonly default: ThemeRegistrationAny }>>
> = {
  "github-dark": () => import("shiki/themes/github-dark.mjs"),
  "github-light": () => import("shiki/themes/github-light.mjs"),
};

export function normalizeCodeLanguage(language: string): string {
  const lower = language.trim().toLowerCase();
  return Object.hasOwn(LANGUAGE_ALIASES, lower)
    ? (LANGUAGE_ALIASES[lower] ?? lower)
    : lower;
}

export function isPlainTextLanguage(language: string): boolean {
  return PLAIN_TEXT_LANGUAGES.has(normalizeCodeLanguage(language));
}

export function createShikiHighlighter(options?: {
  readonly defaultTheme?: string;
}): ViewerCodeHighlighter {
  const requestedDefaultTheme = options?.defaultTheme ?? DEFAULT_THEME;
  const effectiveDefaultTheme = Object.hasOwn(
    THEME_LOADERS,
    requestedDefaultTheme,
  )
    ? requestedDefaultTheme
    : DEFAULT_THEME;
  let corePromise: Promise<HighlighterCore | null> | null = null;
  const loadedLangs = new Set<string>();
  const loadedThemes = new Set<string>();
  const pendingLangs = new Map<string, Promise<void>>();
  const pendingThemes = new Map<string, Promise<void>>();

  const getCore = async (theme: string): Promise<HighlighterCore | null> => {
    if (corePromise === null) {
      corePromise = (async () => {
        try {
          const [
            { createHighlighterCore },
            { createJavaScriptRegexEngine },
            themeMod,
          ] = await Promise.all([
            import("shiki/core"),
            import("shiki/engine/javascript"),
            (Object.hasOwn(THEME_LOADERS, effectiveDefaultTheme)
              ? THEME_LOADERS[effectiveDefaultTheme]?.()
              : undefined) ?? import("shiki/themes/github-dark.mjs"),
          ]);
          loadedThemes.add(effectiveDefaultTheme);
          return createHighlighterCore({
            themes: [themeMod.default],
            langs: [],
            engine: createJavaScriptRegexEngine(),
          });
        } catch {
          corePromise = null;
          return null;
        }
      })();
    }

    const core = await corePromise;
    if (core === null) return null;

    if (!loadedThemes.has(theme)) {
      const loader = Object.hasOwn(THEME_LOADERS, theme)
        ? THEME_LOADERS[theme]
        : undefined;
      if (loader) {
        let inflight = pendingThemes.get(theme);
        if (!inflight) {
          inflight = (async () => {
            try {
              const mod = await loader();
              await core.loadTheme(mod.default);
              loadedThemes.add(theme);
            } catch {
              // Keep default theme
            } finally {
              pendingThemes.delete(theme);
            }
          })();
          pendingThemes.set(theme, inflight);
        }
        await inflight;
      }
    }
    return core;
  };

  return {
    async highlight(
      code: string,
      language: string,
      theme = effectiveDefaultTheme,
    ): Promise<readonly (readonly ViewerCodeToken[])[] | null> {
      const normalized = normalizeCodeLanguage(language);
      if (PLAIN_TEXT_LANGUAGES.has(normalized)) {
        return null;
      }
      const loader = Object.hasOwn(LANGUAGE_LOADERS, normalized)
        ? LANGUAGE_LOADERS[normalized]
        : undefined;
      if (!loader) {
        return null;
      }
      const core = await getCore(theme);
      if (!core) {
        return null;
      }
      if (!loadedLangs.has(normalized)) {
        let inflight = pendingLangs.get(normalized);
        if (!inflight) {
          inflight = (async () => {
            try {
              const mod = await loader();
              await core.loadLanguage(mod.default);
              loadedLangs.add(normalized);
            } finally {
              pendingLangs.delete(normalized);
            }
          })();
          pendingLangs.set(normalized, inflight);
        }
        try {
          await inflight;
        } catch {
          return null;
        }
      }
      const resolvedTheme = loadedThemes.has(theme)
        ? theme
        : effectiveDefaultTheme;
      const result = core.codeToTokens(code, {
        lang: normalized,
        theme: resolvedTheme,
      });
      return result.tokens.map((line) =>
        line.map((tok) => ({
          content: tok.content,
          ...(tok.color !== undefined ? { color: tok.color } : {}),
          ...(tok.fontStyle !== undefined ? { fontStyle: tok.fontStyle } : {}),
        })),
      );
    },
    dispose(): void {
      const p = corePromise;
      corePromise = null;
      loadedLangs.clear();
      loadedThemes.clear();
      pendingLangs.clear();
      pendingThemes.clear();
      if (p !== null) {
        void p.then((core) => core?.dispose()).catch(() => undefined);
      }
    },
  };
}

let sharedHighlighter: ViewerCodeHighlighter | null = null;

const MAX_SHIKI_CODE_CHARS = 100_000;
const MAX_SHIKI_CODE_LINES = 5_000;

export async function highlightCodeTokens(
  code: string,
  language: string,
  options?: {
    readonly theme?: string;
    readonly highlighter?: ViewerCodeHighlighter;
  },
): Promise<readonly (readonly ViewerCodeToken[])[] | null> {
  if (isPlainTextLanguage(language)) {
    return null;
  }
  if (
    code.length > MAX_SHIKI_CODE_CHARS ||
    code.split("\n").length > MAX_SHIKI_CODE_LINES
  ) {
    return null;
  }
  const hl =
    options?.highlighter ?? (sharedHighlighter ??= createShikiHighlighter());
  return hl.highlight(code, language, options?.theme);
}

export function disposeSharedViewerHighlighter(): void {
  const current = sharedHighlighter;
  sharedHighlighter = null;
  current?.dispose?.();
}
