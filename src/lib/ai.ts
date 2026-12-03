import "server-only";
import { anthropic } from "@ai-sdk/anthropic";
import { google } from "@ai-sdk/google";
import { Output, streamText, type LanguageModel, type ModelMessage } from "ai";
import { z } from "zod";
import type { DocumentPart } from "./documents";

export interface Candidate {
  id: string;
  model: LanguageModel;
}

/**
 * Which provider serves the model calls is decided by the credentials present:
 * an Anthropic key, a Google key (Gemini has a free tier), or otherwise the
 * Vercel AI Gateway. Each provider lists a primary model and a lighter one to
 * fall back to when the primary is overloaded. Prompts and schemas are shared.
 */
function resolveCandidates(): Candidate[] {
  const override = process.env.AI_MODEL;
  const pick = <T extends LanguageModel>(ids: string[], create: (id: string) => T) =>
    [...new Set(override ? [override, ...ids] : ids)].map((id) => ({ id, model: create(id) }));

  if (process.env.ANTHROPIC_API_KEY) return pick(["claude-sonnet-5-5", "claude-haiku-5-5"], anthropic);
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) return pick(["gemini-flash-latest", "gemini-flash-lite-latest"], google);
  return pick(["anthropic/claude-sonnet-5.5", "anthropic/claude-haiku-5.5"], (id) => id);
}

export const CANDIDATES = resolveCandidates();

/** False on a fresh clone where no key has been added to .env.local yet. */
export const hasAiCredentials = Boolean(
  process.env.ANTHROPIC_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.AI_GATEWAY_API_KEY ||
    process.env.VERCEL_OIDC_TOKEN ||
    process.env.VERCEL,
);

export const MISSING_KEY_MESSAGE =
  "No AI key found. Add GOOGLE_GENERATIVE_AI_API_KEY or ANTHROPIC_API_KEY to .env.local and restart the server.";

const isOverloaded = (error: unknown) =>
  /high demand|overloaded|unavailable|rate limit|quota|resource.exhausted|\b(429|503|529)\b/i.test(
    error instanceof Error ? `${error.message} ${String((error as { statusCode?: number }).statusCode ?? "")}` : String(error),
  );

/**
 * Runs a scan on the primary model and moves to the next candidate when the
 * provider is overloaded. `untouched` says whether anything was streamed to the
 * user yet; once it has, switching models would duplicate results.
 */
export async function withFallback<T>(
  run: (candidate: Candidate, onError: OnStreamError) => Promise<T>,
  untouched: () => boolean,
): Promise<{ value: T; modelId: string }> {
  let lastError: unknown;
  for (const candidate of CANDIDATES) {
    let cause: unknown;
    try {
      return { value: await run(candidate, (error) => (cause ??= error)), modelId: candidate.id };
    } catch (error) {
      lastError = cause ?? error;
      if (!isOverloaded(lastError) || !untouched()) break;
      console.warn(`ai: ${candidate.id} is overloaded, trying the next model`);
    }
  }
  throw lastError;
}

/**
 * A streaming call reports provider failures through a callback instead of
 * throwing them, so callers collect the real cause here.
 */
export type OnStreamError = (error: unknown) => void;

// ---------------------------------------------------------------------------
// Extract: case document -> requirements + deadlines
// ---------------------------------------------------------------------------

const requirementSchema = z.object({
  title: z.string().describe("Short imperative label, max ~8 words"),
  detail: z.string().describe("One or two sentences with the concrete criteria (numbers, limits, formats)"),
  category: z.string().describe("Deliverable or theme this belongs to, 1-2 words, e.g. Report, Prototype, Testing"),
  priority: z.enum(["must", "should", "nice"]).describe("must = mandatory, should = expected, nice = optional/bonus"),
  sourceQuote: z.string().describe("Verbatim sentence or phrase from the case that states this requirement"),
});

