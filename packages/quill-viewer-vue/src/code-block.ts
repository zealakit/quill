import {
  computed,
  defineComponent,
  h,
  onMounted,
  onUnmounted,
  ref,
  watchEffect,
  type PropType,
} from "vue";
import {
  highlightCodeTokens,
  isPlainTextLanguage,
  type ViewerCodeHighlighter,
  type ViewerCodeToken,
} from "@zealakit/quill-viewer";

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

export const ViewerCodeBlock = defineComponent({
  name: "ViewerCodeBlock",
  props: {
    language: { type: String, required: true },
    code: { type: String, required: true },
    title: { type: String, required: false, default: undefined },
    highlightLines: {
      type: Array as PropType<readonly number[]>,
      required: false,
      default: undefined,
    },
    enableShiki: { type: Boolean, required: false, default: false },
    shikiTheme: { type: String, required: false, default: "github-dark" },
    highlighter: {
      type: Object as PropType<ViewerCodeHighlighter>,
      required: false,
      default: undefined,
    },
    showCopyButton: { type: Boolean, required: false, default: false },
  },
  setup(props) {
    const tokenState = ref<{
      readonly key: string;
      readonly tokens: readonly (readonly ViewerCodeToken[])[];
    } | null>(null);
    const copied = ref(false);

    const activeKey = computed(
      () => `${props.shikiTheme}:${props.language}:${props.code}`,
    );

    const tokens = computed(() =>
      props.enableShiki &&
      !isPlainTextLanguage(props.language) &&
      tokenState.value?.key === activeKey.value
        ? tokenState.value.tokens
        : null,
    );

    let isMounted = false;
    let stopHighlightWatch: (() => void) | undefined;
    let copyTimer: ReturnType<typeof setTimeout> | undefined;

    onMounted(() => {
      isMounted = true;
      stopHighlightWatch = watchEffect((onCleanup) => {
        let cancelled = false;
        onCleanup(() => {
          cancelled = true;
        });
        if (!props.enableShiki || isPlainTextLanguage(props.language)) {
          return;
        }
        const keySnapshot = activeKey.value;
        void highlightCodeTokens(props.code, props.language, {
          theme: props.shikiTheme,
          ...(props.highlighter !== undefined
            ? { highlighter: props.highlighter }
            : {}),
        })
          .then((res) => {
            if (!cancelled && isMounted && res !== null) {
              tokenState.value = { key: keySnapshot, tokens: res };
            }
          })
          .catch(() => undefined);
      });
    });

    onUnmounted(() => {
      isMounted = false;
      stopHighlightWatch?.();
      if (copyTimer !== undefined) globalThis.clearTimeout(copyTimer);
    });

    const handleCopy = (): void => {
      const nav = globalThis.navigator;
      if (nav?.clipboard?.writeText) {
        void nav.clipboard
          .writeText(props.code)
          .then(() => {
            if (!isMounted) return;
            copied.value = true;
            if (copyTimer !== undefined) globalThis.clearTimeout(copyTimer);
            copyTimer = globalThis.setTimeout(() => {
              if (!isMounted) return;
              copied.value = false;
            }, 1500);
          })
          .catch(() => undefined);
      }
    };

    return () => {
      const highlightSet =
        props.highlightLines !== undefined && props.highlightLines.length > 0
          ? new Set(props.highlightLines)
          : null;
      const lines = props.code.split("\n");
      const showHeader =
        props.language !== "" ||
        props.title !== undefined ||
        props.showCopyButton;

      const headerNode = showHeader
        ? h("div", { "data-quill-code-header": "true" }, [
            h("span", [
              props.title !== undefined
                ? h("strong", { "data-quill-code-title": "true" }, props.title)
                : null,
              props.language !== ""
                ? h(
                    "span",
                    { "data-quill-code-lang": "true" },
                    props.title !== undefined
                      ? ` · ${props.language}`
                      : props.language,
                  )
                : null,
            ]),
            props.showCopyButton
              ? h(
                  "button",
                  {
                    type: "button",
                    "data-quill-code-copy": "true",
                    "aria-label": copied.value ? "Copied" : "Copy code",
                    onClick: handleCopy,
                  },
                  copied.value ? "Copied" : "Copy",
                )
              : null,
          ])
        : null;

      const currentTokens = tokens.value;
      const codeChildren =
        currentTokens !== null
          ? currentTokens.map((lineTokens, lineIdx) => {
              const lineNum = lineIdx + 1;
              const isHl = highlightSet?.has(lineNum) ?? false;
              return h(
                "span",
                {
                  key: `shiki-line-${String(lineNum)}`,
                  "data-quill-code-line": String(lineNum),
                  "data-highlighted": isHl ? "true" : undefined,
                },
                [
                  ...lineTokens.map((tok, tokIdx) => {
                    const fs = tok.fontStyle;
                    const hasStyle =
                      tok.color !== undefined || (fs !== undefined && fs !== 0);
                    return h(
                      "span",
                      {
                        key: `tok-${String(lineNum)}-${String(tokIdx)}`,
                        style: hasStyle
                          ? {
                              ...(tok.color !== undefined
                                ? { color: tok.color }
                                : {}),
                              ...(fs !== undefined && (fs & 1) !== 0
                                ? { fontStyle: "italic" }
                                : {}),
                              ...(fs !== undefined && (fs & 2) !== 0
                                ? { fontWeight: "700" }
                                : {}),
                              ...(fs !== undefined && (fs & 4) !== 0
                                ? { textDecoration: "underline" }
                                : {}),
                            }
                          : undefined,
                      },
                      tok.content,
                    );
                  }),
                  lineIdx < currentTokens.length - 1 ? "\n" : null,
                ],
              );
            })
          : lines.map((lineText, lineIdx) => {
              const lineNum = lineIdx + 1;
              const isHl = highlightSet?.has(lineNum) ?? false;
              return h(
                "span",
                {
                  key: `plain-line-${String(lineNum)}`,
                  "data-quill-code-line": String(lineNum),
                  "data-highlighted": isHl ? "true" : undefined,
                },
                [lineText, lineIdx < lines.length - 1 ? "\n" : null],
              );
            });

      return h(
        "div",
        {
          "data-quill-code-block": "true",
          "data-language": props.language || "text",
          "data-highlighted-syntax": currentTokens !== null ? "shiki" : "plain",
        },
        [
          headerNode,
          h("pre", [
            h(
              "code",
              {
                class:
                  props.language !== ""
                    ? `language-${props.language}`
                    : undefined,
              },
              codeChildren,
            ),
          ]),
        ],
      );
    };
  },
});
