import { describe, expect, it } from "vitest";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { SAMPLE_PAGE } from "../sample-spec";
import { buildGraph, runAgent } from "./graph";
import { LLMConfigError, getMaxRetries, getModel } from "./llm";
import { extractJson } from "./nodes";

const PLAN = JSON.stringify({ title: "Health Screening", sections: ["Hero", "Form", "FAQ"] });
const GOOD = JSON.stringify(SAMPLE_PAGE.root);
const BAD = JSON.stringify({
  type: "Page",
  children: [{ type: "Layout.Content", children: [{ type: "Carousel" }, { type: "Typography.BodyMD", children: ["Hi"] }] }],
});

/** A fake LLM that replies with the given strings in order. */
const fake = (...responses: string[]) => new FakeListChatModel({ responses });

describe("agent graph", () => {
  it("plans, generates, validates and produces code on the happy path", async () => {
    const result = await runAgent("health screening page", buildGraph(fake(PLAN, GOOD), 2));
    expect(result.title).toBe("Health Screening");
    expect(result.warnings).toEqual([]);
    expect(result.root.type).toBe("Page");
    expect(result.code).toContain("export default function HealthScreeningPage()");
  });

  it("retries generation with the validator's errors, then succeeds", async () => {
    const graph = buildGraph(fake(PLAN, BAD, GOOD), 2);
    const visited: string[] = [];
    for await (const update of await graph.stream({ prompt: "x" }, { streamMode: "updates" })) {
      visited.push(...Object.keys(update));
    }
    expect(visited).toEqual(["plan", "generate", "validate", "generate", "validate", "codegen"]);
  });

  it("returns the cleaned page with warnings when retries run out", async () => {
    const result = await runAgent("x", buildGraph(fake(PLAN, BAD, BAD), 1));
    expect(result.warnings.join()).toMatch(/unknown component "Carousel"/);
    expect(JSON.stringify(result.root)).not.toContain("Carousel");
    expect(JSON.stringify(result.root)).toContain("Hi");
  });

  it("treats non-JSON replies as an error and retries", async () => {
    const result = await runAgent("x", buildGraph(fake(PLAN, "Sorry, I cannot do that", GOOD), 2));
    expect(result.warnings).toEqual([]);
  });

  it("fails clearly when the model never produces a usable page", async () => {
    await expect(runAgent("x", buildGraph(fake(PLAN, "nope", "nope"), 1))).rejects.toThrow(/did not produce a usable page/);
  });

  it("falls back to a default plan when the plan is not valid JSON", async () => {
    const result = await runAgent("x", buildGraph(fake("no plan", GOOD), 2));
    expect(result.title).toBe("Generated page");
  });
});

describe("extractJson", () => {
  it("handles markdown fences and surrounding text", () => {
    expect(extractJson('Here you go:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it("returns undefined for non-JSON", () => {
    expect(extractJson("no json here")).toBeUndefined();
    expect(extractJson("{broken")).toBeUndefined();
  });
});

describe("llm config", () => {
  it("explains a missing API key", () => {
    expect(() => getModel({ LLM_PROVIDER: "anthropic" })).toThrow(LLMConfigError);
    expect(() => getModel({ LLM_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "k" })).toThrow(/ANTHROPIC_MODEL/);
    expect(() => getModel({ LLM_PROVIDER: "openai", OPENAI_API_KEY: "k" })).toThrow(/OPENAI_MODEL/);
    expect(() => getModel({ LLM_PROVIDER: "other" })).toThrow(/Unknown LLM_PROVIDER/);
  });
  it("clamps MAX_GENERATION_RETRIES", () => {
    expect(getMaxRetries({ MAX_GENERATION_RETRIES: "3" })).toBe(3);
    expect(getMaxRetries({ MAX_GENERATION_RETRIES: "99" })).toBe(2);
  });
});