const deadlineSchema = z.object({
  title: z.string().describe("What is due or happening"),
  detail: z.string().nullable().describe("Where/how to hand in, duration, location; null if not stated"),
  dueDate: z.string().describe("Date as YYYY-MM-DD"),
  dueTime: z.string().nullable().describe("Time as HH:MM in 24h, or null when no time is stated"),
  sourceQuote: z.string().describe("Verbatim sentence or phrase from the case that states this deadline"),
});

const extractionSchema = z.object({
  title: z.string().describe("Short name for this case/assignment, max 5 words"),
  summary: z.string().describe("One sentence: what has to be made, and for whom"),
  deadlines: z.array(deadlineSchema),
  requirements: z.array(requirementSchema),
});

export type Extraction = z.infer<typeof extractionSchema>;
export { requirementSchema, deadlineSchema };

const EXTRACT_SYSTEM = `You read assignment briefs, case descriptions and project specifications, and turn them into a checklist a student or professional can work from.

Extract two things from the document:

1. Requirements: everything the reader must deliver, include or comply with. Split compound requirements so each item can be checked off independently, but keep a threshold together with the thing it applies to (for example "at least 12 user stories" is one item). Include formal constraints such as page limits, file formats, language and citation style. Skip background information and grading weights unless they impose something the reader must do.

2. Deadlines: every dated moment, such as hand-ins, presentations, demos and reviews. Resolve dates to YYYY-MM-DD. When the year is missing, pick the first occurrence on or after today. Leave out a deadline when the document gives no way to work out a calendar date.

Each source quote must be copied verbatim from the document so the reader can verify it.
Write titles, details and the summary in the language of the document.`;

export function streamExtraction(candidate: Candidate, document: DocumentPart, onError: OnStreamError) {
  const today = new Date().toISOString().slice(0, 10);
  return streamText({
    model: candidate.model,
    maxRetries: 1,
    system: EXTRACT_SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          document,
          { type: "text", text: `Today is ${today}. Extract the requirements and deadlines from this case.` },
        ],
      },
    ] satisfies ModelMessage[],
    output: Output.object({ schema: extractionSchema }),
    onError: ({ error }) => onError(error),
  });
}

// ---------------------------------------------------------------------------
// Compare: requirements + the user's own work -> a verdict per requirement
// ---------------------------------------------------------------------------

const verdictSchema = z.object({
  ref: z.string().describe("The requirement reference exactly as given, e.g. R3"),
  status: z.enum(["done", "partial", "missing"]),
  evidence: z
    .string()
    .describe("One sentence on what in the work supports this verdict; quote or point to the section when you can"),
  nextStep: z
    .string()
    .nullable()
    .describe("For partial or missing: the single most useful concrete action to finish it. null when done"),
});

const COMPARE_SYSTEM = `You check a piece of work against a list of requirements, and tell its author exactly what is left to do. The author will act on your verdicts, so they need to be accurate and specific rather than encouraging.

For every requirement return one verdict:
- done: the work clearly satisfies it, including any stated threshold.
- partial: the work addresses it but falls short of a threshold, is incomplete, or announces it as still to do.
- missing: the work does not address it.

Judge only on what is in the work. Check numeric thresholds literally: if 3 interviews are required and the work has 2, that is partial. A requirement the document itself cannot prove (such as a spoken presentation) is missing unless the work shows it has been prepared.

Return exactly one verdict per requirement, in the given order, using the given references.
Write evidence and next steps in the language of the work.`;

interface RequirementRef {
  ref: string;
  title: string;
  detail: string | null;
}

export function streamComparison(
  candidate: Candidate,
  requirements: RequirementRef[],
  work: DocumentPart,
  onError: OnStreamError,
) {
  const list = requirements
    .map((r) => `${r.ref}: ${r.title}${r.detail ? ` — ${r.detail}` : ""}`)
    .join("\n");

  return streamText({
    model: candidate.model,
    maxRetries: 1,
    system: COMPARE_SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: `<requirements>\n${list}\n</requirements>\n\nThe work to check follows.` },
          work,
          { type: "text", text: "Give a verdict for each requirement." },
        ],
      },
    ] satisfies ModelMessage[],
    output: Output.array({ element: verdictSchema }),
    onError: ({ error }) => onError(error),
  });
}
