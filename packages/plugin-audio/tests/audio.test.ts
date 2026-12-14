import assert from "node:assert/strict";
import test from "node:test";
import { createEditor } from "@zealakit/quill";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import {
  audioToHTML,
  createLocalAudioSource,
  mediaAudio,
  titleFromAudioFilename,
  validateAudioAttrs,
} from "../dist/index.js";

test("[Plan06] validateAudioAttrs enforces NS9 and NS10", () => {
  const jsUrl = `${"java"}${"script:"}alert(1)`;
  assert.equal(validateAudioAttrs({ src: jsUrl }), null);
  assert.equal(
    validateAudioAttrs({
      src: "https://cdn.dev/a.mp3",
      peaks: Array.from({ length: 257 }, () => 0.5),
    }),
    null,
  );
  assert.equal(
    validateAudioAttrs({
      src: "https://cdn.dev/a.mp3",
      peaks: [0.1, 0.9],
    })?.peaks?.length,
    2,
  );
});

test("[Plan06] mediaAudio mounts cleanly and cleans up on destroy", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
    content: "<p>Audio</p>",
  });
  editor.commands.run("media.insertAudio", {
    src: "https://cdn.dev/audio.mp3",
    peaks: [0.2, 0.8, 0.4],
  });

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    assert.ok(root.querySelector("audio") !== null);
    assert.ok(root.querySelector("canvas[data-media-waveform]") !== null);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[MEDIA-LAYOUT] audio supports inline, wrap, and break layouts in DOM and HTML", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
  });
  editor.commands.run("media.insertAudio", {
    src: "https://example.com/track.mp3",
  });
  const aud = editor.getState().doc.content.find((n) => n.type === "audio");
  assert.ok(aud?.id !== undefined);

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    editor.dispatch({
      steps: [],
      selection: { kind: "node", nodeId: aud.id },
    });

    assert.equal(
      editor.commands.run("media.setAudioLayout", { layout: "inline" }),
      true,
    );
    const host = root.querySelector<HTMLElement>('[data-quill-embed="audio"]');
    assert.ok(host !== null);
    assert.equal(host.dataset.layout, "inline");
    assert.equal(host.style.display, "inline-block");

    assert.equal(
      editor.commands.run("media.setAudioLayout", {
        layout: "wrap",
        align: "right",
      }),
      true,
    );
    assert.equal(host.dataset.layout, "wrap");
    assert.equal(host.dataset.align, "right");
    assert.equal(host.style.float, "right");

    assert.equal(
      editor.commands.run("media.setAudioLayout", { layout: "break" }),
      true,
    );
    assert.equal(host.dataset.layout, "break");
    assert.equal(host.style.display, "block");
    assert.equal(host.style.clear, "both");

    const html = audioToHTML({
      src: "https://example.com/track.mp3",
      layout: "inline",
    });
    assert.match(html, /data-layout="inline"/);
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[AUDIO-DOM-LAYOUT] transitions inline <-> wrap <-> break clear stale styles, apply wrap width, and round-trip HTML", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
  });
  editor.commands.run("media.insertAudio", {
    src: "https://example.com/track.mp3",
  });
  const aud = editor.getState().doc.content.find((n) => n.type === "audio");
  assert.ok(aud?.id !== undefined);

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    editor.dispatch({
      steps: [],
      selection: { kind: "node", nodeId: aud.id },
    });

    const host = root.querySelector<HTMLElement>('[data-quill-embed="audio"]');
    const audioEl = root.querySelector("audio");
    const canvas = root.querySelector<HTMLCanvasElement>(
      "canvas[data-media-waveform]",
    );
    assert.ok(host !== null);
    assert.ok(audioEl !== null);
    assert.ok(canvas !== null);
    assert.equal(canvas.hidden, true);

    // Default layout is break with snug fit-content frame and min dimensions
    assert.equal(host.dataset.layout, "break");
    assert.equal(host.style.display, "block");
    assert.equal(host.style.clear, "both");
    assert.equal(host.style.width, "fit-content");
    assert.equal(audioEl.style.minWidth, "260px");
    assert.equal(audioEl.style.minHeight, "40px");
    assert.equal(audioEl.style.width, "");

    // Switch to wrap left -> applies sensible wrap width on audio and max-width on host
    assert.equal(
      editor.commands.run("media.setAudioLayout", {
        layout: "wrap",
        align: "left",
      }),
      true,
    );
    assert.equal(host.dataset.layout, "wrap");
    assert.equal(host.dataset.align, "left");
    assert.equal(host.style.display, "block");
    assert.equal(host.style.float, "left");
    assert.equal(host.style.clear, "none");
    assert.equal(host.style.width, "fit-content");
    assert.equal(host.style.maxWidth, "60%");
    assert.equal(audioEl.style.width, "320px");

    // Switch to inline -> clears align, float, and wrap width
    assert.equal(
      editor.commands.run("media.setAudioLayout", { layout: "inline" }),
      true,
    );
    assert.equal(host.dataset.layout, "inline");
    assert.equal(host.dataset.align, undefined);
    assert.equal(host.style.display, "inline-block");
    assert.equal(host.style.float, "none");
    assert.equal(host.style.clear, "none");
    assert.equal(host.style.verticalAlign, "middle");
    assert.equal(host.style.width, "fit-content");
    assert.equal(host.style.maxWidth, "100%");
    assert.equal(audioEl.style.width, "");

    // Switch to wrap right and round-trip HTML into a fresh editor
    assert.equal(
      editor.commands.run("media.setAudioLayout", {
        layout: "wrap",
        align: "right",
      }),
      true,
    );
    const html = editor.getHTML();
    assert.match(html, /data-layout="wrap"/);
    assert.match(html, /data-align="right"/);

    const restored = createEditor({
      plugins: [paragraph(), mediaAudio()],
      content: html,
    });
    const restoredRoot = document.createElement("div");
    document.body.append(restoredRoot);
    const restoredView = restored.mount(restoredRoot);
    try {
      const restoredHost = restoredRoot.querySelector<HTMLElement>(
        '[data-quill-embed="audio"]',
      );
      const restoredAudio = restoredRoot.querySelector("audio");
      assert.ok(restoredHost !== null);
      assert.ok(restoredAudio !== null);
      assert.equal(restoredHost.dataset.layout, "wrap");
      assert.equal(restoredHost.dataset.align, "right");
      assert.equal(restoredHost.style.float, "right");
      assert.equal(restoredHost.style.width, "fit-content");
      assert.equal(restoredAudio.style.width, "320px");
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

test("[LOCAL-AUDIO] createLocalAudioSource validates files, derives clean title, inserts blob URL, and supports layout transitions", () => {
  assert.equal(titleFromAudioFilename("podcast-ep1.mp3"), "podcast-ep1");
  assert.equal(titleFromAudioFilename("track.01.wav"), "track.01");

  const emptyFile = new File([], "empty.mp3", { type: "audio/mpeg" });
  assert.equal(createLocalAudioSource(emptyFile), null);

  const wrongType = new File(["abc"], "photo.png", { type: "image/png" });
  assert.equal(createLocalAudioSource(wrongType), null);

  const validFile = new File(["audio-bytes"], "voice-memo.mp3", {
    type: "audio/mpeg",
  });
  const local = createLocalAudioSource(validFile);
  assert.ok(local !== null);
  assert.equal(local.title, "voice-memo");
  assert.match(local.src, /^blob:/);

  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
  });
  const inserted = editor.commands.run("media.insertAudio", {
    src: local.src,
    title: local.title,
  });
  assert.equal(inserted, true);

  const aud = editor.getState().doc.content.find((n) => n.type === "audio");
  assert.ok(aud?.id !== undefined);

  const root = document.createElement("div");
  document.body.append(root);
  const view = editor.mount(root);
  try {
    const audioEl = root.querySelector("audio");
    assert.ok(audioEl !== null);
    assert.equal(audioEl.getAttribute("src"), local.src);
    assert.equal(audioEl.getAttribute("title"), "voice-memo");

    editor.dispatch({
      steps: [],
      selection: { kind: "node", nodeId: aud.id },
    });
    assert.equal(
      editor.commands.run("media.setAudioLayout", {
        layout: "wrap",
        align: "right",
      }),
      true,
    );
    const host = root.querySelector<HTMLElement>('[data-quill-embed="audio"]');
    assert.equal(host?.dataset.layout, "wrap");
    assert.equal(host?.dataset.align, "right");
  } finally {
    local.revoke();
    view.destroy();
    root.remove();
    editor.destroy();
  }
});

