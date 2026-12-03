/** Date helpers for YYYY-MM-DD strings, evaluated in the viewer's local time. */

export function daysUntil(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

export function relativeDay(date: string): string {
  const days = daysUntil(date);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days < 0) return `${-days} days ago`;
  if (days < 14) return `in ${days} days`;
  return `in ${Math.round(days / 7)} weeks`;
}

export function dateParts(date: string): { day: string; month: string; weekday: string } {
  const [y, m, d] = date.split("-").map(Number);
  const value = new Date(y, m - 1, d);
  return {
    day: String(d),
    month: value.toLocaleDateString("en", { month: "short" }),
    weekday: value.toLocaleDateString("en", { weekday: "short" }),
  };
}
