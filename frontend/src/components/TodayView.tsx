import { useState } from "react";
import type { DoneFlowApi } from "../lib/api";
import {
  formatDateTimeIST,
  formatShortDate,
  formatTimeIST,
  isSameDayIST,
  parseDateTimeIST,
  todayIsoIST,
} from "../lib/format";
import type {
  CalendarEvent,
  CalendarRun,
  EmailDraft,
  PendingDelete,
  TabId,
  Task,
} from "../lib/types";
import { CalendarSlip, DeleteSlip, EmailSlip } from "./ApprovalSlips";
import BriefPanel from "./BriefPanel";
import { IconCalendar, IconCheck, IconRefresh } from "./Icons";
import type { LanguagePreference } from "../lib/languages";

type Props = {
  api: DoneFlowApi;
  tasks: Task[];
  meetings: CalendarEvent[];
  calendarRuns: CalendarRun[];
  emailDrafts: EmailDraft[];
  pendingDeletes: PendingDelete[];
  googleConnected: boolean;
  ttsEnabled: boolean;
  speechLanguage: LanguagePreference;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onDeleteResolved: (id: string) => void;
  onOpenTab: (tab: TabId) => void;
};

type TimelineItem =
  | {
      key: string;
      sortMs: number;
      timeLabel: string;
      subLabel?: string;
      kind: "meeting";
      meeting: CalendarEvent;
    }
  | {
      key: string;
      sortMs: number;
      timeLabel: string;
      subLabel?: string;
      kind: "task";
      task: Task;
      overdue: boolean;
    }
  | {
      key: string;
      sortMs: number;
      timeLabel: string;
      subLabel?: string;
      kind: "calendar_approval";
      run: CalendarRun;
    }
  | {
      key: string;
      sortMs: number;
      timeLabel: string;
      subLabel?: string;
      kind: "email_approval";
      draft: EmailDraft;
    }
  | {
      key: string;
      sortMs: number;
      timeLabel: string;
      subLabel?: string;
      kind: "delete_approval";
      item: PendingDelete;
    };

