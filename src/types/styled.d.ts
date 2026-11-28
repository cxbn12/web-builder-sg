import "styled-components";
import type { ThemeSpec } from "@lifesg/react-design-system/theme";

// Tell styled-components that the theme in context is the LifeSG ThemeSpec,
// so LifeSG tokens (Colour, Spacing, Radius, Border…) type-check in our styles.
declare module "styled-components" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefaultTheme extends ThemeSpec {}
}
