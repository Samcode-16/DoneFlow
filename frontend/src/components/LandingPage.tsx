import { useEffect, useState } from "react";
import { SPEECH_LANGUAGES } from "../lib/languages";
import type { SlipResult, ThemeMode } from "../lib/types";
import {
  IconArrowRight,
  IconBook,
  IconBriefcase,
  IconCalendar,
  IconCheck,
  IconClock,
  IconGlobe,
  IconMail,
  IconMic,
  IconMoon,
  IconPause,
  IconPlay,
  IconRefresh,
  IconShield,
  IconSun,
  IconVolume,
} from "./Icons";
import {
  BrandMark,
  HeroDeskIllustration,
  ProfessionalIllustration,
  StepReviewIllustration,
  StepSpeakIllustration,
  StepStampIllustration,
  StudentIllustration,
  VoiceWaveBars,
} from "./LandingIllustrations";
import TearOffSlip from "./TearOffSlip";

type Props = {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSignIn: () => void;
};

type SamplePrompt = {
  lang: string;
  native: string;
  utterance: string;
  resultKind: string;
  resultText: string;
};

const SAMPLE_PROMPTS: SamplePrompt[] = [
  {
    lang: "EN",
    native: "English",
    utterance: "Schedule sprint review tomorrow at 10 AM and remind me to prep slides.",
    resultKind: "Calendar Slip + Task",
    resultText: "Prepares invite slip (10:00 AM IST) & adds due task.",
  },
  {
    lang: "HI",
    native: "हिन्दी",
    utterance: "कल सुबह 9 बजे क्लाइंट को अपडेट ईमेल का ड्राफ्ट बनाओ।",
    resultKind: "Gmail Draft Slip",
    resultText: "Drafts a formal English email waiting for your review.",
  },
  {
    lang: "KN",
    native: "ಕನ್ನಡ",
    utterance: "ಶುಕ್ರವಾರದ ಒಳಗೆ ಡೇಟಾಬೇಸ್ ಅಸೈನ್‌ಮೆಂಟ್ ಮುಗಿಸಲು ನೆನಪಿಸು.",
    resultKind: "Task Added",
    resultText: "Creates a high-priority task due Friday in Today's desk.",
  },
  {
    lang: "TA",
    native: "தமிழ்",
    utterance: "நாளை மாலை 4 மணிக்கு ஸ்டடி குரூப் மீட்டிங் போடு.",
    resultKind: "Calendar Slip",
    resultText: "Holds the 4:00 PM IST invite until you approve it.",
  },
  {
    lang: "BN",
    native: "বাংলা",
    utterance: "প্রফেসরকে ল্যাব রিপোর্ট নিয়ে একটা ইংরেজি ইমেল খসড়া করো।",
    resultKind: "Translated Draft",
    resultText: "Saves an English Gmail draft for you to inspect first.",
  },
  {
    lang: "MR",
    native: "मराठी",
    utterance: "आज संध्याकाळी ६ वाजता टीम सिंक ठेवा.",
    resultKind: "Calendar Slip",
    resultText: "Prepares a tear-off slip for 6:00 PM IST.",
  },
];

type DaySlot = {
  time: string;
  period: string;
  title: string;
  prompt: string;
  outcome: string;
  icon: "volume" | "mic" | "mail" | "calendar" | "check";
};

const PROFESSIONAL_DAY: DaySlot[] = [
  {
    time: "08:45 AM",
    period: "Morning brief",
    title: "Listen to your day over coffee",
    prompt: "Tap “Brief me”",
    outcome: "Hears today's meetings, overdue tasks, and due items in under 500 chars — instant audio, no clutter.",
    icon: "volume",
  },
  {
    time: "11:15 AM",
    period: "Midday standup",
    title: "Turn quick voice notes into invites",
    prompt: "“Book design handoff tomorrow 3 PM for 30 mins.”",
    outcome: "Drafts a Google Calendar slip with editable title, IST time, and duration before sending invites.",
    icon: "calendar",
  },
  {
    time: "03:30 PM",
    period: "Client follow-up",
    title: "Speak in your language, send polished English",
    prompt: "Hindi / Marathi / Tamil draft → Translate toggle",
    outcome: "Saves a Gmail draft in formal English and shows the exact final text on a tear-off slip.",
    icon: "mail",
  },
  {
    time: "06:10 PM",
    period: "Wrap up",
    title: "Check off tasks & audit every action",
    prompt: "Review Tasks & Activity ledger",
    outcome: "Marks completed work with server-confirmed state and keeps a newest-first log of every run.",
    icon: "check",
  },
];

