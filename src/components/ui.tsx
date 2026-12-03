import { Check, CircleDashed, LoaderCircle, Minus, X } from "lucide-react";
import type { ItemStatus } from "@/lib/types";

export function ProgressRing({ value, size = 28 }: { value: number; size?: number }) {
  const stroke = 3;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - Math.min(1, Math.max(0, value)))}
        className="stroke-done transition-[stroke-dashoffset] duration-500"
      />
    </svg>
  );
}

export const STATUS_LABEL: Record<ItemStatus, string> = {
  open: "Not checked",
  done: "Done",
  partial: "Partly done",
  missing: "Missing",
};

const STATUS_STYLE: Record<ItemStatus, string> = {
  open: "border-line text-muted",
  done: "border-done bg-done text-surface",
  partial: "border-partial bg-partial/15 text-partial",
  missing: "border-missing bg-missing/15 text-missing",
};

export function StatusMark({ status, checking }: { status: ItemStatus; checking?: boolean }) {
  const Icon = checking ? LoaderCircle : { open: CircleDashed, done: Check, partial: Minus, missing: X }[status];
  return (
    <span
      className={`flex size-6 items-center justify-center rounded-full border transition-colors ${
        checking ? "border-line text-muted" : STATUS_STYLE[status]
      }`}
    >
      <Icon className={`size-3.5 ${checking ? "animate-spin" : ""}`} strokeWidth={2.5} />
    </span>
  );
}
