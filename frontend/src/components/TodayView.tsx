import { useState, type ReactNode } from "react";
import type { DoneFlowApi } from "../lib/api";
import {
  formatDateTimeIST,
  formatShortDate,
  formatTimeIST,
  isSameDayIST,
  parseDateTimeIST,
  priorityLabel,
  prioritySquareClass,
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

const MAX_HOME_APPROVALS = 2;
const MAX_HOME_TASKS = 5;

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

type ApprovalEntry = {
  key: string;
  sortMs: number;
  node: ReactNode;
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
  const nowMs = Date.now();

  // Only show overdue and due-today open tasks on the calm home screen.
  const openTasks = tasks.filter((t) => t.status !== "completed");
  const todayTasks = openTasks
    .filter((t) => {
      const due = t.due_date?.slice(0, 10);
      return Boolean(due && due <= today);
    })
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  const visibleTasks = todayTasks.slice(0, MAX_HOME_TASKS);
  const hiddenTasksCount = Math.max(0, todayTasks.length - visibleTasks.length);
  const otherOpenCount = openTasks.length - todayTasks.length;

  // Hide past meetings: only meetings strictly upcoming from now onward appear.
  const upcomingMeetings = meetings
    .filter((m) => {
      const dt = parseDateTimeIST(m.starts_at);
      return dt !== null && dt.getTime() >= nowMs;
    })
    .sort((a, b) => {
      const ta = parseDateTimeIST(a.starts_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = parseDateTimeIST(b.starts_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
  const todaysMeetings = upcomingMeetings.filter((m) => isSameDayIST(m.starts_at, today));

  // Build ordered approvals queue and show only the next 1–2 slips on Home.
  const pendingEmails = emailDrafts.filter((d) => d.status === "draft");
  const allApprovals: ApprovalEntry[] = [
    ...pendingDeletes.map((item) => ({
      key: `delete-${item.id}`,
      sortMs: 0, // Task deletions stay prominent until resolved.
      node: (
        <DeleteSlip
          item={item}
          api={api}
          onResolved={onDeleteResolved}
          onSettled={onRefresh}
        />
      ),
    })),
    ...calendarRuns.map((run) => ({
      key: `cal-${run.id}`,
      sortMs: parseDateTimeIST(run.input.start)?.getTime() ?? nowMs,
      node: (
        <CalendarSlip
          run={run}
          api={api}
          googleConnected={googleConnected}
          onSettled={onRefresh}
        />
      ),
    })),
    ...pendingEmails.map((draft) => ({
      key: `email-${draft.id}`,
      sortMs: parseDateTimeIST(draft.created_at)?.getTime() ?? nowMs,
      node: <EmailSlip draft={draft} api={api} onSettled={onRefresh} />,
    })),
  ].sort((a, b) => a.sortMs - b.sortMs);

  const visibleApprovals = allApprovals.slice(0, MAX_HOME_APPROVALS);
  const totalApprovals = allApprovals.length;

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

  if (
    loading &&
    todayTasks.length === 0 &&
    todaysMeetings.length === 0 &&
    totalApprovals === 0
  ) {
    return (
      <section aria-label="Loading today's desk" className="space-y-4 py-4">
        {[1, 2, 3].map((n) => (
          <div key={n} className="space-y-2 border-b border-rule pb-4">
            <div className="h-4 w-2/3 bg-surface-muted" />
            <div className="h-3 w-1/3 bg-surface-muted" />
          </div>
        ))}
      </section>
    );
  }

  return (
    <section aria-label="Today's desk" className="space-y-6 pb-4">
      {/* Compact top control row: summary + Brief me + Refresh */}
      <div className="space-y-3 border-b border-rule pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-soft">
            <strong className="font-semibold text-ink">{todayTasks.length}</strong>{" "}
            {todayTasks.length === 1 ? "task" : "tasks"} ·{" "}
            <strong className="font-semibold text-ink">{todaysMeetings.length}</strong> upcoming ·{" "}
            <strong className="font-semibold text-ink">{totalApprovals}</strong>{" "}
            {totalApprovals === 1 ? "approval" : "approvals"}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh today's desk"
            className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-ink-soft hover:text-ink"
          >
            <IconRefresh className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        <BriefPanel api={api} ttsEnabled={ttsEnabled} speechLanguage={speechLanguage} />
      </div>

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

      {/* 1. Today's tasks (focused: overdue + due today) */}
      <section aria-label="Today's tasks" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
              Today’s tasks
            </h2>
            {visibleTasks.length > 0 && (
              <span aria-hidden="true" className="inline-flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 border-2 border-prio-high bg-prio-high-tint" />
                  High
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 border-2 border-prio-med bg-prio-med-tint" />
                  Med
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 border-2 border-prio-low bg-prio-low-tint" />
                  Low
                </span>
              </span>
            )}
          </div>
          {(hiddenTasksCount > 0 || otherOpenCount > 0) && (
            <button
              type="button"
              onClick={() => onOpenTab("tasks")}
              className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-accent-text underline underline-offset-4 hover:text-ink"
            >
              View all ({openTasks.length})
            </button>
          )}
        </div>

        {visibleTasks.length === 0 ? (
          <p className="py-3 text-sm text-ink-faint">
            No tasks due today.{" "}
            {otherOpenCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenTab("tasks")}
                className="font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
              >
                {otherOpenCount} open in Tasks
              </button>
            )}
          </p>
        ) : (
          <ul className="divide-y divide-rule">
            {visibleTasks.map((t) => {
              const overdue = Boolean(t.due_date && t.due_date.slice(0, 10) < today);
              const isBusy = completingId === t.id;
              const justDone = completedFlashId === t.id;
              return (
                <li key={t.id} className="flex items-start gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => completeTask(t)}
                    disabled={isBusy}
                    title={`${priorityLabel(t.priority)} — mark as done`}
                    aria-label={`Mark “${t.title}” (${priorityLabel(t.priority)}) as done`}
                    className={`mt-0.5 inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center transition-colors disabled:opacity-50 ${prioritySquareClass(t.priority)}`}
                  >
                    {isBusy ? (
                      <span className="text-[11px] font-bold">…</span>
                    ) : justDone ? (
                      <IconCheck className="h-4 w-4" />
                    ) : null}
                  </button>
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="break-words text-[15px] font-medium leading-snug text-ink">
                      {t.title}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                      <span
                        className={
                          overdue ? "font-semibold text-danger-ink" : "text-ink-faint"
                        }
                      >
                        {overdue ? `Overdue · ${formatShortDate(t.due_date)}` : "Due today"}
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
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. Next 1–2 approvals only, with "View all" for the rest */}
      <section aria-label="Next approvals" className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-rule pb-1.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
            Next approvals
          </h2>
          {totalApprovals > 0 && (
            <button
              type="button"
              onClick={() => onOpenTab("approvals")}
              className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-accent-text underline underline-offset-4 hover:text-ink"
            >
              {totalApprovals > MAX_HOME_APPROVALS
                ? `View all (${totalApprovals})`
                : "View all"}
            </button>
          )}
        </div>

        {visibleApprovals.length === 0 ? (
          <p className="py-2 text-sm text-ink-faint">Nothing waiting for approval.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {visibleApprovals.map((entry) => (
              <div key={entry.key} className="min-w-0">
                {entry.node}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Upcoming meetings today only (past meetings hidden) */}
      {todaysMeetings.length > 0 && (
        <section aria-label="Upcoming meetings today" className="space-y-2">
          <h2 className="border-b border-rule pb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
            Upcoming today
          </h2>
          <ul className="divide-y divide-rule">
            {todaysMeetings.map((m) => (
              <li
                key={m.google_id}
                className="flex items-baseline justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[15px] font-medium text-ink">
                    <IconCalendar className="h-4 w-4 shrink-0 text-ink-faint" />
                    <span className="truncate">{m.title}</span>
                  </p>
                  <p className="mt-0.5 pl-6 text-xs text-ink-faint">
                    {formatDateTimeIST(m.starts_at)}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-bold text-ink">
                  {formatTimeIST(m.starts_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
