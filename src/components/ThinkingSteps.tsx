"use client";

import { Timeline } from "@lifesg/react-design-system/timeline";
import { Typography } from "@lifesg/react-design-system/typography";
import type { ThinkingStep } from "@/lib/types";

const VARIANT = { active: "current", done: "completed", error: "error" } as const;

/** Shows the agent's steps live, using the LifeSG Timeline. */
export function ThinkingSteps({ steps }: { steps: ThinkingStep[] }) {
  if (!steps.length) return null;

  return (
    <Timeline
      items={steps.map((step) => ({
        title: step.label,
        variant: VARIANT[step.status],
        content: (
          <>
            {step.status === "active" && <Typography.BodySM>Working…</Typography.BodySM>}
            {step.detail?.map((line, i) => (
              <Typography.BodySM key={i}>{line}</Typography.BodySM>
            ))}
          </>
        ),
      }))}
    />
  );
}
