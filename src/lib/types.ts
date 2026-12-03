/** Shapes shared by the API and the client. */

export type ItemKind = "requirement" | "deadline";
export type ItemStatus = "open" | "done" | "partial" | "missing";
export type Priority = "must" | "should" | "nice";

export interface Item {
  id: string;
  projectId: string;
  kind: ItemKind;
  position: number;
  title: string;
  detail: string | null;
  category: string | null;
  priority: Priority | null;
  dueDate: string | null;
  dueTime: string | null;
  sourceQuote: string | null;
  status: ItemStatus;
  evidence: string | null;
  nextStep: string | null;
}

export interface AiRun {
  id: string;
  kind: "extract" | "compare";
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
  ok: number;
  createdAt: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: string;
  hasCase: boolean;
  hasWork: boolean;
  total: number;
  done: number;
  nextDeadline: string | null;
}

export interface ProjectDetail {
  id: string;
  name: string;
  summary: string | null;
  caseFileName: string | null;
  workFileName: string | null;
  comparedAt: string | null;
  createdAt: string;
  items: Item[];
  runs: AiRun[];
}

export interface UploadedFile {
  pathname: string;
  fileName: string;
}

/** Body for both scan endpoints: an uploaded file, or the built-in sample. */
export type ScanRequest = { sample: true } | { file: UploadedFile };

/** Events streamed (one JSON object per line) while a scan runs. */
export type ScanEvent =
  | { type: "status"; message: string }
  | { type: "item"; item: Item }
  | { type: "verdict"; itemId: string; status: ItemStatus; evidence: string | null; nextStep: string | null }
  | { type: "done"; project: ProjectDetail }
  | { type: "error"; message: string };
