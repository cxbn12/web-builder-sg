import { z } from "zod";

/**
 * The UI spec: a JSON tree describing a page. The LLM produces it, the
 * validator checks it against the component catalog, the renderer turns it
 * into LifeSG components (Preview) and codegen turns it into JSX (Code).
 */
export type UIChild = UINode | string;

export interface UINode {
  /** Must be a component name from the catalog, e.g. "Card" or "Layout.ColDiv". */
  type: string;
  /** Simplified props, checked by that component's zod schema in the catalog. */
  props?: Record<string, unknown>;
  /** Nested nodes, or plain strings for text components. */
  children?: UIChild[];
}

export interface GeneratedPage {
  title: string;
  root: UINode;
}

/** Shape check for one node only (children are validated recursively by validateSpec). */
export const NodeShapeSchema = z.object({
  type: z.string().min(1),
  props: z.record(z.string(), z.unknown()).optional(),
  children: z.array(z.unknown()).optional(),
});

/** Guard rails so a runaway LLM response cannot produce a giant tree. */
export const LIMITS = {
  maxDepth: 12,
  maxNodes: 300,
  maxTextLength: 1000,
  maxErrors: 30,
} as const;