const STUDENT_DAY: DaySlot[] = [
  {
    time: "08:00 AM",
    period: "Before lectures",
    title: "Catch every deadline in seconds",
    prompt: "Tap “Brief me” on your phone",
    outcome: "Starts the day calm with overdue submissions, today's assignments, and upcoming study calls.",
    icon: "volume",
  },
  {
    time: "01:20 PM",
    period: "Between classes",
    title: "Capture homework in your own language",
    prompt: "“Remind me to submit DBMS lab record this Thursday.”",
    outcome: "Voice transcript lands inside the box so you check and press Send — never auto-sends by mistake.",
    icon: "mic",
  },
  {
    time: "04:45 PM",
    period: "Emailing faculty",
    title: "Draft polite English emails with zero stress",
    prompt: "Type or speak in native script → Translate to English",
    outcome: "Preview the formal English message on an approval slip before it ever leaves your Gmail drafts.",
    icon: "mail",
  },
  {
    time: "07:30 PM",
    period: "Exam prep",
    title: "Organize study-group calls cleanly",
    prompt: "“Schedule DSA revision session tonight at 8:30 PM.”",
    outcome: "Creates an approval slip for Google Calendar so your group only gets confirmed times.",
    icon: "calendar",
  },
];

type DemoKey = "email" | "calendar" | "task";

function SlotIcon({ type }: { type: DaySlot["icon"] }) {
  switch (type) {
    case "volume":
      return <IconVolume className="h-4 w-4 text-accent-text" />;
    case "mic":
      return <IconMic className="h-4 w-4 text-accent-text" />;
    case "mail":
      return <IconMail className="h-4 w-4 text-accent-text" />;
    case "calendar":
      return <IconCalendar className="h-4 w-4 text-accent-text" />;
    case "check":
      return <IconCheck className="h-4 w-4 text-accent-text" />;
  }
}

