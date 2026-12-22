import type { Granularity } from "@/lib/domain/analytics";

const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export function bucketLabels(start: Date, granularity: Granularity): { label: string; fullLabel: string } {
  if (granularity === "month") return { label: month.format(start), fullLabel: month.format(start) };
  if (granularity === "week") return { label: short.format(start), fullLabel: `Week of ${long.format(start)}` };
  return { label: short.format(start), fullLabel: long.format(start) };
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(date: Date | string): string {
  return new Date(date).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function relativeDays(date: Date | null, now = new Date()): string {
  if (!date) return "Not within forecast";
  const days = Math.round((date.getTime() - now.getTime()) / 86_400_000);
  if (days <= 0) return "Now";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/** "Today", "Yesterday", "12 days ago", "3 months ago". */
export function timeAgo(date: Date | null, now = new Date()): string {
  if (!date) return "—";
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 45) return `${days} days ago`;
  const months = Math.round(days / 30.4);
  return `${months} ${months === 1 ? "month" : "months"} ago`;
}
