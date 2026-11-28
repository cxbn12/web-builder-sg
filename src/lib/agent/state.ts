import { Annotation } from "@langchain/langgraph";
import type { UINode } from "../spec";

/** Shared state passed between the LangGraph nodes. */
export const AgentState = Annotation.Root({
  /** The user's prompt (input). */
  prompt: Annotation<string>,

  // plan node
  title: Annotation<string>,
  sections: Annotation<string[]>,

  // generate node
  /** Raw model output of the latest attempt (sent back to the model on retry). */
  rawText: Annotation<string>,
  /** Parsed JSON of the latest attempt, or undefined if it was not valid JSON. */
  rawSpec: Annotation<unknown>,
  attempts: Annotation<number>({ reducer: (_, next) => next, default: () => 0 }),

  // validate node
  errors: Annotation<string[]>({ reducer: (_, next) => next, default: () => [] }),
  spec: Annotation<UINode | null>,

  // codegen node (output)
  code: Annotation<string>,
  warnings: Annotation<string[]>,
});

export type AgentStateType = typeof AgentState.State;
export type AgentUpdate = typeof AgentState.Update;
/** What a node actually returns / what `streamMode: "updates"` yields per node (plain values). */
export type NodeOutput = Partial<AgentStateType>;
