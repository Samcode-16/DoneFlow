import { formatTimeIST, isSameDayIST, parseDateTimeIST, todayIsoIST } from "./format";
import type { CalendarEvent, Task } from "./types";

export const MAX_BRIEF_CHARS = 490; // Strictly under /api/speech's 500-char limit.

export type DailyBrief = {
  text: string;
  meetingCount: number;
  overdueCount: number;
  dueTodayCount: number;
  shownCount: number;
  remainingCount: number;
  isEmpty: boolean;
};

type BriefEntry = {
  group: "meeting" | "overdue" | "due_today";
  line: string;
};

function cleanTitle(raw: string, maxLen = 72): string {
  const oneLine = raw.replace(/\s+/g, " ").trim();
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen - 1).trimEnd()}…`;
}

function moreSuffix(remaining: number): string {
  return remaining === 1 ? " Plus 1 more item left." : ` Plus ${remaining} more items left.`;
}

function groupPrefix(group: BriefEntry["group"]): string {
  if (group === "meeting") return "Meetings: ";
  if (group === "overdue") return "Overdue: ";
  return "Due today: ";
}

/**
 * Builds a concise, under-500-character spoken daily briefing purely in code (no model call).
 * Uses IST (Asia/Kolkata). Order: today's meetings, then overdue tasks, then due-today tasks.
 */
export function buildDailyBrief(tasks: Task[], meetings: CalendarEvent[]): DailyBrief {
  const today = todayIsoIST();

  const todaysMeetings = meetings
    .filter((m) => isSameDayIST(m.starts_at, today))
    .sort((a, b) => {
      const ta = parseDateTimeIST(a.starts_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = parseDateTimeIST(b.starts_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  const openTasks = tasks.filter((t) => t.status !== "completed");

  const overdueTasks = openTasks
    .filter((t) => {
      const due = t.due_date?.slice(0, 10);
      return Boolean(due && due < today);
    })
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));

  const dueTodayTasks = openTasks.filter((t) => t.due_date?.slice(0, 10) === today);

  const meetingCount = todaysMeetings.length;
  const overdueCount = overdueTasks.length;
  const dueTodayCount = dueTodayTasks.length;
  const totalCount = meetingCount + overdueCount + dueTodayCount;

  if (totalCount === 0) {
    return {
      text: "You have no meetings or tasks due today.",
      meetingCount: 0,
      overdueCount: 0,
      dueTodayCount: 0,
      shownCount: 0,
      remainingCount: 0,
      isEmpty: true,
    };
  }

  const entries: BriefEntry[] = [
    ...todaysMeetings.map((m) => ({
      group: "meeting" as const,
      line: `${formatTimeIST(m.starts_at)} ${cleanTitle(m.title)}`,
    })),
    ...overdueTasks.map((t) => ({
      group: "overdue" as const,
      line: cleanTitle(t.title),
    })),
    ...dueTodayTasks.map((t) => ({
      group: "due_today" as const,
      line: cleanTitle(t.title),
    })),
  ];

  // Compact opening sentence with counts.
  const parts: string[] = [];
  if (meetingCount > 0) parts.push(`${meetingCount} ${meetingCount === 1 ? "meeting" : "meetings"}`);
  if (overdueCount > 0) parts.push(`${overdueCount} overdue`);
  if (dueTodayCount > 0) parts.push(`${dueTodayCount} due today`);
  const header = `Today in IST: ${parts.join(", ")}.`;

  let body = header;
  let currentGroup: BriefEntry["group"] | null = null;
  let shownCount = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const remainingAfterThis = entries.length - (i + 1);
    const reserve = remainingAfterThis > 0 ? moreSuffix(remainingAfterThis).length : 0;

    let piece: string;
    if (entry.group !== currentGroup) {
      piece = `${currentGroup ? "." : ""} ${groupPrefix(entry.group)}${entry.line}`;
    } else {
      piece = `; ${entry.line}`;
    }

    if (body.length + piece.length + 1 + reserve <= MAX_BRIEF_CHARS) {
      body += piece;
      currentGroup = entry.group;
      shownCount++;
    } else if (shownCount === 0) {
      // Guarantee at least one truncated item fits if the first title was very long.
      const prefix = ` ${groupPrefix(entry.group)}`;
      const room = MAX_BRIEF_CHARS - body.length - prefix.length - 2 - reserve;
      if (room > 10) {
        body += `${prefix}${cleanTitle(entry.line, room)}`;
        currentGroup = entry.group;
        shownCount = 1;
      }
      break;
    } else {
      break;
    }
  }

  if (shownCount > 0 && !body.endsWith(".")) {
    body += ".";
  }

  const remainingCount = entries.length - shownCount;
  if (remainingCount > 0) {
    const suffix = moreSuffix(remainingCount);
    if (body.length + suffix.length <= MAX_BRIEF_CHARS) {
      body += suffix;
    }
  }

  return {
    text: body.slice(0, MAX_BRIEF_CHARS),
    meetingCount,
    overdueCount,
    dueTodayCount,
    shownCount,
    remainingCount,
    isEmpty: false,
  };
}
