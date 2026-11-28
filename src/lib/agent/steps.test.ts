import { describe, expect, it } from "vitest";
import { createSSEParser, sseEvent } from "../sse";
import type { ThinkingStep } from "../types";
import { StepTracker } from "./steps";

/** Collects the latest version of each step, like the client does. */
function track(maxRetries: number) {
  const latest = new Map<string, ThinkingStep>();
  const tracker = new StepTracker(maxRetries, (s) => latest.set(s.id, s));
  return { tracker, steps: () => [...latest.values()] };
}

describe("StepTracker", () => {
  it("reports a clean run as all-done steps in order", () => {
    const { tracker, steps } = track(2);
    tracker.start();
    tracker.onUpdate("plan", { title: "Clean-up", sections: ["Hero", "Form"] });
    tracker.onUpdate("generate", { attempts: 1 });
    tracker.onUpdate("validate", { errors: [] });
    tracker.onUpdate("codegen", { code: "x" });

    expect(steps().map((s) => [s.id, s.status])).toEqual([
      ["plan", "done"],
      ["generate-1", "done"],
      ["validate-1", "done"],
      ["codegen", "done"],
    ]);
    expect(steps()[0]).toMatchObject({ label: "Planned the page: “Clean-up”", detail: ["Hero", "Form"] });
    expect(steps()[2].label).toBe("All components are valid");
  });

  it("adds a fix-up step when validation fails and retries remain", () => {
    const { tracker, steps } = track(1);
    tracker.start();
    tracker.onUpdate("plan", { title: "T", sections: [] });
    tracker.onUpdate("generate", { attempts: 1 });
    tracker.onUpdate("validate", { errors: ["a", "b"] });
    expect(steps().at(-1)).toMatchObject({ id: "generate-2", label: "Fixing 2 issues (attempt 2)", status: "active" });

    tracker.onUpdate("generate", { attempts: 2 });
    tracker.onUpdate("validate", { errors: ["a"] }); // out of retries
    expect(steps().find((s) => s.id === "validate-2")?.label).toBe("Found 1 issue, keeping the valid parts");
    expect(steps().at(-1)).toMatchObject({ id: "codegen", status: "active" });
  });

  it("marks the running step as failed", () => {
    const { tracker, steps } = track(2);
    tracker.start();
    tracker.fail("boom");
    expect(steps()[0]).toMatchObject({ id: "plan", status: "error", detail: ["boom"] });
  });
});

describe("SSE", () => {
  it("round-trips events even when chunks split mid-message", () => {
    const got: [string, unknown][] = [];
    const parser = createSSEParser((e, d) => got.push([e, d]));
    const text = sseEvent("step", { id: "plan", label: "a\nb" }) + sseEvent("result", { ok: true });
    for (let i = 0; i < text.length; i += 7) parser.push(text.slice(i, i + 7));
    expect(got).toEqual([
      ["step", { id: "plan", label: "a\nb" }],
      ["result", { ok: true }],
    ]);
  });
});
