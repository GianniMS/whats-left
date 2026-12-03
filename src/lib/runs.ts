import "server-only";
import { metric } from "@vercel/functions";
import { newId, recordRun } from "./queries";

interface Run {
  projectId: string;
  kind: "extract" | "compare";
  model: string;
  startedAt: number;
  /** Token counts of a finished call; leave out when the call failed. */
  usage?: { inputTokens?: number; outputTokens?: number };
}

/** Saves a model call to `ai_runs` and emits its latency and token metrics. */
export async function logRun({ projectId, kind, model, startedAt, usage }: Run) {
  const durationMs = Date.now() - startedAt;
  const tags = { kind, model, outcome: usage ? "ok" : "error" };
  metric("ai.scan.duration_ms", durationMs, tags);
  if (usage?.inputTokens != null) metric("ai.scan.input_tokens", usage.inputTokens, tags);
  if (usage?.outputTokens != null) metric("ai.scan.output_tokens", usage.outputTokens, tags);

  await recordRun({
    id: newId(),
    projectId,
    kind,
    model,
    durationMs,
    inputTokens: usage?.inputTokens ?? null,
    outputTokens: usage?.outputTokens ?? null,
    ok: usage ? 1 : 0,
  });
}
