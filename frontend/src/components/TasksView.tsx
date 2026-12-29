import { useState, type FormEvent } from "react";
import type { DoneFlowApi } from "../lib/api";
import { formatShortDate, priorityLabel, prioritySquareClass, todayIsoIST } from "../lib/format";
import type { Task, TaskPriority } from "../lib/types";
import { IconCheck, IconEdit, IconPlus, IconTrash, IconX } from "./Icons";

type Props = {
  api: DoneFlowApi;
  tasks: Task[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
};

type Filter = "open" | "completed" | "all";

export default function TasksView({ api, tasks, loading, error, onRefresh }: Props) {
  const [filter, setFilter] = useState<Filter>("open");
  const [showDetails, setShowDetails] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDue, setNewDue] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDue, setEditDue] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const today = todayIsoIST();
  const visible = tasks.filter((t) => {
    if (filter === "open") return t.status !== "completed";
    if (filter === "completed") return t.status === "completed";
    return true;
  });

  async function addTask(e: FormEvent) {
    e.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned) {
      setNote({ kind: "error", text: "Enter a task title." });
      return;
    }
    if (busyId) return;
    setBusyId("add");
    setNote(null);
    try {
      await api.createTask({
        title: cleaned,
        due_date: newDue || null,
        priority: newPriority,
      });
      setNewTitle("");
      setNewDue("");
      setNewPriority("medium");
      setShowDetails(false);
      setNote({ kind: "ok", text: `Added “${cleaned}”.` });
      onRefresh();
    } catch (err) {
      setNote({ kind: "error", text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDue(task.due_date ? task.due_date.slice(0, 10) : "");
    setEditPriority(task.priority ?? "medium");
    setConfirmDeleteId(null);
    setNote(null);
  }

  async function saveEdit(e: FormEvent, taskId: string) {
    e.preventDefault();
    const cleaned = editTitle.trim();
    if (!cleaned) {
      setNote({ kind: "error", text: "Title cannot be blank." });
      return;
    }
    if (busyId) return;
    setBusyId(taskId);
    setNote(null);
    try {
      await api.editTask(taskId, {
        title: cleaned,
        due_date: editDue || null,
        priority: editPriority,
      });
      setEditingId(null);
      setNote({ kind: "ok", text: `Updated “${cleaned}”.` });
      onRefresh();
    } catch (err) {
      setNote({ kind: "error", text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  }

  async function complete(task: Task) {
    if (busyId) return;
    setBusyId(task.id);
    setNote(null);
    try {
      await api.completeTask(task.id);
      setNote({ kind: "ok", text: `Completed “${task.title}”.` });
      onRefresh();
    } catch (err) {
      setNote({ kind: "error", text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  }

  async function remove(task: Task) {
    if (busyId) return;
    setBusyId(task.id);
    setNote(null);
    try {
      await api.deleteTask(task.id);
      setConfirmDeleteId(null);
      setNote({ kind: "ok", text: `Deleted “${task.title}”.` });
      onRefresh();
    } catch (err) {
      setNote({ kind: "error", text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  }

  const openCount = tasks.filter((t) => t.status !== "completed").length;
  const doneCount = tasks.length - openCount;

  return (
    <section aria-label="Tasks" className="space-y-4 pb-8">
      {/* Always-ready quick add */}
      <form onSubmit={addTask} className="space-y-2.5 border border-rule-strong bg-surface p-3.5">
        <label htmlFor="new-task-title" className="block text-xs font-bold uppercase tracking-[0.12em] text-accent-text">
          Quick add task
        </label>
        <div className="flex gap-2">
          <input
            id="new-task-title"
            type="text"
            required
            maxLength={200}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="What needs doing?"
            className="min-h-[44px] min-w-0 flex-1 border border-rule-strong bg-bg px-3 text-sm text-ink placeholder:text-ink-faint"
          />
          <button
            type="submit"
            disabled={busyId === "add" || !newTitle.trim()}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 bg-accent-fill px-3.5 text-xs font-bold text-accent-on hover:bg-accent-fill-hover disabled:opacity-45"
          >
            <IconPlus className="h-4 w-4" />
            <span>{busyId === "add" ? "Saving…" : "Add"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
        >
          {showDetails ? (
            <>
              <IconX className="h-3.5 w-3.5" />
              Hide date &amp; priority
            </>
          ) : (
            "Set due date or priority"
          )}
        </button>

        {showDetails && (
          <div className="grid grid-cols-1 gap-3 border-t border-rule pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-task-due" className="mb-1 block text-xs font-medium text-ink-soft">
                Due date
              </label>
              <input
                id="new-task-due"
                type="date"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="new-task-priority"
                className="mb-1 block text-xs font-medium text-ink-soft"
              >
                Priority
              </label>
              <select
                id="new-task-priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
        )}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-1">
        <div role="tablist" aria-label="Filter tasks" className="flex items-center gap-1">
          {(
            [
              ["open", `Open (${openCount})`],
              ["completed", `Done (${doneCount})`],
              ["all", `All (${tasks.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={filter === id}
              onClick={() => setFilter(id)}
              className={`min-h-[44px] px-2.5 text-xs font-semibold transition-colors ${
                filter === id
                  ? "border-b-2 border-accent text-ink"
                  : "text-ink-faint hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {filter !== "completed" && openCount > 0 && (
          <span aria-hidden="true" className="inline-flex items-center gap-2.5 px-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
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

      {(error || note) && (
        <div
          role={error || note?.kind === "error" ? "alert" : "status"}
          className={`flex flex-wrap items-center justify-between gap-2 border px-3.5 py-2.5 text-sm ${
            error || note?.kind === "error"
              ? "border-danger-rule bg-danger-tint font-medium text-danger-ink"
              : "border-rule bg-surface text-ink-soft"
          }`}
        >
          <span>{error || note?.text}</span>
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

      {loading && tasks.length === 0 ? (
        <div className="space-y-3 py-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-14 border-b border-rule bg-surface-muted" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="border-y border-rule py-10">
          <p className="text-base font-semibold text-ink">
            {filter === "open"
              ? "All clear — no open tasks."
              : filter === "completed"
                ? "No completed tasks yet."
                : "No tasks yet."}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            Add one above, or speak into the bar below.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-rule border-b border-rule">
          {visible.map((t) => {
            const done = t.status === "completed";
            const overdue = !done && Boolean(t.due_date && t.due_date.slice(0, 10) < today);
            const isEditing = editingId === t.id;
            const isConfirming = confirmDeleteId === t.id;
            const isBusy = busyId === t.id;

            if (isEditing) {
              return (
                <li key={t.id} className="py-3">
                  <form
                    onSubmit={(e) => saveEdit(e, t.id)}
                    className="space-y-3 border border-rule-strong bg-surface p-3.5"
                  >
                    <div>
                      <label
                        htmlFor={`edit-title-${t.id}`}
                        className="mb-1 block text-xs font-medium text-ink-soft"
                      >
                        Title
                      </label>
                      <input
                        id={`edit-title-${t.id}`}
                        type="text"
                        required
                        maxLength={200}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`edit-due-${t.id}`}
                          className="mb-1 block text-xs font-medium text-ink-soft"
                        >
                          Due date
                        </label>
                        <input
                          id={`edit-due-${t.id}`}
                          type="date"
                          value={editDue}
                          onChange={(e) => setEditDue(e.target.value)}
                          className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-priority-${t.id}`}
                          className="mb-1 block text-xs font-medium text-ink-soft"
                        >
                          Priority
                        </label>
                        <select
                          id={`edit-priority-${t.id}`}
                          value={editPriority}
                          onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                          className="min-h-[44px] w-full border border-rule-strong bg-bg px-3 text-sm text-ink"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="min-h-[44px] bg-accent-fill px-4 text-sm font-semibold text-accent-on disabled:opacity-50"
                      >
                        {isBusy ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[44px] border border-rule-strong px-4 text-sm text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </li>
              );
            }

            return (
              <li key={t.id} className="py-3">
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => !done && complete(t)}
                    disabled={done || isBusy}
                    title={done ? undefined : `${priorityLabel(t.priority)} — mark as done`}
                    aria-label={
                      done
                        ? `Completed: ${t.title}`
                        : `Mark “${t.title}” (${priorityLabel(t.priority)}) done`
                    }
                    className={`mt-0.5 inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center transition-colors disabled:opacity-50 ${
                      done
                        ? "border border-rule bg-stamp-bg text-stamp-ink"
                        : prioritySquareClass(t.priority)
                    }`}
                  >
                    {isBusy ? (
                      <span className="text-[11px] font-bold">…</span>
                    ) : done ? (
                      <IconCheck className="h-4 w-4" />
                    ) : null}
                  </button>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <p
                      className={`break-words text-[15px] font-medium leading-snug ${
                        done ? "text-ink-faint line-through" : "text-ink"
                      }`}
                    >
                      {t.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className={overdue ? "font-semibold text-danger-ink" : "text-ink-faint"}>
                        {overdue
                          ? `Overdue · ${formatShortDate(t.due_date)}`
                          : formatShortDate(t.due_date)}
                      </span>
                      {t.priority && (
                        <span
                          className={
                            t.priority === "high" && !done
                              ? "font-semibold uppercase tracking-[0.06em] text-accent-text"
                              : "uppercase tracking-[0.06em] text-ink-faint"
                          }
                        >
                          {t.priority}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center">
                    {!done && (
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        aria-label={`Edit “${t.title}”`}
                        className="inline-flex h-[44px] w-[44px] items-center justify-center text-ink-faint hover:text-ink"
                      >
                        <IconEdit className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(isConfirming ? null : t.id)}
                      aria-label={`Delete “${t.title}”`}
                      className="inline-flex h-[44px] w-[44px] items-center justify-center text-ink-faint hover:text-danger-ink"
                    >
                      <IconTrash className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isConfirming && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border border-danger-rule bg-danger-tint px-3 py-2">
                    <span className="text-xs font-medium text-danger-ink">
                      Permanently delete this task?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => remove(t)}
                        disabled={isBusy}
                        className="min-h-[44px] bg-danger-ink px-3.5 text-xs font-bold text-bg disabled:opacity-50"
                      >
                        {isBusy ? "Deleting…" : "Confirm delete"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] px-2 text-xs font-semibold text-ink"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
