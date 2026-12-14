import { sanitizeUrl } from "../sanitize/url.js";
import { definePlugin } from "./define-plugin.js";
import type { QuillPluginFactory } from "./types.js";

export type ResourceKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "file"
  | "datagrid";
export type ResourceStoreType = "aws" | "azure" | "vps" | "custom";
export type ResourceStoreStatus = "connected" | "disconnected" | "error";

export type ResourceStoreConfig = {
  readonly id?: string;
  readonly type: ResourceStoreType;
  readonly label?: string;
  /** Presigned-URL or backend relay endpoint (never store raw cloud secrets on the client). */
  readonly endpoint?: string;
  readonly containerOrBucket?: string;
  readonly pathPrefix?: string;
  readonly headers?: Readonly<Record<string, string>>;
};

export type ResourceStoreUploadContext = {
  readonly kind: ResourceKind;
  readonly signal: AbortSignal;
  readonly onProgress: (ratio: number) => void;
};

export type ResourceStoreUploadResult = {
  readonly url: string;
  readonly key?: string;
  readonly size?: number;
  readonly mimeType?: string;
  readonly width?: number;
  readonly height?: number;
  readonly poster?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
};

export type ResourceStoreConnectionResult = {
  readonly ok: boolean;
  readonly status: ResourceStoreStatus;
  readonly message?: string;
};

export type ResourceStoreProvider = {
  readonly id: string;
  readonly type: ResourceStoreType;
  readonly label: string;
  readonly config: ResourceStoreConfig;
  testConnection(signal?: AbortSignal): Promise<ResourceStoreConnectionResult>;
  upload(
    file: File,
    ctx: ResourceStoreUploadContext,
  ): Promise<ResourceStoreUploadResult>;
};

export type ResourceStoreSnapshot = {
  readonly activeStoreId: string | null;
  readonly activeStore: ResourceStoreProvider | null;
  readonly status: ResourceStoreStatus;
  readonly lastError: string | null;
  readonly stores: readonly ResourceStoreProvider[];
};

export type ResourceStoreManager = {
  getSnapshot(): ResourceStoreSnapshot;
  subscribe(listener: (snapshot: ResourceStoreSnapshot) => void): () => void;
  registerStore(provider: ResourceStoreProvider): void;
  unregisterStore(id: string): void;
  connect(idOrProvider: string | ResourceStoreProvider): Promise<boolean>;
  disconnect(): void;
  isConnected(): boolean;
  upload(
    file: File,
    ctx: ResourceStoreUploadContext,
  ): Promise<ResourceStoreUploadResult>;
};

const FORBIDDEN_SECRET_KEYS_NORMALIZED: ReadonlySet<string> = new Set([
  "secretaccesskey",
  "accesskeyid",
  "connectionstring",
  "sastoken",
  "privatekey",
  "apisecret",
  "sessiontoken",
  "accountkey",
  "sharedaccesssignature",
  "clientsecret",
  "apikey",
  "password",
]);

const FORBIDDEN_HEADER_KEYS: ReadonlySet<string> = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "x-auth-token",
  "x-api-key",
  "x-amz-security-token",
  "ocp-apim-subscription-key",
]);

const FORBIDDEN_QUERY_PARAMS: ReadonlySet<string> = new Set([
  "sig",
  "x-amz-signature",
  "x-amz-credential",
  "x-amz-security-token",
  "token",
  "apikey",
  "api_key",
  "access_token",
]);

function normalizeSecretKey(key: string): string {
  return key.toLowerCase().replace(/[_-]/g, "");
}

function assertSafeStoreUrl(
  url: string,
  fieldName: string,
  options?: { readonly allowSignedParams?: boolean },
): string {
  const result = sanitizeUrl(url, {
    allowDataImage: false,
    allowBlob: false,
    allowProtocolRelative: false,
  });
  if (!result.safe) {
    throw new Error(`Refusing unsafe ${fieldName}: ${result.reason}`);
  }
  const lower = result.url.toLowerCase();
  if (lower.startsWith("mailto:") || lower.startsWith("tel:")) {
    throw new Error(
      `Refusing non-HTTP(S) ${fieldName}: scheme is not allowed for store endpoints.`,
    );
  }
  try {
    const parsed = new URL(result.url, "https://quill.local");
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error(
        `Refusing URL userinfo credentials in ${fieldName}; use a presigned or backend relay endpoint instead.`,
      );
    }
    if (options?.allowSignedParams !== true) {
      for (const paramKey of parsed.searchParams.keys()) {
        if (FORBIDDEN_QUERY_PARAMS.has(paramKey.toLowerCase())) {
          throw new Error(
            `Refusing signed/secret query parameter "${paramKey}" in ${fieldName}; fetch short-lived presigned URLs at upload time instead.`,
          );
        }
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Refusing ")) {
      throw error;
    }
    throw new Error(`Refusing malformed ${fieldName}.`, { cause: error });
  }
  return result.url;
}

