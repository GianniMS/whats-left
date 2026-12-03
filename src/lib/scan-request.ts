import "server-only";
import { z } from "zod";

/** The pathname must sit inside this project's folder: no reading other projects' files. */
export function parseScanRequest(body: unknown, projectId: string) {
  const schema = z.union([
    z.object({ sample: z.literal(true) }),
    z.object({
      file: z.object({
        pathname: z.string().startsWith(`${projectId}/`).max(500),
        fileName: z.string().min(1).max(255),
      }),
    }),
  ]);
  return schema.safeParse(body);
}
