"use client";

import { Layout } from "@lifesg/react-design-system/layout";
import { Typography } from "@lifesg/react-design-system/typography";
import { PromptPanel } from "@/components/PromptPanel";
import { ResultsPanel } from "@/components/ResultsPanel";
import { useGenerate } from "@/hooks/useGenerate";

/**
 * Builder screen.
 * Desktop (lg+, 12-col grid): prompt 4 cols | results 8 cols.
 * Tablet & mobile (8-col grid): prompt and results stacked full width.
 */
export default function BuilderPage() {
  const { status, steps, result, error, resultId, generate, cancel } = useGenerate();

  return (
    <Layout.Content type="grid" style={{ paddingTop: "2rem", paddingBottom: "2rem", rowGap: "1.5rem" }}>
      <Layout.ColDiv xxsCols={8} xsCols={8} smCols={8} mdCols={8} lgCols={12} xlCols={12} xxlCols={12}>
        <Typography.HeadingLG>Web Builder SG</Typography.HeadingLG>
        <Typography.BodyMD>Generate a website layout from a prompt, built with the LifeSG Design System.</Typography.BodyMD>
      </Layout.ColDiv>

      <Layout.ColDiv xxsCols={8} xsCols={8} smCols={8} mdCols={8} lgCols={4} xlCols={4} xxlCols={4}>
        <PromptPanel loading={status === "loading"} onGenerate={generate} onCancel={cancel} />
      </Layout.ColDiv>

      <Layout.ColDiv xxsCols={8} xsCols={8} smCols={8} mdCols={8} lgCols={8} xlCols={8} xxlCols={8}>
        <ResultsPanel status={status} steps={steps} result={result} error={error} resultId={resultId} />
      </Layout.ColDiv>
    </Layout.Content>
  );
}