function scanObjectForSecrets(
  value: unknown,
  seen: Set<object>,
  depth = 0,
): void {
  if (depth > 16 || value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      scanObjectForSecrets(item, seen, depth + 1);
    }
    return;
  }
  const record = value as Readonly<Record<string, unknown>>;
  for (const key of Object.keys(record)) {
    const entry = record[key];
    if (
      FORBIDDEN_SECRET_KEYS_NORMALIZED.has(normalizeSecretKey(key)) &&
      entry !== undefined &&
      entry !== ""
    ) {
      throw new Error(
        `Refusing raw credential field "${key}" in client ResourceStoreConfig; use a presigned or backend relay endpoint instead.`,
      );
    }
    if (typeof entry === "object" && entry !== null) {
      scanObjectForSecrets(entry, seen, depth + 1);
    }
  }
}

/**
 * Guards against accidentally embedding raw cloud credentials in client-side
 * store configs; callers must use presigned URLs or a backend relay endpoint.
 */
export function assertSafeResourceStoreConfig(
  config: ResourceStoreConfig,
): void {
  const raw = config as Readonly<Record<string, unknown>>;
  scanObjectForSecrets(raw, new Set());
  if (config.headers !== undefined) {
    for (const [headerName, headerValue] of Object.entries(config.headers)) {
      if (
        FORBIDDEN_HEADER_KEYS.has(headerName.trim().toLowerCase()) &&
        typeof headerValue === "string" &&
        headerValue.trim() !== ""
      ) {
        throw new Error(
          `Refusing credential header "${headerName}" in client ResourceStoreConfig; use a presigned or backend relay endpoint instead.`,
        );
      }
    }
  }
  for (const field of [
    "endpoint",
    "presignEndpoint",
    "uploadEndpoint",
    "pingEndpoint",
  ] as const) {
    const candidate = raw[field];
    if (typeof candidate === "string" && candidate !== "") {
      assertSafeStoreUrl(candidate, field);
    }
  }
}

export type PresignedResourceStoreOptions = ResourceStoreConfig & {
  readonly presignEndpoint?: string;
  readonly uploadEndpoint?: string;
  readonly pingEndpoint?: string;
  readonly fetchFn?: typeof fetch;
};

/**
 * Creates a `ResourceStoreProvider` for `"aws"`, `"azure"`, `"vps"`, or `"custom"`
 * backed by either a presigned-URL endpoint or a backend upload relay.
 */
