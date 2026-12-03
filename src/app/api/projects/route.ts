import { connection } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/http";
import { createProject, listProjects } from "@/lib/queries";

export async function GET() {
  await connection();
  return Response.json(await listProjects());
}

const createSchema = z.object({ name: z.string().trim().min(1).max(80) });

export async function POST(request: Request) {
  const body = createSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("A project needs a name.", 400);
  return Response.json(await createProject(body.data.name), { status: 201 });
}
