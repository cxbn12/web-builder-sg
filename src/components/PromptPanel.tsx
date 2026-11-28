"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import styled from "styled-components";
import { Button } from "@lifesg/react-design-system/button";
import { Card } from "@lifesg/react-design-system/card";
import { Form } from "@lifesg/react-design-system/form";
import { Spacing } from "@lifesg/react-design-system/theme";
import { Typography } from "@lifesg/react-design-system/typography";
import { PROMPT_MAX_LENGTH } from "@/lib/types";

const EXAMPLES = [
  "A landing page for a community health screening event with a registration form and FAQ",
  "A grant application page with eligibility steps, an application form and contact details",
  "A volunteer sign-up page for a beach clean-up with the event schedule and a short form",
];

const STORAGE_KEY = "web-builder-sg:last-prompt";

interface PromptPanelProps {
  loading: boolean;
  onGenerate: (prompt: string) => void;
  onCancel: () => void;
}

export function PromptPanel({ loading, onGenerate, onCancel }: PromptPanelProps) {
  const [prompt, setPrompt] = useState("");
  const canSubmit = prompt.trim().length > 0 && !loading;

  // Restore the last prompt after a reload (after mount, so server and client HTML match).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setPrompt(saved);
    } catch {
      // storage unavailable (e.g. private mode): ignore
    }
  }, []);

  const submit = () => {
    if (!canSubmit) return;
    const text = prompt.trim();
    try {
      localStorage.setItem(STORAGE_KEY, text);
    } catch {
      // ignore
    }
    onGenerate(text);
  };

  // Ctrl/Cmd + Enter submits from inside the textarea.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <Card>
      <Stack>
        <Typography.HeadingSM>Describe your page</Typography.HeadingSM>
        <Form.Textarea
          label={{ children: "Prompt", subtitle: "What should the page contain? Press Ctrl/⌘ + Enter to generate." }}
          placeholder="e.g. A landing page for a library event with a sign-up form"
          rows={8}
          maxLength={PROMPT_MAX_LENGTH}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={loading}
        />
        <Actions>
          <Button.Default onClick={submit} disabled={!canSubmit} loading={loading}>
            {loading ? "Generating…" : "Generate"}
          </Button.Default>
          {loading && (
            <Button.Default styleType="secondary" onClick={onCancel}>
              Stop
            </Button.Default>
          )}
        </Actions>

        <Typography.BodySM weight="semibold">Or try an example</Typography.BodySM>
        {EXAMPLES.map((example) => (
          <Button.Small key={example} styleType="light" disabled={loading} onClick={() => setPrompt(example)}>
            {example}
          </Button.Small>
        ))}
      </Stack>
    </Card>
  );
}

const Actions = styled.div`
  display: flex;
  gap: ${Spacing["spacing-8"]};

  & > button {
    flex: 1;
  }
`;

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${Spacing["spacing-16"]};

  /* example buttons: let long text wrap instead of overflowing */
  & > button {
    height: auto;
    white-space: normal;
    text-align: left;
  }
`;
