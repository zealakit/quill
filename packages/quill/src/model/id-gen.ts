import type { NodeId } from "./types.js";

/**
 * Per-editor instance ID generator (`P8`).
 *
 * The counter lives in the closure, never at module scope, so two editors on the
 * same page never share IDs and a server render cannot leak a global sequence.
 */
export function createNodeIdGenerator(prefix = "n"): () => NodeId {
  let counter = 0;
  return () => {
    counter += 1;
    return `${prefix}${counter}`;
  };
}
