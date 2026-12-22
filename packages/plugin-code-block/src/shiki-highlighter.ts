import type {
  HighlighterCore,
  LanguageRegistration,
  ThemedToken,
} from "shiki/core";

const SHIKI_THEME = "github-dark";
const MAX_CODE_CHARS = 100_000;
const MAX_CODE_LINES = 5_000;
let highlighterGeneration = 0;

const THEME_LOADERS: Readonly<
  Record<string, () => Promise<{ readonly default?: unknown }>>
> = {
  "github-dark": () => import("shiki/themes/github-dark.mjs"),
  "github-light": () => import("shiki/themes/github-light.mjs"),
  "one-dark-pro": () => import("shiki/themes/one-dark-pro.mjs"),
  nord: () => import("shiki/themes/nord.mjs"),
  "vitesse-dark": () => import("shiki/themes/vitesse-dark.mjs"),
  "vitesse-light": () => import("shiki/themes/vitesse-light.mjs"),
};

export type CodeBlockLanguageOption = {
  readonly value: string;
  readonly label: string;
};

export const CODE_BLOCK_LANGUAGES: readonly CodeBlockLanguageOption[] = [
  { value: "", label: "Plain text" },
  { value: "c", label: "C" },
  { value: "csharp", label: "C#" },
  { value: "cpp", label: "C++" },
  { value: "css", label: "CSS" },
  { value: "diff", label: "Diff" },
  { value: "go", label: "Go" },
  { value: "html", label: "HTML" },
  { value: "java", label: "Java" },
  { value: "javascript", label: "JavaScript" },
  { value: "json", label: "JSON" },
  { value: "markdown", label: "Markdown" },
  { value: "php", label: "PHP" },
  { value: "python", label: "Python" },
  { value: "ruby", label: "Ruby" },
  { value: "rust", label: "Rust" },
  { value: "bash", label: "Bash" },
  { value: "sql", label: "SQL" },
  { value: "typescript", label: "TypeScript" },
  { value: "tsx", label: "TSX" },
  { value: "yaml", label: "YAML" },
];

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

let highlighterPromise: Promise<HighlighterCore | null> | null = null;
let cachedHighlighter: HighlighterCore | null = null;
const loadedLanguages = new Set<string>();
const pendingLanguages = new Map<string, Promise<boolean>>();

export function normalizeCodeLanguage(language: string): string {
  const lower = language.trim().toLowerCase();
  if (PLAIN_TEXT_LANGUAGES.has(lower)) {
    return "";
  }
  return Object.hasOwn(LANGUAGE_ALIASES, lower)
    ? (LANGUAGE_ALIASES[lower] ?? lower)
    : lower;
}

export function isPlainTextLanguage(language: string): boolean {
  return normalizeCodeLanguage(language) === "";
}

/**
 * Normalizes a Markdown fenced code language identifier (e.g. `ts` -> `typescript`,
 * `sh`/`shell` -> `bash`), falling back to `""` (`Plain text`) if empty or unknown.
 */
export function normalizeFenceLanguage(language: string): string {
  const normalized = normalizeCodeLanguage(language);
  if (normalized === "") {
    return "";
  }
  return Object.hasOwn(LANGUAGE_LOADERS, normalized) ? normalized : "";
}

export function formatCodeBlockLanguageLabel(language: string): string {
  const normalized = normalizeCodeLanguage(language);
  if (normalized === "") {
    return "Plain text";
  }
  const found = CODE_BLOCK_LANGUAGES.find((opt) => opt.value === normalized);
  if (found !== undefined) {
    return found.label;
  }
  return language.trim() || "Plain text";
}

const loadedThemes = new Set<string>([SHIKI_THEME]);
const pendingThemes = new Map<string, Promise<boolean>>();

async function getCodeBlockHighlighter(): Promise<HighlighterCore | null> {
  if (cachedHighlighter !== null) {
    return cachedHighlighter;
  }
  if (highlighterPromise === null) {
    const task = Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
      import("shiki/themes/github-dark.mjs"),
    ])
      .then(
        async ([
          { createHighlighterCore },
          { createJavaScriptRegexEngine },
          githubDark,
        ]) => {
          const instance = await createHighlighterCore({
            themes: [githubDark.default],
            langs: [],
            engine: createJavaScriptRegexEngine(),
          });
          if (highlighterPromise === task) {
            cachedHighlighter = instance;
          }
          return instance;
        },
      )
      .catch(() => {
        if (highlighterPromise === task) {
          highlighterPromise = null;
        }
        return null;
      });
    highlighterPromise = task;
  }
  return highlighterPromise;
}

