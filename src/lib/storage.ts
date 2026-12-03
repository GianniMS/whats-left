import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get } from "@vercel/blob";

/**
 * Where uploaded files live. With a Blob token they go to private Vercel Blob
 * storage; without one (a fresh clone) they are kept on disk in ./.data/uploads,
 * so the app runs without any cloud account.
 */
export const usesBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const LOCAL_ROOT = path.resolve(".data/uploads");

/** Maps an upload pathname to a file inside LOCAL_ROOT, or null when it points elsewhere. */
function localPath(pathname: string): string | null {
  const target = path.resolve(LOCAL_ROOT, pathname);
  return target.startsWith(LOCAL_ROOT + path.sep) ? target : null;
}

export async function saveLocalUpload(pathname: string, bytes: Uint8Array): Promise<boolean> {
  const target = localPath(pathname);
  if (!target) return false;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  return true;
}

/** The bytes of an uploaded file, or null when it does not exist. */
export async function readUpload(pathname: string): Promise<Buffer | null> {
  if (usesBlob) {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }
  const target = localPath(pathname);
  if (!target) return null;
  return readFile(target).catch(() => null);
}
