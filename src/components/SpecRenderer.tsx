"use client";

import { Component, type ReactNode } from "react";
import { Alert } from "@lifesg/react-design-system/alert";
import { CATALOG, toLifeSG } from "@/lib/catalog";
import { REGISTRY } from "@/lib/registry";
import type { UIChild, UINode } from "@/lib/spec";

/**
 * Turns a validated UI spec into LifeSG components.
 * Only components in the catalog + registry can ever be rendered: no eval,
 * no dangerouslySetInnerHTML. Unknown types are skipped.
 *
 * Callers should give it a `key` per generation result so the error boundary
 * (and form state inside the preview) resets for each new page.
 */
export function SpecRenderer({ root }: { root: UINode }) {
  return <RenderErrorBoundary>{renderChild(root, "root")}</RenderErrorBoundary>;
}

function renderChild(child: UIChild, key: string): ReactNode {
  if (typeof child === "string") return child;

  const def = CATALOG.get(child.type);
  const Comp = REGISTRY[child.type];
  if (!def || !Comp) return null;

  const { props, text } = toLifeSG(def, child.props ?? {});
  const kids = text ?? child.children?.map((c, i) => renderChild(c, `${key}.${i}`));
  const hasKids = kids !== undefined && !(Array.isArray(kids) && kids.length === 0);

  return (
    <Comp key={key} {...props}>
      {hasKids ? kids : undefined}
    </Comp>
  );
}

/** Keeps one bad component from crashing the whole builder page. */
class RenderErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <Alert type="error">
          The generated page could not be displayed: {this.state.error.message}. Try generating again.
        </Alert>
      );
    }
    return this.props.children;
  }
}
