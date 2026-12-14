import assert from "node:assert/strict";
import test from "node:test";
import { createEditor, createTransaction, definePlugin } from "@zealakit/quill";
import type { Editor, QuillNode, Transaction } from "@zealakit/quill";
import image from "../dist/image.js";
import imageUpload, {
  DEFAULT_MAX_BYTES,
  DEFAULT_IMAGE_UPLOAD_ACCEPT,
} from "../dist/upload.js";
import type {
  ImageUploadConfig,
  ImageUploadError,
  UploadAdapter,
  UploadResult,
} from "../dist/upload.js";

const paragraph = definePlugin(() => ({
  name: "paragraph",
  schema: {
    nodes: { paragraph: { group: "block", content: "inline*", marks: "_" } },
  },
  upcast: [{ tag: "p", node: "paragraph" }],
  downcast: {
    paragraph: (_node, children) => ({
      kind: "element",
      tag: "p",
      attrs: {},
      children,
    }),
  },
  sanitize: { tags: ["p"], attrs: { p: [] } },
}));

let observed: Transaction[] = [];

const observer = definePlugin(() => ({
  name: "transaction-observer",
  setup(context) {
    context.onTransaction({
      filter: (transaction) => {
        observed.push(transaction);
        return true;
      },
    });
  },
}));

function makeEditor(config: ImageUploadConfig, content = "<p></p>"): Editor {
  observed = [];
  return createEditor({
    plugins: [
      paragraph(),
      image({ allowDataImage: config.allowBase64Fallback === true }),
      imageUpload(config),
      observer(),
    ],
    content,
  });
}

function imageNodes(editor: Editor): readonly QuillNode[] {
  return editor.getJSON().doc.content.filter((node) => node.type === "image");
}

function firstImage(editor: Editor): QuillNode {
  const found = imageNodes(editor)[0];
  assert.ok(found !== undefined, "expected an image node");
  return found;
}

function pngFile(bytes = 8, name = "photo.png", type = "image/png"): File {
  return new File([new Uint8Array(bytes).fill(7)], name, { type });
}

