import type { LanguagePreference } from "./languages";
import type {
  ActivityRun,
  CalendarEvent,
  CalendarRun,
  CalendarRunInput,
  DraftAttachment,
  EmailDraft,
  HealthInfo,
  ParsedDocument,
  Task,
  TaskPriority,
} from "./types";

const SUPABASE_URL = (import.meta.env.SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = (import.meta.env.SUPABASE_ANON_KEY ?? "").trim();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function extractDetail(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (first && typeof first === "object" && "msg" in first) {
        return String((first as { msg: unknown }).msg);
      }
    }
  }
  return fallback;
}

async function request<T>(
  path: string,
  token: string,
  options: RequestInit = {},
  fallbackError = "Request failed",
  onUnauthorized?: () => void
): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(options.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !(options.body instanceof Blob) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection.", 0);
  }

  let data: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (response.status === 401) {
    onUnauthorized?.();
    throw new ApiError(extractDetail(data, "Session expired. Please sign in again."), 401);
  }

  if (!response.ok) {
    throw new ApiError(extractDetail(data, fallbackError), response.status);
  }

  return data as T;
}

export async function signUpWithPassword(email: string, password: string): Promise<string> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json();
  if (!response.ok) throw new ApiError(data.msg ?? "Could not create the account.", response.status);
  if (!data.access_token) throw new ApiError("Check your email to confirm, then sign in.", 0);
  return data.access_token;
}

export async function signInWithPassword(email: string, password: string): Promise<string> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new ApiError("Sign-in is not configured. Check SUPABASE_URL and SUPABASE_ANON_KEY.", 0);
  }
  let response: Response;
  try {
    response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new ApiError("Could not reach the sign-in service. Check your connection.", 0);
  }
  let data: { access_token?: string; error_description?: string; msg?: string } = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok || !data.access_token) {
    throw new ApiError(
      data.error_description || data.msg || "Sign-in failed. Check your email and password.",
      response.status
    );
  }
  return data.access_token;
}

export const fetchHealth = () =>
  request<HealthInfo>("/api/health", "", {}, "Health check unavailable");

