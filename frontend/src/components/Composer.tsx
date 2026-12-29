import { useEffect, useRef, useState, type FormEvent } from "react";
import type { DoneFlowApi } from "../lib/api";
import type { LanguagePreference } from "../lib/languages";
import type { ParsedDocument } from "../lib/types";
import { IconFile, IconMic, IconPaperclip, IconSend, IconStop, IconVolume, IconX } from "./Icons";

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const DOC_ACCEPT = ".pdf,.png,.jpg,.jpeg";

type Props = {
  api: DoneFlowApi;
  busy: boolean;
  ttsEnabled: boolean;
  autoSpeak: boolean;
  isSpeaking: boolean;
  speechLanguage: LanguagePreference;
  onToggleAutoSpeak: () => void;
  onStopSpeaking: () => void;
  onSend: (text: string, fromVoice: boolean, document?: ParsedDocument | null) => Promise<void>;
  onError: (msg: string) => void;
};

export default function Composer({
  api,
  busy,
  ttsEnabled,
  autoSpeak,
  isSpeaking,
  speechLanguage,
  onToggleAutoSpeak,
  onStopSpeaking,
  onSend,
  onError,
}: Props) {
  const [text, setText] = useState("");
  const [micState, setMicState] = useState<"idle" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [docState, setDocState] = useState<"idle" | "parsing">("idle");
  const [docName, setDocName] = useState("");
  const [attachedDoc, setAttachedDoc] = useState<ParsedDocument | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const limitRef = useRef<number | null>(null);
  const voiceDraftRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (limitRef.current) window.clearTimeout(limitRef.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, []);

  async function handlePickDoc(file: File | undefined) {
    if (!file || docState === "parsing") return;
    if (file.size > MAX_DOC_BYTES) {
      onError("Document is too large (max 10 MB).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setDocState("parsing");
    setDocName(file.name);
    setAttachedDoc(null);
    try {
      const parsed = await api.parseDocument(file, speechLanguage);
      setAttachedDoc(parsed);
      inputRef.current?.focus();
    } catch (err) {
      onError((err as Error).message || "Could not read document.");
      setDocName("");
    } finally {
      setDocState("idle");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const cleaned = text.trim();
    const doc = attachedDoc;
    if ((!cleaned && !doc) || busy || docState === "parsing") return;
    const message = cleaned || "Summarize this document and list any key tasks or dates.";
    const fromVoice = voiceDraftRef.current;
    voiceDraftRef.current = false;
    onStopSpeaking();
    setText("");
    // Single-use attachment: always clear after sending one message.
    setAttachedDoc(null);
    setDocName("");
    await onSend(message, fromVoice, doc);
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
    onStopSpeaking();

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
          const voiceRes = await api.transcribeVoice(blob, speechLanguage);
          const spokenText = voiceRes.text.trim();
          if (!spokenText) {
            onError("No speech was detected. Please try again.");
            setMicState("idle");
            setSeconds(0);
            return;
          }

          // Never auto-send: put transcript in the input so the user can check, edit, and press Send.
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
  const docBusy = docState === "parsing";

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-rule-strong bg-bg lg:static lg:z-auto lg:bg-surface"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto max-w-2xl md:max-w-3xl lg:max-w-none">
        {(docBusy || attachedDoc) && (
          <div className="flex items-center justify-between gap-2 border-b border-rule bg-surface-muted px-3 py-1.5 text-xs">
            <span className="flex min-w-0 items-center gap-1.5 text-ink">
              <IconFile className="h-3.5 w-3.5 shrink-0 text-accent-text" />
              <span className="truncate font-medium">
                {docBusy ? `Reading ${docName}…` : attachedDoc?.filename}
              </span>
              {!docBusy && attachedDoc && (
                <span className="shrink-0 text-ink-faint">
                  {attachedDoc.truncated ? "· Ready (first 8k chars)" : "· Ready (1 message)"}
                </span>
              )}
            </span>
            {!docBusy && (
              <button
                type="button"
                onClick={() => {
                  setAttachedDoc(null);
                  setDocName("");
                }}
                aria-label="Remove attached document"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-ink-faint hover:text-danger-ink"
              >
                <IconX className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        <form onSubmit={submit} className="flex items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : toggleMic}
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

          <input
            ref={fileInputRef}
            type="file"
            accept={DOC_ACCEPT}
            className="sr-only"
            onChange={(e) => void handlePickDoc(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={docBusy || busy}
            aria-label="Attach PDF or image for Document AI"
            title="Attach PDF or image (max 10 MB)"
            className={`inline-flex h-[48px] w-[44px] shrink-0 items-center justify-center border transition-colors disabled:opacity-45 ${
              attachedDoc
                ? "border-accent bg-accent-tint text-accent-text"
                : "border-rule bg-surface text-ink-soft hover:border-ink hover:text-ink"
            }`}
          >
            <IconPaperclip className="h-4 w-4" />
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
                  : docBusy
                    ? "Reading document…"
                    : attachedDoc
                      ? "Ask about this document…"
                      : isSpeaking
                        ? "Speaking reply…"
                        : "Speak or type…"
            }
            className="min-h-[48px] min-w-0 flex-1 border border-rule-strong bg-surface px-3 text-[15px] text-ink placeholder:text-ink-faint"
          />

          {ttsEnabled && (
            <button
              type="button"
              onClick={onToggleAutoSpeak}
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

          <button
            type="submit"
            disabled={busy || micBusy || docBusy || (!text.trim() && !attachedDoc)}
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
