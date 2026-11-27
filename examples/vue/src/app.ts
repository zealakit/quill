import { defineComponent, h, onBeforeUnmount, ref } from "vue";
import {
  Quill,
  QuillBubble,
  QuillContent,
  QuillDialog,
  QuillPopover,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
  createQuillEditor,
} from "@zealakit/quill-vue";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { paragraph } from "@zealakit/quill-plugin-paragraph";

export const App = defineComponent({
  name: "QuillVueApp",
  setup() {
    const editor = createQuillEditor({
      plugins: [paragraph(), basicStyles(), heading(), history()],
      content:
        "<h2>Quill for Vue 3</h2><p>Select text for the floating bubble toolbar.</p>",
    });
    const dialogOpen = ref(false);

    onBeforeUnmount(() => editor.destroy());

    return () =>
      h("main", { class: "quill-shell" }, [
        h(Quill, { instance: editor }, () => [
          h(QuillToolbar, { "aria-label": "Formatting" }, () => [
            h(QuillToolbarGroup, null, () => [
              h(
                QuillToolbarButton,
                { command: "bold.toggle", label: "Bold" },
                () => "B",
              ),
              h(
                QuillToolbarButton,
                { command: "italic.toggle", label: "Italic" },
                () => "I",
              ),
            ]),
            h(QuillToolbarSeparator),
            h(
              QuillToolbarButton,
              {
                command: "heading.set",
                args: { level: 2 },
                label: "Heading 2",
              },
              () => "H2",
            ),
            h(
              QuillPopover,
              { label: "More actions" },
              {
                trigger: () =>
                  h(
                    "button",
                    { type: "button", class: "quill-toolbar-button" },
                    "Info",
                  ),
                default: () =>
                  h("p", null, "Popover backed by @zealakit/ui-engine"),
              },
            ),
            h(
              "button",
              {
                type: "button",
                class: "quill-toolbar-button",
                onClick: () => {
                  dialogOpen.value = true;
                },
              },
              "Dialog",
            ),
          ]),
          h(QuillContent, { placeholder: "Write something…" }),
          h(QuillBubble, null, () => [
            h(
              QuillToolbarButton,
              { command: "bold.toggle", label: "Bold" },
              () => "B",
            ),
            h(
              QuillToolbarButton,
              { command: "italic.toggle", label: "Italic" },
              () => "I",
            ),
          ]),
          h(
            QuillDialog,
            {
              open: dialogOpen.value,
              "aria-label": "About editor",
              onOpenChange: (next: boolean) => {
                dialogOpen.value = next;
              },
            },
            () => [
              h("p", null, "Modal dialog managed by @zealakit/ui-engine."),
              h(
                "button",
                {
                  type: "button",
                  onClick: () => {
                    dialogOpen.value = false;
                  },
                },
                "Close",
              ),
            ],
          ),
        ]),
      ]);
  },
});
