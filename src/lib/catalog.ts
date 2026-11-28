import { z } from "zod";
import type { UIChild } from "./spec";

/**
 * Component catalog: the whitelist of LifeSG components the LLM may use.
 *
 * Server-safe (no React imports): the agent, validator and codegen all use it.
 * The client-side map from name to real React component lives in registry.tsx.
 *
 * Each entry exposes a *simplified* prop schema to the LLM (e.g. Navbar takes
 * `links: [{label, href}]`) and a `toLifeSG` adapter that converts it into the
 * real LifeSG props. Renderer and codegen both use the adapter, so Preview and
 * Code always match.
 */

export type Props = Record<string, unknown>;
export type ChildrenRule = "none" | "text" | "nodes";
export type Category = "Page" | "Layout" | "Navigation" | "Text" | "Action" | "Form" | "Feedback";

export interface LifeSGOutput {
  props: Props;
  /** Text to render as the component's children (e.g. Toggle's label). */
  text?: string;
}

export interface ComponentDef {
  /** Spec `type` and JSX tag, e.g. "Layout.ColDiv". */
  name: string;
  category: Category;
  /** Shown to the LLM: when to use this component. */
  description: string;
  /** Root export to import; null for virtual components (Page → Fragment). */
  importName: string | null;
  importPath: string | null;
  /** Simplified props the LLM may set. Strict: unknown props are errors. */
  props: z.ZodObject;
  children: ChildrenRule;
  /** Only these component types may be direct children. */
  allowedChildren?: readonly string[];
  /** This component may only be a direct child of these types. */
  allowedParents?: readonly string[];
  minChildren?: number;
  /** Extra rules that depend on props + children. Returns error messages. */
  check?: (props: Props, children: UIChild[]) => string[];
  /** Converts simplified props into real LifeSG props. Default: pass through. */
  toLifeSG?: (props: Props) => LifeSGOutput;
}

const DS = "@lifesg/react-design-system";

// ---------- shared prop schemas ----------
const shortText = (max = 80) => z.string().min(1).max(max);
const link = z.strictObject({
  label: shortText(40),
  href: z.string().max(200).default("#"),
});
type Link = z.infer<typeof link>;
const colourType = z.enum(["black", "grey", "green", "yellow", "red", "blue", "primary"]);

// ---------- Page (virtual root) ----------
const page: ComponentDef = {
  name: "Page",
  category: "Page",
  description:
    "Root of every page (must be the root, used once). Children in order: optional Navbar, one or more Layout.Content sections, optional Footer.",
  importName: null,
  importPath: null,
  props: z.strictObject({}),
  children: "nodes",
  allowedChildren: ["Navbar", "Layout.Content", "Footer"],
  minChildren: 1,
};

// ---------- Layout ----------
const layout: ComponentDef[] = [
  {
    name: "Layout.Content",
    category: "Layout",
    description:
      'A page section with centred, responsive width. layout "stack" stacks children vertically; layout "grid" places children in columns and then every child MUST be Layout.ColDiv.',
    importName: "Layout",
    importPath: `${DS}/layout`,
    props: z.strictObject({ layout: z.enum(["stack", "grid"]).default("stack") }),
    children: "nodes",
    allowedParents: ["Page"],
    minChildren: 1,
    check: (props, children) =>
      props.layout === "grid" &&
      children.some((c) => typeof c !== "string" && c.type !== "Layout.ColDiv")
        ? ['layout "grid" requires every child to be Layout.ColDiv']
        : [],
    toLifeSG: (p) => ({
      props: {
        type: p.layout === "grid" ? "grid" : "flex-column",
        style: { paddingTop: "2rem", paddingBottom: "2rem", gap: "1rem" },
      },
    }),
  },
  {
    name: "Layout.ColDiv",
    category: "Layout",
    description:
      "A column inside a grid Layout.Content. Mobile grid has 8 columns, desktop has 12 (e.g. 3 cards side by side on desktop = desktopCols 4, stacked on mobile = mobileCols 8).",
    importName: "Layout",
    importPath: `${DS}/layout`,
    props: z.strictObject({
      mobileCols: z.number().int().min(1).max(8).default(8),
      desktopCols: z.number().int().min(1).max(12).default(12),
    }),
    children: "nodes",
    allowedParents: ["Layout.Content"],
    toLifeSG: (p) => ({
      props: {
        xxsCols: p.mobileCols,
        xsCols: p.mobileCols,
        smCols: p.mobileCols,
        mdCols: p.mobileCols,
        lgCols: p.desktopCols,
        xlCols: p.desktopCols,
        xxlCols: p.desktopCols,
      },
    }),
  },
  {
    name: "Card",
    category: "Layout",
    description: "A raised container that groups related content, e.g. a feature, a service or a form.",
    importName: "Card",
    importPath: `${DS}/card`,
    props: z.strictObject({}),
    children: "nodes",
  },
  {
    name: "BoxContainer",
    category: "Layout",
    description: "A bordered box with a title bar, good for a summary or a form section.",
    importName: "BoxContainer",
    importPath: `${DS}/box-container`,
    props: z.strictObject({ title: shortText(), collapsible: z.boolean().optional() }),
    children: "nodes",
    minChildren: 1,
  },
  {
    name: "Accordion",
    category: "Layout",
    description: "A list of expandable panels, e.g. an FAQ. Children must be Accordion.Item.",
    importName: "Accordion",
    importPath: `${DS}/accordion`,
    props: z.strictObject({ title: shortText().optional() }),
    children: "nodes",
    allowedChildren: ["Accordion.Item"],
    minChildren: 1,
  },
  {
    name: "Accordion.Item",
    category: "Layout",
    description: "One expandable panel (e.g. a question). Its children are the answer content.",
    importName: "Accordion",
    importPath: `${DS}/accordion`,
    props: z.strictObject({ title: shortText(120) }),
    children: "nodes",
    allowedParents: ["Accordion"],
    minChildren: 1,
  },
  {
    name: "Divider",
    category: "Layout",
    description: "A horizontal line separating content.",
    importName: "Divider",
    importPath: `${DS}/divider`,
    props: z.strictObject({ lineStyle: z.enum(["solid", "dashed"]).optional() }),
    children: "none",
  },
];

