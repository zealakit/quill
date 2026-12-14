import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  createLocalVideoSource,
  mediaVideo,
  titleFromVideoFilename,
  validateVideoAttrs,
  videoToHTML,
} from "../dist/index.js";

test("[Plan06] validateVideoAttrs enforces NS9 and NS10", () => {
  const jsUrl = `${"java"}${"script:"}alert(1)`;
  assert.equal(validateVideoAttrs({ src: jsUrl }), null);
  assert.equal(
    validateVideoAttrs({ src: "https://cdn.dev/a.mp4", poster: jsUrl }),
    null,
  );
  assert.equal(
    validateVideoAttrs({ src: "https://cdn.dev/a.mp4", width: 640 })?.width,
    640,
  );
});

test("[Plan06] mediaVideo mounts cleanly and removes body resize handles on destroy", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
    content: "<p>Video</p>",
  });
  editor.commands.run("media.insertVideo", {
    src: "https://cdn.dev/clip.mp4",
    width: 480,
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    assert.ok(root.querySelector("video") !== null);
    assert.equal(document.body.querySelector('[data-quill-ui="true"]'), null);
    const host = root.querySelector<HTMLElement>('[data-quill-embed="video"]');
    (host?.firstElementChild ?? host)?.dispatchEvent(
      new FocusEvent("focusin", { bubbles: true }),
    );
    assert.ok(document.body.querySelector('[data-quill-ui="true"]') !== null);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
  assert.equal(document.body.querySelector('[data-quill-ui="true"]'), null);
});

