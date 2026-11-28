import { z } from "zod";
import { buildGraph } from "@/lib/agent/graph";
import { LLMConfigError, getMaxRetries, getModel } from "@/lib/agent/llm";
import type { NodeOutput } from "@/lib/agent/state";
import { StepTracker } from "@/lib/agent/steps";
import { sseEvent } from "@/lib/sse";
import { PROMPT_MAX_LENGTH, type GenerateResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120; // seconds (for hosts like Vercel)

const BodySchema = z.object({ prompt: z.string().trim().min(1).max(PROMPT_MAX_LENGTH) });

/**
 * POST /api/generate  { prompt }
 * → text/event-stream with events:
 *    step   ThinkingStep     (many; upsert by id)
 *    result GenerateResult   (once, on success)
 *    error  { message }      (once, on failure)
 */
export async function POST(req: Request) {
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: `Please enter a prompt (1–${PROMPT_MAX_LENGTH} characters).` }, { status: 400 });
  }

  const maxRetries = getMaxRetries();
  let graph: ReturnType<typeof buildGraph>;
  try {
    graph = buildGraph(getModel(), maxRetries);
  } catch (err) {
    if (err instanceof LLMConfigError) {
      return Response.json({ error: `The server is not configured: ${err.message}` }, { status: 500 });
    }
    throw err;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(sseEvent(event, data)));
        } catch {
          // client went away
        }
      };
      const tracker = new StepTracker(maxRetries, (step) => send("step", step));
      const final: NodeOutput = {};

      tracker.start();
      try {
        const updates = await graph.stream({ prompt: body.data.prompt }, { streamMode: "updates", signal: req.signal });
        for await (const update of updates) {
          for (const [node, data] of Object.entries(update) as [string, NodeOutput][]) {
            Object.assign(final, data);
            tracker.onUpdate(node, data);
          }
        }
        if (!final.spec || !final.code || !final.title) throw new Error("No page was generated.");

        const result: GenerateResult = { title: final.title, root: final.spec, code: final.code, warnings: final.warnings ?? [] };
        send("result", result);
      } catch (err) {
        if (!req.signal.aborted) {
          const message = toUserMessage(err);
          console.error("[api/generate]", err);
          tracker.fail(message);
          send("error", { message });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no", // disable proxy buffering so steps arrive live
    },
  });
}

function toUserMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/401|authentication|api[-_ ]?key/i.test(raw)) return "The LLM provider rejected the API key. Check .env.local.";
  if (/429|rate.?limit|overloaded/i.test(raw)) return "The LLM provider is busy or rate-limited. Please try again shortly.";
  return raw.length > 300 ? `${raw.slice(0, 300)}…` : raw;
}
