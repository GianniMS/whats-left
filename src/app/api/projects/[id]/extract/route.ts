import {
  CANDIDATES,
  deadlineSchema,
  hasAiCredentials,
  MISSING_KEY_MESSAGE,
  requirementSchema,
  streamExtraction,
  withFallback,
  type Extraction,
} from "@/lib/ai";
import { loadDocument, textPart } from "@/lib/documents";
import { eventStream, jsonError } from "@/lib/http";
import { getProject, newId, replaceItems, updateProject, type NewItem } from "@/lib/queries";
import { logRun } from "@/lib/runs";
import { SAMPLE_CASE_NAME, sampleCase } from "@/lib/sample";
import { parseScanRequest } from "@/lib/scan-request";
import type { Item } from "@/lib/types";

export const maxDuration = 300;

const DEFAULT_NAME = "Untitled project";

export async function POST(request: Request, { params }: RouteContext<"/api/projects/[id]/extract">) {
  if (!hasAiCredentials) return jsonError(MISSING_KEY_MESSAGE, 503);

  const { id: projectId } = await params;
  const project = await getProject(projectId);
  if (!project) return jsonError("Project not found.", 404);

  const body = parseScanRequest(await request.json().catch(() => null), projectId);
  if (!body.success) return jsonError("Invalid request.", 400);
  const source = "sample" in body.data ? null : body.data.file;
  const fileName = source?.fileName ?? SAMPLE_CASE_NAME;

  return eventStream(async (send) => {
    send({ type: "status", message: "Reading the case…" });
    const document = source ? await loadDocument(source.pathname, source.fileName) : textPart(fileName, sampleCase());

    const startedAt = Date.now();
    const rows: NewItem[] = [];
    const emit = (row: NewItem) => {
      rows.push(row);
      send({ type: "item", item: row as Item });
    };
    const toDeadline = (d: Extraction["deadlines"][number], position: number): NewItem => ({
      id: newId(), projectId, kind: "deadline", position, status: "open",
      title: d.title, detail: d.detail, dueDate: d.dueDate, dueTime: d.dueTime, sourceQuote: d.sourceQuote,
    });
    const toRequirement = (r: Extraction["requirements"][number], position: number): NewItem => ({
      id: newId(), projectId, kind: "requirement", position, status: "open",
      title: r.title, detail: r.detail, category: r.category, priority: r.priority, sourceQuote: r.sourceQuote,
    });

    try {
      send({ type: "status", message: "Extracting requirements and deadlines…" });
      const { value, modelId } = await withFallback(async (candidate, onError) => {
        const result = streamExtraction(candidate, document, onError);

        // The object streams in field by field. Every array entry except the last
        // one is finished, so those can be shown while the model keeps writing.
        let deadlinesSent = 0;
        let requirementsSent = 0;
        for await (const partial of result.partialOutputStream) {
          const deadlines = partial.deadlines ?? [];
          const requirements = partial.requirements ?? [];
          const deadlinesReady = requirements.length > 0 ? deadlines.length : deadlines.length - 1;
          for (; deadlinesSent < deadlinesReady; deadlinesSent++) {
            const parsed = deadlineSchema.safeParse(deadlines[deadlinesSent]);
            if (parsed.success) emit(toDeadline(parsed.data, deadlinesSent));
          }
          for (; requirementsSent < requirements.length - 1; requirementsSent++) {
            const parsed = requirementSchema.safeParse(requirements[requirementsSent]);
            if (parsed.success) emit(toRequirement(parsed.data, 1000 + requirementsSent));
          }
        }
        return { output: await result.output, usage: await result.usage };
      }, () => rows.length === 0);
      const { output, usage } = value;

      // The final output is schema-validated; it is the source of truth.
      const finalRows = [
        ...output.deadlines.map((d, i) => rows.find((r) => r.kind === "deadline" && r.position === i) ?? toDeadline(d, i)),
        ...output.requirements.map(
          (r, i) => rows.find((x) => x.kind === "requirement" && x.position === 1000 + i) ?? toRequirement(r, 1000 + i),
        ),
      ].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "deadline" ? -1 : 1));

      await replaceItems(projectId, finalRows);
      await updateProject(projectId, {
        name: project.name === DEFAULT_NAME ? output.title : project.name,
        summary: output.summary,
        caseFileName: fileName,
        casePathname: source?.pathname ?? null,
        workFileName: null,
        workPathname: null,
        comparedAt: null,
      });

      await logRun({ projectId, kind: "extract", model: modelId, startedAt, usage });
    } catch (error) {
      await logRun({ projectId, kind: "extract", model: CANDIDATES[0].id, startedAt }).catch(() => {});
      throw error;
    }

    send({ type: "done", project: (await getProject(projectId))! });
  });
}