export default function LandingPage({ theme, onToggleTheme, onOpenSignIn }: Props) {
  const [promptIdx, setPromptIdx] = useState(0);
  const [promptPaused, setPromptPaused] = useState(false);
  const [dayPersona, setDayPersona] = useState<"professional" | "student">("professional");
  const [demoTab, setDemoTab] = useState<DemoKey>("email");
  const [demoResetSeed, setDemoResetSeed] = useState(0);

  useEffect(() => {
    if (promptPaused) return;
    const id = window.setInterval(() => {
      setPromptIdx((cur) => (cur + 1) % SAMPLE_PROMPTS.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [promptPaused]);

  const activePrompt = SAMPLE_PROMPTS[promptIdx];
  const activeDaySlots = dayPersona === "professional" ? PROFESSIONAL_DAY : STUDENT_DAY;

  function mockApprove(message: string): Promise<SlipResult> {
    return new Promise((resolve) => {
      window.setTimeout(() => resolve({ state: "done", message }), 320);
    });
  }

  function mockReject(message: string): Promise<SlipResult> {
    return new Promise((resolve) => {
      window.setTimeout(() => resolve({ state: "rejected", message }), 260);
    });
  }

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* Sticky editorial header */}
      <header
        className="sticky top-0 z-30 border-b border-rule bg-bg/95 backdrop-blur-sm"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 text-ink no-underline">
            <BrandMark className="h-8 w-8 shrink-0" />
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight">DoneFlow</span>
              <span className="hidden text-[10px] font-bold uppercase tracking-[0.14em] text-accent-text sm:block">
                Today’s desk
              </span>
            </div>
          </a>

          <nav aria-label="Welcome page sections" className="hidden items-center gap-6 md:flex">
            <a href="#for-you" className="text-sm font-medium text-ink-soft hover:text-ink">
              For You
            </a>
            <a href="#day-flow" className="text-sm font-medium text-ink-soft hover:text-ink">
              Day to Day
            </a>
            <a href="#how-it-works" className="text-sm font-medium text-ink-soft hover:text-ink">
              How It Works
            </a>
            <a href="#try-slip" className="text-sm font-medium text-ink-soft hover:text-ink">
              Try a Slip
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-[44px] w-[44px] items-center justify-center border border-rule bg-surface text-ink-soft transition-colors hover:border-ink hover:text-ink"
            >
              {theme === "dark" ? <IconSun className="h-5 w-5" /> : <IconMoon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap bg-accent-fill px-4 text-sm font-bold text-accent-on transition-colors hover:bg-accent-fill-hover"
            >
              <span>Sign in</span>
              <IconArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 md:pb-16 md:pt-12 lg:pt-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
            {/* Left copy + interactive voice preview card */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 border border-rule-strong bg-surface px-3 py-1.5">
                <span className="h-2 w-2 bg-accent-fill" aria-hidden="true" />
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-text">
                  11 Indian Languages · Approval-First AI
                </span>
              </div>

              <div className="space-y-4">
                <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
                  Speak your day.{" "}
                  <span className="inline-block border-b-4 border-accent-fill pb-0.5">
                    Approve
                  </span>{" "}
                  what goes out.
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
                  DoneFlow is a calm, voice-friendly daily desk for{" "}
                  <strong className="font-semibold text-ink">professionals</strong> and{" "}
                  <strong className="font-semibold text-ink">students</strong>. Speak or type in
                  your own language — it organizes your tasks, meetings, and translated email
                  drafts on tear-off slips so nothing is sent, scheduled, or deleted behind your
                  back.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 bg-accent-fill px-6 text-sm font-bold text-accent-on transition-colors hover:bg-accent-fill-hover"
                >
                  <span>Open your desk</span>
                  <IconArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#try-slip"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-rule-strong bg-surface px-6 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                  Try an approval slip
                </a>
              </div>

              {/* Live cycling multilingual voice prompt ticker card */}
              <div className="min-w-0 border border-rule-strong bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-rule-strong bg-surface-muted px-3.5 py-2">
                  <div className="flex min-w-0 items-center gap-2 text-accent-text">
                    <VoiceWaveBars active={!promptPaused} className="h-4 w-7 shrink-0" />
                    <span className="truncate text-[11px] font-bold uppercase tracking-[0.12em]">
                      Live prompt · {activePrompt.native} ({activePrompt.lang})
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPromptPaused((p) => !p)}
                      aria-label={promptPaused ? "Resume prompt cycle" : "Pause prompt cycle"}
                      className="inline-flex h-8 w-8 items-center justify-center border border-rule bg-surface text-ink-soft hover:border-ink hover:text-ink"
                    >
                      {promptPaused ? (
                        <IconPlay className="h-3.5 w-3.5" />
                      ) : (
                        <IconPause className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPromptIdx((c) => (c + 1) % SAMPLE_PROMPTS.length)}
                      aria-label="Next sample prompt"
                      className="inline-flex h-8 items-center border border-rule bg-surface px-2 text-[11px] font-semibold text-ink-soft hover:border-ink hover:text-ink"
                    >
                      Next
                    </button>
                  </div>
                </div>
                <div key={activePrompt.lang} className="df-fade-up px-4 py-3.5">
                  <p className="text-sm font-medium leading-relaxed text-ink">
                    “{activePrompt.utterance}”
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 border border-accent bg-accent-tint px-2 py-0.5 font-bold uppercase tracking-[0.06em] text-accent-text">
                      {activePrompt.resultKind}
                    </span>
                    <span className="text-ink-soft">{activePrompt.resultText}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right animated desk clipart illustration */}
            <div className="mx-auto w-full max-w-md lg:max-w-none">
              <HeroDeskIllustration />
            </div>
          </div>
        </section>

        {/* SCROLLING 11-LANGUAGE RIBBON */}
        <section
          aria-label="Supported Indian languages"
          className="df-marquee overflow-hidden border-y border-rule-strong bg-surface-muted py-3"
        >
          <div className="df-marquee-track items-center gap-6 pr-6">
            {[...SPEECH_LANGUAGES, ...SPEECH_LANGUAGES].map((lang, idx) => (
              <div
                key={`${lang.code}-${idx}`}
                className="flex shrink-0 items-center gap-2 border border-rule bg-surface px-3.5 py-1.5"
              >
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-accent-text">
                  {lang.short}
                </span>
                <span className="text-sm font-semibold text-ink">{lang.nativeLabel}</span>
                <span className="text-xs text-ink-faint">{lang.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* PROFESSIONALS & STUDENTS SHOWCASE */}
        <section id="for-you" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl space-y-2 border-b border-rule pb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
              Built for real routines
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Whether you run projects or chase semesters.
            </h2>
            <p className="text-sm leading-relaxed text-ink-soft sm:text-base">
              No rigid forms, no surprise auto-sent emails. DoneFlow adapts to the way you think
              and speak every day.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Professionals Card */}
            <article className="flex flex-col border border-rule-strong bg-surface">
              <div className="h-[3px] w-full bg-accent-fill" />
              <div className="p-4 sm:p-5">
                <ProfessionalIllustration />
              </div>
              <div className="flex flex-1 flex-col px-5 pb-6 pt-1 sm:px-6">
                <div className="flex items-center gap-2 text-accent-text">
                  <IconBriefcase className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-[0.14em]">
                    For Professionals
                  </span>
                </div>
                <h3 className="mt-2 text-xl font-bold tracking-tight text-ink">
                  Stay ahead of meetings, follow-ups, and inbox clutter.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Run your morning with a spoken summary, turn quick voice thoughts into calendar
                  invites, and draft clear English emails even when you speak in your regional
                  language.
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-dashed border-rule-strong pt-4 text-sm text-ink">
                  {[
                    "Instant spoken “Brief me” summary of today’s meetings and overdue work.",
                    "Edit meeting titles, IST times, and duration right on the approval slip.",
                    "Translate regional-language email drafts to formal English before sending.",
                    "Audit every calendar, task, and email action in a clean activity ledger.",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center border border-accent bg-accent-tint text-accent-text">
                        <IconCheck className="h-3.5 w-3.5" />
                      </span>
                      <span className="leading-snug text-ink-soft">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            {/* Students Card */}
            <article className="flex flex-col border border-rule-strong bg-surface">
              <div className="h-[3px] w-full bg-ink" />
              <div className="p-4 sm:p-5">
                <StudentIllustration />
              </div>
              <div className="flex flex-1 flex-col px-5 pb-6 pt-1 sm:px-6">
                <div className="flex items-center gap-2 text-accent-text">
                  <IconBook className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-[0.14em]">
                    For Students
                  </span>
                </div>
                <h3 className="mt-2 text-xl font-bold tracking-tight text-ink">
                  Never miss a deadline, lab record, or study session.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Keep assignments, revision goals, and faculty emails in one calm mobile-first
                  desk — capture ideas by voice between lectures and review everything before you
                  commit.
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-dashed border-rule-strong pt-4 text-sm text-ink">
                  {[
                    "Quick-add homework, projects, and exam dates by speaking in any of 11 languages.",
                    "Write natural notes and translate them into polite English emails for professors.",
                    "Coordinate study-group calls on Google Calendar with one quick approval swipe.",
                    "Calm “Today” view shows only what is overdue or due today — zero overwhelm.",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center border border-accent bg-accent-tint text-accent-text">
                        <IconCheck className="h-3.5 w-3.5" />
                      </span>
                      <span className="leading-snug text-ink-soft">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        </section>

        {/* INTERACTIVE DAY-IN-THE-LIFE TIMELINE */}
        <section
          id="day-flow"
          className="border-y border-rule bg-surface-muted py-14 md:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
                  Day-to-day activities
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  See how DoneFlow fits from morning to evening.
                </h2>
              </div>

              {/* Persona Switcher */}
              <div
                role="tablist"
                aria-label="Choose day-in-the-life view"
                className="inline-flex border border-rule-strong bg-surface p-1"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={dayPersona === "professional"}
                  onClick={() => setDayPersona("professional")}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
                    dayPersona === "professional"
                      ? "bg-accent-fill text-accent-on"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <IconBriefcase className="h-3.5 w-3.5" />
                  Professional
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={dayPersona === "student"}
                  onClick={() => setDayPersona("student")}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
                    dayPersona === "student"
                      ? "bg-accent-fill text-accent-on"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <IconBook className="h-3.5 w-3.5" />
                  Student
                </button>
              </div>
            </div>

            <div
              key={dayPersona}
              className="df-fade-up mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
            >
              {activeDaySlots.map((slot, idx) => (
                <article
                  key={slot.time}
                  className="flex flex-col border border-rule-strong bg-surface"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-dashed border-rule-strong px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                      <IconClock className="h-3.5 w-3.5 text-ink-faint" />
                      {slot.time}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-accent-text">
                      0{idx + 1} · {slot.period}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="mb-3 inline-flex h-9 w-9 items-center justify-center border border-rule bg-accent-tint">
                      <SlotIcon type={slot.icon} />
                    </div>
                    <h3 className="text-base font-bold leading-snug text-ink">{slot.title}</h3>
                    <p className="mt-2 border-l-2 border-accent-fill bg-bg px-2.5 py-1.5 text-xs font-medium text-ink">
                      {slot.prompt}
                    </p>
                    <p className="mt-3 text-xs leading-relaxed text-ink-soft">{slot.outcome}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS — 3 ANIMATED CLIPART STEPS */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl space-y-2 border-b border-rule pb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
              How it works
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Three calm steps. Zero surprises.
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                num: "01",
                title: "Speak or type naturally",
                desc: "Tap the mic for up to 29 seconds or type in any of 11 Indian languages. Voice always lands in the text box first so you can review before sending.",
                art: <StepSpeakIllustration />,
              },
              {
                num: "02",
                title: "Inspect the tear-off slip",
                desc: "Every calendar invite, email draft, and chat-requested delete pauses on a perforated slip showing exactly who, what, and when.",
                art: <StepReviewIllustration />,
              },
              {
                num: "03",
                title: "Approve & stamp it Done",
                desc: "Swipe right or click Approve. DoneFlow stamps Done only after the server confirms the action succeeded — never before.",
                art: <StepStampIllustration />,
              },
            ].map((step) => (
              <div
                key={step.num}
                className="relative flex flex-col border border-rule-strong bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="border border-rule-strong bg-surface-muted px-2 py-0.5 text-xs font-bold tracking-[0.1em] text-accent-text">
                    STEP {step.num}
                  </span>
                </div>
                <div className="my-5 flex items-center justify-center border border-dashed border-rule bg-bg py-4">
                  {step.art}
                </div>
                <h3 className="text-lg font-bold text-ink">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* INTERACTIVE TEAR-OFF APPROVAL SLIP PLAYGROUND */}
        <section
          id="try-slip"
          className="border-y border-rule bg-surface-muted py-14 md:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
                  Interactive preview
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Try a real tear-off approval slip.
                </h2>
                <p className="text-sm leading-relaxed text-ink-soft sm:text-base">
                  This is the exact slip used inside DoneFlow. Drag it right to approve, left to
                  reject, or press the buttons below — then watch the server-style{" "}
                  <strong className="font-semibold text-ink">DONE</strong> stamp land.
                </p>

                <div className="space-y-2 pt-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-faint">
                    Choose an example
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { key: "email", label: "Translated Email" },
                        { key: "calendar", label: "Calendar Invite" },
                        { key: "task", label: "Student Delete Guard" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setDemoTab(item.key);
                          setDemoResetSeed((s) => s + 1);
                        }}
                        className={`min-h-[42px] border px-3.5 text-xs font-bold transition-colors ${
                          demoTab === item.key
                            ? "border-ink bg-ink text-bg"
                            : "border-rule-strong bg-surface text-ink-soft hover:border-ink hover:text-ink"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDemoResetSeed((s) => s + 1)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-accent-text underline underline-offset-4 hover:text-ink"
                >
                  <IconRefresh className="h-3.5 w-3.5" />
                  Reset demo slip
                </button>
              </div>

              {/* Actual reusable TearOffSlip component! */}
              <div className="mx-auto w-full max-w-lg">
                {demoTab === "email" && (
                  <TearOffSlip
                    key={`email-${demoResetSeed}`}
                    kindLabel="Email draft"
                    who="To: prof.nair@university.edu"
                    what="Request for lab report extension"
                    when="Saved draft"
                    approveLabel="Approve & send"
                    rejectLabel="Discard"
                    onApprove={() =>
                      mockApprove("Demo: Formal English email confirmed and marked sent.")
                    }
                    onReject={() => mockReject("Demo: Draft discarded. Nothing was sent.")}
                  >
                    <div className="space-y-2 border border-rule bg-bg p-3 text-xs leading-relaxed text-ink-soft">
                      <p className="font-bold uppercase tracking-[0.1em] text-accent-text">
                        Translated from हिन्दी → English preview
                      </p>
                      <p className="text-ink">
                        “Dear Professor Nair, I am completing the DBMS indexing lab and kindly
                        request a short extension until Friday evening to submit my verified
                        report.”
                      </p>
                    </div>
                  </TearOffSlip>
                )}

                {demoTab === "calendar" && (
                  <TearOffSlip
                    key={`calendar-${demoResetSeed}`}
                    kindLabel="Calendar"
                    who="Google Calendar"
                    what="Q4 Design Review & Sprint Handoff"
                    when="Thu, 3:00 PM IST"
                    approveLabel="Approve & add"
                    rejectLabel="Reject"
                    onApprove={() =>
                      mockApprove("Demo: Calendar invite created (idempotent Google event ID).")
                    }
                    onReject={() => mockReject("Demo: Invite skipped. Your calendar is unchanged.")}
                  >
                    <div className="grid grid-cols-2 gap-2 border border-rule bg-bg p-3 text-xs">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint">
                          When
                        </span>
                        <span className="font-semibold text-ink">3:00 – 3:45 PM IST</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint">
                          Duration
                        </span>
                        <span className="font-semibold text-ink">45 minutes</span>
                      </div>
                    </div>
                  </TearOffSlip>
                )}

                {demoTab === "task" && (
                  <TearOffSlip
                    key={`task-${demoResetSeed}`}
                    kindLabel="Task delete"
                    who="Safety guard"
                    what="Delete “Submit Operating Systems notes”?"
                    when="Needs confirm"
                    approveLabel="Confirm delete"
                    rejectLabel="Keep task"
                    statusNote="Chat-requested deletions always ask for explicit confirmation first."
                    onApprove={() =>
                      mockApprove("Demo: Confirmed with confirm=true. Task removed.")
                    }
                    onReject={() => mockReject("Demo: Kept safely in your Tasks list.")}
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* CORE HIGHLIGHTS GRID */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <IconVolume className="h-5 w-5 text-accent-text" />,
                title: "Zero-model “Brief me”",
                desc: "Generates a crisp IST summary purely in code under 500 chars and reads your day aloud cleanly.",
              },
              {
                icon: <IconShield className="h-5 w-5 text-accent-text" />,
                title: "Human-in-the-loop",
                desc: "Encrypted Google tokens, idempotent approvals, and Row-Level Security keep your data yours.",
              },
              {
                icon: <IconGlobe className="h-5 w-5 text-accent-text" />,
                title: "11 scripts, auto-detected",
                desc: "English, Hindi, Marathi, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Punjabi, and Odia.",
              },
              {
                icon: <IconMic className="h-5 w-5 text-accent-text" />,
                title: "Voice never auto-sends",
                desc: "Transcripts appear in the composer so you edit mistakes first and hit Send only when ready.",
              },
            ].map((feat) => (
              <div key={feat.title} className="border border-rule bg-surface p-5">
                <div className="inline-flex h-10 w-10 items-center justify-center border border-rule-strong bg-accent-tint">
                  {feat.icon}
                </div>
                <h3 className="mt-4 text-base font-bold text-ink">{feat.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{feat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FINAL TICKET-STYLE CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-20">
          <div className="relative overflow-hidden border-2 border-ink bg-surface">
            <div className="h-[5px] w-full bg-accent-fill" />
            {/* Side punch notches */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full border-2 border-ink bg-bg sm:block"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full border-2 border-ink bg-bg sm:block"
            />
            <div className="flex flex-col items-start justify-between gap-6 px-6 py-8 sm:px-10 md:flex-row md:items-center md:py-10">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
                  Ready for a calmer day?
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Bring your tasks, classes, and meetings to one desk.
                </h2>
                <p className="max-w-xl text-sm text-ink-soft">
                  Sign in to access your private multilingual workspace — works smoothly on phones,
                  tablets, and laptops as an installable PWA.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSignIn}
                className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 bg-accent-fill px-7 text-sm font-bold text-accent-on transition-colors hover:bg-accent-fill-hover"
              >
                <span>Sign in to DoneFlow</span>
                <IconArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean minimal footer */}
      <footer className="border-t border-rule bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-ink-faint sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-6 w-6" />
            <span className="font-bold text-ink">DoneFlow</span>
            <span>·</span>
            <span>Nothing sends or schedules without your approval.</span>
          </div>
          <p>Powered by Sarvam AI · FastAPI · Supabase · Google Workspace</p>
        </div>
      </footer>
    </div>
  );
}
