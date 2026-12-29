import { useEffect, useRef, useState } from "react";
import type { DoneFlowApi } from "../lib/api";
import { formatDateTimeIST, formatFileSize, minutesLabel, toLocalInputValue } from "../lib/format";
import type { CalendarRun, DraftAttachment, EmailDraft, PendingDelete, SlipResult } from "../lib/types";
import { IconFile, IconPaperclip, IconX } from "./Icons";
import TearOffSlip from "./TearOffSlip";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const EMAIL_ACCEPT = ".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx";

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
  const [editing, setEditing] = useState(false);
  const [recipient, setRecipient] = useState(draft.recipient);
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [translateToEnglish, setTranslateToEnglish] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [editNote, setEditNote] = useState("");
  const [attachments, setAttachments] = useState<DraftAttachment[]>([]);
  const [attachBusy, setAttachBusy] = useState(false);
  const [attachError, setAttachError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .listDraftAttachments(draft.id)
      .then((items) => {
        if (active) setAttachments(items);
      })
      .catch(() => {
        // Keep slip usable even if attachment lookup fails.
      });
    return () => {
      active = false;
    };
  }, [api, draft.id]);

  async function handleAttachFile(file: File | undefined) {
    if (!file || attachBusy) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachError("File is too large (max 10 MB).");
      return;
    }
    const total = attachments.reduce((sum, a) => sum + a.size, 0) + file.size;
    if (total > MAX_ATTACHMENT_BYTES) {
      setAttachError("Total attachments exceed the 10 MB limit.");
      return;
    }
    setAttachBusy(true);
    setAttachError("");
    try {
      const updated = await api.addDraftAttachment(draft.id, file);
      setAttachments(updated);
    } catch (err) {
      setAttachError((err as Error).message || "Could not attach file.");
    } finally {
      setAttachBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRemoveAttachment(filename: string) {
    if (attachBusy) return;
    setAttachBusy(true);
    setAttachError("");
    try {
      const updated = await api.removeDraftAttachment(draft.id, filename);
      setAttachments(updated);
    } catch (err) {
      setAttachError((err as Error).message || "Could not remove attachment.");
    } finally {
      setAttachBusy(false);
    }
  }

  function openEdit() {
    setRecipient(draft.recipient);
    setSubject(draft.subject);
    setBody(draft.body);
    setTranslateToEnglish(false);
    setEditError("");
    setEditNote("");
    setEditing(true);
  }

  async function saveEdit() {
    if (saving) return;
    const cleanTo = recipient.trim();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (!/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(cleanTo)) {
      setEditError("Enter a valid recipient email address.");
      return;
    }
    if (!cleanSubject || /[\r\n]/.test(cleanSubject)) {
      setEditError("Enter a single-line subject.");
      return;
    }
    if (!cleanBody) {
      setEditError("Message body cannot be blank.");
      return;
    }

    setSaving(true);
    setEditError("");
    setEditNote("");
    try {
      // Save the updated draft first so the original stays intact if this fails.
      await api.createEmailDraft({
        recipient: cleanTo,
        subject: cleanSubject,
        body: cleanBody,
        translate_to_english: translateToEnglish,
      });
      try {
        await api.rejectEmailDraft(draft.id);
      } catch {
        setEditing(false);
        setEditNote(
          "Updated draft saved, but the old draft could not be retired automatically. Please reject the old slip."
        );
        onSettled();
        return;
      }
      setEditing(false);
      setEditNote("Updated draft saved. Review the new slip before sending.");
      onSettled();
    } catch (err) {
      setEditError((err as Error).message || "Could not save edited draft.");
    } finally {
      setSaving(false);
    }
  }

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
      approveDisabled={editing || saving || attachBusy}
      rejectDisabled={saving || attachBusy}
      onApprove={handleApprove}
      onReject={handleReject}
    >
      <div className="space-y-2.5">
        {!editing ? (
          <>
            <div className="border border-rule bg-bg p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
                Final text to send
              </p>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                {draft.body}
              </p>
            </div>

            {/* Draft attachments stored directly on the Gmail draft */}
            {attachments.length > 0 && (
              <ul className="space-y-1.5" aria-label="Attached files">
                {attachments.map((att) => (
                  <li
                    key={att.filename}
                    className="flex items-center justify-between gap-2 border border-rule bg-bg px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 text-ink">
                      <IconFile className="h-3.5 w-3.5 shrink-0 text-accent-text" />
                      <span className="truncate font-medium">{att.filename}</span>
                      <span className="shrink-0 text-ink-faint">({formatFileSize(att.size)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.filename)}
                      disabled={attachBusy}
                      aria-label={`Remove ${att.filename}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-ink-faint hover:text-danger-ink disabled:opacity-50"
                    >
                      <IconX className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {attachError && (
              <p
                role="alert"
                className="border border-danger-rule bg-danger-tint px-3 py-2 text-xs font-medium text-danger-ink"
              >
                {attachError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={openEdit}
                className="inline-flex min-h-[44px] items-center text-xs font-semibold text-accent-text underline underline-offset-4 hover:text-ink"
              >
                Edit draft
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={EMAIL_ACCEPT}
                className="sr-only"
                onChange={(e) => void handleAttachFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={attachBusy}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-ink-soft underline underline-offset-4 hover:text-ink disabled:opacity-50"
              >
                <IconPaperclip className="h-3.5 w-3.5" />
                <span>{attachBusy ? "Updating…" : "Attach file"}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3 border border-rule-strong bg-bg p-3">
            <div>
              <label
                htmlFor={`email-to-${draft.id}`}
                className="mb-1 block text-xs font-medium text-ink-soft"
              >
                To
              </label>
              <input
                id={`email-to-${draft.id}`}
                type="email"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                disabled={saving}
                className="min-h-[44px] w-full border border-rule-strong bg-surface px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor={`email-subject-${draft.id}`}
                className="mb-1 block text-xs font-medium text-ink-soft"
              >
                Subject
              </label>
              <input
                id={`email-subject-${draft.id}`}
                type="text"
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={saving}
                className="min-h-[44px] w-full border border-rule-strong bg-surface px-3 text-sm text-ink"
              />
            </div>

            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <label
                  htmlFor={`email-body-${draft.id}`}
                  className="text-xs font-medium text-ink-soft"
                >
                  Body
                </label>
                <span
                  className={`text-[11px] font-medium ${
                    body.length >= 950 ? "text-danger-ink" : "text-ink-faint"
                  }`}
                >
                  {body.length}/1000
                </span>
              </div>
              <textarea
                id={`email-body-${draft.id}`}
                rows={4}
                maxLength={1000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={saving}
                className="w-full border border-rule-strong bg-surface px-3 py-2.5 text-sm leading-relaxed text-ink"
              />
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={translateToEnglish}
                onChange={(e) => setTranslateToEnglish(e.target.checked)}
                disabled={saving}
                className="h-5 w-5 accent-[var(--accent)]"
              />
              <span>Translate to English</span>
            </label>

            {editError && (
              <p
                role="alert"
                className="border border-danger-rule bg-danger-tint px-3 py-2 text-xs font-medium text-danger-ink"
              >
                {editError}
              </p>
            )}

            <p className="text-[11px] text-ink-faint">
              Saves a new draft for review and rejects the old one. Nothing sends until you press
              Approve &amp; send.
              {attachments.length > 0 && " Re-attach files on the new slip after saving."}
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={saveEdit}
                disabled={saving}
                className="min-h-[44px] bg-ink px-4 text-xs font-semibold text-bg disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save edited draft"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setEditError("");
                }}
                disabled={saving}
                className="min-h-[44px] border border-rule-strong bg-surface px-4 text-xs font-medium text-ink disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {editNote && (
          <p role="status" className="text-xs font-medium text-ink-soft">
            {editNote}
          </p>
        )}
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
