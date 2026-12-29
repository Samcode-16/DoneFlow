import { useEffect, useRef, useState } from "react";
import type { DoneFlowApi } from "../lib/api";
import { resolveSpeechLanguage, type LanguagePreference } from "../lib/languages";
import { IconStop, IconVolume } from "./Icons";

type Props = {
  api: DoneFlowApi;
  text: string;
  language?: LanguagePreference;
  cachedSrc?: string;
  onAudioCached?: (src: string) => void;
  compact?: boolean;
};

// Audio is generated only on click (or reused from voice auto-reply) to save speech credits.
export default function ListenButton({
  api,
  text,
  language = "auto",
  cachedSrc,
  onAudioCached,
  compact = false,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const srcRef = useRef<string | undefined>(cachedSrc);
  const resolvedLang = resolveSpeechLanguage(text, language);
  const langRef = useRef<string>(resolvedLang);

  useEffect(() => {
    if (langRef.current !== resolvedLang) {
      langRef.current = resolvedLang;
      srcRef.current = cachedSrc;
      audioRef.current?.pause();
      audioRef.current = null;
      setPlaying(false);
    } else if (cachedSrc && cachedSrc !== srcRef.current) {
      srcRef.current = cachedSrc;
      audioRef.current = null;
    }
  }, [cachedSrc, resolvedLang]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  async function toggle() {
    if (playing && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
      return;
    }
    if (busy || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      let src = srcRef.current;
      if (!src) {
        const res = await api.synthesizeSpeech(text, resolvedLang);
        src = `data:audio/wav;base64,${res.audio}`;
        srcRef.current = src;
        onAudioCached?.(src);
      }
      if (!audioRef.current || audioRef.current.src !== src) {
        const audio = new Audio(src);
        audio.onended = () => setPlaying(false);
        audio.onerror = () => {
          setPlaying(false);
          setError("Could not play audio");
        };
        audioRef.current = audio;
      }
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
      setPlaying(true);
    } catch (e) {
      setPlaying(false);
      setError((e as Error).message || "Could not play audio");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-label={playing ? "Stop audio" : busy ? "Loading audio" : "Listen to reply"}
        className={`inline-flex min-h-[44px] items-center gap-1.5 border border-rule bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-ink disabled:opacity-50 ${
          compact ? "min-w-[44px] justify-center" : ""
        }`}
      >
        {playing ? (
          <>
            <IconStop className="h-4 w-4 shrink-0" />
            <span>Stop</span>
          </>
        ) : (
          <>
            <IconVolume className="h-4 w-4 shrink-0" />
            <span>{busy ? "Loading…" : "Listen"}</span>
          </>
        )}
      </button>
      {error && (
        <span role="alert" className="text-xs font-medium text-danger-ink">
          {error}
        </span>
      )}
    </span>
  );
}