type Deferred<T> = {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Polls until `check` returns a value; keeps async assertions deterministic. */
async function eventually<T>(
  check: () => T | null,
  timeoutMs = 2000,
): Promise<T> {
  const started = Date.now();
  for (;;) {
    const value = check();
    if (value !== null) {
      return value;
    }
    if (Date.now() - started > timeoutMs) {
      throw new Error("timed out waiting for the upload state");
    }
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}

test("upload placeholder resolves in place and leaves one history-meaningful change", async () => {
  const gate = deferred<UploadResult>();
  const captured: { signal: AbortSignal | null; progress: number[] } = {
    signal: null,
    progress: [],
  };
  const adapter: UploadAdapter = {
    upload(_file, context) {
      captured.signal = context.signal;
      return gate.promise;
    },
  };
  const editor = makeEditor({ adapter });
  const before = editor.getState().version;

  assert.equal(editor.commands.run("image.upload", { file: pngFile() }), true);
  const insertedState = editor.getState();
  assert.equal(insertedState.version, before + 1);
  const placeholder = firstImage(editor);
  assert.equal(placeholder.attrs["src"], "");
  assert.equal(placeholder.attrs["uploadId"], placeholder.id);
  assert.doesNotMatch(editor.getHTML(), /<img/);
  assert.ok(captured.signal !== null);
  assert.equal(captured.signal.aborted, false);

  gate.resolve({
    src: "https://cdn.example.com/photo.png",
    alt: "Uploaded",
    width: 800,
    height: 600,
  });
  await eventually(() =>
    firstImage(editor).attrs["src"] === "" ? null : true,
  );

  const resolved = firstImage(editor);
  assert.equal(resolved.id, placeholder.id);
  assert.equal(resolved.attrs["src"], "https://cdn.example.com/photo.png");
  assert.equal(resolved.attrs["alt"], "Uploaded");
  assert.equal(resolved.attrs["width"], 800);
  assert.equal(resolved.attrs["height"], 600);
  assert.equal(resolved.attrs["uploadId"], null);
  assert.equal(editor.getState().version, insertedState.version + 1);
  assert.match(
    editor.getHTML(),
    /<img src="https:\/\/cdn\.example\.com\/photo\.png" alt="Uploaded" width="800" height="600">/,
  );

  const meaningful = observed.filter(
    (transaction) =>
      transaction.steps.length > 0 && transaction.meta?.addToHistory !== false,
  );
  assert.equal(meaningful.length, 1, "exactly one history-meaningful change");
  assert.equal(meaningful[0]?.meta?.origin, "command");

  const resolveTransaction = observed.find(
    (transaction) =>
      transaction.steps.length > 0 && transaction.meta?.addToHistory === false,
  );
  assert.ok(resolveTransaction !== undefined);
  assert.equal(resolveTransaction.meta?.origin, "api");
  editor.destroy();
});

test("deleting an uploading node aborts the adapter signal", async () => {
  const gate = deferred<UploadResult>();
  const captured: { signal: AbortSignal | null } = { signal: null };
  const adapter: UploadAdapter = {
    upload(_file, context) {
      captured.signal = context.signal;
      return gate.promise;
    },
  };
  const editor = makeEditor({ adapter }, "<p>keep</p>");
  const before = editor.getJSON().doc;

  assert.equal(editor.commands.run("image.upload", { file: pngFile() }), true);
  assert.ok(imageNodes(editor).length === 1);
  assert.ok(captured.signal !== null);
  assert.equal(captured.signal.aborted, false);

  // A history undo restores the previous document; the placeholder disappears.
  assert.equal(
    editor.dispatch(
      createTransaction()
        .replaceDoc(before)
        .setMeta({ origin: "history" })
        .build(),
    ),
    true,
  );
  assert.equal(imageNodes(editor).length, 0);
  assert.equal(captured.signal.aborted, true);

  gate.reject(new Error("late failure"));
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(imageNodes(editor).length, 0);
  assert.equal(editor.getState().doc.content.length, 1);
  editor.destroy();
});

test("failure marks the node, retryUpload succeeds, removeUpload removes the placeholder", async () => {
  let attempts = 0;
  const errors: ImageUploadError[] = [];
  const adapter: UploadAdapter = {
    upload() {
      attempts += 1;
      if (attempts === 1) {
        return Promise.reject(new Error("network down"));
      }
      return Promise.resolve({ src: "https://cdn.example.com/retry.png" });
    },
  };
  const editor = makeEditor({
    adapter,
    onError: (error) => errors.push(error),
  });

  assert.equal(editor.commands.run("image.upload", { file: pngFile() }), true);
  const failed = await eventually(() => {
    const node = imageNodes(editor)[0];
    if (node === undefined) {
      return null;
    }
    return typeof node.attrs["uploadError"] === "string" ? node : null;
  });
  assert.equal(failed.attrs["uploadError"], "network down");
  assert.equal(errors[0]?.code, "upload-failed");
  assert.equal(errors[0]?.nodeId, failed.id);
  assert.doesNotMatch(editor.getHTML(), /<img/);
  const nodeId = failed.id;
  assert.ok(nodeId !== undefined);

  assert.equal(editor.commands.run("image.retryUpload", { nodeId }), true);
  await eventually(() =>
    firstImage(editor).attrs["src"] === "" ? null : true,
  );
  const recovered = firstImage(editor);
  assert.equal(attempts, 2);
  assert.equal(recovered.attrs["src"], "https://cdn.example.com/retry.png");
  assert.equal(recovered.attrs["uploadError"], null);
  assert.match(
    editor.getHTML(),
    /src="https:\/\/cdn\.example\.com\/retry\.png"/,
  );

  assert.equal(editor.commands.run("image.removeUpload", { nodeId }), true);
  assert.equal(imageNodes(editor).length, 0);
  assert.equal(editor.getState().doc.content.length, 2);
  assert.equal(
    editor.getState().doc.content.every((node) => node.type === "paragraph"),
    true,
  );
  assert.equal(editor.commands.run("image.retryUpload", { nodeId }), false);
  assert.equal(editor.commands.run("image.removeUpload", { nodeId }), false);
  editor.destroy();
});

test("no adapter and no base64 fallback refuses the file and reports a no-adapter error", () => {
  const errors: ImageUploadError[] = [];
  const editor = makeEditor({
    allowBase64Fallback: false,
    onError: (error) => errors.push(error),
  });
  const before = editor.getState().version;

  assert.equal(editor.commands.run("image.upload", { file: pngFile() }), false);
  assert.equal(imageNodes(editor).length, 0);
  assert.equal(editor.getState().version, before);
  assert.equal(errors[0]?.code, "no-adapter");
  assert.equal(editor.getHTML(), "<p></p>");
  editor.destroy();
});

test("base64 fallback inserts the image when no adapter is configured", async () => {
  const editor = makeEditor({
    allowBase64Fallback: true,
    maxBase64Bytes: 1024,
  });

  assert.equal(editor.commands.run("image.upload", { file: pngFile() }), true);
  await eventually(() =>
    firstImage(editor).attrs["src"] === "" ? null : true,
  );
  const node = firstImage(editor);
  assert.equal(typeof node.attrs["src"], "string");
  assert.match(String(node.attrs["src"]), /^data:image\/png;base64,/);
  assert.equal(node.attrs["uploadId"], null);
  editor.destroy();
});

test("MIME type and size are validated before anything is inserted", () => {
  const errors: ImageUploadError[] = [];
  const adapter: UploadAdapter = {
    upload: () => Promise.resolve({ src: "https://cdn.example.com/a.png" }),
  };
  const editor = makeEditor({
    adapter,
    onError: (error) => errors.push(error),
  });

  const svg = new File(["<svg/>"], "vector.svg", { type: "image/svg+xml" });
  assert.equal(editor.commands.run("image.upload", { file: svg }), false);
  assert.equal(imageNodes(editor).length, 0);
  assert.equal(errors[0]?.code, "unsupported-type");

  const smallEditor = makeEditor({
    adapter,
    maxBytes: 4,
    onError: (error) => errors.push(error),
  });
  assert.equal(
    smallEditor.commands.run("image.upload", { file: pngFile(5) }),
    false,
  );
  assert.equal(imageNodes(smallEditor).length, 0);
  assert.equal(errors[1]?.code, "too-large");
  editor.destroy();
  smallEditor.destroy();
});

test("a FileList uploads every accepted file", () => {
  const adapter: UploadAdapter = {
    upload: () => Promise.resolve({ src: "https://cdn.example.com/a.png" }),
  };
  const editor = makeEditor({ adapter });
  const files = [pngFile(), pngFile()];

  assert.equal(editor.commands.run("image.upload", { files }), true);
  assert.equal(imageNodes(editor).length, 2);
  editor.destroy();
});

test("the plugin requires image, exports the adapter contract and documented defaults", () => {
  const definition = imageUpload().definition;
  assert.deepEqual(definition.requires, ["image"]);
  assert.deepEqual(DEFAULT_IMAGE_UPLOAD_ACCEPT, [
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
  ]);
  assert.equal(DEFAULT_MAX_BYTES, 10 * 1024 * 1024);
  const commands = definition.commands ?? {};
  assert.equal(commands["image.upload"] !== undefined, true);
  assert.equal(commands["image.retryUpload"] !== undefined, true);
  assert.equal(commands["image.removeUpload"] !== undefined, true);
  const extend = definition.schema?.extend?.[0];
  assert.equal(extend?.name, "image");
  assert.equal(extend?.attrs?.["uploadError"]?.default, null);

  // The upload package does not own the image node: requiring the plugin is mandatory.
  assert.throws(
    () => createEditor({ plugins: [paragraph(), imageUpload()] }),
    /requires missing plugin "image"/,
  );
});

test("imageUpload routes to connected ResourceStoreManager and falls back when disconnected", async () => {
  const { createResourceStoreManager } = await import("@zealakit/quill");
  const manager = createResourceStoreManager();
  const fallbackCalls: string[] = [];
  const fallbackAdapter: UploadAdapter = {
    upload: async (file) => {
      fallbackCalls.push(file.name);
      return { src: `https://local-fallback.example/${file.name}` };
    },
  };

  const editor = createEditor({
    plugins: [
      paragraph(),
      image(),
      imageUpload({
        adapter: fallbackAdapter,
        resourceStore: manager,
      }),
    ],
  });

  try {
    // 1. Disconnected -> uses fallbackAdapter
    const file1 = new File(["a"], "one.png", { type: "image/png" });
    assert.equal(editor.commands.run("image.upload", { files: [file1] }), true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(fallbackCalls, ["one.png"]);
    assert.match(
      editor.getHTML(),
      /https:\/\/local-fallback\.example\/one\.png/,
    );

    // 2. Connected -> routes to ResourceStoreManager instead of fallbackAdapter
    await manager.connect({
      id: "aws-store",
      type: "aws",
      label: "AWS S3",
      config: {
        id: "aws-store",
        type: "aws",
        label: "AWS S3",
        endpoint: "https://s3.example.com",
      },
      testConnection: async () => ({ ok: true, status: "connected" }),
      upload: async (file) => ({
        url: `https://s3.example.com/bucket/${file.name}`,
      }),
    });
    const file2 = new File(["b"], "two.png", { type: "image/png" });
    assert.equal(editor.commands.run("image.upload", { files: [file2] }), true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(fallbackCalls, ["one.png"]);
    assert.match(
      editor.getHTML(),
      /https:\/\/s3\.example\.com\/bucket\/two\.png/,
    );
  } finally {
    editor.destroy();
  }
});

test("imageUpload retry enforces allowBase64Fallback: false after resourceStore disconnects", async () => {
  const { createResourceStoreManager } = await import("@zealakit/quill");
  const manager = createResourceStoreManager();
  await manager.connect({
    id: "flaky-store",
    type: "aws",
    label: "Flaky S3",
    config: { id: "flaky-store", type: "aws", label: "Flaky S3" },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => {
      throw new Error("Temporary S3 error");
    },
  });

  const errors: ImageUploadError[] = [];
  const editor = createEditor({
    plugins: [
      paragraph(),
      image(),
      imageUpload({
        resourceStore: manager,
        allowBase64Fallback: false,
        onError: (err) => errors.push(err),
      }),
    ],
  });

  try {
    const file = new File(["img"], "fail.png", { type: "image/png" });
    assert.equal(editor.commands.run("image.upload", { files: [file] }), true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(errors.at(-1)?.code, "upload-failed");

    // Disconnect store, then retry — must fail with "no-adapter", NOT inline base64
    manager.disconnect();
    const nodeId = errors.at(-1)?.nodeId;
    assert.ok(nodeId !== null && nodeId !== undefined);
    assert.equal(editor.commands.run("image.retryUpload", { nodeId }), true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(errors.at(-1)?.code, "no-adapter");
    assert.doesNotMatch(editor.getHTML(), /data:image\//);
  } finally {
    editor.destroy();
  }
});