export default function TodayView({
  api,
  tasks,
  meetings,
  calendarRuns,
  emailDrafts,
  pendingDeletes,
  googleConnected,
  ttsEnabled,
  speechLanguage,
  loading,
  error,
  onRefresh,
  onDeleteResolved,
  onOpenTab,
}: Props) {
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [completedFlashId, setCompletedFlashId] = useState<string | null>(null);

  const today = todayIsoIST();
  const openTasks = tasks.filter((t) => t.status !== "completed");
  const pendingEmails = emailDrafts.filter((d) => d.status === "draft");

  // Build one unified timeline of meetings, due tasks, and waiting approvals.
  const todayItems: TimelineItem[] = [];
  const laterItems: TimelineItem[] = [];

  for (const m of meetings) {
    const dt = parseDateTimeIST(m.starts_at);
    const sortMs = dt ? dt.getTime() : Number.MAX_SAFE_INTEGER;
    const item: TimelineItem = {
      key: `meeting-${m.google_id}`,
      sortMs,
      timeLabel: formatTimeIST(m.starts_at),
      subLabel: isSameDayIST(m.starts_at, today) ? "Meeting" : formatShortDate(m.starts_at),
      kind: "meeting",
      meeting: m,
    };
    if (isSameDayIST(m.starts_at, today)) todayItems.push(item);
    else laterItems.push(item);
  }

  for (const r of calendarRuns) {
    const dt = parseDateTimeIST(r.input.start);
    const sortMs = dt ? dt.getTime() : Date.now();
    const isTodayOrPast = !dt || isSameDayIST(r.input.start, today) || dt.getTime() < Date.now();
    const item: TimelineItem = {
      key: `cal-run-${r.id}`,
      sortMs,
      timeLabel: formatTimeIST(r.input.start),
      subLabel: "Approval",
      kind: "calendar_approval",
      run: r,
    };
    if (isTodayOrPast) todayItems.push(item);
    else laterItems.push(item);
  }

  for (const d of pendingEmails) {
    const dt = parseDateTimeIST(d.created_at);
    todayItems.push({
      key: `email-${d.id}`,
      sortMs: dt ? dt.getTime() : Date.now(),
      timeLabel: d.created_at ? formatTimeIST(d.created_at) : "Now",
      subLabel: "Approval",
      kind: "email_approval",
      draft: d,
    });
  }

  for (const del of pendingDeletes) {
    const dt = parseDateTimeIST(del.requestedAt);
    todayItems.push({
      key: `delete-${del.id}`,
      sortMs: dt ? dt.getTime() : Date.now(),
      timeLabel: formatTimeIST(del.requestedAt),
      subLabel: "Confirm",
      kind: "delete_approval",
      item: del,
    });
  }

  // Due-today and overdue tasks join Today's timeline; future or undated tasks stay accessible in Later / Tasks.
  const endOfTodayMs =
    parseDateTimeIST(`${today}T18:00:00+05:30`)?.getTime() ?? Date.now() + 3600_000;
  const startOfTodayMs =
    parseDateTimeIST(`${today}T08:00:00+05:30`)?.getTime() ?? Date.now() - 3600_000;

  for (const t of openTasks) {
    const due = t.due_date?.slice(0, 10) ?? null;
    if (due && due < today) {
      todayItems.push({
        key: `task-${t.id}`,
        sortMs: startOfTodayMs - 1000,
        timeLabel: "Overdue",
        subLabel: formatShortDate(due),
        kind: "task",
        task: t,
        overdue: true,
      });
    } else if (due === today) {
      todayItems.push({
        key: `task-${t.id}`,
        sortMs: endOfTodayMs,
        timeLabel: "Due",
        subLabel: "Today",
        kind: "task",
        task: t,
        overdue: false,
      });
    } else if (due) {
      const dt = parseDateTimeIST(`${due}T09:00:00+05:30`);
      laterItems.push({
        key: `task-${t.id}`,
        sortMs: dt ? dt.getTime() : Number.MAX_SAFE_INTEGER,
        timeLabel: formatShortDate(due),
        subLabel: "Task",
        kind: "task",
        task: t,
        overdue: false,
      });
    }
  }

  todayItems.sort((a, b) => a.sortMs - b.sortMs);
  laterItems.sort((a, b) => a.sortMs - b.sortMs);

  const undatedCount = openTasks.filter((t) => !t.due_date).length;
  const waitingCount = calendarRuns.length + pendingEmails.length + pendingDeletes.length;

  async function completeTask(task: Task) {
    if (completingId) return;
    setCompletingId(task.id);
    setActionError("");
    try {
      await api.completeTask(task.id);
      setCompletedFlashId(task.id);
      onRefresh();
    } catch (e) {
      setActionError((e as Error).message || `Could not complete “${task.title}”.`);
    } finally {
      setCompletingId(null);
    }
  }

  if (loading && todayItems.length === 0 && laterItems.length === 0) {
    return (
      <section aria-label="Loading today's timeline" className="space-y-4 py-6">
        {[1, 2, 3].map((n) => (
          <div key={n} className="grid grid-cols-[4.5rem_1fr] gap-3 border-b border-rule pb-4">
            <div className="h-4 w-14 bg-surface-muted" />
            <div className="space-y-2">
              <div className="h-4 w-3/4 bg-surface-muted" />
              <div className="h-3 w-1/2 bg-surface-muted" />
            </div>
          </div>
        ))}
      </section>
    );
  }

  function renderItem(entry: TimelineItem) {
    if (entry.kind === "calendar_approval") {
      return (
        <CalendarSlip
          run={entry.run}
          api={api}
          googleConnected={googleConnected}
          onSettled={onRefresh}
        />
      );
    }

    if (entry.kind === "email_approval") {
      return <EmailSlip draft={entry.draft} api={api} onSettled={onRefresh} />;
    }

    if (entry.kind === "delete_approval") {
      return (
        <DeleteSlip
          item={entry.item}
          api={api}
          onResolved={onDeleteResolved}
          onSettled={onRefresh}
        />
      );
    }

    if (entry.kind === "meeting") {
      return (
        <div className="border-l-2 border-ink bg-surface px-3.5 py-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
            <IconCalendar className="h-3.5 w-3.5" />
            <span>Meeting</span>
          </div>
          <p className="mt-1 text-base font-semibold leading-snug text-ink">
            {entry.meeting.title}
          </p>
          <p className="mt-0.5 text-xs text-ink-soft">
            {formatDateTimeIST(entry.meeting.starts_at)}
          </p>
        </div>
      );
    }

    const t = entry.task;
    const isBusy = completingId === t.id;
    const justDone = completedFlashId === t.id;
    return (
      <div className="flex items-start gap-3 border-b border-rule py-2.5">
        <button
          type="button"
          onClick={() => completeTask(t)}
          disabled={isBusy}
          aria-label={`Mark “${t.title}” as done`}
          className="mt-0.5 inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center border border-rule-strong bg-surface text-ink transition-colors hover:border-accent hover:bg-accent-tint disabled:opacity-50"
        >
          {isBusy ? (
            <span className="text-[11px] font-bold">…</span>
          ) : justDone ? (
            <IconCheck className="h-4 w-4" />
          ) : null}
        </button>
        <div className="min-w-0 flex-1 pt-1">
          <p className="break-words text-[15px] font-medium leading-snug text-ink">{t.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className={entry.overdue ? "font-semibold text-danger-ink" : "text-ink-faint"}>
              {entry.overdue ? `Overdue · ${formatShortDate(t.due_date)}` : "Due today"}
            </span>
            {t.priority && t.priority !== "medium" && (
              <span
                className={
                  t.priority === "high"
                    ? "font-semibold uppercase tracking-[0.06em] text-accent-text"
                    : "uppercase tracking-[0.06em] text-ink-faint"
                }
              >
                {t.priority}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Today's timeline" className="space-y-6 pb-8">
      {/* Compact summary ledger line */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3 text-xs text-ink-soft">
        <p>
          <strong className="font-semibold text-ink">{todayItems.length}</strong> on today’s line
          {waitingCount > 0 && (
            <>
              {" · "}
              <button
                type="button"
                onClick={() => onOpenTab("approvals")}
                className="font-semibold text-accent-text underline underline-offset-4"
              >
                {waitingCount} waiting for approval
              </button>
            </>
          )}
        </p>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh timeline"
          className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-ink-soft hover:text-ink"
        >
          <IconRefresh className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <BriefPanel api={api} ttsEnabled={ttsEnabled} speechLanguage={speechLanguage} />

      {(error || actionError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border border-danger-rule bg-danger-tint px-3.5 py-2.5 text-sm font-medium text-danger-ink"
        >
          <span>{actionError || error}</span>
          {error && (
            <button
              type="button"
              onClick={onRefresh}
              className="min-h-[44px] px-2 text-xs font-bold underline underline-offset-4"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Today's chronological timeline */}
      {todayItems.length === 0 ? (
        <div className="border-y border-rule py-10">
          <p className="text-base font-semibold text-ink">Nothing pressing on today’s desk.</p>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-soft">
            Speak or type below to add a task, schedule a meeting, or draft an email. Everything
            lands here in time order.
          </p>
        </div>
      ) : (
        <ol className="space-y-4">
          {todayItems.map((entry) => (
            <li
              key={entry.key}
              className="grid grid-cols-1 gap-2 sm:grid-cols-[5.25rem_1fr] sm:gap-4"
            >
              <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0.5 sm:pt-1 sm:text-right">
                <span
                  className={`text-xs font-bold tracking-[0.02em] ${
                    entry.kind === "task" && entry.overdue
                      ? "text-danger-ink"
                      : entry.kind === "calendar_approval" ||
                          entry.kind === "email_approval" ||
                          entry.kind === "delete_approval"
                        ? "text-accent-text"
                        : "text-ink"
                  }`}
                >
                  {entry.timeLabel}
                </span>
                {entry.subLabel && (
                  <span className="text-[11px] uppercase tracking-[0.08em] text-ink-faint">
                    {entry.subLabel}
                  </span>
                )}
              </div>
              <div className="min-w-0">{renderItem(entry)}</div>
            </li>
          ))}
        </ol>
      )}

      {/* Coming up section */}
      {(laterItems.length > 0 || undatedCount > 0) && (
        <section aria-label="Coming up" className="border-t border-rule pt-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
              Coming up
            </h2>
            {undatedCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenTab("tasks")}
                className="inline-flex min-h-[44px] items-center px-1 text-xs font-medium text-ink-soft underline underline-offset-4 hover:text-ink"
              >
                {undatedCount} undated {undatedCount === 1 ? "task" : "tasks"}
              </button>
            )}
          </div>
          <ul className="divide-y divide-rule border-t border-rule">
            {laterItems.slice(0, 6).map((entry) => (
              <li key={entry.key} className="py-3">
                {entry.kind === "calendar_approval" ? (
                  <CalendarSlip
                    run={entry.run}
                    api={api}
                    googleConnected={googleConnected}
                    onSettled={onRefresh}
                  />
                ) : (
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {entry.kind === "meeting"
                          ? entry.meeting.title
                          : entry.kind === "task"
                            ? entry.task.title
                            : ""}
                      </p>
                      <p className="text-xs text-ink-faint">
                        {entry.kind === "meeting"
                          ? formatDateTimeIST(entry.meeting.starts_at)
                          : entry.kind === "task"
                            ? `Task · ${entry.task.priority ?? "medium"} priority`
                            : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-ink-soft">
                      {entry.timeLabel}
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
