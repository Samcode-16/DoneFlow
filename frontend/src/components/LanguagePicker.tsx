import { useEffect, useRef, useState } from "react";
import {
  SPEECH_LANGUAGES,
  getLanguageMeta,
  type LanguagePreference,
} from "../lib/languages";
import { IconCheck } from "./Icons";

type Props = {
  value: LanguagePreference;
  onChange: (next: LanguagePreference) => void;
};

export default function LanguagePicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const current = getLanguageMeta(value);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function select(next: LanguagePreference) {
    onChange(next);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Voice language: ${current.label}. Change language`}
        title={`Voice language: ${current.label}`}
        className={`inline-flex h-[44px] min-w-[44px] items-center justify-center border px-2 text-xs font-bold tracking-[0.06em] transition-colors ${
          value === "auto"
            ? "border-transparent text-ink-soft hover:border-rule hover:text-ink"
            : "border-accent bg-accent-tint text-accent-text"
        }`}
      >
        {current.short}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Speech language"
          className="absolute right-0 top-[calc(100%+4px)] z-40 max-h-[65dvh] w-64 overflow-y-auto border border-rule-strong bg-surface"
        >
          <p className="border-b border-rule px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
            Speech language · 11 Indian languages
          </p>

          <button
            type="button"
            role="option"
            aria-selected={value === "auto"}
            onClick={() => select("auto")}
            className={`flex min-h-[44px] w-full items-center justify-between border-b border-rule px-3 text-left text-sm transition-colors ${
              value === "auto"
                ? "bg-accent-tint font-semibold text-ink"
                : "text-ink hover:bg-surface-muted"
            }`}
          >
            <span>
              <span className="block leading-tight">Auto-detect</span>
              <span className="block text-[11px] text-ink-faint">Match reply script</span>
            </span>
            {value === "auto" && <IconCheck className="h-4 w-4 shrink-0 text-accent-text" />}
          </button>

          {SPEECH_LANGUAGES.map((lang) => {
            const active = value === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => select(lang.code)}
                className={`flex min-h-[44px] w-full items-center justify-between border-b border-rule px-3 text-left text-sm transition-colors last:border-b-0 ${
                  active
                    ? "bg-accent-tint font-semibold text-ink"
                    : "text-ink hover:bg-surface-muted"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate leading-tight">{lang.nativeLabel}</span>
                  <span className="block text-[11px] text-ink-faint">
                    {lang.label} · {lang.code}
                  </span>
                </span>
                {active && <IconCheck className="h-4 w-4 shrink-0 text-accent-text" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
