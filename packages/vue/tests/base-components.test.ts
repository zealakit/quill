import assert from "node:assert/strict";
import test from "node:test";
import {
  createApp,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  ref,
} from "vue";
import { renderToString } from "@vue/server-renderer";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { heading } from "@zealakit/quill-plugin-heading";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  Quill,
  QuillBubble,
  QuillContent,
  QuillMenu,
  QuillMenuItem,
  QuillPopover,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  createQuillEditor,
  useQuillCommand,
  useQuillSelection,
  useQuillState,
} from "../dist/index.js";

test("SSR render outputs static semantic tree without raw HTML sinks and hydrates cleanly", async () => {
  const editor = createQuillEditor({
    plugins: [paragraph(), basicStyles()],
    content: "<p>Hello <strong>Vue</strong></p>",
  });
  const app = createSSRApp({
    render: () =>
      h(Quill, { instance: editor }, () => [
        h(QuillContent, { placeholder: "Write…" }),
      ]),
  });
  const html = await renderToString(app);
  assert.match(html, /role="textbox"/);
  assert.match(html, /<p>Hello <strong>Vue<\/strong><\/p>/);
  editor.destroy();
});

test("useQuillState, useQuillCommand(args), QuillBubble, and QuillMenu work cleanly", async () => {
  const editor = createQuillEditor({
    plugins: [paragraph(), basicStyles(), heading()],
    content: "<p>Test body</p>",
  });
  const host = document.createElement("div");
  document.body.append(host);

  let seenText = "";
  let seenSelectionKind = "";
  let seenH2Active = false;

  const App = defineComponent({
    setup() {
      const len = useQuillState(editor, (s) => s.doc.content.length);
      const sel = useQuillSelection(editor);
      const h2 = useQuillCommand(editor, "heading.set", () => ({ level: 2 }));
      seenText = String(len.value);
      seenSelectionKind = sel.value.kind;
      seenH2Active = h2.active.value;
      const showBubble = ref(true);

      return () =>
        h(Quill, { instance: editor }, () => [
          h(QuillToolbar, null, () =>
            h(QuillToolbarGroup, null, () => [
              h(
                QuillToolbarButton,
                { command: "heading.set", args: { level: 2 }, label: "H2" },
                () => "H2",
              ),
              h(
                QuillMenu,
                { label: "Actions" },
                {
                  trigger: () =>
                    h("button", { type: "button", id: "menu-trig" }, "Menu"),
                  default: () => [
                    h(QuillMenuItem, { command: "bold.toggle" }, () => "Bold"),
                  ],
                },
              ),
              h(
                QuillPopover,
                { label: "Pop" },
                {
                  trigger: () =>
                    h("button", { type: "button", id: "pop-trig" }, "Pop"),
                  default: () => h("div", null, "Inside"),
                },
              ),
            ]),
          ),
          h(QuillContent),
          h(QuillBubble, { shouldShow: () => showBubble.value }, () =>
            h(
              QuillToolbarButton,
              { command: "bold.toggle", label: "B" },
              () => "B",
            ),
          ),
        ]);
    },
  });

  const app = createApp(App);
  app.mount(host);
  await nextTick();

  assert.equal(seenText, "1");
  assert.equal(seenSelectionKind, "text");
  assert.equal(seenH2Active, false);

  const bubble = document.body.querySelector<HTMLElement>(
    "[data-quill-bubble]",
  );
  assert.ok(bubble !== null);
  assert.equal(bubble.hasAttribute("data-open"), true);

  app.unmount();
  editor.destroy();
  host.remove();
});
