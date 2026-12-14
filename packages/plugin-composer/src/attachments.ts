import { sanitizeUrl, type ResourceKind } from "@zealakit/quill";

export type ComposerAttachment = {
  readonly id: string;
  readonly name: string;
  readonly mimeType: string;
  readonly size: number;
  readonly kind: ResourceKind;
  readonly status: "pending" | "ready" | "error";
  readonly url?: string;
  readonly error?: string;
};

export type AttachmentManagerConfig = {
  readonly maxAttachments: number;
  readonly maxAttachmentBytes: number;
  readonly onBlocked?: (reason: "max-attachments" | "attachment-size") => void;
  readonly onChange: () => void;
};

function inferKind(mimeType: string): ResourceKind {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  if (mimeType === "application/pdf") return "pdf";
  return "file";
}

export function createAttachmentManager(config: AttachmentManagerConfig) {
  let items: ComposerAttachment[] = [];
  const controllers = new Map<string, AbortController>();
  let seq = 0;

  return {
    list(): readonly ComposerAttachment[] {
      return Object.freeze([...items]);
    },
    add(input: {
      readonly id?: string;
      readonly name: string;
      readonly mimeType: string;
      readonly size: number;
      readonly kind?: ResourceKind;
      readonly url?: string;
    }): ComposerAttachment | null {
      const isReplacing =
        input.id !== undefined &&
        items.some((existing) => existing.id === input.id);
      if (!isReplacing && items.length >= config.maxAttachments) {
        config.onBlocked?.("max-attachments");
        return null;
      }
      if (
        !Number.isFinite(input.size) ||
        input.size < 0 ||
        input.size > config.maxAttachmentBytes
      ) {
        config.onBlocked?.("attachment-size");
        return null;
      }
      const urlCheck = input.url !== undefined ? sanitizeUrl(input.url) : null;
      const safeUrl = urlCheck !== null && urlCheck.safe ? urlCheck.url : null;
      seq += 1;
      const id = input.id ?? `att-${String(seq)}`;
      if (controllers.has(id)) {
        controllers.get(id)?.abort();
        items = items.filter((existing) => existing.id !== id);
      }
      const controller = new AbortController();
      controllers.set(id, controller);
      const item: ComposerAttachment = Object.freeze({
        id,
        name: input.name,
        mimeType: input.mimeType,
        size: input.size,
        kind: input.kind ?? inferKind(input.mimeType),
        status: safeUrl !== null ? "ready" : "pending",
        ...(safeUrl !== null ? { url: safeUrl } : {}),
      });
      items = [...items, item];
      config.onChange();
      return item;
    },
    update(
      id: string,
      patch: Partial<Pick<ComposerAttachment, "status" | "url" | "error">>,
    ): boolean {
      const idx = items.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      const prev = items[idx]!;
      const { url: rawPatchUrl, ...restPatch } = patch;
      const safePatchUrl =
        rawPatchUrl !== undefined
          ? (() => {
              const check = sanitizeUrl(rawPatchUrl);
              return check.safe ? check.url : undefined;
            })()
          : undefined;
      const nextPatch = {
        ...restPatch,
        ...(safePatchUrl !== undefined ? { url: safePatchUrl } : {}),
      };
      items = [
        ...items.slice(0, idx),
        Object.freeze({ ...prev, ...nextPatch }),
        ...items.slice(idx + 1),
      ];
      config.onChange();
      return true;
    },
    remove(id: string): boolean {
      const next = items.filter((item) => item.id !== id);
      if (next.length === items.length) return false;
      controllers.get(id)?.abort();
      controllers.delete(id);
      items = next;
      config.onChange();
      return true;
    },
    clear(): void {
      if (items.length === 0 && controllers.size === 0) return;
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
      items = [];
      config.onChange();
    },
  };
}
