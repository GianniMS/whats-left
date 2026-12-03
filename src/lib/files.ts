/** File rules shared by the drop zones and the upload endpoint. */

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
};

export const ACCEPT = Object.keys(FILE_TYPES)
  .map((ext) => `.${ext}`)
  .join(",");

export function extensionOf(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

export function mediaTypeOf(fileName: string): string | null {
  return FILE_TYPES[extensionOf(fileName)] ?? null;
}
