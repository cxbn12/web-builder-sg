import { z } from "zod";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, HumanMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import { generateCode } from "../codegen";
import { validateSpec } from "../validate";
import { PLAN_SYSTEM, fixPrompt, generateSystemPrompt, generateUserPrompt } from "./prompts";
import type { AgentStateType, AgentUpdate } from "./state";

const PlanSchema = z.object({
  title: z.string().min(1).max(80),
  sections: z.array(z.string().min(1).max(300)).min(1).max(8),
});

const NOT_JSON = "the response was not a valid JSON object; respond with only the JSON root node";

/**
 * The four graph nodes. Plan and generate call the LLM; validate and codegen
 * are deterministic. Returned as closures so tests can inject a fake model.
 */
export function createNodes(model: BaseChatModel, maxRetries: number) {
  /** LLM: prompt → page title + ordered section outline. */
  async function plan(state: AgentStateType): Promise<AgentUpdate> {
    const res = await model.invoke([
      new SystemMessage(PLAN_SYSTEM),
      new HumanMessage(`<user_request>\n${state.prompt}\n</user_request>`),
    ]);
    const parsed = PlanSchema.safeParse(extractJson(res.text));
    // A bad plan is not fatal: fall back to letting the generator decide.
    return parsed.success
      ? parsed.data
      : { title: "Generated page", sections: ["Sections that best fit the user's request"] };
  }

  /** LLM: plan → JSON component tree. On retry, the validator's errors are fed back. */
  async function generate(state: AgentStateType): Promise<AgentUpdate> {
    const messages: BaseMessage[] = [
      new SystemMessage(generateSystemPrompt()),
      new HumanMessage(generateUserPrompt(state.prompt, state.title, state.sections)),
    ];
    if (state.attempts > 0 && state.errors.length) {
      messages.push(new AIMessage(state.rawText), new HumanMessage(fixPrompt(state.errors)));
    }
    const res = await model.invoke(messages);
    return { rawText: res.text, rawSpec: extractJson(res.text), attempts: state.attempts + 1 };
  }

  /** Deterministic: check the tree against the component catalog. */
  function validate(state: AgentStateType): AgentUpdate {
    if (state.rawSpec === undefined) return { errors: [NOT_JSON], spec: null };
    const { errors, sanitized } = validateSpec(state.rawSpec);
    return { errors, spec: sanitized };
  }

  /** Router after validate: retry generation while errors remain and budget allows. */
  function route(state: AgentStateType): "generate" | "codegen" {
    return state.errors.length > 0 && state.attempts <= maxRetries ? "generate" : "codegen";
  }

  /** Deterministic: tree → JSX code. Leftover errors become user-visible warnings. */
  function codegen(state: AgentStateType): AgentUpdate {
    if (!state.spec) throw new Error("The model did not produce a usable page. Please try again or rephrase the prompt.");
    return { code: generateCode({ title: state.title, root: state.spec }), warnings: state.errors };
  }

  return { plan, generate, validate, route, codegen };
}

/** Extracts the JSON object from a model reply (tolerates ``` fences and stray text). */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
