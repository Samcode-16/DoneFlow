import type { ActivityRun, TaskPriority } from "./types";
export { detectLanguage } from "./languages";

const IST = "Asia/Kolkata";

export function todayIsoIST(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function formatHeaderDate(): { weekday: string; dayMonth: string } {
  const now = new Date();
  return {
    weekday: new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "long" }).format(now),
    dayMonth: new Intl.DateTimeFormat("en-IN", {
      timeZone: IST,
      day: "numeric",
      month: "long",
    }).format(now),
  };
}

export function parseDateTimeIST(value?: string | null): Date | null {
  if (!value) return null;
  // Naive ISO timestamps from the backend represent IST (+05:30).
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(value);
  const normalized = !hasZone && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)
    ? `${value.length === 16 ? `${value}:00` : value}+05:30`
    : value;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTimeIST(value?: string | null): string {
  const d = parseDateTimeIST(value);
  if (!d) return "Time unset";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .toUpperCase();
}

export function formatDateTimeIST(value?: string | null): string {
  const d = parseDateTimeIST(value);
  if (!d) return "Not scheduled";
  const day = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
  const time = formatTimeIST(value);
  return `${day}, ${time}`;
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "No due date";
  const d = parseDateTimeIST(`${iso.slice(0, 10)}T00:00:00+05:30`);
  if (!d) return iso;
  const today = todayIsoIST();
  if (iso.slice(0, 10) === today) return "Today";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

export function toLocalInputValue(value?: string | null): string {
  if (!value) return "";
  // If already naive YYYY-MM-DDTHH:MM, keep it directly.
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) && !/([zZ]|[+-]\d{2}:\d{2})$/.test(value)) {
    return value.slice(0, 16);
  }
  const d = parseDateTimeIST(value);
  if (!d) return value.slice(0, 16);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function isSameDayIST(value: string | null | undefined, isoDay: string): boolean {
  const d = parseDateTimeIST(value);
  if (!d) return false;
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return day === isoDay;
}

export function humanToolName(tool: string): string {
  switch (tool) {
    case "schedule_calendar_event":
      return "Calendar event";
    case "send_email":
      return "Email";
    case "complete_task":
      return "Complete task";
    case "update_task":
      return "Update task";
    case "delete_task":
      return "Delete task";
    default:
      return tool.replace(/_/g, " ");
  }
}

export function humanStatus(status: string): string {
  switch (status) {
    case "completed":
      return "Done";
    case "awaiting_approval":
      return "Waiting";
    case "running":
      return "Running";
    case "rejected":
      return "Rejected";
    case "failed":
      return "Failed";
    case "sent":
      return "Sent";
    case "uncertain":
      return "Check Sent";
    case "draft":
      return "Draft";
    default:
      return status;
  }
}

export function describeActivity(run: ActivityRun): string {
  const input = run.input ?? {};
  if (typeof input.title === "string" && input.title) return input.title;
  if (typeof input.subject === "string" && input.subject) {
    const to = typeof input.to === "string" ? ` to ${input.to}` : "";
    return `${input.subject}${to}`;
  }
  if (typeof run.result === "string" && run.result) return run.result;
  return humanToolName(run.tool);
}

export function formatRelativeTime(value: string): string {
  const d = parseDateTimeIST(value);
  if (!d) return "";
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return formatDateTimeIST(value);
}

export function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h} hr`;
}

export function prioritySquareClass(priority?: TaskPriority): string {
  switch (priority) {
    case "high":
      return "border-[3px] border-prio-high bg-prio-high-tint text-prio-high hover:bg-prio-high/35";
    case "low":
      return "border-[3px] border-prio-low bg-prio-low-tint text-prio-low hover:bg-prio-low/35";
    default:
      return "border-[3px] border-prio-med bg-prio-med-tint text-prio-med hover:bg-prio-med/35";
  }
}

export function priorityLabel(priority?: TaskPriority): string {
  if (priority === "high") return "High priority";
  if (priority === "low") return "Low priority";
  return "Medium priority";
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
