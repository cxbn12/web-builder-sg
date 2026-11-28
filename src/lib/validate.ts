import { CATALOG, type ComponentDef, type Props } from "./catalog";
import { LIMITS, NodeShapeSchema, type UIChild, type UINode } from "./spec";

export interface ValidationResult {
  /** True when the spec had no errors at all. */
  ok: boolean;
  /** Human/LLM-readable problems, with a path to each node. Fed back to the LLM on retry. */
  errors: string[];
  /**
   * A cleaned tree: invalid nodes removed, props parsed (defaults applied).
   * Always renderable; used when retries run out so the user still gets a page.
   */
  sanitized: UINode | null;
}

interface Ctx {
  errors: string[];
  nodeCount: number;
}

/** Validates an untrusted spec (e.g. LLM output) against the component catalog. */
export function validateSpec(input: unknown): ValidationResult {
  const ctx: Ctx = { errors: [], nodeCount: 0 };

  let rootInput = input;
  const shape = NodeShapeSchema.safeParse(input);
  if (!shape.success || shape.data.type !== "Page") {
    addError(ctx, 'root: the root node must be { "type": "Page", "children": [...] }');
    rootInput = { type: "Page", children: [input] };
  }

  const sanitized = walk(rootInput, "root", null, 0, ctx);
  return { ok: ctx.errors.length === 0, errors: ctx.errors.slice(0, LIMITS.maxErrors), sanitized };
}

function walk(node: unknown, path: string, parent: string | null, depth: number, ctx: Ctx): UINode | null {
  if (depth > LIMITS.maxDepth) {
    addError(ctx, `${path}: tree is nested too deeply (max depth ${LIMITS.maxDepth})`);
    return null;
  }
  if (++ctx.nodeCount > LIMITS.maxNodes) {
    if (ctx.nodeCount === LIMITS.maxNodes + 1) addError(ctx, `page has too many components (max ${LIMITS.maxNodes})`);
    return null;
  }

  const shape = NodeShapeSchema.safeParse(node);
  if (!shape.success) {
    addError(ctx, `${path}: must be an object { "type": string, "props"?: object, "children"?: array }`);
    return null;
  }
  const { type, props = {}, children = [] } = shape.data;

  const def = CATALOG.get(type);
  if (!def) {
    addError(ctx, `${path}: unknown component "${type}" (use only components from the catalog)`);
    return null;
  }
  const at = `${path} (${type})`;

  if (def.allowedParents && (!parent || !def.allowedParents.includes(parent))) {
    addError(ctx, `${at}: must be a direct child of ${def.allowedParents.join(" or ")}`);
    return null;
  }

  const cleanProps = parseProps(def, props, at, ctx);
  if (!cleanProps) return null;

  const cleanChildren = walkChildren(def, children, path, depth, ctx);

  if (def.minChildren && cleanChildren.length < def.minChildren) {
    addError(ctx, `${at}: needs at least ${def.minChildren} ${def.children === "text" ? "text child" : "child component"}`);
    return null;
  }

  for (const msg of def.check?.(cleanProps, cleanChildren) ?? []) addError(ctx, `${at}: ${msg}`);

  const result: UINode = { type };
  if (Object.keys(cleanProps).length) result.props = cleanProps;
  if (cleanChildren.length) result.children = cleanChildren;
  return result;
}

/** Returns parsed props (defaults applied), or null if the node must be dropped. */
function parseProps(def: ComponentDef, props: Props, at: string, ctx: Ctx): Props | null {
  const parsed = def.props.safeParse(props);
  if (parsed.success) return parsed.data as Props;

  for (const issue of parsed.error.issues) {
    const key = issue.path.length ? `prop "${issue.path.join(".")}"` : "props";
    addError(ctx, `${at}: ${key}: ${issue.message}`);
  }
  // Fall back to defaults only; if required props are missing the node is dropped.
  const fallback = def.props.safeParse({});
  return fallback.success ? (fallback.data as Props) : null;
}

function walkChildren(def: ComponentDef, children: unknown[], path: string, depth: number, ctx: Ctx): UIChild[] {
  const at = `${path} (${def.name})`;
  const out: UIChild[] = [];

  if (def.children === "none") {
    if (children.length) addError(ctx, `${at}: must not have children`);
    return out;
  }

  children.forEach((child, i) => {
    const childPath = `${path}.children[${i}]`;

    if (def.children === "text") {
      if (typeof child === "string" && child.trim()) out.push(child.slice(0, LIMITS.maxTextLength));
      else addError(ctx, `${childPath}: ${def.name} accepts only text children`);
      return;
    }

    // def.children === "nodes"
    if (typeof child === "string") {
      addError(ctx, `${childPath}: plain text is not allowed in ${def.name}; wrap it in a Typography component`);
      return;
    }
    const childType = (child as { type?: unknown } | null)?.type;
    if (def.allowedChildren && !(typeof childType === "string" && def.allowedChildren.includes(childType))) {
      addError(ctx, `${childPath}: ${def.name} only accepts ${def.allowedChildren.join(", ")} as children`);
      return;
    }
    const cleaned = walk(child, childPath, def.name, depth + 1, ctx);
    if (cleaned) out.push(cleaned);
  });

  return out;
}

function addError(ctx: Ctx, message: string) {
  ctx.errors.push(message);
}
