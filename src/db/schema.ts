import { relations } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  summary: text("summary"),
  caseFileName: text("case_file_name"),
  casePathname: text("case_pathname"),
  workFileName: text("work_file_name"),
  workPathname: text("work_pathname"),
  comparedAt: timestamp("compared_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const items = pgTable(
  "items",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** "requirement" | "deadline" */
    kind: text("kind").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    detail: text("detail"),
    category: text("category"),
    /** "must" | "should" | "nice" — requirements only */
    priority: text("priority"),
    /** YYYY-MM-DD — deadlines only */
    dueDate: text("due_date"),
    /** HH:MM (24h) — deadlines only */
    dueTime: text("due_time"),
    sourceQuote: text("source_quote"),
    /** "open" | "done" | "partial" | "missing" */
    status: text("status").notNull().default("open"),
    evidence: text("evidence"),
    nextStep: text("next_step"),
  },
  (t) => [index("items_project_idx").on(t.projectId)],
);

/** One row per model call: the audit trail behind every scan. */
export const aiRuns = pgTable(
  "ai_runs",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** "extract" | "compare" */
    kind: text("kind").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    durationMs: integer("duration_ms").notNull(),
    ok: integer("ok").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_runs_project_idx").on(t.projectId)],
);

export const projectsRelations = relations(projects, ({ many }) => ({
  items: many(items),
  runs: many(aiRuns),
}));

export const itemsRelations = relations(items, ({ one }) => ({
  project: one(projects, { fields: [items.projectId], references: [projects.id] }),
}));

export const aiRunsRelations = relations(aiRuns, ({ one }) => ({
  project: one(projects, { fields: [aiRuns.projectId], references: [projects.id] }),
}));
