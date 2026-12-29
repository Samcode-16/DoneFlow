import { useEffect, useRef } from "react";
import type { DoneFlowApi } from "../lib/api";
import { resolveSpeechLanguage, type LanguagePreference } from "../lib/languages";
import type { ChatMessage } from "../lib/types";
import { IconStop } from "./Icons";
import ListenButton from "./ListenButton";

type Props = {
  api: DoneFlowApi;
  messages: ChatMessage[];
  busy: boolean;
  speechLanguage: LanguagePreference;
  speakingId: string | null;
  speechNote: string;
  getCachedAudio: (id: string, lang: string) => string | undefined;
  onCacheAudio: (id: string, lang: string, src: string) => void;
  onStopSpeaking: () => void;
  onClear: () => void;
};

export default function ConversationThread({
  api,
  messages,
  busy,
  speechLanguage,
  speakingId,
  speechNote,
  getCachedAudio,
  onCacheAudio,
  onStopSpeaking,
  onClear,
}: Props) {
  const endRef = useRef<HTMLDivElement | null>(null);
  const hasContent = messages.length > 0 || busy;

  useEffect(() => {
    if (hasContent) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [hasContent, messages.length, busy]);

  return (
    <section
      aria-label="Conversation"
      aria-live="polite"
      className={`${
        hasContent ? "mx-4 mt-4 flex flex-col border border-rule-strong bg-surface md:mx-0" : "hidden"
      } lg:m-0 lg:flex lg:min-h-[14rem] lg:flex-1 lg:flex-col lg:overflow-hidden lg:border-0 lg:bg-surface`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-rule px-3.5 py-2">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
          Chat
        </h2>
        {hasContent && (
          <button
            type="button"
            onClick={() => {
              onStopSpeaking();
              onClear();
            }}
            className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-ink-faint underline underline-offset-4 hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>

      <div className="max-h-[38dvh] overflow-y-auto px-3.5 py-3 lg:max-h-none lg:flex-1">
        {!hasContent ? (
          <p className="py-4 text-sm leading-relaxed text-ink-faint">
            Type a command or tap the mic below to add tasks, schedule meetings, or draft emails.
          </p>
        ) : (
          <ul className="space-y-3">
            {messages.map((m) => {
              const isUser = m.role === "user";
              const isSpeaking = speakingId === m.id;
              const lang = resolveSpeechLanguage(m.content, speechLanguage);

              return (
                <li
                  key={m.id}
                  className={`border-l-2 pl-3 ${
                    isUser
                      ? "border-rule-strong text-ink-soft"
                      : m.error
                        ? "border-danger-ink text-danger-ink"
                        : "border-accent text-ink"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
                      {isUser ? "You" : m.mock ? "DoneFlow (mock)" : "DoneFlow"}
                    </span>
                    {isSpeaking && (
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-accent-text">
                        Speaking…
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {m.content}
                  </p>

                  {!isUser && !m.error && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {isSpeaking ? (
                        <button
                          type="button"
                          onClick={onStopSpeaking}
                          className="inline-flex min-h-[44px] items-center gap-1.5 border border-ink bg-ink px-3 text-sm font-medium text-bg"
                        >
                          <IconStop className="h-4 w-4 shrink-0" />
                          <span>Stop</span>
                        </button>
                      ) : (
                        <ListenButton
                          api={api}
                          text={m.content}
                          language={speechLanguage}
                          cachedSrc={getCachedAudio(m.id, lang)}
                          onAudioCached={(src) => onCacheAudio(m.id, lang, src)}
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}

            {busy && (
              <li className="border-l-2 border-accent pl-3 text-sm text-ink-faint">
                <span className="block text-[11px] font-bold uppercase tracking-[0.1em]">
                  DoneFlow
                </span>
                Thinking…
              </li>
            )}
            <div ref={endRef} />
          </ul>
        )}
      </div>

      {speechNote && (
        <p role="status" className="border-t border-rule px-3.5 py-2 text-xs text-ink-soft">
          {speechNote}
        </p>
      )}
    </section>
  );
}
