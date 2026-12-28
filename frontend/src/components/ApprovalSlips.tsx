import { useEffect, useRef, useState } from "react";
import type { DoneFlowApi } from "../lib/api";
import { formatDateTimeIST, minutesLabel, toLocalInputValue } from "../lib/format";
import type { CalendarRun, EmailDraft, PendingDelete, SlipResult } from "../lib/types";
import TearOffSlip from "./TearOffSlip";

const STAMP_HOLD_MS = 1400;

function useDelayedCallback() {
  const timerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);
  return (fn: () => void, ms = STAMP_HOLD_MS) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(fn, ms);
  };
}

type CalendarSlipProps = {
  run: CalendarRun;
  api: DoneFlowApi;
  googleConnected: boolean;
  onSettled: () => void;
};

export function CalendarSlip({ run, api, googleConnected, onSettled }: CalendarSlipProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(run.input.title);
  const [start, setStart] = useState(toLocalInputValue(run.input.start));
  const [minutes, setMinutes] = useState(run.input.minutes || 30);
  const schedule = useDelayedCallback();

  async function handleApprove(): Promise<SlipResult> {
    if (!title.trim()) {
      return { state: "error", message: "Please enter a meeting title." };
    }
    if (!start) {
      return { state: "error", message: "Please pick a date and time." };
    }
    const clampedMinutes = Math.max(5, Math.min(480, Math.round(Number(minutes) || 30)));
    const res = await api.approveCalendar(run.id, {
      title: title.trim(),
      start,
      minutes: clampedMinutes,
      event_id: run.input.event_id ?? undefined,
    });
    const failed = /failed|retry/i.test(res.message);
    if (failed) {
      onSettled();
      return { state: "error", message: res.message };
    }
    schedule(onSettled);
    return { state: "done", message: res.message };
  }

  async function handleReject(): Promise<SlipResult> {
    const res = await api.rejectCalendar(run.id);
    schedule(onSettled);
    return { state: "rejected", message: res.message };
  }

  return (
    <TearOffSlip
      kindLabel={run.input.event_id ? "Reschedule" : "Calendar"}
      who={`Google Calendar · ${minutesLabel(Number(minutes) || 30)}`}
      what={title || run.input.title}
      when={formatDateTimeIST(start || run.input.start)}
      approveLabel={run.status === "failed" ? "Retry & approve" : "Approve"}
      rejectLabel="Reject"
      approveDisabled={!googleConnected}
      statusNote={
        run.status === "failed"
          ? run.result || "Last attempt failed. Check details and retry."
          : !googleConnected
            ? "Connect Google to add this event to your calendar."
            : undefined
      }
      onApprove={handleApprove}
      onReject={handleReject}
    >
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex min-h-[44px] items-center text-xs font-semibold text-accent-text underline underline-offset-4 hover:text-ink"
        >
          {editing ? "Hide details" : "Edit title, time or length"}
        </button>

        {editing && (
          <div className="space-y-3 border-t border-rule pt-3">
            <div>
              <label
                htmlFor={`cal-title-${run.id}`}
                className="mb-1 block text-xs font-medium text-ink-soft"
              >
                Title
              </label>
              <input
                id={`cal-title-${run.id}`}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_7rem]">
              <div>
                <label
                  htmlFor={`cal-start-${run.id}`}
                  className="mb-1 block text-xs font-medium text-ink-soft"
                >
                  Start (IST)
                </label>
                <input
                  id={`cal-start-${run.id}`}
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label
                  htmlFor={`cal-min-${run.id}`}
                  className="mb-1 block text-xs font-medium text-ink-soft"
                >
                  Minutes
                </label>
                <input
                  id={`cal-min-${run.id}`}
                  type="number"
                  min={5}
                  max={480}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </TearOffSlip>
  );
}

type EmailSlipProps = {
  draft: EmailDraft;
  api: DoneFlowApi;
  onSettled: () => void;
};

export function EmailSlip({ draft, api, onSettled }: EmailSlipProps) {
  const schedule = useDelayedCallback();

  async function handleApprove(): Promise<SlipResult> {
    const res = await api.approveAndSendEmail(draft.id);
    if (res.status === "sent") {
      schedule(onSettled);
      return { state: "done", message: res.message };
    }
    onSettled();
    if (res.status === "uncertain") {
      return { state: "warning", message: res.message };
    }
    return { state: "error", message: res.message || "Email could not be sent." };
  }

  async function handleReject(): Promise<SlipResult> {
    const res = await api.rejectEmailDraft(draft.id);
    schedule(onSettled);
    return { state: "rejected", message: res.message };
  }

  return (
    <TearOffSlip
      kindLabel="Email draft"
      who={`To ${draft.recipient}`}
      what={draft.subject}
      when={draft.created_at ? formatDateTimeIST(draft.created_at) : "Ready to review"}
      approveLabel="Approve & send"
      rejectLabel="Reject"
      onApprove={handleApprove}
      onReject={handleReject}
    >
      <div className="border border-rule bg-bg p-3">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
          Final text to send
        </p>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
          {draft.body}
        </p>
      </div>
    </TearOffSlip>
  );
}

type DeleteSlipProps = {
  item: PendingDelete;
  api: DoneFlowApi;
  onResolved: (id: string) => void;
  onSettled: () => void;
};

export function DeleteSlip({ item, api, onResolved, onSettled }: DeleteSlipProps) {
  const schedule = useDelayedCallback();

  async function handleApprove(): Promise<SlipResult> {
    await api.deleteTask(item.id);
    schedule(() => {
      onResolved(item.id);
      onSettled();
    });
    return { state: "done", message: `Deleted “${item.title}”.` };
  }

  async function handleReject(): Promise<SlipResult> {
    schedule(() => onResolved(item.id), 900);
    return { state: "rejected", message: `Kept “${item.title}”.` };
  }

  return (
    <TearOffSlip
      kindLabel="Confirm delete"
      who="Tasks"
      what={`Delete “${item.title}”`}
      when={formatDateTimeIST(item.requestedAt)}
      approveLabel="Delete task"
      rejectLabel="Keep it"
      onApprove={handleApprove}
      onReject={handleReject}
    >
      <p className="text-xs text-ink-soft">
        This permanently removes the task once confirmed.
      </p>
    </TearOffSlip>
  );
}
