"use client";

import { upload } from "@vercel/blob/client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_FILE_BYTES, mediaTypeOf } from "@/lib/files";
import type { Item, ItemStatus, ProjectDetail, ProjectSummary, ScanEvent, ScanRequest } from "@/lib/types";

export type ScanKind = "extract" | "compare";
export type Filter = "all" | "left" | "done";

interface Scan {
  kind: ScanKind;
  message: string;
}

interface AppState {
  projects: ProjectSummary[];
  loaded: boolean;
  activeId: string | null;
  details: Record<string, ProjectDetail>;
  scans: Record<string, Scan | undefined>;
  errors: Record<string, string | undefined>;
  filter: Filter;

  load: () => Promise<void>;
  select: (id: string) => Promise<void>;
  create: () => Promise<string>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  setFilter: (filter: Filter) => void;
  setItemStatus: (item: Item, status: ItemStatus) => Promise<void>;
  /** Runs a scan from a dropped file, or from the built-in sample document. */
  scan: (projectId: string, kind: ScanKind, source: File | "sample") => Promise<void>;
  dismissError: (projectId: string) => void;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `Request failed (${response.status})`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

/**
 * Uploads a file and returns the pathname it was stored under. The server says
 * whether files go straight to Blob storage or to its own disk (local setup).
 */
async function uploadFile(pathname: string, file: File, onProgress: (percentage: number) => void): Promise<string> {
  const { target } = await api<{ target: "blob" | "local" }>("/api/upload");
  const contentType = mediaTypeOf(file.name)!;

  if (target === "blob") {
    const blob = await upload(pathname, file, {
      access: "private",
      handleUploadUrl: "/api/upload",
      contentType,
      onUploadProgress: ({ percentage }) => onProgress(percentage),
    });
    return blob.pathname;
  }

  const response = await fetch(`/api/upload?pathname=${encodeURIComponent(pathname)}`, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: file,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "Upload failed.");
  return result.pathname;
}

/** Reads a newline-delimited JSON response, one event at a time. */
async function* readEvents(response: Response): AsyncGenerator<ScanEvent> {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as ScanEvent;
  }
  if (buffer.trim()) yield JSON.parse(buffer) as ScanEvent;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      const patchDetail = (id: string, update: (detail: ProjectDetail) => ProjectDetail) =>
        set((state) => (state.details[id] ? { details: { ...state.details, [id]: update(state.details[id]) } } : state));

      const setScan = (id: string, scan: Scan | undefined) => set((state) => ({ scans: { ...state.scans, [id]: scan } }));
      const setError = (id: string, error: string | undefined) =>
        set((state) => ({ errors: { ...state.errors, [id]: error } }));

      return {
        projects: [],
        loaded: false,
        activeId: null,
        details: {},
        scans: {},
        errors: {},
        filter: "all",

        load: async () => {
          const projects = await api<ProjectSummary[]>("/api/projects");
          const remembered = get().activeId;
          const activeId = projects.some((p) => p.id === remembered) ? remembered : (projects[0]?.id ?? null);
          set({ projects, loaded: true, activeId });
          if (activeId) await get().select(activeId);
        },

        select: async (id) => {
          set({ activeId: id });
          const detail = await api<ProjectDetail>(`/api/projects/${id}`);
          set((state) => ({ details: { ...state.details, [id]: detail } }));
        },

        create: async () => {
          const detail = await api<ProjectDetail>("/api/projects", {
            method: "POST",
            body: JSON.stringify({ name: "Untitled project" }),
          });
          set((state) => ({
            activeId: detail.id,
            details: { ...state.details, [detail.id]: detail },
            projects: [
              ...state.projects,
              { id: detail.id, name: detail.name, createdAt: detail.createdAt, hasCase: false, hasWork: false, total: 0, done: 0, nextDeadline: null },
            ],
          }));
          return detail.id;
        },

        rename: async (id, name) => {
          const trimmed = name.trim();
          if (!trimmed) return;
          patchDetail(id, (d) => ({ ...d, name: trimmed }));
          set((state) => ({ projects: state.projects.map((p) => (p.id === id ? { ...p, name: trimmed } : p)) }));
          await api(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify({ name: trimmed }) });
        },

