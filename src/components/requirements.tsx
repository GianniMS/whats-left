"use client";

import { ArrowRight, ChevronDown, Quote } from "lucide-react";
import { useState } from "react";
import type { Item } from "@/lib/types";
import { useApp, type Filter } from "@/store/app-store";
import { STATUS_LABEL, StatusMark } from "./ui";

const PRIORITY_LABEL = { must: "Must", should: "Should", nice: "Nice to have" } as const;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "left", label: "Left to do" },
  { id: "done", label: "Done" },
];

export function Requirements({ items, comparing, extracting }: { items: Item[]; comparing: boolean; extracting: boolean }) {
  const filter = useApp((s) => s.filter);
  const setFilter = useApp((s) => s.setFilter);

  const visible = items.filter((item) =>
    filter === "all" ? true : filter === "done" ? item.status === "done" : item.status !== "done",
  );

  return (
    <section aria-labelledby="requirements-heading" className="min-w-0">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
        <h3 id="requirements-heading" className="font-display text-base">
          Requirements <span className="font-sans text-sm font-normal tracking-normal text-muted normal-case">{items.length || ""}</span>
        </h3>
        <div className="flex rounded-sm bg-sunken p-0.5 text-sm" role="group" aria-label="Filter requirements">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                filter === id ? "bg-surface font-medium shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
        {visible.map((item) => (
          <Row key={item.id} item={item} checking={comparing && item.status === "open"} />
        ))}
        {extracting && <SkeletonRows />}
        {!extracting && visible.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted">
            {items.length === 0
              ? "Requirements from your case will appear here."
              : filter === "done"
                ? "Nothing is done yet."
                : "Nothing left. Everything is done."}
          </li>
        )}
      </ul>
    </section>
  );
}

function Row({ item, checking }: { item: Item; checking: boolean }) {
  const setItemStatus = useApp((s) => s.setItemStatus);
  const [open, setOpen] = useState(false);
  const done = item.status === "done";

  return (
    <li className="animate-rise">
      <div className="flex items-start gap-3 px-4 py-3">
        <button
          type="button"
          disabled={checking}
          onClick={() => setItemStatus(item, done ? "open" : "done")}
          aria-label={done ? `Mark "${item.title}" as not done` : `Mark "${item.title}" as done`}
          title={checking ? "Checking…" : `${STATUS_LABEL[item.status]}. Click to ${done ? "reopen" : "mark as done"}.`}
          className="mt-0.5 rounded-full"
        >
          <StatusMark status={item.status} checking={checking} />
        </button>

        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`text-sm font-medium ${done ? "text-muted line-through decoration-line" : ""}`}>{item.title}</span>
            {item.category && <span className="rounded-md bg-sunken px-1.5 py-0.5 text-[11px] text-muted">{item.category}</span>}
            {item.priority && item.priority !== "must" && (
              <span className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-muted">{PRIORITY_LABEL[item.priority]}</span>
            )}
          </span>
          {item.detail && <span className="mt-0.5 block text-sm text-muted">{item.detail}</span>}
          {item.nextStep && !done && (
            <span className={`mt-1.5 flex items-start gap-1.5 text-sm ${item.status === "missing" ? "text-missing" : "text-partial"}`}>
              <ArrowRight className="mt-0.5 size-3.5 shrink-0" />
              {item.nextStep}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Hide details" : "Show details"}
          className="mt-0.5 rounded-md p-0.5 text-muted hover:text-ink"
        >
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="space-y-2 px-4 pb-4 pl-13 text-sm">
          {item.evidence && (
            <p>
              <span className="font-medium">{STATUS_LABEL[item.status]}: </span>
              <span className="text-muted">{item.evidence}</span>
            </p>
          )}
          {item.sourceQuote && (
            <p className="flex gap-2 rounded-sm bg-sunken px-3 py-2 text-muted">
              <Quote className="mt-0.5 size-3.5 shrink-0" />
              <span>
                <span className="italic">{item.sourceQuote}</span>
                <span className="mt-0.5 block text-[11px] not-italic">From the case</span>
              </span>
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function SkeletonRows({ count = 2 }: { count?: number }) {
  return Array.from({ length: count }, (_, i) => (
    <li key={`skeleton-${i}`} className="flex items-start gap-3 px-4 py-3" aria-hidden>
      <span className="shimmer size-6 rounded-full" />
      <span className="flex-1 space-y-2 py-1">
        <span className="shimmer block h-3 w-2/5 rounded" />
        <span className="shimmer block h-3 w-4/5 rounded" />
      </span>
    </li>
  ));
}
