import { describe, expect, it } from "vitest";
import { CATALOG, catalogForPrompt, toLifeSG } from "./catalog";
import { SAMPLE_PAGE } from "./sample-spec";
import { validateSpec } from "./validate";

const page = (...children: unknown[]) => ({ type: "Page", children });
const content = (...children: unknown[]) => ({ type: "Layout.Content", children });

describe("validateSpec", () => {
  it("accepts the sample page with no errors", () => {
    const result = validateSpec(SAMPLE_PAGE.root);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("applies prop defaults", () => {
    const { sanitized } = validateSpec(page(content({ type: "Form.Input", props: { label: "Name" } })));
    const input = (sanitized!.children![0] as { children: { props: unknown }[] }).children[0];
    expect(input.props).toEqual({ label: "Name", inputType: "text" });
  });

  it("reports and prunes unknown components", () => {
    const result = validateSpec(page(content({ type: "Carousel" }, { type: "Typography.BodyMD", children: ["Hi"] })));
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatch(/unknown component "Carousel"/);
    expect((result.sanitized!.children![0] as { children: unknown[] }).children).toHaveLength(1);
  });

  it("reports hallucinated props (strict schemas)", () => {
    const result = validateSpec(page(content({ type: "Card", props: { colour: "red" } })));
    expect(result.errors.join()).toMatch(/Card.*colour|Unrecognized key/);
  });

  it("drops nodes missing required props", () => {
    const result = validateSpec(page(content({ type: "Form.Input" }), content({ type: "Divider" })));
    expect(result.errors.join()).toMatch(/label/);
    expect(result.sanitized!.children).toHaveLength(1);
  });

  it("enforces parent rules", () => {
    const result = validateSpec(page(content({ type: "Navbar", props: { links: [{ label: "A" }] } })));
    expect(result.errors.join()).toMatch(/Navbar.*direct child of Page/);
  });

  it("rejects plain text inside layout components", () => {
    const result = validateSpec(page(content("loose text")));
    expect(result.errors.join()).toMatch(/wrap it in a Typography/);
  });

  it('requires Layout.ColDiv children in a "grid" section', () => {
    const result = validateSpec(
      page({ type: "Layout.Content", props: { layout: "grid" }, children: [{ type: "Card" }] }),
    );
    expect(result.errors.join()).toMatch(/requires every child to be Layout.ColDiv/);
  });

  it("wraps a non-Page root and reports it", () => {
    const result = validateSpec(content({ type: "Divider" }));
    expect(result.errors[0]).toMatch(/root node must be/);
    expect(result.sanitized?.type).toBe("Page");
  });

  it("survives garbage input", () => {
    expect(validateSpec(null).ok).toBe(false);
    expect(validateSpec("hello").ok).toBe(false);
    expect(validateSpec({ type: 42 }).ok).toBe(false);
  });
});

describe("catalog", () => {
  it("maps simplified Navbar props to real LifeSG props", () => {
    const out = toLifeSG(CATALOG.get("Navbar")!, { links: [{ label: "Home", href: "/" }] });
    expect(out.props).toMatchObject({
      items: { desktop: [{ id: "nav-1", children: "Home", href: "/" }] },
      masthead: false,
    });
  });

  it("maps ColDiv mobile/desktop columns to every breakpoint", () => {
    const out = toLifeSG(CATALOG.get("Layout.ColDiv")!, { mobileCols: 8, desktopCols: 4 });
    expect(out.props).toMatchObject({ xxsCols: 8, mdCols: 8, lgCols: 4, xxlCols: 4 });
  });

  it("describes every component for the LLM prompt", () => {
    const text = catalogForPrompt();
    for (const name of CATALOG.keys()) expect(text).toContain(`- ${name} [`);
  });
});