test("[AUDIO-CARET-AND-RESIZE] inserts at mid-document caret/selection, enforces min dimensions, and cleans up resize handle", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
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
    editor.commands.run("media.insertAudio", {
      src: "https://example.com/mid.mp3",
      width: 120,
      height: 16,
    }),
    true,
  );

  const blocks = editor.getState().doc.content;
  assert.equal(blocks[0]?.content[0]?.text, "Fst");
  assert.equal(blocks[1]?.type, "audio");
  assert.equal(blocks[1]?.attrs["width"], 260);
  assert.equal(blocks[1]?.attrs["height"], 40);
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
    const host = root.querySelector<HTMLElement>('[data-quill-embed="audio"]');
    const audioEl = root.querySelector("audio");
    assert.ok(host !== null);
    (host.firstElementChild ?? host).dispatchEvent(
      new FocusEvent("focusin", { bubbles: true }),
    );
    const handle = document.body.querySelector(
      '[data-quill-ui="true"][aria-label="Resize audio"]',
    );
    assert.ok(audioEl !== null);
    assert.ok(handle !== null);
    assert.equal(host.style.width, "fit-content");
    assert.equal(audioEl.style.minWidth, "260px");
    assert.equal(audioEl.style.minHeight, "40px");
    assert.equal(audioEl.style.width, "260px");
    assert.equal(audioEl.style.height, "40px");
  } finally {
    view.destroy();
    root.remove();
    editor.destroy();
  }
  assert.equal(
    document.body.querySelector(
      '[data-quill-ui="true"][aria-label="Resize audio"]',
    ),
    null,
  );
});

