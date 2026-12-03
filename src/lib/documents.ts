import "server-only";
import type { FilePart, TextPart } from "ai";
import { extensionOf, mediaTypeOf } from "./files";
import { readUpload } from "./storage";

export type DocumentPart = TextPart | FilePart;

export class DocumentError extends Error {
  name = "DocumentError";
}

/**
 * Turns an uploaded file into something the model can read.
 * PDFs go to the model as-is (it reads layout, tables and scans natively);
 * Word files are flattened to text; plain text passes straight through.
 */
export async function loadDocument(pathname: string, fileName: string): Promise<DocumentPart> {
  const mediaType = mediaTypeOf(fileName);
  if (!mediaType) {
    throw new DocumentError(`"${fileName}" is not a supported file type. Use PDF, DOCX, TXT or MD.`);
  }

  const bytes = await readUpload(pathname);
  if (!bytes) {
    throw new DocumentError(`Could not find the uploaded file "${fileName}". Try uploading it again.`);
  }

  switch (extensionOf(fileName)) {
    case "pdf":
      return { type: "file", mediaType, data: bytes, filename: fileName };
    case "docx": {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ buffer: bytes });
      return textPart(fileName, value);
    }
    default:
      return textPart(fileName, bytes.toString("utf8"));
  }
}

export function textPart(fileName: string, text: string): TextPart {
  if (!text.trim()) {
    throw new DocumentError(`"${fileName}" appears to be empty.`);
  }
  return { type: "text", text: `<document name="${fileName}">\n${text}\n</document>` };
}
