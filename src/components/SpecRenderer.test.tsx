import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { DSThemeProvider, LifeSGTheme } from "@lifesg/react-design-system/theme";
import { CATALOG } from "@/lib/catalog";
import { REGISTRY } from "@/lib/registry";
import { SAMPLE_PAGE } from "@/lib/sample-spec";
import { SpecRenderer } from "./SpecRenderer";

const render = (root: Parameters<typeof SpecRenderer>[0]["root"]) =>
  renderToString(
    <DSThemeProvider theme={{ ...LifeSGTheme, colourMode: "light" }}>
      <SpecRenderer root={root} />
    </DSThemeProvider>,
  );

describe("registry", () => {
  it("has a React component for every catalog entry", () => {
    const missing = [...CATALOG.keys()].filter((name) => !REGISTRY[name]);
    expect(missing).toEqual([]);
  });
});

describe("SpecRenderer", () => {
  it("renders the sample page with LifeSG components", () => {
    const html = render(SAMPLE_PAGE.root);
    expect(html).toContain("Free Health Screening for Seniors"); // Typography
    expect(html).toContain("Register now"); // Button
    expect(html).toContain("Preferred location"); // Form.Select label
    expect(html).toContain("Do I need to fast before screening?"); // Accordion.Item
    expect(html).not.toContain("could not be displayed"); // no error boundary
  });

  it("skips unknown component types instead of crashing", () => {
    const html = render({
      type: "Page",
      children: [{ type: "Layout.Content", children: [{ type: "Nope" }, { type: "Typography.BodyMD", children: ["ok"] }] }],
    });
    expect(html).toContain("ok");
  });
});