// ---------- Navigation ----------
const navigation: ComponentDef[] = [
  {
    name: "Navbar",
    category: "Navigation",
    description: "Top navigation bar with page links (collapses to a menu on mobile). Use once, first child of Page.",
    importName: "Navbar",
    importPath: `${DS}/navbar`,
    props: z.strictObject({ links: z.array(link).min(1).max(6) }),
    children: "none",
    allowedParents: ["Page"],
    toLifeSG: (p) => ({
      props: {
        items: {
          desktop: (p.links as Link[]).map((l, i) => ({ id: `nav-${i + 1}`, children: l.label, href: l.href })),
        },
        masthead: false,
        hideNavBranding: true,
        // Default is fixed to the viewport top, which would cover the builder UI.
        fixed: false,
      },
    }),
  },
  {
    name: "Breadcrumb",
    category: "Navigation",
    description: "Shows where the page sits in the site hierarchy.",
    importName: "Breadcrumb",
    importPath: `${DS}/breadcrumb`,
    props: z.strictObject({ links: z.array(link).min(1).max(5) }),
    children: "none",
    toLifeSG: (p) => ({
      props: { links: (p.links as Link[]).map((l) => ({ children: l.label, href: l.href })) },
    }),
  },
  {
    name: "Footer",
    category: "Navigation",
    description: "Page footer with links and copyright. Use once, last child of Page.",
    importName: "Footer",
    importPath: `${DS}/footer`,
    props: z.strictObject({
      links: z.array(link).max(8).default([]),
      copyrightInfo: shortText(100).optional(),
    }),
    children: "none",
    allowedParents: ["Page"],
    toLifeSG: (p) => ({
      props: {
        links: [(p.links as Link[]).map((l) => ({ children: l.label, href: l.href }))],
        hideLogo: true,
        ...(p.copyrightInfo ? { copyrightInfo: p.copyrightInfo } : {}),
      },
    }),
  },
];

// ---------- Text ----------
const textStyles: [string, string][] = [
  ["HeadingXXL", "Hero title, at most once per page."],
  ["HeadingXL", "Page or hero heading."],
  ["HeadingLG", "Section heading."],
  ["HeadingMD", "Sub-section heading."],
  ["HeadingSM", "Card or small block heading."],
  ["HeadingXS", "Small label-like heading."],
  ["BodyBL", "Large intro / lead paragraph."],
  ["BodyMD", "Normal paragraph text."],
  ["BodySM", "Small supporting text, captions."],
];
const text: ComponentDef[] = [
  ...textStyles.map(
    ([variant, description]): ComponentDef => ({
      name: `Typography.${variant}`,
      category: "Text",
      description,
      importName: "Typography",
      importPath: `${DS}/typography`,
      props: z.strictObject({}),
      children: "text",
      minChildren: 1,
    }),
  ),
  {
    name: "Typography.LinkMD",
    category: "Text",
    description: "An inline text link.",
    importName: "Typography",
    importPath: `${DS}/typography`,
    props: z.strictObject({ href: z.string().max(200).default("#") }),
    children: "text",
    minChildren: 1,
  },
];

// ---------- Actions ----------
const buttonProps = z.strictObject({
  styleType: z.enum(["default", "secondary", "light", "link"]).optional(),
  danger: z.boolean().optional(),
});
const actions: ComponentDef[] = (
  [
    ["Default", "Standard button. Use styleType \"default\" for the main call to action, \"secondary\" for others."],
    ["Small", "Compact button, e.g. inside cards."],
    ["Large", "Large hero call-to-action button."],
  ] as const
).map(([size, description]) => ({
  name: `Button.${size}`,
  category: "Action",
  description,
  importName: "Button",
  importPath: `${DS}/button`,
  props: buttonProps,
  children: "text",
  minChildren: 1,
}));

