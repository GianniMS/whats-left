import { CANDIDATES, hasAiCredentials, MISSING_KEY_MESSAGE, streamComparison, withFallback } from "@/lib/ai";
import { loadDocument, textPart } from "@/lib/documents";
import { eventStream, jsonError } from "@/lib/http";
import { getProject, updateItem, updateProject } from "@/lib/queries";
import { logRun } from "@/lib/runs";
import { SAMPLE_WORK_NAME, sampleWork } from "@/lib/sample";
import { parseScanRequest } from "@/lib/scan-request";

export const maxDuration = 300;

export async function POST(request: Request, { params }: RouteContext<"/api/projects/[id]/compare">) {
  if (!hasAiCredentials) return jsonError(MISSING_KEY_MESSAGE, 503);

  const { id: projectId } = await params;
  const project = await getProject(projectId);
  if (!project) return jsonError("Project not found.", 404);

  const requirements = project.items.filter((item) => item.kind === "requirement");
  if (requirements.length === 0) return jsonError("Add a case first, so there is something to compare against.", 409);

  const body = parseScanRequest(await request.json().catch(() => null), projectId);
  if (!body.success) return jsonError("Invalid request.", 400);
  const source = "sample" in body.data ? null : body.data.file;
  const fileName = source?.fileName ?? SAMPLE_WORK_NAME;

  return eventStream(async (send) => {
    send({ type: "status", message: "Reading your work…" });
    const work = source ? await loadDocument(source.pathname, source.fileName) : textPart(fileName, sampleWork());

    // Short references (R1, R2, …) are cheaper and harder to garble than UUIDs.
    const byRef = new Map(requirements.map((item, i) => [`R${i + 1}`, item]));
    const refs = [...byRef].map(([ref, item]) => ({ ref, title: item.title, detail: item.detail }));

    const startedAt = Date.now();
    try {
      send({ type: "status", message: `Checking ${requirements.length} requirements…` });
      const seen = new Set<string>();
      const { value: usage, modelId } = await withFallback(async (candidate, onError) => {
        const result = streamComparison(candidate, refs, work, onError);
        for await (const verdict of result.elementStream) {
          const item = byRef.get(verdict.ref.trim().toUpperCase());
          if (!item || seen.has(item.id)) continue;
          seen.add(item.id);
          const patch = {
            status: verdict.status,
            evidence: verdict.evidence,
            nextStep: verdict.status === "done" ? null : verdict.nextStep,
          };
          await updateItem(item.id, patch);
          send({ type: "verdict", itemId: item.id, ...patch });
        }
        return result.usage;
      }, () => seen.size === 0);

      await updateProject(projectId, {
        workFileName: fileName,
        workPathname: source?.pathname ?? null,
        comparedAt: new Date(),
      });

      await logRun({ projectId, kind: "compare", model: modelId, startedAt, usage });
    } catch (error) {
      await logRun({ projectId, kind: "compare", model: CANDIDATES[0].id, startedAt }).catch(() => {});
      throw error;
    }

    send({ type: "done", project: (await getProject(projectId))! });
  });
}