export function createPresignedResourceStore(
  options: PresignedResourceStoreOptions,
): ResourceStoreProvider {
  assertSafeResourceStoreConfig(options);
  const id = options.id ?? `${options.type}-store`;
  const label =
    options.label ??
    (options.type === "aws"
      ? "AWS S3"
      : options.type === "azure"
        ? "Azure Blob"
        : options.type === "vps"
          ? "VPS Storage"
          : "Custom Store");
  const fetchImpl = options.fetchFn ?? fetch;
  const endpoint =
    options.presignEndpoint ?? options.uploadEndpoint ?? options.endpoint ?? "";

  return {
    id,
    type: options.type,
    label,
    config: {
      id,
      type: options.type,
      label,
      ...(endpoint !== "" ? { endpoint } : {}),
      ...(options.containerOrBucket !== undefined
        ? { containerOrBucket: options.containerOrBucket }
        : {}),
      ...(options.pathPrefix !== undefined
        ? { pathPrefix: options.pathPrefix }
        : {}),
      ...(options.headers !== undefined ? { headers: options.headers } : {}),
    },
    async testConnection(signal?: AbortSignal) {
      if (endpoint === "") {
        return {
          ok: false,
          status: "error",
          message: `Missing endpoint for ${label}.`,
        };
      }
      const target = options.pingEndpoint ?? endpoint;
      try {
        const response = await fetchImpl(target, {
          method: "HEAD",
          ...(options.headers !== undefined
            ? { headers: options.headers }
            : {}),
          ...(signal !== undefined ? { signal } : {}),
        });
        if (!response.ok) {
          return {
            ok: false,
            status: "error",
            message: `Store connection check failed (${String(response.status)}).`,
          };
        }
        return { ok: true, status: "connected" };
      } catch (error) {
        return {
          ok: false,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Store connection check failed.",
        };
      }
    },
    async upload(file, ctx) {
      if (ctx.signal.aborted) {
        throw new Error("Upload aborted");
      }
      if (endpoint === "") {
        throw new Error(`Store "${label}" has no configured upload endpoint.`);
      }
      ctx.onProgress(0.1);

      if (options.presignEndpoint !== undefined) {
        const presignResp = await fetchImpl(options.presignEndpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...options.headers,
          },
          body: JSON.stringify({
            filename: file.name,
            contentType: file.type,
            size: file.size,
            kind: ctx.kind,
            storeType: options.type,
            containerOrBucket: options.containerOrBucket,
            pathPrefix: options.pathPrefix,
          }),
          signal: ctx.signal,
        });
        if (!presignResp.ok) {
          throw new Error(
            `Failed to obtain presigned URL (${String(presignResp.status)}).`,
          );
        }
        const presign = (await presignResp.json()) as {
          readonly uploadUrl?: string;
          readonly publicUrl?: string;
          readonly method?: string;
          readonly headers?: Readonly<Record<string, string>>;
          readonly key?: string;
        };
        if (
          typeof presign.uploadUrl !== "string" ||
          presign.uploadUrl === "" ||
          typeof presign.publicUrl !== "string" ||
          presign.publicUrl === ""
        ) {
          throw new Error("Presign response missing uploadUrl or publicUrl.");
        }
        const safeUploadUrl = assertSafeStoreUrl(
          presign.uploadUrl,
          "presign.uploadUrl",
          { allowSignedParams: true },
        );
        const safePublicUrl = assertSafeStoreUrl(
          presign.publicUrl,
          "presign.publicUrl",
        );
        ctx.onProgress(0.4);
        const putResp = await fetchImpl(safeUploadUrl, {
          method: presign.method ?? "PUT",
          headers: {
            ...(file.type !== "" ? { "content-type": file.type } : {}),
            ...presign.headers,
          },
          body: file,
          signal: ctx.signal,
        });
        if (!putResp.ok) {
          throw new Error(`Store upload failed (${String(putResp.status)}).`);
        }
        ctx.onProgress(1);
        return {
          url: safePublicUrl,
          ...(presign.key !== undefined ? { key: presign.key } : {}),
          size: file.size,
          mimeType: file.type,
        };
      }

      const form = new FormData();
      form.append("file", file);
      form.append("kind", ctx.kind);
      form.append("storeType", options.type);
      if (options.containerOrBucket !== undefined) {
        form.append("containerOrBucket", options.containerOrBucket);
      }
      if (options.pathPrefix !== undefined) {
        form.append("pathPrefix", options.pathPrefix);
      }
      const uploadResp = await fetchImpl(endpoint, {
        method: "POST",
        ...(options.headers !== undefined ? { headers: options.headers } : {}),
        body: form,
        signal: ctx.signal,
      });
      if (!uploadResp.ok) {
        throw new Error(`Store upload failed (${String(uploadResp.status)}).`);
      }
      const payload = (await uploadResp.json()) as {
        readonly url?: string;
        readonly key?: string;
      };
      if (typeof payload.url !== "string" || payload.url === "") {
        throw new Error("Store upload response missing url.");
      }
      const safeUrl = assertSafeStoreUrl(payload.url, "upload response url");
      ctx.onProgress(1);
      return {
        url: safeUrl,
        ...(payload.key !== undefined ? { key: payload.key } : {}),
        size: file.size,
        mimeType: file.type,
      };
    },
  };
}

/**
 * Creates a stateful `ResourceStoreManager` coordinating registered providers,
 * active connection status, and routed uploads.
 */
