import { buildIcs } from "@/lib/calendar";
import { jsonError } from "@/lib/http";
import { getProject } from "@/lib/queries";

export async function GET(_request: Request, { params }: RouteContext<"/api/projects/[id]/calendar">) {
  const { id } = await params;
  const project = await getProject(id);
  if (!project) return jsonError("Project not found.", 404);

  const deadlines = project.items.filter((item) => item.kind === "deadline");
  const fileName = `${project.name.replace(/[^\w-]+/g, "-").toLowerCase() || "deadlines"}.ics`;
  return new Response(buildIcs(deadlines, project.name), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
