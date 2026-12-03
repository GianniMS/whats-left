import type { Item } from "./types";

/** Deadlines in the case are local to where it was written. */
export const TIME_ZONE = "Europe/Amsterdam";
const DEFAULT_DURATION_MIN = 60;

const compact = (date: string) => date.replaceAll("-", "");

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Local start/end stamps (no zone suffix): the time zone is passed alongside. */
function range(item: Item): { start: string; end: string; allDay: boolean } {
  const date = item.dueDate!;
  if (!item.dueTime) {
    return { start: compact(date), end: compact(addDays(date, 1)), allDay: true };
  }
  const [h, m] = item.dueTime.split(":").map(Number);
  const startMin = h * 60 + m;
  const endMin = startMin + DEFAULT_DURATION_MIN;
  const stamp = (d: string, minutes: number) =>
    `${compact(d)}T${String(Math.floor(minutes / 60)).padStart(2, "0")}${String(minutes % 60).padStart(2, "0")}00`;
  const end = endMin >= 1440 ? stamp(addDays(date, 1), endMin - 1440) : stamp(date, endMin);
  return { start: stamp(date, startMin), end, allDay: false };
}

/** Opens Google Calendar with the event pre-filled. No OAuth needed. */
export function googleCalendarUrl(item: Item, projectName: string): string {
  const { start, end } = range(item);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${item.title} — ${projectName}`,
    dates: `${start}/${end}`,
    ctz: TIME_ZONE,
    details: [item.detail, item.sourceQuote ? `"${item.sourceQuote}"` : null, "Added from What's Left"]
      .filter(Boolean)
      .join("\n\n"),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const escapeIcs = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** RFC 5545 lines are capped at 75 octets; longer ones continue on a space-indented line. */
function fold(line: string): string {
  const chunks: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest) > 73) {
    let cut = 73;
    while (Buffer.byteLength(rest.slice(0, cut)) > 73) cut--;
    chunks.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  chunks.push(rest);
  return chunks.join("\r\n");
}

/** All deadlines of a project as one importable .ics file. */
export function buildIcs(deadlines: Item[], projectName: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Whats Left//EN", "CALSCALE:GREGORIAN"];

  for (const item of deadlines) {
    if (!item.dueDate) continue;
    const { start, end, allDay } = range(item);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@whats-left`,
      `DTSTAMP:${stamp}`,
      allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART;TZID=${TIME_ZONE}:${start}`,
      allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND;TZID=${TIME_ZONE}:${end}`,
      `SUMMARY:${escapeIcs(`${item.title} — ${projectName}`)}`,
    );
    if (item.detail) lines.push(`DESCRIPTION:${escapeIcs(item.detail)}`);
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Deadline", "TRIGGER:-P1D", "END:VALARM", "END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