export const createApi = (token: string, onUnauthorized: () => void) => ({
  getTasks: () =>
    request<Task[]>("/api/tasks", token, {}, "Could not load tasks", onUnauthorized),

  createTask: (payload: { title: string; due_date?: string | null; priority?: TaskPriority }) =>
    request<Task>(
      "/api/tasks",
      token,
      { method: "POST", body: JSON.stringify(payload) },
      "Could not create task",
      onUnauthorized
    ),

  editTask: (
    taskId: string,
    payload: { title?: string; due_date?: string | null; priority?: TaskPriority }
  ) =>
    request<Task>(
      `/api/tasks/${taskId}`,
      token,
      { method: "PATCH", body: JSON.stringify(payload) },
      "Could not update task",
      onUnauthorized
    ),

  completeTask: (taskId: string) =>
    request<Task>(
      `/api/tasks/${taskId}/complete`,
      token,
      { method: "POST" },
      "Could not complete task",
      onUnauthorized
    ),

  deleteTask: (taskId: string) =>
    request<Task>(
      `/api/tasks/${taskId}?confirm=true`,
      token,
      { method: "DELETE" },
      "Could not delete task",
      onUnauthorized
    ),

  getGoogleStatus: () =>
    request<{ connected: boolean }>(
      "/api/google/status",
      token,
      {},
      "Could not check Google status",
      onUnauthorized
    ),

  connectGoogle: () =>
    request<{ url: string }>(
      "/api/google/connect",
      token,
      { method: "POST" },
      "Could not start Google connection",
      onUnauthorized
    ),

  getUpcomingMeetings: () =>
    request<CalendarEvent[]>(
      "/api/calendar/upcoming",
      token,
      {},
      "Could not load upcoming meetings",
      onUnauthorized
    ),

  getPendingCalendar: () =>
    request<CalendarRun[]>(
      "/api/calendar/pending",
      token,
      {},
      "Could not load calendar approvals",
      onUnauthorized
    ),

  approveCalendar: (runId: string, event: CalendarRunInput) =>
    request<{ message: string }>(
      `/api/calendar/${runId}/approve`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          title: event.title,
          start: event.start,
          minutes: event.minutes,
          ...(event.event_id ? { event_id: event.event_id } : {}),
        }),
      },
      "Could not approve calendar event",
      onUnauthorized
    ),

  rejectCalendar: (runId: string) =>
    request<{ message: string }>(
      `/api/calendar/${runId}/reject`,
      token,
      { method: "POST" },
      "Could not reject calendar event",
      onUnauthorized
    ),

  getEmailDrafts: () =>
    request<EmailDraft[]>(
      "/api/email/drafts",
      token,
      {},
      "Could not load email drafts",
      onUnauthorized
    ),

  createEmailDraft: (payload: {
    recipient: string;
    subject: string;
    body: string;
    translate_to_english: boolean;
  }) =>
    request<EmailDraft>(
      "/api/email/drafts",
      token,
      { method: "POST", body: JSON.stringify(payload) },
      "Could not create email draft",
      onUnauthorized
    ),

  approveAndSendEmail: (draftId: string) =>
    request<{ status: string; message: string }>(
      `/api/email/drafts/${draftId}/approve-and-send`,
      token,
      { method: "POST" },
      "Could not send email",
      onUnauthorized
    ),

  rejectEmailDraft: (draftId: string) =>
    request<{ status: string; message: string }>(
      `/api/email/drafts/${draftId}/reject`,
      token,
      { method: "POST" },
      "Could not reject email draft",
      onUnauthorized
    ),

  listDraftAttachments: (draftId: string) =>
    request<DraftAttachment[]>(
      `/api/email/drafts/${draftId}/attachments`,
      token,
      {},
      "Could not load attachments",
      onUnauthorized
    ),

  addDraftAttachment: (draftId: string, file: File) => {
    const mime = (file.type || "application/octet-stream").split(";")[0].trim().toLowerCase();
    return request<DraftAttachment[]>(
      `/api/email/drafts/${draftId}/attachments?filename=${encodeURIComponent(file.name)}`,
      token,
      {
        method: "POST",
        body: file,
        headers: { "Content-Type": mime },
      },
      "Could not attach file",
      onUnauthorized
    );
  },

  removeDraftAttachment: (draftId: string, filename: string) =>
    request<DraftAttachment[]>(
      `/api/email/drafts/${draftId}/attachments?filename=${encodeURIComponent(filename)}`,
      token,
      { method: "DELETE" },
      "Could not remove attachment",
      onUnauthorized
    ),

  parseDocument: (file: File, language: LanguagePreference = "auto") => {
    const mime = (file.type || "application/octet-stream").split(";")[0].trim().toLowerCase();
    const params = new URLSearchParams({ filename: file.name });
    if (language && language !== "auto") params.set("language", language);
    return request<ParsedDocument>(
      `/api/documents/parse?${params.toString()}`,
      token,
      {
        method: "POST",
        body: file,
        headers: { "Content-Type": mime },
      },
      "Could not read document",
      onUnauthorized
    );
  },

  getActivity: () =>
    request<ActivityRun[]>(
      "/api/activity",
      token,
      {},
      "Could not load activity",
      onUnauthorized
    ),

  sendChat: (
    message: string,
    history: { role: "user" | "assistant"; content: string }[],
    document?: { filename: string; text: string } | null
  ) =>
    request<{
      reply: string;
      tasks: Task[];
      mock?: boolean;
      events?: unknown[];
      deletes?: { id: string; title: string }[];
    }>(
      "/api/chat",
      token,
      {
        method: "POST",
        body: JSON.stringify({
          message,
          history,
          ...(document ? { document: { filename: document.filename, text: document.text } } : {}),
        }),
      },
      "Could not send message",
      onUnauthorized
    ),

  transcribeVoice: (audio: Blob, language: LanguagePreference = "auto") => {
    const baseMime = (audio.type || "audio/webm").split(";")[0].trim().toLowerCase();
    const query =
      language && language !== "auto" ? `?language=${encodeURIComponent(language)}` : "";
    return request<{ text: string; mock?: boolean }>(
      `/api/voice${query}`,
      token,
      {
        method: "POST",
        body: audio,
        headers: { "Content-Type": baseMime },
      },
      "Could not transcribe audio",
      onUnauthorized
    );
  },

  synthesizeSpeech: (text: string, language: string) =>
    request<{ audio: string }>(
      "/api/speech",
      token,
      { method: "POST", body: JSON.stringify({ text: text.slice(0, 500), language }) },
      "Could not generate audio",
      onUnauthorized
    ),
});

export type DoneFlowApi = ReturnType<typeof createApi>;
