import type { UINode } from "./spec";

/** What the /api/generate endpoint returns when generation succeeds. */
export interface GenerateResult {
  title: string;
  root: UINode;
  code: string;
  /** Validation problems that remained after retries (bad parts were removed). */
  warnings: string[];
}

export type StepStatus = "active" | "done" | "error";

/** One "thinking step" shown while the agent works. */
export interface ThinkingStep {
  id: string;
  label: string;
  status: StepStatus;
  detail?: string[];
}

export type GenerateStatus = "idle" | "loading" | "success" | "error";

export const PROMPT_MAX_LENGTH = 2000;
