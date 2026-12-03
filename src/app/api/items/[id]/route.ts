import { z } from "zod";
import { jsonError } from "@/lib/http";
import { updateItem } from "@/lib/queries";

const patchSchema = z.object({ status: z.enum(["open", "done", "partial", "missing"]) });

/** Manual override: tick something off (or back on) yourself. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/items/[id]">) {
  const { id } = await params;
  const body = patchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("Invalid status.", 400);
  const item = await updateItem(id, { status: body.data.status });
  return item ? Response.json(item) : jsonError("Item not found.", 404);
}
