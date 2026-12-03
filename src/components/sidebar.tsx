"use client";

import { Plus } from "lucide-react";
import { relativeDay } from "@/lib/dates";
import { useApp } from "@/store/app-store";
import { ProgressRing } from "./ui";

export function Sidebar() {
  const projects = useApp((s) => s.projects);
  const activeId = useApp((s) => s.activeId);
  const select = useApp((s) => s.select);
  const create = useApp((s) => s.create);

  return (
    <aside className="relative flex shrink-0 flex-col border-line bg-sunken/60 max-md:border-b md:h-full md:w-64 md:border-r">
      {/* A faint brand mark, vertically centred behind the project list. */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 h-28 w-40 -translate-x-1/2 -translate-y-1/2 bg-ink opacity-[0.06] max-md:hidden"
        style={{ mask: "url(/wl-icon.svg) center / contain no-repeat" }}
      />

      <h1 className="flex justify-center px-5 pt-6 pb-4">
        {/* The logo is used as a mask so it takes the text colour in light and dark mode. */}
        <span
          role="img"
          aria-label="What's Left"
          className="block h-12 w-36 bg-ink"
          style={{ mask: "url(/wl-logo.svg) center / contain no-repeat" }}
        />
      </h1>

      <nav aria-label="Projects" className="relative flex-1 overflow-auto px-3 pb-2 max-md:flex max-md:gap-2 md:space-y-1">
        <p className="px-2 pt-2 pb-1 text-sm font-medium text-muted max-md:hidden">Projects</p>
        {projects.map((project) => {
          const active = project.id === activeId;
          return (
            <button
              key={project.id}
              type="button"
              onClick={() => select(project.id)}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors max-md:w-52 max-md:shrink-0 ${
                active ? "bg-surface shadow-sm ring-1 ring-line" : "hover:bg-surface/70"
              }`}
            >
              <ProgressRing value={project.total ? project.done / project.total : 0} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{project.name}</span>
                <span className="block truncate text-xs text-muted">
                  {project.total === 0
                    ? "No case yet"
                    : `${project.total - project.done} left${project.nextDeadline ? ` · due ${relativeDay(project.nextDeadline)}` : ""}`}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="relative p-3">
        <button
          type="button"
          onClick={() => create()}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-ink/80 px-3 py-2 text-sm font-medium transition-colors hover:bg-ink hover:text-bg"
        >
          <Plus className="size-4" /> New project
        </button>
      </div>
    </aside>
  );
}