// ---------- Forms ----------
const forms: ComponentDef[] = [
  {
    name: "Form.Input",
    category: "Form",
    description: "Single-line text field with a label.",
    importName: "Form",
    importPath: `${DS}/form`,
    props: z.strictObject({
      label: shortText(),
      placeholder: shortText().optional(),
      inputType: z.enum(["text", "email", "tel", "number", "password"]).default("text"),
    }),
    children: "none",
    toLifeSG: ({ inputType, ...rest }) => ({ props: { ...rest, type: inputType } }),
  },
  {
    name: "Form.Textarea",
    category: "Form",
    description: "Multi-line text field with a label, e.g. for messages or feedback.",
    importName: "Form",
    importPath: `${DS}/form`,
    props: z.strictObject({
      label: shortText(),
      placeholder: shortText().optional(),
      rows: z.number().int().min(2).max(10).optional(),
      maxLength: z.number().int().min(1).max(2000).optional(),
    }),
    children: "none",
  },
  {
    name: "Form.Select",
    category: "Form",
    description: "Dropdown with a label and a list of string options.",
    importName: "Form",
    importPath: `${DS}/form`,
    props: z.strictObject({
      label: shortText(),
      placeholder: shortText().optional(),
      options: z.array(shortText(60)).min(1).max(20),
    }),
    children: "none",
  },
  {
    name: "Form.DateInput",
    category: "Form",
    description: "Date field (day / month / year) with a label.",
    importName: "Form",
    importPath: `${DS}/form`,
    props: z.strictObject({ label: shortText() }),
    children: "none",
  },
  {
    name: "Toggle",
    category: "Form",
    description: 'A selectable option box (checkbox or radio style), e.g. "I agree to the terms" or a choice.',
    importName: "Toggle",
    importPath: `${DS}/toggle`,
    props: z.strictObject({
      label: shortText(120),
      type: z.enum(["checkbox", "radio"]).default("checkbox"),
      subLabel: shortText(120).optional(),
    }),
    children: "none",
    toLifeSG: ({ label, ...rest }) => ({ props: rest, text: label as string }),
  },
];

// ---------- Feedback / status ----------
const feedback: ComponentDef[] = [
  {
    name: "Alert",
    category: "Feedback",
    description: "A coloured message box for important information.",
    importName: "Alert",
    importPath: `${DS}/alert`,
    props: z.strictObject({ type: z.enum(["success", "warning", "error", "info", "description"]).default("info") }),
    children: "text",
    minChildren: 1,
  },
  {
    name: "Tag",
    category: "Feedback",
    description: "A small label for a status or category.",
    importName: "Tag",
    importPath: `${DS}/tag`,
    props: z.strictObject({ type: z.enum(["outline", "solid"]).default("solid"), colorType: colourType.optional() }),
    children: "text",
    minChildren: 1,
  },
  {
    name: "Pill",
    category: "Feedback",
    description: "A rounded label, e.g. for counts or highlights.",
    importName: "Pill",
    importPath: `${DS}/pill`,
    props: z.strictObject({ type: z.enum(["outline", "solid"]).default("solid"), colorType: colourType.optional() }),
    children: "text",
    minChildren: 1,
  },
  {
    name: "Timeline",
    category: "Feedback",
    description: "A vertical list of steps or events, e.g. how a process works.",
    importName: "Timeline",
    importPath: `${DS}/timeline`,
    props: z.strictObject({
      title: shortText().optional(),
      items: z
        .array(
          z.strictObject({
            title: shortText(),
            content: shortText(300),
            variant: z.enum(["completed", "current", "upcoming-active", "upcoming-inactive", "numeric"]).optional(),
          }),
        )
        .min(1)
        .max(10),
    }),
    children: "none",
  },
];

// ---------- catalog ----------
export const COMPONENT_DEFS: readonly ComponentDef[] = [
  page,
  ...layout,
  ...navigation,
  ...text,
  ...actions,
  ...forms,
  ...feedback,
];

export const CATALOG: ReadonlyMap<string, ComponentDef> = new Map(COMPONENT_DEFS.map((d) => [d.name, d]));

export const COMPONENT_NAMES: readonly string[] = COMPONENT_DEFS.map((d) => d.name);

/** Converts validated simplified props to real LifeSG props (used by renderer + codegen). */
export function toLifeSG(def: ComponentDef, props: Props): LifeSGOutput {
  return def.toLifeSG ? def.toLifeSG(props) : { props };
}

/** Compact, LLM-readable description of the catalog for the system prompt. */
export function catalogForPrompt(): string {
  return COMPONENT_DEFS.map((d) => {
    const schema = z.toJSONSchema(d.props, { io: "input" }) as {
      properties?: Record<string, unknown>;
      required?: string[];
    };
    const props = schema.properties && Object.keys(schema.properties).length ? JSON.stringify(schema.properties) : "none";
    const rules = [
      `children: ${d.children}`,
      d.allowedChildren && `only children: ${d.allowedChildren.join(", ")}`,
      d.allowedParents && `only inside: ${d.allowedParents.join(", ")}`,
      schema.required?.length && `required props: ${schema.required.join(", ")}`,
    ]
      .filter(Boolean)
      .join("; ");
    return `- ${d.name} [${d.category}] ${d.description}\n  props: ${props}\n  rules: ${rules}`;
  }).join("\n");
}