test("[MEDIA-LAYOUT] video supports inline, wrap, and break layouts in DOM and HTML", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
  });
  editor.commands.run("media.insertVideo", {
    src: "https://example.com/clip.mp4",
  });
  const vid = editor.getState().doc.content.find((n) => n.type === "video");
  assert.ok(vid?.id !== undefined);

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    editor.dispatch({
      steps: [],
      selection: { kind: "node", nodeId: vid.id },
    });

    assert.equal(
      editor.commands.run("media.setVideoLayout", { layout: "inline" }),
      true,
    );
    const host = root.querySelector<HTMLElement>('[data-quill-embed="video"]');
    assert.ok(host !== null);
    assert.equal(host.dataset.layout, "inline");
    assert.equal(host.style.display, "inline-block");

    assert.equal(
      editor.commands.run("media.setVideoLayout", {
        layout: "wrap",
        align: "left",
      }),
      true,
    );
    assert.equal(host.dataset.layout, "wrap");
    assert.equal(host.dataset.align, "left");
    assert.equal(host.style.float, "left");

    assert.equal(
      editor.commands.run("media.setVideoLayout", { layout: "break" }),
      true,
    );
    assert.equal(host.dataset.layout, "break");
    assert.equal(host.style.display, "block");
    assert.equal(host.style.clear, "both");

    const html = videoToHTML({
      src: "https://example.com/clip.mp4",
      layout: "wrap",
      align: "right",
    });
    assert.match(html, /data-layout="wrap"/);
    assert.match(html, /data-align="right"/);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[VIDEO-DOM-LAYOUT] transitions inline <-> wrap <-> break clear stale styles, apply default wrap width, and round-trip HTML", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
  });
  editor.commands.run("media.insertVideo", {
    src: "https://example.com/clip.mp4",
  });
  const vid = editor.getState().doc.content.find((n) => n.type === "video");
  assert.ok(vid?.id !== undefined);

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    editor.dispatch({
      steps: [],
      selection: { kind: "node", nodeId: vid.id },
    });

    const host = root.querySelector<HTMLElement>('[data-quill-embed="video"]');
    const videoEl = root.querySelector("video");
    assert.ok(host !== null);
    assert.ok(videoEl !== null);

    // Default layout is break with no forced wrap width
    assert.equal(host.dataset.layout, "break");
    assert.equal(host.style.display, "block");
    assert.equal(host.style.clear, "both");
    assert.equal(videoEl.style.width, "");

    // Switch to wrap right -> applies sensible default width 320px
    assert.equal(
      editor.commands.run("media.setVideoLayout", {
        layout: "wrap",
        align: "right",
      }),
      true,
    );
    assert.equal(host.dataset.layout, "wrap");
    assert.equal(host.dataset.align, "right");
    assert.equal(host.style.display, "block");
    assert.equal(host.style.float, "right");
    assert.equal(host.style.clear, "none");
    assert.equal(videoEl.style.width, "320px");

    // Switch to inline -> clears align, float, and wrap default width
    assert.equal(
      editor.commands.run("media.setVideoLayout", { layout: "inline" }),
      true,
    );
    assert.equal(host.dataset.layout, "inline");
    assert.equal(host.dataset.align, undefined);
    assert.equal(host.style.display, "inline-block");
    assert.equal(host.style.float, "none");
    assert.equal(host.style.clear, "none");
    assert.equal(host.style.verticalAlign, "middle");
    assert.equal(videoEl.style.width, "");

    // Switch to wrap left and round-trip HTML into a fresh editor
    assert.equal(
      editor.commands.run("media.setVideoLayout", {
        layout: "wrap",
        align: "left",
      }),
      true,
    );
    const html = editor.getHTML();
    assert.match(html, /data-layout="wrap"/);
    assert.match(html, /data-align="left"/);

    const restored = createEditor({
      plugins: [paragraph(), mediaVideo()],
      content: html,
    });
    const restoredRoot = document.createElement("div");
    document.body.append(restoredRoot);
    const restoredView = restored.mount(restoredRoot);
    try {
      const restoredHost = restoredRoot.querySelector<HTMLElement>(
        '[data-quill-embed="video"]',
      );
      const restoredVideo = restoredRoot.querySelector("video");
      assert.ok(restoredHost !== null);
      assert.ok(restoredVideo !== null);
      assert.equal(restoredHost.dataset.layout, "wrap");
      assert.equal(restoredHost.dataset.align, "left");
      assert.equal(restoredHost.style.float, "left");
      assert.equal(restoredVideo.style.width, "320px");
    } finally {
      restoredView.destroy();
      restoredRoot.remove();
      restored.destroy();
    }
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[LOCAL-VIDEO] createLocalVideoSource validates files, derives clean title, inserts blob URL, and supports layout transitions", () => {
  assert.equal(titleFromVideoFilename("holiday-clip.mp4"), "holiday-clip");
  assert.equal(titleFromVideoFilename("demo.v2.webm"), "demo.v2");

  const emptyFile = new File([], "empty.mp4", { type: "video/mp4" });
  assert.equal(createLocalVideoSource(emptyFile), null);

  const wrongType = new File(["abc"], "notes.txt", { type: "text/plain" });
  assert.equal(createLocalVideoSource(wrongType), null);

  const validFile = new File(["video-bytes"], "my-demo-clip.mp4", {
    type: "video/mp4",
  });
  const local = createLocalVideoSource(validFile);
  assert.ok(local !== null);
  assert.equal(local.title, "my-demo-clip");
  assert.match(local.src, /^blob:/);

  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
  });
  const inserted = editor.commands.run("media.insertVideo", {
    src: local.src,
    title: local.title,
  });
  assert.equal(inserted, true);

  const vid = editor.getState().doc.content.find((n) => n.type === "video");
  assert.ok(vid?.id !== undefined);

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const videoEl = root.querySelector("video");
    assert.ok(videoEl !== null);
    assert.equal(videoEl.getAttribute("src"), local.src);
    assert.equal(videoEl.getAttribute("title"), "my-demo-clip");

    editor.dispatch({
      steps: [],
      selection: { kind: "node", nodeId: vid.id },
    });
    assert.equal(
      editor.commands.run("media.setVideoLayout", { layout: "inline" }),
      true,
    );
    const host = root.querySelector<HTMLElement>('[data-quill-embed="video"]');
    assert.equal(host?.dataset.layout, "inline");
  } finally {
    local.revoke();
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[VIDEO-CARET-AND-RESIZE] inserts at mid-document caret/selection and enforces snug frame and min dimensions", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
    content: "<p>First</p><p>Second</p><p>Third</p>",
  });
  const first = editor.getState().doc.content[0];
  const second = editor.getState().doc.content[1];
  assert.ok(first?.id !== undefined);
  assert.ok(second?.id !== undefined);

  // Place range selection inside the first block ("ir")
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: first.id, offset: 1 },
      focus: { blockId: first.id, offset: 3 },
    },
  });

  assert.equal(
    editor.commands.run("media.insertVideo", {
      src: "https://example.com/mid.mp4",
      width: 100,
      height: 50,
    }),
    true,
  );

  const blocks = editor.getState().doc.content;
  assert.equal(blocks[0]?.content[0]?.text, "Fst");
  assert.equal(blocks[1]?.type, "video");
  assert.equal(blocks[1]?.attrs["width"], 240);
  assert.equal(blocks[1]?.attrs["height"], 135);
  assert.equal(blocks[2]?.id, second.id);
  assert.deepEqual(editor.getState().selection, {
    kind: "text",
    anchor: { blockId: second.id, offset: 0 },
    focus: { blockId: second.id, offset: 0 },
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const host = root.querySelector<HTMLElement>('[data-quill-embed="video"]');
    const videoEl = root.querySelector("video");
    assert.ok(host !== null);
    assert.ok(videoEl !== null);
    assert.equal(host.style.width, "fit-content");
    assert.equal(videoEl.style.minWidth, "240px");
    assert.equal(videoEl.style.minHeight, "135px");
    assert.equal(videoEl.style.width, "240px");
    assert.equal(videoEl.style.height, "135px");
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("uploadVideoToStore routes to connected store, falls back when disconnected, and surfaces errors", async () => {
  const { createResourceStoreManager } = await import("@zealakit/quill");
  const { uploadVideoToStore } = await import("../dist/index.js");
  const manager = createResourceStoreManager();
  const file = new File(["video"], "demo.mp4", { type: "video/mp4" });

  // Disconnected -> local fallback
  const localResult = await uploadVideoToStore(file, {
    resourceStore: manager,
    createFallbackUrl: () => "blob:https://example.com/local-video",
  });
  assert.equal(localResult.source, "local");
  assert.equal(localResult.src, "blob:https://example.com/local-video");

  // Connected -> store upload
  await manager.connect({
    id: "vps-video",
    type: "vps",
    label: "VPS",
    config: {
      id: "vps-video",
      type: "vps",
      label: "VPS",
      endpoint: "https://vps.example.com",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async (f) => ({
      url: `https://vps.example.com/media/${f.name}`,
      width: 640,
      height: 360,
    }),
  });
  const remoteResult = await uploadVideoToStore(file, {
    resourceStore: manager,
  });
  assert.equal(remoteResult.source, "store");
  assert.equal(remoteResult.src, "https://vps.example.com/media/demo.mp4");
  assert.equal(remoteResult.width, 640);
  assert.equal(remoteResult.height, 360);

  // Store failure -> surfaces error
  await manager.connect({
    id: "failing-store",
    type: "aws",
    label: "Failing S3",
    config: {
      id: "failing-store",
      type: "aws",
      label: "Failing S3",
      endpoint: "https://s3.example.com",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => {
      throw new Error("S3 upload rejected");
    },
  });
  await assert.rejects(
    () => uploadVideoToStore(file, { resourceStore: manager }),
    /S3 upload rejected/,
  );
});

test("[VIDEO-CONTEXT-MENU-CANRUN] media.setVideoLayout.canRun resolves args.nodeId when selection is text", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaVideo()],
    content: "<p>Intro</p>",
  });
  assert.equal(
    editor.commands.run("media.insertVideo", {
      src: "https://example.com/clip.mp4",
    }),
    true,
  );
  const vid = editor.getState().doc.content.find((n) => n.type === "video");
  const para = editor
    .getState()
    .doc.content.find((n) => n.type === "paragraph");
  assert.ok(vid?.id !== undefined && para?.id !== undefined);

  // Selection is text inside paragraph (not node selection on video).
  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: para.id, offset: 0 },
      focus: { blockId: para.id, offset: 0 },
    },
  });

  assert.equal(editor.commands.can("media.setVideoLayout"), false);
  assert.equal(
    editor.commands.can("media.setVideoLayout", {
      nodeId: para.id,
      layout: "wrap",
    }),
    false,
  );
  assert.equal(
    editor.commands.can("media.setVideoLayout", {
      nodeId: vid.id,
      layout: "wrap",
      align: "right",
    }),
    true,
  );
  assert.equal(
    editor.commands.run("media.setVideoLayout", {
      nodeId: vid.id,
      layout: "wrap",
      align: "right",
    }),
    true,
  );
  const updated = editor.getState().doc.content.find((n) => n.id === vid.id);
  assert.equal(updated?.attrs["layout"], "wrap");
  assert.equal(updated?.attrs["align"], "right");
  editor.destroy();
});
