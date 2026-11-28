import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOpenAI } from "@langchain/openai";

/** Thrown when the server is missing LLM settings; shown to the user as-is. */
export class LLMConfigError extends Error {}

type Env = Record<string, string | undefined>;

const MAX_TOKENS = 8192; // a full page spec is typically 2–6k tokens

/**
 * Creates the chat model from environment variables (server-side only).
 * LLM_PROVIDER=anthropic (default) | openai
 */
export function getModel(env: Env = process.env): BaseChatModel {
  const provider = (env.LLM_PROVIDER ?? "anthropic").toLowerCase();

  if (provider === "anthropic") {
    if (!env.ANTHROPIC_API_KEY) throw new LLMConfigError("ANTHROPIC_API_KEY is not set in .env.local");
    if (!env.ANTHROPIC_MODEL) throw new LLMConfigError("ANTHROPIC_MODEL is not set in .env.local");
    return new ChatAnthropic({
      apiKey: env.ANTHROPIC_API_KEY,
      model: env.ANTHROPIC_MODEL,
      maxTokens: MAX_TOKENS,
      maxRetries: 2,
    });
  }

  if (provider === "openai") {
    if (!env.OPENAI_API_KEY) throw new LLMConfigError("OPENAI_API_KEY is not set in .env.local");
    if (!env.OPENAI_MODEL) throw new LLMConfigError("OPENAI_MODEL is not set in .env.local");
    return new ChatOpenAI({
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL,
      maxTokens: MAX_TOKENS,
      maxRetries: 2,
    });
  }

  throw new LLMConfigError(`Unknown LLM_PROVIDER "${provider}" (use "anthropic" or "openai")`);
}

/** How many times the agent may regenerate after validation errors. */
export function getMaxRetries(env: Env = process.env): number {
  const n = Number(env.MAX_GENERATION_RETRIES ?? 2);
  return Number.isInteger(n) && n >= 0 && n <= 5 ? n : 2;
}
