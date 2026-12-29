import { useRef, useState, type FormEvent } from "react";
import type { DoneFlowApi } from "../lib/api";
import { formatDateTimeIST, formatFileSize, humanStatus } from "../lib/format";
import type { CalendarRun, EmailDraft, PendingDelete } from "../lib/types";
import { CalendarSlip, DeleteSlip, EmailSlip } from "./ApprovalSlips";
import { IconFile, IconMail, IconPaperclip, IconRefresh, IconX } from "./Icons";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const EMAIL_ACCEPT = ".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx";

type Props = {
  api: DoneFlowApi;
  googleConnected: boolean;
  calendarRuns: CalendarRun[];
  emailDrafts: EmailDraft[];
  pendingDeletes: PendingDelete[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onDeleteResolved: (id: string) => void;
};

export default function ApprovalsView({
  api,
  googleConnected,
  calendarRuns,
  emailDrafts,
  pendingDeletes,
  loading,
  error,
  onRefresh,
  onDeleteResolved,
}: Props) {
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [translateToEnglish, setTranslateToEnglish] = useState(false);
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const draftFileRef = useRef<HTMLInputElement | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftNote, setDraftNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [recentSavedDraft, setRecentSavedDraft] = useState<EmailDraft | null>(null);

  const mergedDrafts =
    recentSavedDraft && !emailDrafts.some((d) => d.id === recentSavedDraft.id)
      ? [recentSavedDraft, ...emailDrafts]
      : emailDrafts;

  const pendingDrafts = mergedDrafts.filter((d) => d.status === "draft");
  const handledDrafts = mergedDrafts.filter((d) => d.status !== "draft");
  const pendingTotal = calendarRuns.length + pendingDrafts.length + pendingDeletes.length;

  async function handleConnectGoogle() {
    setConnecting(true);
    setConnectError("");
    try {
      const res = await api.connectGoogle();
      if (res.url) window.location.href = res.url;
    } catch (e) {
      setConnectError((e as Error).message || "Could not connect Google.");
      setConnecting(false);
    }
  }

  async function handleCreateDraft(e: FormEvent) {
    e.preventDefault();
    if (draftBusy) return;
    const cleanTo = recipient.trim();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (!/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(cleanTo)) {
      setDraftNote({ kind: "error", text: "Enter a valid recipient email address." });
      return;
    }
    if (!cleanSubject || /[\r\n]/.test(cleanSubject)) {
      setDraftNote({ kind: "error", text: "Enter a single-line subject." });
      return;
    }
    if (!cleanBody) {
      setDraftNote({ kind: "error", text: "Message body cannot be blank." });
      return;
    }
    setDraftBusy(true);
    setDraftNote(null);
    try {
      const saved = await api.createEmailDraft({
        recipient: cleanTo,
        subject: cleanSubject,
        body: cleanBody,
        translate_to_english: translateToEnglish,
      });
      let attachWarning = "";
      if (draftFile) {
        try {
          await api.addDraftAttachment(saved.id, draftFile);
        } catch (attachErr) {
          attachWarning = ` Draft saved, but attachment failed: ${(attachErr as Error).message}`;
        }
      }
      setRecentSavedDraft(saved);
      setRecipient("");
      setSubject("");
      setBody("");
      setTranslateToEnglish(false);
      setDraftFile(null);
      if (draftFileRef.current) draftFileRef.current.value = "";
      setShowCompose(false);
      setDraftNote({
        kind: attachWarning ? "error" : "ok",
        text: attachWarning
          ? attachWarning.trim()
          : draftFile
            ? "Draft saved with attachment (not sent). Review below and press Approve & send when ready."
            : "Draft saved (not sent). Review the final text below and press Approve & send when ready.",
      });
      onRefresh();
    } catch (err) {
      setDraftNote({ kind: "error", text: (err as Error).message });
    } finally {
      setDraftBusy(false);
    }
  }

  return (
    <section aria-label="Approvals" className="space-y-6 pb-8">
      {/* Google connection bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-rule bg-surface px-4 py-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-faint">
            Google account
          </p>
          <p className="mt-0.5 text-sm font-medium text-ink">
            {googleConnected
              ? "Connected for Calendar & Gmail drafts"
              : "Connect Google to approve meetings and email"}
          </p>
        </div>
        {!googleConnected && (
          <button
            type="button"
            onClick={handleConnectGoogle}
            disabled={connecting}
            className="min-h-[44px] bg-accent-fill px-4 text-xs font-bold text-accent-on hover:bg-accent-fill-hover disabled:opacity-50"
          >
            {connecting ? "Opening…" : "Connect Google"}
          </button>
        )}
      </div>

      {(error || connectError || draftNote) && (
        <div
          role={error || connectError || draftNote?.kind === "error" ? "alert" : "status"}
          className={`border px-3.5 py-2.5 text-sm ${
            error || connectError || draftNote?.kind === "error"
              ? "border-danger-rule bg-danger-tint font-medium text-danger-ink"
              : "border-rule bg-surface text-ink-soft"
          }`}
        >
          {connectError || error || draftNote?.text}
        </div>
      )}

      {/* Actions row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
          Waiting slips ({pendingTotal})
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCompose((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-rule-strong bg-surface px-3 text-xs font-semibold text-ink hover:border-ink"
          >
            {showCompose ? <IconX className="h-4 w-4" /> : <IconMail className="h-4 w-4" />}
            {showCompose ? "Close" : "New draft"}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh approvals"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-rule bg-surface text-ink-soft hover:border-ink hover:text-ink"
          >
            <IconRefresh className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Create email draft form (shows translated text as a slip before sending) */}
      {showCompose && (
        <form onSubmit={handleCreateDraft} className="space-y-3 border border-rule-strong bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-text">
            Create email draft
          </p>
          <p className="text-xs text-ink-soft">
            Creates a Gmail draft only. You will review the final text on a tear-off slip before
            anything is sent.
          </p>
          <div>
            <label htmlFor="draft-to" className="mb-1 block text-xs font-medium text-ink-soft">
              To
            </label>
            <input
              id="draft-to"
              type="email"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="name@example.com"
              className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink placeholder:text-ink-faint"
            />
          </div>
          <div>
            <label htmlFor="draft-subject" className="mb-1 block text-xs font-medium text-ink-soft">
              Subject
            </label>
            <input
              id="draft-subject"
              type="text"
              required
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short subject line"
              className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink placeholder:text-ink-faint"
            />
          </div>
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <label htmlFor="draft-body" className="text-xs font-medium text-ink-soft">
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
              id="draft-body"
              required
              rows={4}
              maxLength={1000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your email message…"
              className="w-full border border-rule-strong bg-bg px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-faint"
            />
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={translateToEnglish}
              onChange={(e) => setTranslateToEnglish(e.target.checked)}
              className="h-5 w-5 accent-[var(--accent)]"
            />
            <span>Translate to English</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={draftFileRef}
              type="file"
              accept={EMAIL_ACCEPT}
              className="sr-only"
              onChange={(e) => {
                const picked = e.target.files?.[0] ?? null;
                if (picked && picked.size > MAX_ATTACHMENT_BYTES) {
                  setDraftNote({ kind: "error", text: "Attachment is too large (max 10 MB)." });
                  e.target.value = "";
                  return;
                }
                setDraftFile(picked);
              }}
            />
            <button
              type="button"
              onClick={() => draftFileRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-rule-strong bg-bg px-3 text-xs font-semibold text-ink hover:border-ink"
            >
              <IconPaperclip className="h-3.5 w-3.5" />
              <span>{draftFile ? "Change file" : "Attach file"}</span>
            </button>
            {draftFile && (
              <span className="inline-flex min-w-0 items-center gap-1.5 border border-rule bg-bg px-2.5 py-1.5 text-xs text-ink">
                <IconFile className="h-3.5 w-3.5 shrink-0 text-accent-text" />
                <span className="max-w-[12rem] truncate">{draftFile.name}</span>
                <span className="shrink-0 text-ink-faint">({formatFileSize(draftFile.size)})</span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftFile(null);
                    if (draftFileRef.current) draftFileRef.current.value = "";
                  }}
                  aria-label="Remove selected attachment"
                  className="ml-0.5 text-ink-faint hover:text-danger-ink"
                >
                  <IconX className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={draftBusy || !googleConnected}
            className="min-h-[44px] w-full bg-ink px-4 text-sm font-semibold text-bg disabled:opacity-45 sm:w-auto"
          >
            {draftBusy ? "Saving draft…" : "Save draft"}
          </button>
          {!googleConnected && (
            <p className="text-xs font-medium text-danger-ink">
              Connect Google first to save a Gmail draft.
            </p>
          )}
        </form>
      )}

      {/* Pending slips stack */}
      {loading && pendingTotal === 0 ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 border border-rule bg-surface-muted" />
          ))}
        </div>
      ) : pendingTotal === 0 ? (
        <div className="border-y border-rule py-10">
          <p className="text-base font-semibold text-ink">No slips waiting.</p>
          <p className="mt-1 text-sm text-ink-soft">
            Calendar invites, email drafts, and task deletions always appear here for approval
            before anything happens.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingDeletes.map((item) => (
            <DeleteSlip
              key={`del-${item.id}`}
              item={item}
              api={api}
              onResolved={onDeleteResolved}
              onSettled={onRefresh}
            />
          ))}
          {calendarRuns.map((run) => (
            <CalendarSlip
              key={`cal-${run.id}`}
              run={run}
              api={api}
              googleConnected={googleConnected}
              onSettled={onRefresh}
            />
          ))}
          {pendingDrafts.map((draft) => (
            <EmailSlip key={`email-${draft.id}`} draft={draft} api={api} onSettled={onRefresh} />
          ))}
        </div>
      )}

      {/* Recent handled email drafts */}
      {handledDrafts.length > 0 && (
        <section aria-label="Handled email drafts" className="border-t border-rule pt-5">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
            Recent email drafts
          </h3>
          <ul className="divide-y divide-rule border-t border-rule">
            {handledDrafts.slice(0, 10).map((d) => (
              <li key={d.id} className="space-y-1 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{d.subject}</p>
                  <span
                    className={`border px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] ${
                      d.status === "sent"
                        ? "border-stamp-ink bg-stamp-bg text-stamp-ink"
                        : d.status === "uncertain"
                          ? "border-accent bg-accent-tint text-ink"
                          : d.status === "failed" || d.status === "rejected"
                            ? "border-danger-rule bg-danger-tint text-danger-ink"
                            : "border-rule text-ink-soft"
                    }`}
                  >
                    {humanStatus(d.status)}
                  </span>
                </div>
                <p className="text-xs text-ink-faint">
                  To {d.recipient}
                  {d.created_at ? ` · ${formatDateTimeIST(d.created_at)}` : ""}
                </p>
                {d.status === "uncertain" && (
                  <p className="text-xs font-medium text-accent-text">
                    Check Gmail’s Sent folder before retrying.
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-soft">
                  {d.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
