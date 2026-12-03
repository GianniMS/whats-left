"use client";

import { CalendarPlus, Download } from "lucide-react";
import { googleCalendarUrl } from "@/lib/calendar";
import { dateParts, daysUntil, relativeDay } from "@/lib/dates";
import type { Item } from "@/lib/types";
import { useApp } from "@/store/app-store";
import { SkeletonRows } from "./requirements";

export function Deadlines({ items, projectId, projectName, extracting }: { items: Item[]; projectId: string; projectName: string; extracting: boolean }) {
  const setItemStatus = useApp((s) => s.setItemStatus);
  const sorted = [...items].sort((a, b) => `${a.dueDate} ${a.dueTime ?? ""}`.localeCompare(`${b.dueDate} ${b.dueTime ?? ""}`));

  return (
    <section aria-labelledby="deadlines-heading" className="min-w-0">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
        <h3 id="deadlines-heading" className="font-display text-base">
          Deadlines <span className="font-sans text-sm font-normal tracking-normal text-muted normal-case">{items.length || ""}</span>
        </h3>
        {items.length > 0 && (
          <a
            href={`/api/projects/${projectId}/calendar`}
            className="flex items-center gap-1.5 rounded-sm border border-line px-2.5 py-1 text-sm transition-colors hover:bg-sunken"
            title="Download all deadlines as a calendar file (.ics)"
          >
            <Download className="size-3.5" /> Export all
          </a>
        )}
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
        {sorted.map((item) => {
          const { day, month, weekday } = dateParts(item.dueDate!);
          const done = item.status === "done";
          const days = daysUntil(item.dueDate!);
          const urgency = done ? "text-muted" : days < 0 ? "text-missing" : days <= 7 ? "text-partial" : "text-muted";
          return (
            <li key={item.id} className="animate-rise flex items-start gap-3 px-4 py-3">
              <div className={`w-11 shrink-0 rounded-sm bg-sunken py-1 text-center leading-tight ${done ? "opacity-50" : ""}`}>
                <div className="text-[10px] font-medium tracking-wide text-muted uppercase">{month}</div>
                <div className="font-display text-base">{day}</div>
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium ${done ? "text-muted line-through decoration-line" : ""}`}>{item.title}</p>
                <p className={`text-xs ${urgency}`}>
                  {weekday}
                  {item.dueTime ? ` ${item.dueTime}` : ""} · {relativeDay(item.dueDate!)}
                </p>
                {item.detail && <p className="mt-0.5 text-xs text-muted">{item.detail}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <a
                    href={googleCalendarUrl(item, projectName)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                  >
                    <CalendarPlus className="size-3.5" /> Add to Google Calendar
                  </a>
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => setItemStatus(item, done ? "open" : "done")}
                      className="accent-(--accent)"
                    />
                    Done
                  </label>
                </div>
              </div>
            </li>
          );
        })}
        {extracting && <SkeletonRows count={1} />}
        {!extracting && items.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted">Deadlines from your case will appear here.</li>
        )}
      </ul>
    </section>
  );
}
