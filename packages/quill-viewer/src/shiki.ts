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
  return LANGUAGE_ALIASES[lower] ?? lower;
}

export function isPlainTextLanguage(language: string): boolean {
  return PLAIN_TEXT_LANGUAGES.has(normalizeCodeLanguage(language));
}

export function createShikiHighlighter(options?: {
  readonly defaultTheme?: string;
}): ViewerCodeHighlighter {
  const defaultTheme = options?.defaultTheme ?? DEFAULT_THEME;
  let corePromise: Promise<HighlighterCore | null> | null = null;
  const loadedLangs = new Set<string>();
  const loadedThemes = new Set<string>();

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
            (THEME_LOADERS[defaultTheme] ?? THEME_LOADERS[DEFAULT_THEME])?.() ??
              import("shiki/themes/github-dark.mjs"),
          ]);
          loadedThemes.add(defaultTheme);
          return createHighlighterCore({
            themes: [themeMod.default],
            langs: [],
            engine: createJavaScriptRegexEngine(),
          });
        } catch {
          return null;
        }
      })();
    }

    const core = await corePromise;
    if (core === null) return null;

    if (!loadedThemes.has(theme)) {
      const loader = THEME_LOADERS[theme];
      if (loader) {
        try {
          const mod = await loader();
          await core.loadTheme(mod.default);
          loadedThemes.add(theme);
        } catch {
          // Keep default theme
        }
      }
    }
    return core;
  };

  return {
    async highlight(
      code: string,
      language: string,
      theme = defaultTheme,
    ): Promise<readonly (readonly ViewerCodeToken[])[] | null> {
      const normalized = normalizeCodeLanguage(language);
      if (PLAIN_TEXT_LANGUAGES.has(normalized)) {
        return null;
      }
      const loader = LANGUAGE_LOADERS[normalized];
      if (!loader) {
        return null;
      }
      const core = await getCore(theme);
      if (!core) {
        return null;
      }
      if (!loadedLangs.has(normalized)) {
        try {
          const mod = await loader();
          await core.loadLanguage(mod.default);
          loadedLangs.add(normalized);
        } catch {
          return null;
        }
      }
      const resolvedTheme = loadedThemes.has(theme) ? theme : defaultTheme;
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
  };
}

let sharedHighlighter: ViewerCodeHighlighter | null = null;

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
  const hl =
    options?.highlighter ?? (sharedHighlighter ??= createShikiHighlighter());
  return hl.highlight(code, language, options?.theme);
}
