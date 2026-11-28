import { END, START, StateGraph } from "@langchain/langgraph";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { GenerateResult } from "../types";
import { getMaxRetries, getModel } from "./llm";
import { createNodes } from "./nodes";
import { AgentState } from "./state";

/**
 *   START → plan → generate → validate ─┬─(errors & retries left)→ generate
 *                                       └─(ok or out of retries)──→ codegen → END
 */
export function buildGraph(model: BaseChatModel = getModel(), maxRetries: number = getMaxRetries()) {
  const nodes = createNodes(model, maxRetries);

  return new StateGraph(AgentState)
    .addNode("plan", nodes.plan)
    .addNode("generate", nodes.generate)
    .addNode("validate", nodes.validate)
    .addNode("codegen", nodes.codegen)
    .addEdge(START, "plan")
    .addEdge("plan", "generate")
    .addEdge("generate", "validate")
    .addConditionalEdges("validate", nodes.route, ["generate", "codegen"])
    .addEdge("codegen", END)
    .compile();
}

export type AgentGraph = ReturnType<typeof buildGraph>;

/** Runs the whole graph and returns the final result (no streaming). */
export async function runAgent(prompt: string, graph: AgentGraph = buildGraph()): Promise<GenerateResult> {
  const final = await graph.invoke({ prompt });
  if (!final.spec) throw new Error("No page was generated.");
  return { title: final.title, root: final.spec, code: final.code, warnings: final.warnings ?? [] };
}
