import {
  describeActivity,
  formatRelativeTime,
  humanStatus,
  humanToolName,
} from "../lib/format";
import type { ActivityRun } from "../lib/types";
import { IconRefresh } from "./Icons";

type Props = {
  items: ActivityRun[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
};

export default function ActivityView({ items, loading, error, onRefresh }: Props) {
  return (
    <section aria-label="Activity" className="space-y-4 pb-8">
      <div className="flex items-center justify-between border-b border-rule pb-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
          Recent actions ({items.length})
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh activity"
          className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-ink-soft hover:text-ink"
        >
          <IconRefresh className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border border-danger-rule bg-danger-tint px-3.5 py-2.5 text-sm font-medium text-danger-ink"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[44px] px-2 text-xs font-bold underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-3 py-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-14 border-b border-rule bg-surface-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="border-y border-rule py-10">
          <p className="text-base font-semibold text-ink">No activity logged yet.</p>
          <p className="mt-1 text-sm text-ink-soft">
            Approved, rejected, and completed actions appear here as a permanent record.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-rule border-b border-rule">
          {items.map((run) => {
            const badgeStyle =
              run.status === "completed" || run.status === "sent"
                ? "border-stamp-ink bg-stamp-bg text-stamp-ink"
                : run.status === "awaiting_approval" || run.status === "running"
                  ? "border-accent bg-accent-tint text-accent-text"
                  : run.status === "failed" || run.status === "rejected"
                    ? "border-danger-rule bg-danger-tint text-danger-ink"
                    : "border-rule text-ink-soft";

            return (
              <li key={run.id} className="space-y-1 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-faint">
                    {humanToolName(run.tool)}
                  </span>
                  <span
                    className={`border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${badgeStyle}`}
                  >
                    {humanStatus(run.status)}
                  </span>
                </div>
                <p className="break-words text-sm font-medium leading-snug text-ink">
                  {describeActivity(run)}
                </p>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink-faint">
                  <span className="break-words">{run.result || ""}</span>
                  <span className="shrink-0">{formatRelativeTime(run.created_at)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
