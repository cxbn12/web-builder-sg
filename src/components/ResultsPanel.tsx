"use client";

import styled from "styled-components";
import { Accordion } from "@lifesg/react-design-system/accordion";
import { Alert } from "@lifesg/react-design-system/alert";
import { Card } from "@lifesg/react-design-system/card";
import { Tab } from "@lifesg/react-design-system/tab";
import { Border, Colour, Radius, Spacing } from "@lifesg/react-design-system/theme";
import { Typography } from "@lifesg/react-design-system/typography";
import type { UseGenerate } from "@/hooks/useGenerate";
import { CodeView } from "./CodeView";
import { SpecRenderer } from "./SpecRenderer";
import { ThinkingSteps } from "./ThinkingSteps";

type ResultsPanelProps = Pick<UseGenerate, "status" | "steps" | "result" | "error" | "resultId">;

export function ResultsPanel({ status, steps, result, error, resultId }: ResultsPanelProps) {
  const loading = status === "loading";

  return (
    <Card>
      <Stack aria-live="polite" aria-busy={loading}>
        {status === "error" && (
          <>
            <Alert type="error">{error ?? "Something went wrong. Please try again."}</Alert>
            <ThinkingSteps steps={steps} />
          </>
        )}

        {loading && (
          <Placeholder>
            <Typography.HeadingSM>Generating your page…</Typography.HeadingSM>
            <Typography.BodyMD>This usually takes 20–60 seconds.</Typography.BodyMD>
            <ThinkingSteps steps={steps} />
          </Placeholder>
        )}

        {status === "idle" && (
          <Placeholder $centered>
            <Typography.HeadingSM>Your page will appear here</Typography.HeadingSM>
            <Typography.BodyMD>
              Describe a page and press Generate. You will get a live preview built from LifeSG Design System
              components, and the code to go with it.
            </Typography.BodyMD>
          </Placeholder>
        )}

        {/* Keep showing the last result after an error. */}
        {result && !loading && (
          <>
            <Typography.HeadingSM>{result.title}</Typography.HeadingSM>
            {result.warnings.length > 0 && (
              <Alert type="warning">
                {`Some generated parts were invalid and were left out (${result.warnings.length}). ` +
                  "Try generating again for a fuller page."}
              </Alert>
            )}
            {/* key: every new result opens on the Preview tab */}
            <Tab key={resultId} initialActive={0}>
              <Tab.Item title="Preview">
                <PreviewFrame>
                  <SpecRenderer key={resultId} root={result.root} />
                </PreviewFrame>
              </Tab.Item>
              <Tab.Item title="Code">
                <TabBody>
                  <CodeView code={result.code} />
                </TabBody>
              </Tab.Item>
            </Tab>
            {status === "success" && steps.length > 0 && (
              <Accordion>
                <Accordion.Item title="How this page was generated" type="small" expanded={false}>
                  <ThinkingSteps steps={steps} />
                </Accordion.Item>
              </Accordion>
            )}
          </>
        )}
      </Stack>
    </Card>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${Spacing["spacing-16"]};
  min-width: 0;
`;

const Placeholder = styled.div<{ $centered?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${Spacing["spacing-8"]};
  padding: ${Spacing["spacing-32"]} ${Spacing["spacing-16"]};
  text-align: ${(p) => (p.$centered ? "center" : "left")};
`;

const TabBody = styled.div`
  padding-top: ${Spacing["spacing-16"]};
`;

/** Visually separates the generated site from the builder chrome. */
const PreviewFrame = styled.div`
  margin-top: ${Spacing["spacing-16"]};
  ${Border.Util.solid({ thickness: Border["width-010"], colour: Colour.border, radius: Radius.md })}
  background: ${Colour.bg};
  overflow: hidden;
`;
