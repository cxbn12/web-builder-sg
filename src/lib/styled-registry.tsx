"use client";

import { useState, type ReactNode } from "react";
import { useServerInsertedHTML } from "next/navigation";
import { ServerStyleSheet, StyleSheetManager } from "styled-components";

/**
 * Collects styled-components CSS during server rendering and injects it into
 * the HTML, so LifeSG components arrive styled (no flash of unstyled content).
 * Pattern from the Next.js "CSS-in-JS" guide.
 */
export default function StyledComponentsRegistry({ children }: { children: ReactNode }) {
  // Create the stylesheet once (lazy initial state).
  const [sheet] = useState(() => new ServerStyleSheet());

  useServerInsertedHTML(() => {
    const styles = sheet.getStyleElement();
    sheet.instance.clearTag();
    return <>{styles}</>;
  });

  if (typeof window !== "undefined") return <>{children}</>;

  return <StyleSheetManager sheet={sheet.instance}>{children}</StyleSheetManager>;
}