        remove: async (id) => {
          await api(`/api/projects/${id}`, { method: "DELETE" });
          const projects = get().projects.filter((p) => p.id !== id);
          const activeId = get().activeId === id ? (projects[0]?.id ?? null) : get().activeId;
          set({ projects, activeId });
          if (activeId && !get().details[activeId]) await get().select(activeId);
        },

        setFilter: (filter) => set({ filter }),

        setItemStatus: async (item, status) => {
          const apply = (next: ItemStatus) =>
            patchDetail(item.projectId, (d) => ({
              ...d,
              items: d.items.map((i) => (i.id === item.id ? { ...i, status: next } : i)),
            }));
          apply(status);
          try {
            await api(`/api/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
            set({ projects: await api<ProjectSummary[]>("/api/projects") });
          } catch {
            apply(item.status);
          }
        },

        scan: async (projectId, kind, source) => {
          if (get().scans[projectId]) return;
          setError(projectId, undefined);

          try {
            let body: ScanRequest = { sample: true };
            if (source !== "sample") {
              if (!mediaTypeOf(source.name)) throw new Error("That file type isn't supported. Use a PDF, DOCX, TXT or MD file.");
              if (source.size > MAX_FILE_BYTES) throw new Error("That file is larger than 25 MB.");
              setScan(projectId, { kind, message: "Uploading…" });
              const pathname = await uploadFile(`${projectId}/${kind === "extract" ? "case" : "work"}/${source.name}`, source, (percentage) =>
                setScan(projectId, { kind, message: `Uploading… ${Math.round(percentage)}%` }),
              );
              body = { file: { pathname, fileName: source.name } };
            }

            setScan(projectId, { kind, message: "Starting…" });
            const response = await fetch(`/api/projects/${projectId}/${kind}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            if (!response.ok || !response.body) {
              const failure = await response.json().catch(() => null);
              throw new Error(failure?.error ?? "The scan could not start.");
            }

            // Clear what the scan is about to replace, so results visibly stream in.
            patchDetail(projectId, (d) =>
              kind === "extract"
                ? { ...d, items: [], workFileName: null, comparedAt: null }
                : {
                    ...d,
                    items: d.items.map((i) =>
                      i.kind === "requirement" ? { ...i, status: "open", evidence: null, nextStep: null } : i,
                    ),
                  },
            );

            for await (const event of readEvents(response)) {
              switch (event.type) {
                case "status":
                  setScan(projectId, { kind, message: event.message });
                  break;
                case "item":
                  patchDetail(projectId, (d) => ({ ...d, items: [...d.items, event.item] }));
                  break;
                case "verdict":
                  patchDetail(projectId, (d) => ({
                    ...d,
                    items: d.items.map((i) =>
                      i.id === event.itemId
                        ? { ...i, status: event.status, evidence: event.evidence, nextStep: event.nextStep }
                        : i,
                    ),
                  }));
                  break;
                case "done":
                  set((state) => ({ details: { ...state.details, [projectId]: event.project } }));
                  break;
                case "error":
                  throw new Error(event.message);
              }
            }
          } catch (error) {
            setError(projectId, error instanceof Error ? error.message : "Something went wrong.");
            // Whatever streamed in before the failure was not saved: show the saved state.
            await api<ProjectDetail>(`/api/projects/${projectId}`)
              .then((detail) => set((state) => ({ details: { ...state.details, [projectId]: detail } })))
              .catch(() => {});
          } finally {
            setScan(projectId, undefined);
            set({ projects: await api<ProjectSummary[]>("/api/projects").catch(() => get().projects) });
          }
        },

        dismissError: (projectId) => setError(projectId, undefined),
      };
    },
    {
      name: "whats-left",
      // Only UI preferences live in the browser; project data lives in Postgres.
      partialize: (state) => ({ activeId: state.activeId, filter: state.filter }),
      skipHydration: true,
    },
  ),
);