export function createResourceStoreManager(
  options: {
    readonly stores?: readonly ResourceStoreProvider[];
    readonly activeStoreId?: string | null;
    readonly initialStatus?: ResourceStoreStatus;
  } = {},
): ResourceStoreManager {
  const storeMap = new Map<string, ResourceStoreProvider>();
  for (const store of options.stores ?? []) {
    assertSafeResourceStoreConfig(store.config);
    storeMap.set(store.id, store);
  }
  let activeStoreId: string | null =
    options.activeStoreId !== undefined &&
    storeMap.has(options.activeStoreId ?? "")
      ? options.activeStoreId
      : null;
  let status: ResourceStoreStatus =
    activeStoreId !== null
      ? (options.initialStatus ?? "connected")
      : "disconnected";
  let lastError: string | null = null;
  let connectSeq = 0;
  const listeners = new Set<(snapshot: ResourceStoreSnapshot) => void>();

  const buildSnapshot = (): ResourceStoreSnapshot => {
    const activeStore =
      activeStoreId === null ? null : (storeMap.get(activeStoreId) ?? null);
    return {
      activeStoreId,
      activeStore,
      status,
      lastError,
      stores: Array.from(storeMap.values()),
    };
  };

  const notify = (): void => {
    const snap = buildSnapshot();
    for (const listener of Array.from(listeners)) {
      listener(snap);
    }
  };

  return {
    getSnapshot: buildSnapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    registerStore(provider) {
      assertSafeResourceStoreConfig(provider.config);
      storeMap.set(provider.id, provider);
      notify();
    },
    unregisterStore(id) {
      storeMap.delete(id);
      if (activeStoreId === id) {
        connectSeq += 1;
        activeStoreId = null;
        status = "disconnected";
        lastError = null;
      }
      notify();
    },
    async connect(idOrProvider) {
      const reqSeq = ++connectSeq;
      const provider =
        typeof idOrProvider === "string"
          ? storeMap.get(idOrProvider)
          : idOrProvider;
      if (provider === undefined) {
        status = "error";
        lastError = `Resource store "${String(idOrProvider)}" not found.`;
        notify();
        return false;
      }
      assertSafeResourceStoreConfig(provider.config);
      storeMap.set(provider.id, provider);
      let result: ResourceStoreConnectionResult;
      try {
        result = await provider.testConnection();
      } catch (error) {
        if (reqSeq !== connectSeq) {
          return false;
        }
        activeStoreId = provider.id;
        status = "error";
        lastError =
          error instanceof Error
            ? error.message
            : "Unable to connect to resource store.";
        notify();
        return false;
      }
      if (reqSeq !== connectSeq) {
        return false;
      }
      activeStoreId = provider.id;
      if (result.ok) {
        status = "connected";
        lastError = null;
        notify();
        return true;
      }
      status = result.status === "connected" ? "error" : result.status;
      lastError = result.message ?? "Unable to connect to resource store.";
      notify();
      return false;
    },
    disconnect() {
      connectSeq += 1;
      activeStoreId = null;
      status = "disconnected";
      lastError = null;
      notify();
    },
    isConnected() {
      return (
        status === "connected" &&
        activeStoreId !== null &&
        storeMap.has(activeStoreId)
      );
    },
    async upload(file, ctx) {
      if (status !== "connected" || activeStoreId === null) {
        throw new Error("No resource store is currently connected.");
      }
      const provider = storeMap.get(activeStoreId);
      if (provider === undefined) {
        throw new Error("Active resource store is no longer registered.");
      }
      return provider.upload(file, ctx);
    },
  };
}

export const RESOURCE_STORE_PLUGIN_NAME = "resource-store";

export type ResourceStorePluginConfig = {
  readonly manager?: ResourceStoreManager;
};

/**
 * Registers a `ResourceStoreManager` on the editor instance so plugins and UI
 * layers can read `editor.getPluginStorage<{ manager: ResourceStoreManager }>("resource-store")`.
 */
export const resourceStore: QuillPluginFactory<ResourceStorePluginConfig> =
  definePlugin<ResourceStorePluginConfig>((config = {}) => {
    const manager = config.manager ?? createResourceStoreManager();
    return {
      name: RESOURCE_STORE_PLUGIN_NAME,
      setup(context) {
        context.storage["manager"] = manager;
      },
    };
  });
