"use client";

import { useEffect, useState } from "react";
import styled from "styled-components";
import { Button } from "@lifesg/react-design-system/button";
import { Colour, Radius, Spacing } from "@lifesg/react-design-system/theme";

/** Read-only code block with a Copy button. */
export function CodeView({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // Clipboard may be blocked (e.g. insecure context); the code is still selectable.
    }
  };

  return (
    <Wrapper>
      <Toolbar>
        <Button.Small styleType="secondary" onClick={copy}>
          {copied ? "Copied" : "Copy code"}
        </Button.Small>
      </Toolbar>
      <Pre tabIndex={0} aria-label="Generated code">
        <code>{code}</code>
      </Pre>
    </Wrapper>
  );
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${Spacing["spacing-8"]};
`;

const Toolbar = styled.div`
  display: flex;
  justify-content: flex-end;
`;

const Pre = styled.pre`
  margin: 0;
  max-height: 70vh;
  overflow: auto;
  padding: ${Spacing["spacing-16"]};
  border-radius: ${Radius.md};
  background: ${Colour["bg-inverse"]};
  color: ${Colour["text-inverse"]};
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8125rem;
  line-height: 1.6;
  tab-size: 2;
`;
