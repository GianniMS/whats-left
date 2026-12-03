import "server-only";
import type { ScanEvent } from "./types";

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

/**
 * Streams scan progress as newline-delimited JSON. The work runs inside the
 * stream, so the browser sees items the moment the model produces them.
 */
export function eventStream(run: (send: (event: ScanEvent) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ScanEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        await run(send);
      } catch (error) {
        console.error(error);
        send({ type: "error", message: friendlyError(error) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof Error && error.name === "DocumentError") return message;
  if (/credit card/i.test(message)) {
    return "The AI Gateway needs a payment method on file before it serves requests. Add one in the Vercel dashboard (AI Gateway), or set GOOGLE_GENERATIVE_AI_API_KEY or ANTHROPIC_API_KEY in .env.local.";
  }
  if (/quota|rate limit|resource.exhausted|429/i.test(message)) {
    return "The AI service is rate-limiting requests right now. Wait a minute and try again.";
  }
  if (/auth|api key|oidc|unauthenticated/i.test(message)) {
    return "The AI service rejected the request. Check the AI credentials in .env.local.";
  }
  return "The scan failed. Please try again.";
}
