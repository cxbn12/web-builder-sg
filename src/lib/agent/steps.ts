import type { ThinkingStep } from "../types";
import type { NodeOutput } from "./state";

/**
 * Turns LangGraph node updates into user-facing "thinking steps".
 * Each emitted step is the full latest version of that step (the client
 * upserts by id), e.g. generate-1 active → generate-1 done.
 */
export class StepTracker {
  private active = new Map<string, ThinkingStep>();
  private attempt = 0;

  constructor(
    private readonly maxRetries: number,
    private readonly emit: (step: ThinkingStep) => void,
  ) {}

  start() {
    this.set({ id: "plan", label: "Understanding your request", status: "active" });
  }

  onUpdate(node: string, data: NodeOutput) {
    switch (node) {
      case "plan":
        this.set({
          id: "plan",
          label: `Planned the page: “${data.title ?? "Untitled"}”`,
          status: "done",
          detail: data.sections ?? [],
        });
        this.set({ id: "generate-1", label: "Composing LifeSG components", status: "active" });
        break;

      case "generate": {
        this.attempt = data.attempts ?? this.attempt + 1;
        const done = this.active.get(`generate-${this.attempt}`);
        this.set({ id: `generate-${this.attempt}`, label: done?.label ?? "Composed the page", status: "done" });
        this.set({ id: `validate-${this.attempt}`, label: "Checking components against the catalog", status: "active" });
        break;
      }

      case "validate": {
        const errors = data.errors ?? [];
        const willRetry = errors.length > 0 && this.attempt <= this.maxRetries;
        const issues = `${errors.length} issue${errors.length === 1 ? "" : "s"}`;
        this.set({
          id: `validate-${this.attempt}`,
          label: !errors.length
            ? "All components are valid"
            : willRetry
              ? `Found ${issues}`
              : `Found ${issues}, keeping the valid parts`,
          status: "done",
          detail: errors.slice(0, 5),
        });
        if (willRetry) {
          this.set({
            id: `generate-${this.attempt + 1}`,
            label: `Fixing ${issues} (attempt ${this.attempt + 1})`,
            status: "active",
          });
        } else {
          this.set({ id: "codegen", label: "Writing the React code", status: "active" });
        }
        break;
      }

      case "codegen":
        this.set({ id: "codegen", label: "Generated the React code", status: "done" });
        break;
    }
  }

  /** Marks whatever was running as failed. */
  fail(message: string) {
    for (const step of this.active.values()) {
      if (step.status === "active") this.set({ ...step, status: "error", detail: [message] });
    }
  }

  private set(step: ThinkingStep) {
    this.active.set(step.id, step);
    this.emit(step);
  }
}
