/**
 * Runs the agent once from the terminal against the real LLM.
 *   npm run agent:try -- "A landing page for a library reading club"
 * Prints each graph step as it finishes, then the generated code.
 */
import { buildGraph } from "../src/lib/agent/graph";
import { LLMConfigError } from "../src/lib/agent/llm";

const prompt = process.argv.slice(2).join(" ") || "A landing page for a community health screening event with a sign-up form";

async function main() {
  const graph = buildGraph();
  const started = Date.now();
  let code = "";

  console.log(`Prompt: ${prompt}\n`);
  for await (const update of await graph.stream({ prompt }, { streamMode: "updates" })) {
    for (const [node, data] of Object.entries(update) as [string, Record<string, unknown>][]) {
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      if (node === "plan") console.log(`[${secs}s] plan: "${data.title}"\n  - ${(data.sections as string[]).join("\n  - ")}`);
      if (node === "generate") console.log(`[${secs}s] generate: attempt ${data.attempts}, ${String(data.rawText).length} chars`);
      if (node === "validate") {
        const errors = data.errors as string[];
        console.log(`[${secs}s] validate: ${errors.length ? `${errors.length} error(s)\n  ! ${errors.slice(0, 5).join("\n  ! ")}` : "OK"}`);
      }
      if (node === "codegen") {
        code = data.code as string;
        console.log(`[${secs}s] codegen: ${code.split("\n").length} lines, ${(data.warnings as string[]).length} warning(s)`);
      }
    }
  }
  console.log(`\n${code}`);
}

main().catch((err) => {
  console.error(err instanceof LLMConfigError ? `Config error: ${err.message}` : err);
  process.exit(1);
});
