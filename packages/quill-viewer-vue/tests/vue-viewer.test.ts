import assert from "node:assert/strict";
import test from "node:test";
import { mount } from "@vue/test-utils";
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "@vue/server-renderer";
import { QuillViewer } from "../dist/index.js";

test("Vue QuillViewer renders Markdown, safe MDX components, and merge fields via SSR", async () => {
  const Callout = defineComponent({
    name: "Callout",
    props: { title: { type: String, default: "" } },
    setup(props, { slots }) {
      return () =>
        h(
          "aside",
          { "data-testid": "vue-callout", "data-title": props.title },
          [slots["default"]?.()],
        );
    },
  });

  const app = createSSRApp(QuillViewer, {
    content: '# Hi {{user}}\n\n<Callout title="Note">Body</Callout>\n\n<Bad />',
    format: "mdx",
    variables: { user: "Vue" },
    components: { Callout },
    onUnknownComponent: "strip",
  });

  const html = await renderToString(app);
  assert.ok(html.includes(">Hi "));
  assert.ok(html.includes('data-quill-merge-field="user"'));
  assert.ok(html.includes('data-testid="vue-callout"'));
  assert.ok(!html.includes("Bad"));
});

test("Vue QuillViewer mounts in happy-dom and highlights code with Shiki", async () => {
  const wrapper = mount(QuillViewer, {
    props: {
      content: "```ts\nconst x = 1;\n```",
      enableShiki: true,
      highlighter: {
        highlight: async () => [[{ content: "const", color: "#00ff00" }]],
      },
    },
  });

  await new Promise((r) => setTimeout(r, 20));
  const block = wrapper.find('[data-quill-code-block="true"]');
  assert.equal(block.attributes("data-highlighted-syntax"), "shiki");
  wrapper.unmount();
});

test("Vue QuillViewer wraps renderMissingVariable in data-quill-merge-field span", async () => {
  const app = createSSRApp(QuillViewer, {
    content: "Hello {{ missing.var }}",
    renderMissingVariable: ({ label }: { label: string }) =>
      h("em", null, `[Missing: ${label}]`),
  });
  const html = await renderToString(app);
  assert.match(
    html,
    /<span data-quill-merge-field="missing\.var" data-resolved="false"><em>\[Missing: missing\.var\]<\/em><\/span>/,
  );
});
