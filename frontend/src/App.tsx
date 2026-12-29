import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import ActivityView from "./components/ActivityView";
import ApprovalsView from "./components/ApprovalsView";
import Composer from "./components/Composer";
import ConversationThread from "./components/ConversationThread";
import { IconMoon, IconSun } from "./components/Icons";
import { BrandMark } from "./components/LandingIllustrations";
import LandingPage from "./components/LandingPage";
import LanguagePicker from "./components/LanguagePicker";
import SignIn from "./components/SignIn";
import TasksView from "./components/TasksView";
import TodayView from "./components/TodayView";
import { createApi, fetchHealth } from "./lib/api";
import { formatHeaderDate } from "./lib/format";
import {
  isValidLanguagePreference,
  resolveSpeechLanguage,
  type LanguagePreference,
} from "./lib/languages";
import type {
  ActivityRun,
  CalendarEvent,
  CalendarRun,
  ChatMessage,
  EmailDraft,
  HealthInfo,
  ParsedDocument,
  PendingDelete,
  TabId,
  Task,
  ThemeMode,
} from "./lib/types";

const TABS: { id: TabId; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "tasks", label: "Tasks" },
  { id: "approvals", label: "Approvals" },
  { id: "activity", label: "Activity" },
];

function initialTheme(): ThemeMode {
  if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) {
    return "dark";
  }
  return "light";
}

function applyTheme(mode: ThemeMode) {
  const dark = mode === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = mode;
  try {
    localStorage.setItem("doneflow-theme", mode);
  } catch {
    // Ignore storage errors in private browsing.
  }
  const color = dark ? "#151310" : "#F6F1E7";
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", color);
  });
}

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const SPEECH_LANG_KEY = "doneflow-speech-lang";
const AUTO_SPEAK_KEY = "doneflow-auto-speak";

function initialAutoSpeak(): boolean {
  try {
    return localStorage.getItem(AUTO_SPEAK_KEY) !== "off";
  } catch {
    return true;
  }
}

