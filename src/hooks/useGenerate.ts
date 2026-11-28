"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSSEParser } from "@/lib/sse";
import type { GenerateResult, GenerateStatus, ThinkingStep } from "@/lib/types";

export interface UseGenerate {
  status: GenerateStatus;
  steps: ThinkingStep[];
  result: GenerateResult | null;
  error: string | null;
  /** Increments per successful result; use as a React key to reset the preview. */
  resultId: number;
  generate: (prompt: string) => void;
  /** Stops the current run; the previous result (if any) stays visible. */
  cancel: () => void;
}

/**
 * Generation state machine: idle → loading → success | error.
 * POSTs the prompt to /api/generate and reads the SSE stream of thinking
 * steps, then the final result. Starting a new run cancels the previous one.
 */
export function useGenerate(): UseGenerate {
  const [status, setStatus] = useState<GenerateStatus>("idle");
  const [steps, setSteps] = useState<ThinkingStep[]>([]);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultId, setResultId] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const hasResultRef = useRef(false);

  // Cancel any in-flight request when the page unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);

  const generate = useCallback(async (prompt: string) => {
    if (!prompt.trim()) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const isCurrent = () => abortRef.current === ctrl && !ctrl.signal.aborted;

    setStatus("loading");
    setSteps([]);
    setError(null);

    const fail = (message: string) => {
      if (!isCurrent()) return;
      setError(message);
      setStatus("error");
    };

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        return fail(body?.error ?? `Request failed (${res.status}).`);
      }

      let finished = false;
      const parser = createSSEParser((event, data) => {
        if (!isCurrent()) return;
        if (event === "step") {
          const step = data as ThinkingStep;
          setSteps((prev) =>
            prev.some((s) => s.id === step.id) ? prev.map((s) => (s.id === step.id ? step : s)) : [...prev, step],
          );
        } else if (event === "result") {
          finished = true;
          hasResultRef.current = true;
          setResult(data as GenerateResult);
          setResultId((id) => id + 1);
          setStatus("success");
        } else if (event === "error") {
          finished = true;
          fail((data as { message?: string }).message ?? "Generation failed.");
        }
      });

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parser.push(value);
      }
      if (!finished) fail("The connection closed before the page was ready. Please try again.");
    } catch (err) {
      if (ctrl.signal.aborted) return;
      fail(err instanceof Error ? err.message : "Network error. Please try again.");
    }
  }, []);

  const cancel = useCallback(() => {
    if (!abortRef.current) return;
    abortRef.current.abort(); // also cancels the server-side agent run
    abortRef.current = null;
    setSteps([]);
    setStatus(hasResultRef.current ? "success" : "idle");
  }, []);

  return { status, steps, result, error, resultId, generate, cancel };
}
