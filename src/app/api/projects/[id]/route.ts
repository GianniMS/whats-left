import { z } from "zod";
import { jsonError } from "@/lib/http";
import { deleteProject, getProject, updateProject } from "@/lib/queries";

export async function GET(_request: Request, { params }: RouteContext<"/api/projects/[id]">) {
  const { id } = await params;
  const project = await getProject(id);
  return project ? Response.json(project) : jsonError("Project not found.", 404);
}

const patchSchema = z.object({ name: z.string().trim().min(1).max(80) });

export async function PATCH(request: Request, { params }: RouteContext<"/api/projects/[id]">) {
  const { id } = await params;
  const body = patchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("A project needs a name.", 400);
  await updateProject(id, { name: body.data.name });
  const project = await getProject(id);
  return project ? Response.json(project) : jsonError("Project not found.", 404);
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/projects/[id]">) {
  const { id } = await params;
  await deleteProject(id);
  return new Response(null, { status: 204 });
}