function initialSpeechLanguage(): LanguagePreference {
  try {
    const saved = localStorage.getItem(SPEECH_LANG_KEY);
    if (isValidLanguagePreference(saved)) return saved;
  } catch {
    // Ignore storage errors.
  }
  return "auto";
}

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem("token") ?? "");
  const [authView, setAuthView] = useState<"welcome" | "signin">("welcome");
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [speechLanguage, setSpeechLanguage] = useState<LanguagePreference>(initialSpeechLanguage);
  const [tab, setTab] = useState<TabId>("today");
  const [confirmLogout, setConfirmLogout] = useState(false);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [meetings, setMeetings] = useState<CalendarEvent[]>([]);
  const [calendarRuns, setCalendarRuns] = useState<CalendarRun[]>([]);
  const [emailDrafts, setEmailDrafts] = useState<EmailDraft[]>([]);
  const [activity, setActivity] = useState<ActivityRun[]>([]);
  const [pendingDeletes, setPendingDeletes] = useState<PendingDelete[]>([]);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({
    tasks: "",
    meetings: "",
    approvals: "",
    activity: "",
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(initialAutoSpeak);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechNote, setSpeechNote] = useState("");
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const stopSpeaking = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    setSpeakingId(null);
  }, []);

  useEffect(() => {
    return () => {
      activeAudioRef.current?.pause();
    };
  }, []);

  const signOut = useCallback(() => {
    setConfirmLogout(false);
    stopSpeaking();
    audioCacheRef.current.clear();
    sessionStorage.removeItem("token");
    setToken("");
    setAuthView("welcome");
    setTasks([]);
    setMeetings([]);
    setCalendarRuns([]);
    setEmailDrafts([]);
    setActivity([]);
    setPendingDeletes([]);
    setGoogleConnected(false);
    setMessages([]);
    setSpeechNote("");
    setErrors({ tasks: "", meetings: "", approvals: "", activity: "" });
  }, [stopSpeaking]);

  const api = useMemo(() => createApi(token, signOut), [token, signOut]);

  useEffect(() => {
    if (!confirmLogout) return;
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") setConfirmLogout(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmLogout]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const [tasksRes, meetingsRes, pendingCalRes, googleRes, draftsRes, activityRes] =
      await Promise.allSettled([
        api.getTasks(),
        api.getUpcomingMeetings(),
        api.getPendingCalendar(),
        api.getGoogleStatus(),
        api.getEmailDrafts(),
        api.getActivity(),
      ]);

    const nextErrors = { tasks: "", meetings: "", approvals: "", activity: "" };

    if (tasksRes.status === "fulfilled") setTasks(tasksRes.value);
    else nextErrors.tasks = tasksRes.reason?.message || "Could not load tasks.";

    if (meetingsRes.status === "fulfilled") setMeetings(meetingsRes.value);
    else nextErrors.meetings = meetingsRes.reason?.message || "Could not load upcoming meetings.";

    if (pendingCalRes.status === "fulfilled") setCalendarRuns(pendingCalRes.value);
    else nextErrors.approvals = pendingCalRes.reason?.message || "Could not load calendar approvals.";

    if (googleRes.status === "fulfilled") setGoogleConnected(googleRes.value.connected);

    if (draftsRes.status === "fulfilled") setEmailDrafts(draftsRes.value);
    else if (!nextErrors.approvals) {
      nextErrors.approvals = draftsRes.reason?.message || "Could not load email drafts.";
    }

    if (activityRes.status === "fulfilled") setActivity(activityRes.value);
    else nextErrors.activity = activityRes.reason?.message || "Could not load activity.";

    setErrors(nextErrors);
    setLoading(false);
  }, [api, token]);

  useEffect(() => {
    if (token) void loadAll();
  }, [token, loadAll]);

  function handleSignedIn(nextToken: string) {
    sessionStorage.setItem("token", nextToken);
    setTab("today");
    setMessages([]);
    setToken(nextToken);
  }

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  function changeSpeechLanguage(next: LanguagePreference) {
    setSpeechLanguage(next);
    try {
      localStorage.setItem(SPEECH_LANG_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  }

  function pushAssistant(content: string, opts?: { error?: boolean; mock?: boolean }) {
    setMessages((prev) => [
      ...prev,
      {
        id: makeId(),
        role: "assistant",
        content,
        error: opts?.error,
        mock: opts?.mock,
        createdAt: new Date().toISOString(),
      },
    ]);
  }

  function toggleAutoSpeak() {
    setAutoSpeak((prev) => {
      const next = !prev;
      if (!next) stopSpeaking();
      try {
        localStorage.setItem(AUTO_SPEAK_KEY, next ? "on" : "off");
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  function getCachedAudio(id: string, lang: string): string | undefined {
    return audioCacheRef.current.get(`${id}:${lang}`);
  }

  function cacheAudio(id: string, lang: string, src: string) {
    audioCacheRef.current.set(`${id}:${lang}`, src);
  }

  async function speakReply(id: string, replyText: string) {
    const ttsEnabled = health?.tts_enabled ?? true;
    if (!ttsEnabled || !autoSpeak || !replyText.trim()) return;
    stopSpeaking();
    setSpeechNote("");
    const lang = resolveSpeechLanguage(replyText, speechLanguage);
    try {
      let src = getCachedAudio(id, lang);
      if (!src) {
        const res = await api.synthesizeSpeech(replyText, lang);
        src = `data:audio/wav;base64,${res.audio}`;
        cacheAudio(id, lang, src);
      }
      const audio = new Audio(src);
      activeAudioRef.current = audio;
      setSpeakingId(id);
      audio.onended = () => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        setSpeakingId((cur) => (cur === id ? null : cur));
      };
      audio.onerror = () => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        setSpeakingId((cur) => (cur === id ? null : cur));
        setSpeechNote("Tap Listen to hear this reply.");
      };
      await audio.play();
    } catch (err) {
      activeAudioRef.current = null;
      setSpeakingId(null);
      const msg =
        (err as Error)?.name === "NotAllowedError"
          ? "Tap Listen to hear the spoken reply."
          : (err as Error)?.message || "";
      if (msg) setSpeechNote(msg);
    }
  }

  async function handleSendChat(
    text: string,
    fromVoice = false,
    document?: ParsedDocument | null
  ): Promise<void> {
    if (chatBusy) return;
    setChatBusy(true);
    setSpeechNote("");
    const history = messagesRef.current
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1900) }));

    const shownContent = document ? `[Attached: ${document.filename}]\n${text}` : text;
    setMessages((prev) => [
      ...prev,
      { id: makeId(), role: "user", content: shownContent, createdAt: new Date().toISOString() },
    ]);

    try {
      const res = await api.sendChat(
        text,
        history,
        document ? { filename: document.filename, text: document.text } : null
      );
      const id = makeId();
      setMessages((prev) => [
        ...prev,
        {
          id,
          role: "assistant",
          content: res.reply,
          mock: res.mock,
          createdAt: new Date().toISOString(),
        },
      ]);
      if (res.deletes && res.deletes.length > 0) {
        const now = new Date().toISOString();
        setPendingDeletes((prev) => {
          const existing = new Set(prev.map((d) => d.id));
          const added = res.deletes!
            .filter((d) => !existing.has(d.id))
            .map((d) => ({ id: d.id, title: d.title, requestedAt: now }));
          return [...added, ...prev];
        });
      }
      await loadAll();
      if (fromVoice && res.reply) {
        await speakReply(id, res.reply);
      }
    } catch (err) {
      const message = (err as Error).message || "Could not reach the backend.";
      const id = makeId();
      setMessages((prev) => [
        ...prev,
        { id, role: "assistant", content: message, error: true, createdAt: new Date().toISOString() },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  function resolvePendingDelete(id: string) {
    setPendingDeletes((prev) => prev.filter((d) => d.id !== id));
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const nextIdx =
      e.key === "ArrowRight" ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length;
    setTab(TABS[nextIdx].id);
    document.getElementById(`tab-${TABS[nextIdx].id}`)?.focus();
  }

  if (!token) {
    if (authView === "welcome") {
      return (
        <LandingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSignIn={() => {
            setAuthView("signin");
            window.scrollTo({ top: 0, behavior: "auto" });
          }}
        />
      );
    }
    return (
      <SignIn
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignedIn={handleSignedIn}
        onBackToWelcome={() => {
          setAuthView("welcome");
          window.scrollTo({ top: 0, behavior: "auto" });
        }}
      />
    );
  }

  const { weekday, dayMonth } = formatHeaderDate();
  const pendingDraftsCount = emailDrafts.filter((d) => d.status === "draft").length;
  const approvalsCount = calendarRuns.length + pendingDraftsCount + pendingDeletes.length;
  const todayError = errors.tasks || errors.meetings || errors.approvals;

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* Top desk header — stacks cleanly on mobile, single row on laptop */}
      <header
        className="sticky top-0 z-20 border-b border-rule bg-bg"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="mx-auto max-w-2xl px-4 md:max-w-3xl lg:flex lg:max-w-6xl lg:items-center lg:justify-between lg:gap-6 lg:px-6">
          <div className="flex items-center justify-between gap-3 py-3 lg:shrink-0 lg:py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
                    DoneFlow
                  </span>
                  {health && !health.live && (
                    <span className="border border-rule-strong px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                      Mock
                    </span>
                  )}
                </div>
                <h1 className="truncate text-lg font-bold leading-tight tracking-tight text-ink">
                  {tab === "today"
                    ? `${weekday}, ${dayMonth}`
                    : tab === "tasks"
                      ? "Tasks"
                      : tab === "approvals"
                        ? "Approvals"
                        : "Activity"}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 lg:hidden">
              <LanguagePicker value={speechLanguage} onChange={changeSpeechLanguage} />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                className="inline-flex h-[44px] w-[44px] items-center justify-center border border-transparent text-ink-soft hover:border-rule hover:text-ink"
              >
                {theme === "dark" ? (
                  <IconSun className="h-5 w-5" />
                ) : (
                  <IconMoon className="h-5 w-5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap border border-rule bg-surface px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                Log out
              </button>
            </div>
          </div>

          {/* Primary tab bar */}
          <nav
            role="tablist"
            aria-label="Desk sections"
            className="grid grid-cols-4 border-t border-rule lg:flex lg:items-center lg:gap-1 lg:border-t-0"
          >
            {TABS.map((t, idx) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={`panel-${t.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative flex min-h-[46px] items-center justify-center gap-1.5 px-2 text-[13px] font-semibold transition-colors lg:px-4 ${
                    active ? "text-ink" : "text-ink-faint hover:text-ink"
                  }`}
                >
                  <span>{t.label}</span>
                  {t.id === "approvals" && approvalsCount > 0 && (
                    <span className="inline-flex min-w-[20px] items-center justify-center bg-accent-fill px-1.5 py-0.5 text-[11px] font-bold leading-none text-accent-on">
                      {approvalsCount}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-[2px] bg-accent-fill"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Desktop utility controls */}
          <div className="hidden shrink-0 items-center gap-1 lg:flex">
            <LanguagePicker value={speechLanguage} onChange={changeSpeechLanguage} />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-[44px] w-[44px] items-center justify-center border border-transparent text-ink-soft hover:border-rule hover:text-ink"
            >
              {theme === "dark" ? (
                <IconSun className="h-5 w-5" />
              ) : (
                <IconMoon className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap border border-rule bg-surface px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      {!googleConnected && (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-rule bg-surface px-4 py-2 text-sm text-ink">
          <span>Connect Google to use Calendar and Gmail.</span>
          <button
            type="button"
            onClick={async () => {
              try {
                window.location.href = (await api.connectGoogle()).url;
              } catch (err) {
                window.alert((err as Error).message);
              }
            }}
            className="min-h-[44px] bg-accent-fill px-4 font-bold text-accent-on"
          >
            Connect Google
          </button>
        </div>
      )}

      {/* Auto-adaptive workspace: single column on mobile/tablet, two-column desk on laptop */}
      <div className="mx-auto flex max-w-2xl flex-col md:max-w-3xl md:px-6 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-8 lg:pt-6">
        {/* Main desk column */}
        <main
          id={`panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          className="order-2 min-w-0 px-4 pb-28 pt-4 md:px-0 lg:order-1 lg:pb-12 lg:pt-0"
        >
          {tab === "today" && (
            <TodayView
              api={api}
              tasks={tasks}
              meetings={meetings}
              calendarRuns={calendarRuns}
              emailDrafts={emailDrafts}
              pendingDeletes={pendingDeletes}
              googleConnected={googleConnected}
              ttsEnabled={health?.tts_enabled ?? true}
              speechLanguage={speechLanguage}
              loading={loading}
              error={todayError}
              onRefresh={() => void loadAll()}
              onDeleteResolved={resolvePendingDelete}
              onOpenTab={setTab}
            />
          )}

          {tab === "tasks" && (
            <TasksView
              api={api}
              tasks={tasks}
              loading={loading}
              error={errors.tasks}
              onRefresh={() => void loadAll()}
            />
          )}

          {tab === "approvals" && (
            <ApprovalsView
              api={api}
              googleConnected={googleConnected}
              calendarRuns={calendarRuns}
              emailDrafts={emailDrafts}
              pendingDeletes={pendingDeletes}
              loading={loading}
              error={errors.approvals}
              onRefresh={() => void loadAll()}
              onDeleteResolved={resolvePendingDelete}
            />
          )}

          {tab === "activity" && (
            <ActivityView
              items={activity}
              loading={loading}
              error={errors.activity}
              onRefresh={() => void loadAll()}
            />
          )}
        </main>

        {/* Chat desk column: top thread + fixed bottom bar on mobile; sticky right rail on laptop */}
        <aside
          aria-label="Assistant chat"
          className="order-1 lg:sticky lg:top-[5.5rem] lg:order-2 lg:flex lg:h-[calc(100dvh-7rem)] lg:flex-col lg:border lg:border-rule-strong lg:bg-surface"
        >
          <ConversationThread
            api={api}
            messages={messages}
            busy={chatBusy}
            speechLanguage={speechLanguage}
            speakingId={speakingId}
            speechNote={speechNote}
            getCachedAudio={getCachedAudio}
            onCacheAudio={cacheAudio}
            onStopSpeaking={stopSpeaking}
            onClear={() => {
              audioCacheRef.current.clear();
              setSpeechNote("");
              setMessages([]);
            }}
          />

          <Composer
            api={api}
            busy={chatBusy}
            ttsEnabled={health?.tts_enabled ?? true}
            autoSpeak={autoSpeak}
            isSpeaking={speakingId !== null}
            speechLanguage={speechLanguage}
            onToggleAutoSpeak={toggleAutoSpeak}
            onStopSpeaking={stopSpeaking}
            onSend={handleSendChat}
            onError={(msg) => pushAssistant(msg, { error: true })}
          />
        </aside>
      </div>

      {/* Confirm log out dialog */}
      {confirmLogout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          onClick={() => setConfirmLogout(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-dialog-title"
            className="w-full max-w-sm border border-rule-strong bg-surface p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="logout-dialog-title" className="text-base font-bold text-ink">
              Log out of DoneFlow?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
              You will need to sign in again to access your tasks, meetings, and approvals.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmLogout(false)}
                className="min-h-[44px] border border-rule-strong bg-bg px-4 text-sm font-medium text-ink hover:border-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={signOut}
                className="min-h-[44px] bg-ink px-4 text-sm font-semibold text-bg hover:opacity-90"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
