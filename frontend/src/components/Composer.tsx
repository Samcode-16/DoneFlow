import { useEffect, useRef, useState, type FormEvent } from "react";
import type { DoneFlowApi } from "../lib/api";
import { resolveSpeechLanguage, type LanguagePreference } from "../lib/languages";
import type { ChatMessage } from "../lib/types";
import {
  IconChevronDown,
  IconChevronUp,
  IconMessage,
  IconMic,
  IconSend,
  IconStop,
  IconVolume,
  IconX,
} from "./Icons";
import ListenButton from "./ListenButton";

type SendResult = { id: string; reply: string; error?: boolean } | null;

type Props = {
  api: DoneFlowApi;
  messages: ChatMessage[];
  busy: boolean;
  ttsEnabled: boolean;
  speechLanguage: LanguagePreference;
  onSend: (text: string) => Promise<SendResult>;
  onError: (msg: string) => void;
};

const AUTO_SPEAK_KEY = "doneflow-auto-speak";

function loadAutoSpeak(): boolean {
  try {
    return localStorage.getItem(AUTO_SPEAK_KEY) !== "off";
  } catch {
    return true;
  }
}

export default function Composer({
  api,
  messages,
  busy,
  ttsEnabled,
  speechLanguage,
  onSend,
  onError,
}: Props) {
  const [text, setText] = useState("");
  const [micState, setMicState] = useState<"idle" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(loadAutoSpeak);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechNote, setSpeechNote] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const voiceDraftRef = useRef(false);
  const limitRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const latestReply = [...messages].reverse().find((m) => m.role === "assistant") ?? null;
  const showStrip = Boolean(latestReply && latestReply.id !== dismissedId && !drawerOpen);

  useEffect(() => {
    if (drawerOpen) {
      logEndRef.current?.scrollIntoView({ block: "end" });
    }
  }, [drawerOpen, messages.length]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && drawerOpen) setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (limitRef.current) window.clearTimeout(limitRef.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      activeAudioRef.current?.pause();
    };
  }, []);

  function stopSpeaking() {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    setSpeakingId(null);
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

  function cacheKey(id: string, lang: string): string {
    return `${id}:${lang}`;
  }

  function cacheAudio(id: string, lang: string, src: string) {
    audioCacheRef.current.set(cacheKey(id, lang), src);
  }

  async function speakReply(id: string, replyText: string) {
    if (!ttsEnabled || !autoSpeak || !replyText.trim()) return;
    stopSpeaking();
    setSpeechNote("");
    const lang = resolveSpeechLanguage(replyText, speechLanguage);
    try {
      let src = audioCacheRef.current.get(cacheKey(id, lang));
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
      // Browser autoplay block or transient TTS error: keep the cached audio ready on Listen.
      const msg = (err as Error)?.name === "NotAllowedError"
        ? "Tap Listen to hear the spoken reply."
        : (err as Error)?.message || "";
      if (msg) setSpeechNote(msg);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || busy) return;
    const fromVoice = voiceDraftRef.current;
    voiceDraftRef.current = false;
    stopSpeaking();
    setSpeechNote("");
    setText("");
    setDismissedId(null);
    const result = await onSend(cleaned);
    if (fromVoice && result?.reply) {
      await speakReply(result.id, result.reply);
    }
  }

  async function toggleMic() {
    if (micState === "transcribing") return;
    if (micState === "recording") {
      recorderRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError("Voice recording is not supported in this browser.");
      return;
    }

    // Never record DoneFlow's own voice playback.
    stopSpeaking();
    setSpeechNote("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      setSeconds(0);

      timerRef.current = window.setInterval(() => setSeconds((s) => Math.min(29, s + 1)), 1000);
      limitRef.current = window.setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 29000);

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (limitRef.current) {
          window.clearTimeout(limitRef.current);
          limitRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());

        setMicState("transcribing");
        try {
          const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          const voiceRes = await api.transcribeVoice(blob);
          const spokenText = voiceRes.text.trim();
          if (!spokenText) {
            onError("No speech was detected. Please try again.");
            setMicState("idle");
            setSeconds(0);
            return;
          }

          // Put the transcript in the input so the user can check, edit, and press Send.
          voiceDraftRef.current = true;
          setText((prev) => (prev.trim() ? `${prev.trim()} ${spokenText}` : spokenText));
          setMicState("idle");
          setSeconds(0);
          inputRef.current?.focus();
        } catch (err) {
          onError((err as Error).message || "Could not transcribe voice recording.");
          setMicState("idle");
          setSeconds(0);
        }
      };

      recorderRef.current = rec;
      rec.start();
      setMicState("recording");
    } catch {
      onError("Microphone access was not allowed.");
    }
  }

  const micBusy = micState === "transcribing";
  const isSpeaking = speakingId !== null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-rule-strong bg-bg"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto max-w-2xl">
        {/* Expanded conversation history drawer */}
        {drawerOpen && (
          <div
            role="region"
            aria-label="Conversation history"
            className="max-h-[45dvh] overflow-y-auto border-b border-rule bg-surface px-4 py-3"
          >
            <div className="mb-2 flex items-center justify-between border-b border-rule pb-2">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink-soft">
                Conversation
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close conversation"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-soft hover:text-ink"
              >
                <IconChevronDown className="h-5 w-5" />
              </button>
            </div>
            {messages.length === 0 ? (
              <p className="py-4 text-sm text-ink-faint">
                Tap the mic or type below to add a task, schedule a meeting, or draft an email.
              </p>
            ) : (
              <ul className="space-y-3">
                {messages.map((m) => (
                  <li
                    key={m.id}
                    className={`border-l-2 pl-3 ${
                      m.role === "user"
                        ? "border-rule-strong text-ink-soft"
                        : m.error
                          ? "border-danger-ink text-danger-ink"
                          : "border-accent text-ink"
                    }`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
                      {m.role === "user" ? "You" : m.mock ? "DoneFlow (mock)" : "DoneFlow"}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {m.content}
                    </p>
                    {m.role === "assistant" && !m.error && (
                      <div className="mt-2">
                        <ListenButton
                          api={api}
                          text={m.content}
                          language={speechLanguage}
                          cachedSrc={audioCacheRef.current.get(
                            cacheKey(m.id, resolveSpeechLanguage(m.content, speechLanguage))
                          )}
                          onAudioCached={(src) =>
                            cacheAudio(m.id, resolveSpeechLanguage(m.content, speechLanguage), src)
                          }
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div ref={logEndRef} />
          </div>
        )}

        {/* Compact latest reply note strip */}
        {showStrip && latestReply && (
          <div
            role="status"
            aria-live="polite"
            className={`border-b border-rule px-4 py-2.5 ${
              latestReply.error ? "bg-danger-tint text-danger-ink" : "bg-surface text-ink"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                {speakingId === latestReply.id && (
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text">
                    Speaking…
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words text-sm leading-snug">
                  {latestReply.content}
                </p>
                {speechNote && (
                  <p className="mt-1 text-xs text-ink-faint">{speechNote}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {speakingId === latestReply.id ? (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="inline-flex min-h-[44px] items-center gap-1.5 border border-ink bg-ink px-3 text-sm font-medium text-bg"
                    >
                      <IconStop className="h-4 w-4 shrink-0" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    !latestReply.error && (
                      <ListenButton
                        api={api}
                        text={latestReply.content}
                        language={speechLanguage}
                        cachedSrc={audioCacheRef.current.get(
                          cacheKey(
                            latestReply.id,
                            resolveSpeechLanguage(latestReply.content, speechLanguage)
                          )
                        )}
                        onAudioCached={(src) =>
                          cacheAudio(
                            latestReply.id,
                            resolveSpeechLanguage(latestReply.content, speechLanguage),
                            src
                          )
                        }
                        compact
                      />
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex min-h-[44px] items-center gap-1 px-2 text-xs font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
                  >
                    <IconChevronUp className="h-4 w-4" />
                    History ({messages.length})
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (speakingId === latestReply.id) stopSpeaking();
                  setDismissedId(latestReply.id);
                }}
                aria-label="Dismiss reply"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-ink-faint hover:text-ink"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main composer bar: large mic button + text input + voice toggle + send */}
        <form onSubmit={submit} className="flex items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={isSpeaking ? stopSpeaking : toggleMic}
            disabled={micBusy}
            aria-label={
              isSpeaking
                ? "Stop speaking"
                : micState === "recording"
                  ? `Stop recording (${seconds} seconds)`
                  : micState === "transcribing"
                    ? "Transcribing your voice"
                    : "Speak command"
            }
            aria-pressed={micState === "recording"}
            className={`relative flex h-[52px] w-[52px] shrink-0 items-center justify-center transition-colors disabled:opacity-50 ${
              micState === "recording"
                ? "recording-pulse border border-danger-ink bg-danger-tint text-danger-ink"
                : isSpeaking
                  ? "border border-ink bg-ink text-bg"
                  : "bg-accent-fill text-accent-on hover:bg-accent-fill-hover"
            }`}
          >
            {micState === "recording" ? (
              <span className="flex flex-col items-center leading-none">
                <IconStop className="h-4 w-4" />
                <span className="mt-0.5 text-[10px] font-bold">{29 - seconds}s</span>
              </span>
            ) : isSpeaking ? (
              <IconStop className="h-5 w-5" />
            ) : micBusy ? (
              <span className="text-[11px] font-bold">…</span>
            ) : (
              <IconMic className="h-6 w-6" />
            )}
          </button>

          <label htmlFor="desk-composer-input" className="sr-only">
            Tell DoneFlow what needs doing
          </label>
          <input
            ref={inputRef}
            id="desk-composer-input"
            type="text"
            value={text}
            onChange={(e) => {
              if (!e.target.value) voiceDraftRef.current = false;
              setText(e.target.value);
            }}
            maxLength={2000}
            placeholder={
              micState === "recording"
                ? "Listening… tap stop when done"
                : micState === "transcribing"
                  ? "Transcribing…"
                  : isSpeaking
                      ? "Speaking reply…"
                      : "Speak or type a command…"
            }
            className="min-h-[48px] min-w-0 flex-1 border border-rule-strong bg-surface px-3 text-[15px] text-ink placeholder:text-ink-faint"
          />

          {ttsEnabled && (
            <button
              type="button"
              onClick={toggleAutoSpeak}
              aria-pressed={autoSpeak}
              aria-label={autoSpeak ? "Voice replies on (mute)" : "Voice replies muted (unmute)"}
              title={autoSpeak ? "Voice replies on" : "Voice replies muted"}
              className={`inline-flex h-[48px] w-[44px] shrink-0 items-center justify-center border transition-colors ${
                autoSpeak
                  ? "border-accent bg-accent-tint text-accent-text"
                  : "border-rule bg-surface text-ink-faint hover:border-ink hover:text-ink"
              }`}
            >
              <IconVolume className="h-4 w-4" />
            </button>
          )}

          {messages.length > 0 && !showStrip && !drawerOpen && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open conversation history"
              className="hidden h-[48px] w-[44px] shrink-0 items-center justify-center border border-rule bg-surface text-ink-soft hover:border-ink hover:text-ink sm:inline-flex"
            >
              <IconMessage className="h-4 w-4" />
            </button>
          )}

          <button
            type="submit"
            disabled={busy || micBusy || !text.trim()}
            aria-label={busy ? "Sending message" : "Send message"}
            className="inline-flex h-[48px] min-w-[48px] shrink-0 items-center justify-center border border-ink bg-ink px-3.5 text-sm font-semibold text-bg transition-opacity disabled:opacity-35"
          >
            <IconSend className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
