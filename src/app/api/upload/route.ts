import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { connection } from "next/server";
import { FILE_TYPES, MAX_FILE_BYTES, mediaTypeOf } from "@/lib/files";
import { jsonError } from "@/lib/http";
import { saveLocalUpload, usesBlob } from "@/lib/storage";

/** Tells the browser where uploads go: Blob storage, or this server's disk. */
export async function GET() {
  await connection();
  return Response.json({ target: usesBlob ? "blob" : "local" });
}

/**
 * Blob storage: files go from the browser straight to the private store; this
 * route only hands out a short-lived, single-path upload token. That keeps
 * large PDFs out of the function's 4.5 MB request limit.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!mediaTypeOf(pathname)) throw new Error("Unsupported file type.");
        return {
          allowedContentTypes: Object.values(FILE_TYPES),
          maximumSizeInBytes: MAX_FILE_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Upload failed.", 400);
  }
}

/** Local storage: the file is the request body, saved under ./.data/uploads. */
export async function PUT(request: Request) {
  if (usesBlob) return jsonError("Uploads go to Blob storage on this server.", 405);

  const pathname = new URL(request.url).searchParams.get("pathname") ?? "";
  if (!mediaTypeOf(pathname)) return jsonError("Unsupported file type.", 400);

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > MAX_FILE_BYTES) return jsonError("That file is larger than 25 MB.", 413);
  if (!(await saveLocalUpload(pathname, bytes))) return jsonError("Invalid upload path.", 400);
  return Response.json({ pathname });
}
