"use client";

import type { ReactNode } from "react";
import { DSThemeProvider, LifeSGTheme } from "@lifesg/react-design-system/theme";
import StyledComponentsRegistry from "@/lib/styled-registry";

/** App-wide client providers: SSR style collection + LifeSG theme tokens. */
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <StyledComponentsRegistry>
      <DSThemeProvider theme={{ ...LifeSGTheme, colourMode: "light" }}>{children}</DSThemeProvider>
    </StyledComponentsRegistry>
  );
}
