import { createPortal } from "react-dom";
import type { ReactNode } from "react";

/**
 * Floats a panel into `document.body` on the client.
 *
 * Portaling keeps engine-layer keyboard handling outside the toolbar's roving
 * container and avoids clipping by editor overflow. During SSR (an open dialog
 * or popover in a server render) it falls back to inline rendering because there
 * is no `document` to portal into.
 */
export function renderFloating(node: ReactNode): ReactNode {
  if (typeof document === "undefined") {
    return node;
  }
  return createPortal(node, document.body);
}
