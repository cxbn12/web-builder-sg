import { describe, expect, it } from "vitest";
import ts from "typescript";
import { generateCode } from "./codegen";
import { SAMPLE_PAGE } from "./sample-spec";
import type { GeneratedPage } from "./spec";

/** Returns TSX syntax errors (empty array = valid). */
function syntaxErrors(code: string): string[] {
  const out = ts.transpileModule(code, {
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
    fileName: "page.tsx",
  });
  return (out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

const page = (title: string, ...children: unknown[]): GeneratedPage => ({
  title,
  root: { type: "Page", children: [{ type: "Layout.Content", children }] } as GeneratedPage["root"],
});

describe("generateCode", () => {
  const code = generateCode(SAMPLE_PAGE);

  it("produces valid TSX for the sample page", () => {
    expect(syntaxErrors(code)).toEqual([]);
  });

  it("imports exactly the LifeSG components that are used, plus the theme", () => {
    const imports = code.match(/^import .*$/gm) ?? [];
    expect(imports).toContain('import { Navbar } from "@lifesg/react-design-system/navbar";');
    expect(imports).toContain('import { Form } from "@lifesg/react-design-system/form";');
    expect(imports).toContain('import { DSThemeProvider, LifeSGTheme } from "@lifesg/react-design-system/theme";');
    expect(imports.some((l) => l.includes("/timeline"))).toBe(false); // not used in sample
  });

  it("applies the same toLifeSG adapters as the renderer", () => {
    expect(code).toContain("masthead={false}"); // Navbar adapter
    expect(code).toMatch(/lgCols=\{4\}/); // ColDiv adapter
    expect(code).toContain('type="tel"'); // Form.Input inputType → type
    expect(code).toMatch(/<Toggle[^>]*>\s*I agree to be contacted/); // Toggle label → children
  });

  it("wraps the page in the LifeSG theme and names the component from the title", () => {
    expect(code).toContain("export default function CommunityHealthScreeningPage()");
    expect(code).toContain("<DSThemeProvider theme={LifeSGTheme}>");
  });

  it("escapes text and attributes that would break JSX", () => {
    const tricky = generateCode(
      page(
        'Quotes "and" {braces}',
        { type: "Typography.BodyMD", children: ["Use {curly} <tags> & ampersands"] },
        { type: "Form.Input", props: { label: 'Say "hi"', inputType: "text" } },
      ),
    );
    expect(syntaxErrors(tricky)).toEqual([]);
    expect(tricky).toContain('{"Use {curly} <tags> & ampersands"}');
    expect(tricky).toContain('label={"Say \\"hi\\""}');
  });

  it("falls back to a safe component name", () => {
    expect(generateCode(page("123 !!!"))).toContain("function GeneratedPage()");
  });
});
