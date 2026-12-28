import { isSameDayIST, parseDateTimeIST, todayIsoIST } from "./format";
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

function cleanTitle(raw: string, maxLen = 64): string {
  const oneLine = raw.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen - 1).trimEnd()}…`;
}

function getISTHour(now: Date): number {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  }).format(now);
  const h = Number(hourStr);
  return Number.isNaN(h) ? 12 : h % 24;
}

function greetingIST(now: Date): string {
  const h = getISTHour(now);
  if (h >= 5 && h < 12) return "Good morning.";
  if (h >= 12 && h < 17) return "Good afternoon.";
  return "Good evening.";
}

function formatSpokenTimeIST(value?: string | null): string {
  const d = parseDateTimeIST(value);
  if (!d) return "later today";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .replace(/\bam\b/i, "AM")
    .replace(/\bpm\b/i, "PM");
}

function joinNatural(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function remainingLine(count: number): string {
  return count === 1
    ? " You also have 1 more item waiting on your desk."
    : ` You also have ${count} more items waiting on your desk.`;
}

function formatMeetingsSentence(items: { title: string; time: string }[], total: number): string {
  if (items.length === 1 && total === 1) {
    return `You have one meeting today, ${items[0].title} at ${items[0].time}.`;
  }
  const phrases = items.map((m) => `${m.title} at ${m.time}`);
  if (items.length === 1) {
    return `Your next meeting is ${phrases[0]}.`;
  }
  return `You have ${total} meetings today: ${joinNatural(phrases)}.`;
}

function formatOverdueSentence(titles: string[], total: number): string {
  if (titles.length === 1 && total === 1) {
    return `Quick nudge, ${titles[0]} is overdue.`;
  }
  if (titles.length === 1) {
    return `Starting with overdue items, ${titles[0]} is waiting.`;
  }
  return `A quick nudge on overdue tasks: ${joinNatural(titles)}.`;
}

function formatDueTodaySentence(titles: string[], total: number, hasEarlier: boolean): string {
  const lead = hasEarlier ? "And due today" : "Due today";
  if (titles.length === 1 && total === 1) {
    return `${lead}, remember ${titles[0]}.`;
  }
  if (titles.length === 1) {
    return `${lead}, remember ${titles[0]}.`;
  }
  return `${lead}, you have ${joinNatural(titles)}.`;
}

/**
 * Builds a warm, conversational spoken reminder purely in code (no model call).
 * Uses IST (Asia/Kolkata). Order: today's meetings, then overdue tasks, then due-today tasks.
 */
export function buildDailyBrief(
  tasks: Task[],
  meetings: CalendarEvent[],
  now: Date = new Date()
): DailyBrief {
  const today = todayIsoIST();
  const greet = greetingIST(now);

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
      text: `${greet} Your desk is clear today — no meetings or tasks due.`,
      meetingCount: 0,
      overdueCount: 0,
      dueTodayCount: 0,
      shownCount: 0,
      remainingCount: 0,
      isEmpty: true,
    };
  }

  const allMeetings = todaysMeetings.map((m) => ({
    title: cleanTitle(m.title),
    time: formatSpokenTimeIST(m.starts_at),
  }));
  const allOverdue = overdueTasks.map((t) => cleanTitle(t.title));
  const allDueToday = dueTodayTasks.map((t) => cleanTitle(t.title));

  // Add items in priority order: meetings -> overdue -> due today, always staying under 500 chars.
  const pickedMeetings: { title: string; time: string }[] = [];
  const pickedOverdue: string[] = [];
  const pickedDueToday: string[] = [];

  const compose = (
    m: { title: string; time: string }[],
    o: string[],
    d: string[]
  ): string => {
    const sentences: string[] = [greet];
    if (m.length > 0) sentences.push(formatMeetingsSentence(m, meetingCount));
    if (o.length > 0) sentences.push(formatOverdueSentence(o, overdueCount));
    if (d.length > 0) sentences.push(formatDueTodaySentence(d, dueTodayCount, m.length > 0 || o.length > 0));
    const shown = m.length + o.length + d.length;
    const left = totalCount - shown;
    return `${sentences.join(" ")}${left > 0 ? remainingLine(left) : ""}`;
  };

  for (const item of allMeetings) {
    const candidate = compose([...pickedMeetings, item], pickedOverdue, pickedDueToday);
    if (candidate.length <= MAX_BRIEF_CHARS) {
      pickedMeetings.push(item);
    } else if (pickedMeetings.length === 0) {
      const shortened = { ...item, title: cleanTitle(item.title, 36) };
      if (compose([shortened], pickedOverdue, pickedDueToday).length <= MAX_BRIEF_CHARS) {
        pickedMeetings.push(shortened);
      }
      break;
    } else {
      break;
    }
  }

  if (pickedMeetings.length === allMeetings.length) {
    for (const item of allOverdue) {
      const candidate = compose(pickedMeetings, [...pickedOverdue, item], pickedDueToday);
      if (candidate.length <= MAX_BRIEF_CHARS) {
        pickedOverdue.push(item);
      } else if (pickedMeetings.length === 0 && pickedOverdue.length === 0) {
        const shortened = cleanTitle(item, 40);
        if (compose([], [shortened], []).length <= MAX_BRIEF_CHARS) {
          pickedOverdue.push(shortened);
        }
        break;
      } else {
        break;
      }
    }
  }

  if (pickedMeetings.length === allMeetings.length && pickedOverdue.length === allOverdue.length) {
    for (const item of allDueToday) {
      const candidate = compose(pickedMeetings, pickedOverdue, [...pickedDueToday, item]);
      if (candidate.length <= MAX_BRIEF_CHARS) {
        pickedDueToday.push(item);
      } else if (
        pickedMeetings.length === 0 &&
        pickedOverdue.length === 0 &&
        pickedDueToday.length === 0
      ) {
        const shortened = cleanTitle(item, 40);
        if (compose([], [], [shortened]).length <= MAX_BRIEF_CHARS) {
          pickedDueToday.push(shortened);
        }
        break;
      } else {
        break;
      }
    }
  }

  const shownCount = pickedMeetings.length + pickedOverdue.length + pickedDueToday.length;
  const remainingCount = totalCount - shownCount;
  const text = compose(pickedMeetings, pickedOverdue, pickedDueToday).slice(0, MAX_BRIEF_CHARS);

  return {
    text,
    meetingCount,
    overdueCount,
    dueTodayCount,
    shownCount,
    remainingCount,
    isEmpty: false,
  };
}