test("uploadAudioToStore routes to connected store, falls back when disconnected, and surfaces errors", async () => {
  const { createResourceStoreManager } = await import("@zealakit/quill");
  const { uploadAudioToStore } = await import("../dist/index.js");
  const manager = createResourceStoreManager();
  const file = new File(["audio"], "track.mp3", { type: "audio/mpeg" });

  // Disconnected -> local fallback
  const localResult = await uploadAudioToStore(file, {
    resourceStore: manager,
    createFallbackUrl: () => "blob:https://example.com/local-audio",
  });
  assert.equal(localResult.source, "local");
  assert.equal(localResult.src, "blob:https://example.com/local-audio");

  // Connected -> store upload
  await manager.connect({
    id: "azure-audio",
    type: "azure",
    label: "Azure",
    config: {
      id: "azure-audio",
      type: "azure",
      label: "Azure",
      endpoint: "https://blob.example.com",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async (f) => ({
      url: `https://blob.example.com/audio/${f.name}`,
    }),
  });
  const remoteResult = await uploadAudioToStore(file, {
    resourceStore: manager,
  });
  assert.equal(remoteResult.source, "store");
  assert.equal(remoteResult.src, "https://blob.example.com/audio/track.mp3");

  // Store failure -> surfaces error
  await manager.connect({
    id: "failing-audio",
    type: "vps",
    label: "Failing VPS",
    config: {
      id: "failing-audio",
      type: "vps",
      label: "Failing VPS",
      endpoint: "https://vps.example.com",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => {
      throw new Error("VPS audio upload failed");
    },
  });
  await assert.rejects(
    () => uploadAudioToStore(file, { resourceStore: manager }),
    /VPS audio upload failed/,
  );
});

test("[AUDIO-CONTEXT-MENU-CANRUN] media.setAudioLayout.canRun resolves args.nodeId when selection is text", () => {
  const editor = createEditor({
    plugins: [paragraph(), mediaAudio()],
    content: "<p>Intro</p>",
  });
  assert.equal(
    editor.commands.run("media.insertAudio", {
      src: "https://example.com/song.mp3",
    }),
    true,
  );
  const aud = editor.getState().doc.content.find((n) => n.type === "audio");
  const para = editor
    .getState()
    .doc.content.find((n) => n.type === "paragraph");
  assert.ok(aud?.id !== undefined && para?.id !== undefined);

  editor.dispatch({
    steps: [],
    selection: {
      kind: "text",
      anchor: { blockId: para.id, offset: 0 },
      focus: { blockId: para.id, offset: 0 },
    },
  });

  assert.equal(editor.commands.can("media.setAudioLayout"), false);
  assert.equal(
    editor.commands.can("media.setAudioLayout", {
      nodeId: para.id,
      layout: "wrap",
    }),
    false,
  );
  assert.equal(
    editor.commands.can("media.setAudioLayout", {
      nodeId: aud.id,
      layout: "wrap",
      align: "left",
    }),
    true,
  );
  assert.equal(
    editor.commands.run("media.setAudioLayout", {
      nodeId: aud.id,
      layout: "wrap",
      align: "left",
    }),
    true,
  );
  const updated = editor.getState().doc.content.find((n) => n.id === aud.id);
  assert.equal(updated?.attrs["layout"], "wrap");
  assert.equal(updated?.attrs["align"], "left");
  editor.destroy();
});
