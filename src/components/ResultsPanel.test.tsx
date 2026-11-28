import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { DSThemeProvider, LifeSGTheme } from "@lifesg/react-design-system/theme";
import { generateCode } from "@/lib/codegen";
import { SAMPLE_PAGE } from "@/lib/sample-spec";
import type { GenerateResult } from "@/lib/types";
import { ResultsPanel } from "./ResultsPanel";

const result: GenerateResult = { ...SAMPLE_PAGE, code: generateCode(SAMPLE_PAGE), warnings: [] };

const render = (props: Parameters<typeof ResultsPanel>[0]) =>
  renderToString(
    <DSThemeProvider theme={{ ...LifeSGTheme, colourMode: "light" }}>
      <ResultsPanel {...props} />
    </DSThemeProvider>,
  );

describe("ResultsPanel", () => {
  it("shows the empty state before anything is generated", () => {
    const html = render({ steps: [], status: "idle", result: null, error: null, resultId: 0 });
    expect(html).toContain("Your page will appear here");
  });

  it("shows a loading message and live thinking steps while generating", () => {
    const html = render({
      steps: [
        { id: "plan", label: "Planned the page", status: "done", detail: ["Hero section"] },
        { id: "generate-1", label: "Composing LifeSG components", status: "active" },
      ],
      status: "loading",
      result: null,
      error: null,
      resultId: 0,
    });
    expect(html).toContain("Generating your page");
    expect(html).toContain("Planned the page");
    expect(html).toContain("Hero section");
    expect(html).toContain("Composing LifeSG components");
  });

  it("shows Preview and Code tabs with the rendered page on success", () => {
    const html = render({ steps: [], status: "success", result, error: null, resultId: 1 });
    expect(html).toContain("Preview");
    expect(html).toContain("Code");
    expect(html).toContain("Free Health Screening for Seniors"); // preview tab is active
  });

  it("shows a warning when parts of the page were dropped", () => {
    const html = render({ steps: [], status: "success", result: { ...result, warnings: ["x"] }, error: null, resultId: 1 });
    expect(html).toContain("were left out (1)");
  });

  it("shows the error and keeps the previous result", () => {
    const html = render({ steps: [], status: "error", result, error: "LLM timed out", resultId: 1 });
    expect(html).toContain("LLM timed out");
    expect(html).toContain("Free Health Screening for Seniors");
  });
});
