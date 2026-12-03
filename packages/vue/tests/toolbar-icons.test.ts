import assert from "node:assert/strict";
import test from "node:test";
import { createApp, defineComponent, h, nextTick } from "vue";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  Quill,
  QuillContent,
  QuillPluginToolbar,
  QuillToolbar,
  QuillToolbarIcon,
  createQuillEditor,
} from "../dist/index.js";

test("Vue QuillToolbarIcon and QuillPluginToolbar render default SVG icons and honor overrides", async () => {
  const editor = createQuillEditor({
    plugins: [paragraph(), basicStyles()],
    content: "<p>Icons</p>",
  });

  const host = document.createElement("div");
  document.body.append(host);

  const App = defineComponent({
    render: () =>
      h("div", [
        h(QuillToolbarIcon, { icon: "bold", size: 18 }),
        h(QuillToolbarIcon, {
          icon: "bold",
          icons: { bold: "B-MAP" },
        }),
        h(QuillToolbarIcon, {
          icon: "unknown-key",
          fallback: "FB",
        }),
        h(Quill, { instance: editor }, () => [
          h(QuillToolbar, { "aria-label": "Main" }, () => [
            h(QuillPluginToolbar, {
              icons: (icon: string) =>
                icon === "italic" ? "CUSTOM-ITALIC" : undefined,
            }),
          ]),
          h(QuillContent),
        ]),
      ]),
  });

  const app = createApp(App);
  app.mount(host);
  await nextTick();

  const boldSvg = host.querySelector<SVGElement>(
    'svg[data-quill-toolbar-icon="bold"]',
  );
  assert.ok(boldSvg);
  assert.equal(boldSvg.getAttribute("width"), "18");
  assert.ok(boldSvg.querySelectorAll("path").length > 0);
  assert.ok(host.textContent?.includes("B-MAP"));
  assert.ok(host.textContent?.includes("FB"));

  const italicBtn = host.querySelector<HTMLButtonElement>(
    '[data-command="italic.toggle"]',
  );
  assert.ok(italicBtn);
  assert.equal(italicBtn.textContent?.trim(), "CUSTOM-ITALIC");

  const underlineBtn = host.querySelector<HTMLButtonElement>(
    '[data-command="underline.toggle"]',
  );
  assert.ok(
    underlineBtn?.querySelector('svg[data-quill-toolbar-icon="underline"]'),
  );

  app.unmount();
  host.remove();
  editor.destroy();
});
