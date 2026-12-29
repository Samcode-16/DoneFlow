export type TaskPriority = "low" | "medium" | "high";

export type Task = {
  id: string;
  title: string;
  due_date: string | null;
  priority?: TaskPriority;
  status: string;
  created_at?: string;
};

export type CalendarEvent = {
  id?: string;
  google_id: string;
  title: string;
  starts_at: string;
  created_at?: string;
};

export type CalendarRunInput = {
  title: string;
  start: string;
  minutes: number;
  event_id?: string | null;
};

export type CalendarRun = {
  id: string;
  tool?: string;
  status: string;
  input: CalendarRunInput;
  result?: string | null;
  created_at?: string;
};

export type DraftAttachment = {
  filename: string;
  mime_type: string;
  size: number;
};

export type ParsedDocument = {
  filename: string;
  text: string;
  truncated?: boolean;
  mock?: boolean;
};

export type EmailDraft = {
  id: string;
  gmail_id?: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  created_at?: string;
};

export type PendingDelete = {
  id: string;
  title: string;
  requestedAt: string;
};

export type ActivityRun = {
  id: string;
  tool: string;
  input?: Record<string, unknown> | null;
  status: string;
  result?: string | null;
  created_at: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
  mock?: boolean;
  createdAt: string;
};

export type HealthInfo = {
  ok: boolean;
  live: boolean;
  tts_enabled: boolean;
  doc_ai_enabled?: boolean;
};

export type TabId = "today" | "tasks" | "approvals" | "activity";

export type ThemeMode = "light" | "dark";

export type SlipResult =
  | { state: "done"; message: string }
  | { state: "rejected"; message: string }
  | { state: "warning"; message: string }
  | { state: "error"; message: string };
