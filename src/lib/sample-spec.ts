import type { GeneratedPage } from "./spec";

/**
 * A hand-written, valid spec. Used by tests and to build/check the Preview
 * and Code views before the LLM is connected.
 */
export const SAMPLE_PAGE: GeneratedPage = {
  title: "Community Health Screening",
  root: {
    type: "Page",
    children: [
      {
        type: "Navbar",
        props: {
          links: [
            { label: "Home", href: "#" },
            { label: "Locations", href: "#locations" },
            { label: "FAQ", href: "#faq" },
          ],
        },
      },
      {
        type: "Layout.Content",
        children: [
          { type: "Typography.HeadingXXL", children: ["Free Health Screening for Seniors"] },
          {
            type: "Typography.BodyBL",
            children: ["Check your blood pressure, blood sugar and cholesterol at a community centre near you."],
          },
          { type: "Alert", props: { type: "info" }, children: ["Registration closes on 31 December."] },
          { type: "Button.Large", children: ["Register now"] },
        ],
      },
      {
        type: "Layout.Content",
        props: { layout: "grid" },
        children: ["Quick", "Free", "Nearby"].map((title) => ({
          type: "Layout.ColDiv",
          props: { mobileCols: 8, desktopCols: 4 },
          children: [
            {
              type: "Card",
              children: [
                { type: "Typography.HeadingSM", children: [title] },
                { type: "Typography.BodyMD", children: [`${title} screening for residents aged 40 and above.`] },
              ],
            },
          ],
        })),
      },
      {
        type: "Layout.Content",
        children: [
          {
            type: "BoxContainer",
            props: { title: "Register your interest" },
            children: [
              { type: "Form.Input", props: { label: "Full name", placeholder: "e.g. Tan Ah Kow" } },
              { type: "Form.Input", props: { label: "Mobile number", inputType: "tel" } },
              { type: "Form.Select", props: { label: "Preferred location", options: ["Bedok", "Jurong", "Woodlands"] } },
              { type: "Form.DateInput", props: { label: "Preferred date" } },
              { type: "Toggle", props: { label: "I agree to be contacted about my screening" } },
              { type: "Button.Default", children: ["Submit"] },
            ],
          },
        ],
      },
      {
        type: "Layout.Content",
        children: [
          {
            type: "Accordion",
            props: { title: "Frequently asked questions" },
            children: [
              {
                type: "Accordion.Item",
                props: { title: "Do I need to fast before screening?" },
                children: [{ type: "Typography.BodyMD", children: ["Yes, please fast for 8 hours before your appointment."] }],
              },
            ],
          },
        ],
      },
      {
        type: "Footer",
        props: { links: [{ label: "Contact us", href: "#" }], copyrightInfo: "Web Builder SG demo" },
      },
    ],
  },
};
