"use client";

import { CircleAlert, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { AiRun, ProjectDetail } from "@/lib/types";
import { useApp } from "@/store/app-store";
import { Deadlines } from "./deadlines";
import { DropZone } from "./drop-zone";
import { Requirements } from "./requirements";

export function ProjectView({ project }: { project: ProjectDetail }) {
  const scan = useApp((s) => s.scans[project.id]);
  const error = useApp((s) => s.errors[project.id]);
  const runScan = useApp((s) => s.scan);
  const dismissError = useApp((s) => s.dismissError);

  const requirements = project.items.filter((item) => item.kind === "requirement");
  const deadlines = project.items.filter((item) => item.kind === "deadline");
  const extracting = scan?.kind === "extract";
  const comparing = scan?.kind === "compare";
  const hasCase = requirements.length > 0 || deadlines.length > 0;
  const lastRun = project.runs.find((run) => run.ok);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-6 md:px-8 md:py-8">
      <Header project={project} busy={Boolean(scan)} />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-missing/40 bg-missing/10 px-4 py-3 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-missing" />
          <p className="flex-1">{error}</p>
          <button type="button" onClick={() => dismissError(project.id)} aria-label="Dismiss" className="text-muted hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <DropZone
          step={1}
          title="The case"
          hint="Drop the case or assignment here"
          fileName={project.caseFileName}
          busy={extracting ? scan.message : null}
          disabled={comparing}
          sampleLabel="Try a sample case"
          onFile={(file) => runScan(project.id, "extract", file)}
          onSample={() => runScan(project.id, "extract", "sample")}
        />
        <DropZone
          step={2}
          title="Your work"
          hint="Drop your own work here"
          disabledHint="Add a case first"
          fileName={project.workFileName}
          busy={comparing ? scan.message : null}
          disabled={!hasCase || extracting}
          sampleLabel="Try a sample draft"
          onFile={(file) => runScan(project.id, "compare", file)}
          onSample={() => runScan(project.id, "compare", "sample")}
        />
      </div>

      {(hasCase || extracting) && <Progress project={project} comparing={comparing} />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Requirements items={requirements} comparing={comparing} extracting={extracting} />
        <Deadlines items={deadlines} projectId={project.id} projectName={project.name} extracting={extracting} />
      </div>

      {lastRun && !scan && <RunNote run={lastRun} />}
    </div>
  );
}

function Header({ project, busy }: { project: ProjectDetail; busy: boolean }) {
  const rename = useApp((s) => s.rename);
  const remove = useApp((s) => s.remove);
  const [confirming, setConfirming] = useState(false);

  return (
    <header className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <input
          key={project.name}
          defaultValue={project.name}
          aria-label="Project name"
          onBlur={(event) => {
            if (event.target.value.trim() && event.target.value !== project.name) rename(project.id, event.target.value);
            else event.target.value = project.name;
          }}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          className="w-full truncate rounded-md bg-transparent font-display text-2xl outline-offset-4 hover:bg-sunken/70 focus:bg-surface"
        />
        {project.summary && <p className="mt-1 max-w-2xl text-sm text-muted">{project.summary}</p>}
      </div>

      {confirming ? (
        <div className="flex shrink-0 items-center gap-2 text-sm">
          <span className="text-muted">Delete this project?</span>
          <button type="button" onClick={() => remove(project.id)} className="rounded-sm bg-missing px-2.5 py-1 font-medium text-surface">
            Delete
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="rounded-sm border border-line px-2.5 py-1">
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirming(true)}
          aria-label="Delete project"
          className="mt-2 shrink-0 rounded-sm p-2 text-muted transition-colors hover:bg-sunken hover:text-missing disabled:opacity-40"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </header>
  );
}

function Progress({ project, comparing }: { project: ProjectDetail; comparing: boolean }) {
  const requirements = project.items.filter((item) => item.kind === "requirement");
  const count = (status: string) => requirements.filter((item) => item.status === status).length;
  const total = requirements.length;
  const done = count("done");
  const partial = count("partial");
  const missing = count("missing");
  const checked = project.comparedAt || comparing || done + partial + missing > 0;
  const width = (n: number) => `${total ? (n / total) * 100 : 0}%`;

  return (
    <section aria-label="Progress" className="rounded-md border border-line bg-surface px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="font-display text-2xl">
          {checked ? (
            <>
              {total - done} <span className="font-sans text-sm font-normal tracking-normal text-muted normal-case">of {total} left to do</span>
            </>
          ) : (
            <>
              {total} <span className="font-sans text-sm font-normal tracking-normal text-muted normal-case">requirements found</span>
            </>
          )}
        </p>
        {checked ? (
          <p className="flex gap-4 text-sm">
            <Legend className="bg-done" label={`${done} done`} />
            <Legend className="bg-partial" label={`${partial} partly`} />
            <Legend className="bg-missing" label={`${missing} missing`} />
          </p>
        ) : (
          <p className="text-sm text-muted">Drop your work in step 2 to see what&rsquo;s left.</p>
        )}
      </div>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-sunken">
        <div className="bg-done transition-[width] duration-500" style={{ width: width(done) }} />
        <div className="bg-partial transition-[width] duration-500" style={{ width: width(partial) }} />
        <div className="bg-missing transition-[width] duration-500" style={{ width: width(missing) }} />
      </div>
    </section>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${className}`} />
      {label}
    </span>
  );
}

function RunNote({ run }: { run: AiRun }) {
  const tokens = run.inputTokens != null && run.outputTokens != null
    ? ` · ${run.inputTokens.toLocaleString("en")} tokens in, ${run.outputTokens.toLocaleString("en")} out`
    : "";
  return (
    <p className="font-mono text-[11px] text-muted">
      Last scan: {run.kind} · {(run.durationMs / 1000).toFixed(1)}s{tokens} · {run.model}
    </p>
  );
}
