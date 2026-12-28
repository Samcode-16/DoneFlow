import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { SlipResult } from "../lib/types";
import { IconCheck, IconX } from "./Icons";

type Props = {
  who: string;
  what: string;
  when: string;
  kindLabel: string;
  approveLabel?: string;
  rejectLabel?: string;
  approveDisabled?: boolean;
  rejectDisabled?: boolean;
  statusNote?: string;
  children?: ReactNode;
  onApprove: () => Promise<SlipResult>;
  onReject: () => Promise<SlipResult>;
};

const SWIPE_THRESHOLD = 88;
const MAX_DRAG = 132;

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("button, a, input, textarea, select, label"));
}

export default function TearOffSlip({
  who,
  what,
  when,
  kindLabel,
  approveLabel = "Approve",
  rejectLabel = "Reject",
  approveDisabled = false,
  rejectDisabled = false,
  statusNote,
  children,
  onApprove,
  onReject,
}: Props) {
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [result, setResult] = useState<SlipResult | null>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const startRef = useRef<{ x: number; y: number; locked: "h" | "v" | null } | null>(null);
  const settled = result?.state === "done" || result?.state === "rejected";
  const canSwipe = !settled && !busy;

  async function runApprove() {
    if (busy || settled || approveDisabled) return;
    setBusy("approve");
    setOffsetX(0);
    try {
      const outcome = await onApprove();
      setResult(outcome);
    } catch (e) {
      setResult({ state: "error", message: (e as Error).message || "Action failed. Try again." });
    } finally {
      setBusy(null);
    }
  }

  async function runReject() {
    if (busy || settled || rejectDisabled) return;
    setBusy("reject");
    setOffsetX(0);
    try {
      const outcome = await onReject();
      setResult(outcome);
    } catch (e) {
      setResult({ state: "error", message: (e as Error).message || "Could not reject. Try again." });
    } finally {
      setBusy(null);
    }
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!canSwipe || isInteractiveTarget(e.target)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    startRef.current = { x: e.clientX, y: e.clientY, locked: null };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const start = startRef.current;
    if (!start || !canSwipe) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        startRef.current = null;
        return;
      }
      start.locked = "h";
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDragging(true);
    }

    const clamped = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx));
    if (clamped > 0 && approveDisabled) {
      setOffsetX(Math.min(clamped, 28));
      return;
    }
    if (clamped < 0 && rejectDisabled) {
      setOffsetX(Math.max(clamped, -28));
      return;
    }
    setOffsetX(clamped);
  }

  function onPointerEnd() {
    const start = startRef.current;
    startRef.current = null;
    if (!start || !dragging) {
      setDragging(false);
      setOffsetX(0);
      return;
    }
    const dx = offsetX;
    setDragging(false);
    setOffsetX(0);

    if (dx >= SWIPE_THRESHOLD && !approveDisabled) {
      void runApprove();
    } else if (dx <= -SWIPE_THRESHOLD && !rejectDisabled) {
      void runReject();
    }
  }

  const revealApprove = offsetX > 12;
  const revealReject = offsetX < -12;

  return (
    <div className="relative overflow-hidden border border-rule-strong bg-surface-muted">
      {/* Flat swipe reveal backdrop (no gradients) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-between px-5 text-xs font-bold uppercase tracking-[0.12em] ${
          revealApprove
            ? "bg-accent-fill text-accent-on"
            : revealReject
              ? "bg-danger-tint text-danger-ink"
              : "bg-surface-muted text-ink-faint"
        }`}
      >
        <span className={`flex items-center gap-1.5 ${revealApprove ? "opacity-100" : "opacity-0"}`}>
          <IconCheck className="h-4 w-4" />
          {approveLabel}
        </span>
        <span className={`flex items-center gap-1.5 ${revealReject ? "opacity-100" : "opacity-0"}`}>
          {rejectLabel}
          <IconX className="h-4 w-4" />
        </span>
      </div>

      {/* The tear-off slip itself */}
      <article
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        style={{
          transform: offsetX ? `translateX(${offsetX}px)` : undefined,
          transition: dragging ? "none" : "transform 160ms ease-out",
          touchAction: "pan-y",
        }}
        className={`relative bg-surface ${settled ? "opacity-90" : ""}`}
        aria-busy={Boolean(busy)}
      >
        {/* Top marigold ticket edge */}
        <div className={`h-[3px] w-full ${settled ? "bg-rule-strong" : "bg-accent-fill"}`} />

        {/* Perforated tear stub header */}
        <div className="relative flex items-center justify-between gap-3 border-b border-dashed border-rule-strong px-4 py-2.5">
          {/* Paper punch notches on left and right edges (flat SVG arcs, zero gradients) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[7px] -left-[7px] h-3 w-3 rounded-full border border-rule-strong bg-bg"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[7px] -right-[7px] h-3 w-3 rounded-full border border-rule-strong bg-bg"
          />

          <div className="min-w-0 flex items-baseline gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text">
              {kindLabel}
            </span>
            <span className="truncate text-xs text-ink-faint">{who}</span>
          </div>
          <span className="shrink-0 text-xs font-medium text-ink-soft">{when}</span>
        </div>

        {/* Body */}
        <div className="relative px-4 pb-4 pt-3.5">
          <h3 className="pr-2 text-base font-semibold leading-snug text-ink">{what}</h3>

          {statusNote && !result && (
            <p className="mt-1.5 text-xs font-medium text-danger-ink">{statusNote}</p>
          )}

          {children && <div className="mt-3">{children}</div>}

          {/* Server-confirmed stamp overlay */}
          {result?.state === "done" && (
            <div
              role="status"
              className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3"
            >
              <span className="text-sm text-ink-soft">{result.message}</span>
              <span className="done-stamp inline-block border-2 border-stamp-ink bg-stamp-bg px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-stamp-ink">
                Done
              </span>
            </div>
          )}

          {result?.state === "rejected" && (
            <div
              role="status"
              className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3"
            >
              <span className="text-sm text-ink-soft">{result.message}</span>
              <span className="inline-block border border-danger-rule bg-danger-tint px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-danger-ink">
                Rejected
              </span>
            </div>
          )}

          {result?.state === "warning" && (
            <div
              role="alert"
              className="mt-3 border border-accent bg-accent-tint px-3 py-2 text-sm font-medium text-ink"
            >
              {result.message}
            </div>
          )}

          {result?.state === "error" && (
            <div
              role="alert"
              className="mt-3 border border-danger-rule bg-danger-tint px-3 py-2 text-sm font-medium text-danger-ink"
            >
              {result.message}
            </div>
          )}

          {/* Visible 44px action buttons */}
          {!settled && (
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={runApprove}
                disabled={Boolean(busy) || approveDisabled}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 bg-accent-fill px-4 text-sm font-semibold text-accent-on transition-colors hover:bg-accent-fill-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <IconCheck className="h-4 w-4 shrink-0" />
                <span>{busy === "approve" ? "Confirming…" : approveLabel}</span>
              </button>
              <button
                type="button"
                onClick={runReject}
                disabled={Boolean(busy) || rejectDisabled}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-rule-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-danger-ink hover:text-danger-ink disabled:cursor-not-allowed disabled:opacity-45"
              >
                <IconX className="h-4 w-4 shrink-0" />
                <span>{busy === "reject" ? "Working…" : rejectLabel}</span>
              </button>
            </div>
          )}

          {!settled && (
            <p className="mt-2 hidden text-[11px] text-ink-faint sm:block">
              Swipe right to approve, left to reject, or use the buttons above.
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
