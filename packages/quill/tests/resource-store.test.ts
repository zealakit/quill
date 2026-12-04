import assert from "node:assert/strict";
import test from "node:test";
import {
  assertSafeResourceStoreConfig,
  createEditor,
  createPresignedResourceStore,
  createResourceStoreManager,
  definePlugin,
  RESOURCE_STORE_PLUGIN_NAME,
  resourceStore,
} from "../dist/index.js";
import type {
  ResourceStoreConfig,
  ResourceStoreManager,
  ResourceStoreProvider,
} from "../dist/index.js";

test("assertSafeResourceStoreConfig rejects raw secret fields", () => {
  assert.doesNotThrow(() =>
    assertSafeResourceStoreConfig({
      id: "aws-main",
      type: "aws",
      label: "AWS S3",
      endpoint: "https://api.example.com/presign",
      containerOrBucket: "media",
    }),
  );

  for (const key of [
    "secretAccessKey",
    "accessKeyId",
    "connectionString",
    "sasToken",
    "privateKey",
    "apiSecret",
  ]) {
    assert.throws(
      () =>
        assertSafeResourceStoreConfig({
          id: "bad",
          type: "aws",
          label: "Bad",
          [key]: "raw-secret",
        } as unknown as ResourceStoreConfig),
      /raw credential/i,
    );
  }
});

test("ResourceStoreManager connects, disconnects, tests connection, and routes uploads", async () => {
  const manager = createResourceStoreManager();
  assert.equal(manager.isConnected(), false);
  assert.equal(manager.getSnapshot().status, "disconnected");

  const uploadedKinds: string[] = [];
  const provider: ResourceStoreProvider = {
    id: "azure-blob",
    type: "azure",
    label: "Azure Blob Storage",
    config: {
      id: "azure-blob",
      type: "azure",
      label: "Azure Blob Storage",
      endpoint: "https://relay.example.com/azure",
      containerOrBucket: "docs",
    },
    testConnection: async () => ({
      ok: true,
      status: "connected",
      message: "OK",
    }),
    upload: async (file, ctx) => {
      uploadedKinds.push(ctx.kind);
      ctx.onProgress(0.5);
      ctx.onProgress(1);
      return {
        url: `https://cdn.example.com/docs/${file.name}`,
        key: `docs/${file.name}`,
        size: file.size,
      };
    },
  };

  const connected = await manager.connect(provider);
  assert.equal(connected, true);
  assert.equal(manager.isConnected(), true);
  assert.equal(manager.getSnapshot().activeStore?.id, "azure-blob");

  const progressValues: number[] = [];
  const file = new File(["hello"], "clip.mp4", { type: "video/mp4" });
  const result = await manager.upload(file, {
    kind: "video",
    signal: new AbortController().signal,
    onProgress: (ratio) => progressValues.push(ratio),
  });
  assert.equal(result.url, "https://cdn.example.com/docs/clip.mp4");
  assert.deepEqual(uploadedKinds, ["video"]);
  assert.deepEqual(progressValues, [0.5, 1]);

  manager.disconnect();
  assert.equal(manager.isConnected(), false);
  assert.equal(manager.getSnapshot().status, "disconnected");

  await assert.rejects(
    () =>
      manager.upload(file, {
        kind: "video",
        signal: new AbortController().signal,
        onProgress: () => {},
      }),
    /No resource store is currently connected/,
  );
});

test("ResourceStoreManager sets error status when testConnection fails", async () => {
  const manager = createResourceStoreManager();
  const provider: ResourceStoreProvider = {
    id: "vps-edge",
    type: "vps",
    label: "VPS Storage",
    config: {
      id: "vps-edge",
      type: "vps",
      label: "VPS Storage",
      endpoint: "https://vps.example.com/upload",
    },
    testConnection: async () => ({
      ok: false,
      status: "error",
      message: "Endpoint unreachable",
    }),
    upload: async () => ({ url: "https://vps.example.com/files/a.png" }),
  };

  const connected = await manager.connect(provider);
  assert.equal(connected, false);
  assert.equal(manager.isConnected(), false);
  assert.equal(manager.getSnapshot().status, "error");
  assert.equal(manager.getSnapshot().lastError, "Endpoint unreachable");
});

test("createPresignedResourceStore signs and uploads via fetchFn", async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const store = createPresignedResourceStore({
    id: "vps-presign",
    type: "vps",
    label: "VPS Presigned",
    endpoint: "https://api.example.com/upload",
    presignEndpoint: "https://api.example.com/presign",
    fetchFn: async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      if (url === "https://api.example.com/presign") {
        return new Response(
          JSON.stringify({
            uploadUrl: "https://upload.example.com/put/123",
            publicUrl: "https://cdn.example.com/123/photo.png",
            key: "123/photo.png",
            method: "PUT",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(null, { status: 200 });
    },
  });

  const file = new File(["img"], "photo.png", { type: "image/png" });
  const uploaded = await store.upload(file, {
    kind: "image",
    signal: new AbortController().signal,
    onProgress: () => {},
  });
  assert.equal(uploaded.url, "https://cdn.example.com/123/photo.png");
  assert.equal(uploaded.key, "123/photo.png");
  assert.deepEqual(calls, [
    { url: "https://api.example.com/presign", method: "POST" },
    { url: "https://upload.example.com/put/123", method: "PUT" },
  ]);
});

test("resourceStore plugin exposes manager via getPluginStorage", () => {
  const provider: ResourceStoreProvider = {
    id: "aws-s3",
    type: "aws",
    label: "AWS S3",
    config: {
      id: "aws-s3",
      type: "aws",
      label: "AWS S3",
      endpoint: "https://api.example.com/s3",
    },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => ({ url: "https://cdn.example.com/file" }),
  };
  const manager = createResourceStoreManager({ stores: [provider] });
  const minBlock = definePlugin(() => ({
    name: "min-block",
    schema: {
      nodes: {
        paragraph: { group: "block", content: "inline*" },
      },
    },
  }));
  const editor = createEditor({
    plugins: [minBlock(), resourceStore({ manager })],
  });
  try {
    const storage = editor.getPluginStorage<{ manager: ResourceStoreManager }>(
      RESOURCE_STORE_PLUGIN_NAME,
    );
    assert.equal(storage?.manager, manager);
    const status = storage?.manager.getSnapshot();
    assert.equal(status?.activeStoreId, null);
    assert.equal(status?.status, "disconnected");
    assert.equal(status?.stores.length, 1);
    assert.equal(status?.stores[0]?.id, "aws-s3");
  } finally {
    editor.destroy();
  }
});

test("ResourceStoreManager catches throwing testConnection and sets error status", async () => {
  const manager = createResourceStoreManager();
  await manager.connect({
    id: "good-store",
    type: "aws",
    label: "Good S3",
    config: { id: "good-store", type: "aws", label: "Good S3" },
    testConnection: async () => ({ ok: true, status: "connected" }),
    upload: async () => ({ url: "https://s3.example.com/a.png" }),
  });
  assert.equal(manager.isConnected(), true);

  const ok = await manager.connect({
    id: "throwing-store",
    type: "vps",
    label: "Throwing VPS",
    config: { id: "throwing-store", type: "vps", label: "Throwing VPS" },
    testConnection: async () => {
      throw new Error("Network timeout");
    },
    upload: async () => ({ url: "https://vps.example.com/a.png" }),
  });
  assert.equal(ok, false);
  assert.equal(manager.isConnected(), false);
  assert.equal(manager.getSnapshot().status, "error");
  assert.equal(manager.getSnapshot().lastError, "Network timeout");
});
