"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/store/app-store";
import { ProjectView } from "./project-view";
import { Sidebar } from "./sidebar";

export function App() {
  const loaded = useApp((s) => s.loaded);
  const activeId = useApp((s) => s.activeId);
  const project = useApp((s) => (s.activeId ? s.details[s.activeId] : undefined));
  const create = useApp((s) => s.create);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    // Restore UI preferences from the browser first, then fetch from the server.
    Promise.resolve(useApp.persist.rehydrate())
      .then(() => useApp.getState().load())
      .catch((error: Error) => setLoadError(error.message));
  }, []);

  return (
    <div className="flex h-full flex-col md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-auto">
        {loadError ? (
          <Centered>
            <strong className="font-semibold text-ink">Couldn&rsquo;t load your projects.</strong> {loadError}
          </Centered>
        ) : !loaded || (activeId && !project) ? (
          <div className="mx-auto max-w-6xl space-y-6 px-8 py-8" aria-busy>
            <div className="shimmer h-10 w-72 rounded-sm" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="shimmer h-44 rounded-md" />
              <div className="shimmer h-44 rounded-md" />
            </div>
          </div>
        ) : project ? (
          <ProjectView key={project.id} project={project} />
        ) : (
          <Centered
            action={
              <button
                type="button"
                onClick={() => create()}
                className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-bg transition-opacity hover:opacity-85"
              >
                Start your first project
              </button>
            }
          >
            <strong className="font-semibold text-ink">What&rsquo;s left</strong> to do? Drop in a case or assignment and get
            its requirements and deadlines. Then drop in your own work to see what&rsquo;s still missing.
          </Centered>
        )}
      </main>
    </div>
  );
}

function Centered({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="max-w-md text-muted">{children}</p>
      {action}
    </div>
  );
}
