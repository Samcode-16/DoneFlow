import { useEffect, useRef, useState } from "react";
import type { DoneFlowApi } from "../lib/api";
import { buildDailyBrief, type DailyBrief } from "../lib/brief";
import { getLanguageMeta, type LanguagePreference, type SpeechLanguageCode } from "../lib/languages";
import { IconStop, IconVolume, IconX } from "./Icons";

type Props = {
  api: DoneFlowApi;
  ttsEnabled: boolean;
  speechLanguage: LanguagePreference;
};

export default function BriefPanel({ api, ttsEnabled, speechLanguage }: Props) {
  const [loading, setLoading] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [error, setError] = useState("");
  const [audioNote, setAudioNote] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<{ key: string; src: string } | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlaying(false);
  }

  async function playBrief(text: string, lang: SpeechLanguageCode) {
    if (!ttsEnabled) {
      setAudioNote("Speech is disabled on the server.");
      return;
    }
    stopAudio();
    setAudioNote("");
    setAudioBusy(true);
    const key = `${lang}:${text}`;
    try {
      let src = cacheRef.current?.key === key ? cacheRef.current.src : null;
      if (!src) {
        const res = await api.synthesizeSpeech(text, lang);
        src = `data:audio/wav;base64,${res.audio}`;
        cacheRef.current = { key, src };
      }
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.onended = () => setPlaying(false);
      audio.onerror = () => {
        setPlaying(false);
        setAudioNote("Could not play audio. Read the summary above.");
      };
      await audio.play();
      setPlaying(true);
    } catch (err) {
      setPlaying(false);
      const isAutoplay = (err as Error)?.name === "NotAllowedError";
      setAudioNote(
        isAutoplay
          ? "Tap Listen to play the briefing."
          : (err as Error)?.message || "Audio unavailable. Read the summary above."
      );
    } finally {
      setAudioBusy(false);
    }
  }

  async function handleBriefMe() {
    if (loading) return;
    stopAudio();
    setLoading(true);
    setError("");
    setAudioNote("");
    try {
      const [tasks, meetings] = await Promise.all([api.getTasks(), api.getUpcomingMeetings()]);
      const summary = buildDailyBrief(tasks, meetings, new Date(), speechLanguage);
      setBrief(summary);
      setLoading(false);
      await playBrief(summary.text, summary.language);
    } catch (err) {
      setLoading(false);
      setError((err as Error).message || "Could not build today's briefing.");
    }
  }

  function dismiss() {
    stopAudio();
    setBrief(null);
    setError("");
    setAudioNote("");
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleBriefMe}
        disabled={loading}
        className="inline-flex min-h-[44px] items-center gap-2 border border-rule-strong bg-surface px-3.5 text-xs font-bold uppercase tracking-[0.1em] text-ink transition-colors hover:border-accent hover:bg-accent-tint disabled:opacity-50"
      >
        <IconVolume className="h-4 w-4 shrink-0 text-accent-text" />
        <span>{loading ? "Preparing…" : "Brief me"}</span>
      </button>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border border-danger-rule bg-danger-tint px-3.5 py-2.5 text-sm font-medium text-danger-ink"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={handleBriefMe}
            className="min-h-[44px] px-2 text-xs font-bold underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      {brief && (
        <section
          aria-label="Daily briefing"
          aria-live="polite"
          className="border border-rule-strong bg-surface"
        >
          <div className="h-[3px] w-full bg-accent-fill" />
          <div className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text">
                    Your reminder
                  </p>
                  <span className="border border-rule bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-soft">
                    {getLanguageMeta(brief.language).label}
                    {brief.autoDetected ? " · auto" : ""}
                  </span>
                </div>
                {!brief.isEmpty && (
                  <p className="mt-0.5 text-xs text-ink-faint">
                    {brief.meetingCount} {brief.meetingCount === 1 ? "meeting" : "meetings"} ·{" "}
                    {brief.overdueCount} overdue · {brief.dueTodayCount} due today
                    {brief.remainingCount > 0 ? ` · ${brief.remainingCount} more left` : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close briefing"
                className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center text-ink-faint hover:text-ink"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {brief.text}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rule pt-3">
              {playing ? (
                <button
                  type="button"
                  onClick={stopAudio}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-ink bg-ink px-3.5 text-xs font-semibold text-bg"
                >
                  <IconStop className="h-4 w-4 shrink-0" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => playBrief(brief.text, brief.language)}
                  disabled={audioBusy}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-rule-strong bg-bg px-3.5 text-xs font-semibold text-ink hover:border-ink disabled:opacity-50"
                >
                  <IconVolume className="h-4 w-4 shrink-0" />
                  <span>{audioBusy ? "Loading audio…" : "Listen"}</span>
                </button>
              )}
              <span className="text-[11px] text-ink-faint">{brief.text.length}/500 chars</span>
            </div>

            {audioNote && (
              <p role="status" className="mt-2 text-xs text-ink-soft">
                {audioNote}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
