import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { AiRun, Item, ProjectDetail, ProjectSummary } from "./types";

const { projects, items, aiRuns } = schema;

export const newId = () => crypto.randomUUID();

type ItemRow = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;

const toItem = (row: ItemRow): Item => row as Item;

export async function listProjects(): Promise<ProjectSummary[]> {
  const db = await getDb();
  const rows = await db.query.projects.findMany({
    orderBy: asc(projects.createdAt),
    with: { items: { columns: { kind: true, status: true, dueDate: true } } },
  });
  const today = new Date().toISOString().slice(0, 10);

  return rows.map((p) => {
    const requirements = p.items.filter((i) => i.kind === "requirement");
    const upcoming = p.items
      .filter((i) => i.kind === "deadline" && i.status !== "done" && i.dueDate && i.dueDate >= today)
      .map((i) => i.dueDate!)
      .sort();
    return {
      id: p.id,
      name: p.name,
      createdAt: p.createdAt.toISOString(),
      hasCase: Boolean(p.caseFileName),
      hasWork: Boolean(p.workFileName),
      total: requirements.length,
      done: requirements.filter((i) => i.status === "done").length,
      nextDeadline: upcoming[0] ?? null,
    };
  });
}

export async function getProject(id: string): Promise<ProjectDetail | null> {
  const db = await getDb();
  const p = await db.query.projects.findFirst({
    where: eq(projects.id, id),
    with: {
      items: { orderBy: asc(items.position) },
      runs: { orderBy: desc(aiRuns.createdAt), limit: 5 },
    },
  });
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    summary: p.summary,
    caseFileName: p.caseFileName,
    workFileName: p.workFileName,
    comparedAt: p.comparedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    items: p.items.map(toItem),
    runs: p.runs.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }) as AiRun),
  };
}

export async function createProject(name: string): Promise<ProjectDetail> {
  const db = await getDb();
  const id = newId();
  await db.insert(projects).values({ id, name });
  return (await getProject(id))!;
}

export async function updateProject(id: string, patch: Partial<typeof projects.$inferInsert>) {
  const db = await getDb();
  await db.update(projects).set(patch).where(eq(projects.id, id));
}

export async function deleteProject(id: string) {
  const db = await getDb();
  await db.delete(projects).where(eq(projects.id, id));
}

/** A new case replaces everything that was derived from the previous one. */
export async function replaceItems(projectId: string, rows: NewItem[]) {
  const db = await getDb();
  await db.delete(items).where(eq(items.projectId, projectId));
  if (rows.length) await db.insert(items).values(rows);
}

export async function updateItem(id: string, patch: Partial<NewItem>): Promise<Item | null> {
  const db = await getDb();
  const [row] = await db.update(items).set(patch).where(eq(items.id, id)).returning();
  return row ? toItem(row) : null;
}

export async function recordRun(run: typeof aiRuns.$inferInsert) {
  const db = await getDb();
  await db.insert(aiRuns).values(run);
}
