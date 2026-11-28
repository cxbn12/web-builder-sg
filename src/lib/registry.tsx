"use client";

import { Fragment, useState, type ElementType, type ReactNode } from "react";
import { Accordion } from "@lifesg/react-design-system/accordion";
import { Alert } from "@lifesg/react-design-system/alert";
import { BoxContainer } from "@lifesg/react-design-system/box-container";
import { Breadcrumb } from "@lifesg/react-design-system/breadcrumb";
import { Button } from "@lifesg/react-design-system/button";
import { Card } from "@lifesg/react-design-system/card";
import { Divider } from "@lifesg/react-design-system/divider";
import { Footer } from "@lifesg/react-design-system/footer";
import { Form } from "@lifesg/react-design-system/form";
import { Layout } from "@lifesg/react-design-system/layout";
import { Navbar } from "@lifesg/react-design-system/navbar";
import { Pill } from "@lifesg/react-design-system/pill";
import { Tag } from "@lifesg/react-design-system/tag";
import { Timeline } from "@lifesg/react-design-system/timeline";
import { Toggle } from "@lifesg/react-design-system/toggle";
import { Typography } from "@lifesg/react-design-system/typography";

/*
 * Client-side half of the catalog: maps each catalog name to the real LifeSG
 * React component. A few form components are wrapped with local state so they
 * are interactive in the Preview (the Code view shows the plain component).
 */

function PreviewSelect(props: { label: string; placeholder?: string; options: string[] }) {
  const [selected, setSelected] = useState<string>();
  return <Form.Select<string, string> {...props} selectedOption={selected} onSelectOption={(option) => setSelected(option)} />;
}

function PreviewDateInput(props: { label: string }) {
  const [value, setValue] = useState<string>();
  return <Form.DateInput {...props} value={value} onChange={setValue} />;
}

function PreviewToggle({ type = "checkbox", ...props }: { type?: "checkbox" | "radio"; subLabel?: string; children: ReactNode }) {
  const [checked, setChecked] = useState(false);
  return (
    <Toggle {...props} type={type} checked={checked} onChange={() => setChecked((c) => (type === "radio" ? true : !c))} />
  );
}

export const REGISTRY: Readonly<Record<string, ElementType>> = {
  Page: Fragment,

  "Layout.Content": Layout.Content,
  "Layout.ColDiv": Layout.ColDiv,
  Card,
  BoxContainer,
  Accordion,
  "Accordion.Item": Accordion.Item,
  Divider,

  Navbar,
  Breadcrumb,
  Footer,

  "Typography.HeadingXXL": Typography.HeadingXXL,
  "Typography.HeadingXL": Typography.HeadingXL,
  "Typography.HeadingLG": Typography.HeadingLG,
  "Typography.HeadingMD": Typography.HeadingMD,
  "Typography.HeadingSM": Typography.HeadingSM,
  "Typography.HeadingXS": Typography.HeadingXS,
  "Typography.BodyBL": Typography.BodyBL,
  "Typography.BodyMD": Typography.BodyMD,
  "Typography.BodySM": Typography.BodySM,
  "Typography.LinkMD": Typography.LinkMD,

  "Button.Default": Button.Default,
  "Button.Small": Button.Small,
  "Button.Large": Button.Large,

  "Form.Input": Form.Input,
  "Form.Textarea": Form.Textarea,
  "Form.Select": PreviewSelect,
  "Form.DateInput": PreviewDateInput,
  Toggle: PreviewToggle,

  Alert,
  Tag,
  Pill,
  Timeline,
};