async function ensureThemeLoaded(
  highlighter: HighlighterCore,
  theme: string,
): Promise<string> {
  if (loadedThemes.has(theme)) {
    return theme;
  }
  const pending = pendingThemes.get(theme);
  if (pending !== undefined) {
    return (await pending) ? theme : SHIKI_THEME;
  }
  const loader = Object.hasOwn(THEME_LOADERS, theme)
    ? THEME_LOADERS[theme]
    : undefined;
  if (loader === undefined) {
    return SHIKI_THEME;
  }
  const gen = highlighterGeneration;
  const task = loader()
    .then(async (mod) => {
      if (gen !== highlighterGeneration) {
        return false;
      }
      if (mod?.default !== undefined) {
        await highlighter.loadTheme(
          mod.default as Parameters<HighlighterCore["loadTheme"]>[0],
        );
        if (gen === highlighterGeneration) {
          loadedThemes.add(theme);
        }
        return gen === highlighterGeneration;
      }
      return false;
    })
    .catch(() => false)
    .finally(() => {
      if (gen === highlighterGeneration) {
        pendingThemes.delete(theme);
      }
    });
  pendingThemes.set(theme, task);
  return (await task) ? theme : SHIKI_THEME;
}

async function ensureLanguageLoaded(
  highlighter: HighlighterCore,
  lang: string,
): Promise<boolean> {
  if (loadedLanguages.has(lang)) {
    return true;
  }
  const pending = pendingLanguages.get(lang);
  if (pending !== undefined) {
    return pending;
  }
  const loader = Object.hasOwn(LANGUAGE_LOADERS, lang)
    ? LANGUAGE_LOADERS[lang]
    : undefined;
  if (loader === undefined) {
    return false;
  }
  const gen = highlighterGeneration;
  const task = loader()
    .then(async (mod) => {
      if (gen !== highlighterGeneration) {
        return false;
      }
      await highlighter.loadLanguage(mod.default);
      if (gen === highlighterGeneration) {
        loadedLanguages.add(lang);
      }
      return gen === highlighterGeneration;
    })
    .catch(() => false)
    .finally(() => {
      if (gen === highlighterGeneration) {
        pendingLanguages.delete(lang);
      }
    });
  pendingLanguages.set(lang, task);
  return task;
}

/**
 * Lazily highlights `code` with Shiki for `language`, returning token lines or
 * `null` for plain text, unsupported languages, or when Shiki is unavailable.
 */
export async function highlightCodeBlock(
  code: string,
  language: string,
  theme: string = SHIKI_THEME,
): Promise<readonly (readonly ThemedToken[])[] | null> {
  const normalized = normalizeCodeLanguage(language);
  if (
    normalized === "" ||
    code === "" ||
    code.length > MAX_CODE_CHARS ||
    code.split("\n").length > MAX_CODE_LINES
  ) {
    return null;
  }
  const highlighter = await getCodeBlockHighlighter();
  if (highlighter === null) {
    return null;
  }
  const ok = await ensureLanguageLoaded(highlighter, normalized);
  if (!ok) {
    return null;
  }
  const resolvedTheme = await ensureThemeLoaded(highlighter, theme);
  try {
    return highlighter.codeToTokens(code, {
      lang: normalized,
      theme: resolvedTheme,
    }).tokens;
  } catch {
    if (resolvedTheme !== SHIKI_THEME) {
      try {
        return highlighter.codeToTokens(code, {
          lang: normalized,
          theme: SHIKI_THEME,
        }).tokens;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Disposes the shared Shiki highlighter instance and clears cached language state.
 */
export function disposeCodeBlockHighlighter(): void {
  highlighterGeneration += 1;
  const instance = cachedHighlighter as
    | (HighlighterCore & { readonly dispose?: () => void })
    | null;
  const pending = highlighterPromise;
  cachedHighlighter = null;
  highlighterPromise = null;
  loadedLanguages.clear();
  pendingLanguages.clear();
  loadedThemes.clear();
  loadedThemes.add(SHIKI_THEME);
  pendingThemes.clear();
  if (instance !== null) {
    instance.dispose?.();
  } else if (pending !== null) {
    void pending
      .then((resolved) => {
        if (resolved !== null) {
          if (cachedHighlighter === resolved) {
            cachedHighlighter = null;
          }
          (
            resolved as HighlighterCore & { readonly dispose?: () => void }
          ).dispose?.();
        }
      })
      .catch(() => undefined);
  }
}
