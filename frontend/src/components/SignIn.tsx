import { useState, type FormEvent } from "react";
import { signInWithPassword, signUpWithPassword } from "../lib/api";
import { IconArrowLeft, IconMoon, IconSun } from "./Icons";
import { BrandMark } from "./LandingIllustrations";
import type { ThemeMode } from "../lib/types";

type Props = {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignedIn: (token: string) => void;
  onBackToWelcome?: () => void;
};

export default function SignIn({ theme, onToggleTheme, onSignedIn, onBackToWelcome }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const submit = creating ? signUpWithPassword : signInWithPassword;
      const token = await submit(email.trim(), password);
      setPassword("");
      onSignedIn(token);
    } catch (err) {
      setError((err as Error).message || "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-5 py-6">
      <header className="flex items-center justify-between border-b border-rule pb-4">
        <div className="flex items-center gap-3">
          {onBackToWelcome && (
            <button
              type="button"
              onClick={onBackToWelcome}
              aria-label="Back to welcome page"
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-rule bg-surface px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>Welcome</span>
            </button>
          )}
          <div className="flex items-center gap-2">
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="text-lg font-bold tracking-tight text-ink">DoneFlow</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-rule bg-surface text-ink hover:border-ink"
        >
          {theme === "dark" ? <IconSun className="h-5 w-5" /> : <IconMoon className="h-5 w-5" />}
        </button>
      </header>

      <section className="my-10">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-text">
          Today’s desk
        </p>
        <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-ink">
          Meetings, tasks, and approvals in one calm line.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Speak or type across 11 Indian languages — English, हिन्दी, मराठी, বাংলা, தமிழ், తెలుగు,
          ಕನ್ನಡ, മലയാളം, ગુજરાતી, ਪੰਜਾਬੀ, and ଓଡ଼ିଆ. Every email and calendar invite waits on a
          tear-off slip until you approve it.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4 border-t border-rule pt-6">
          <div>
            <label htmlFor="signin-email" className="mb-1.5 block text-xs font-semibold text-ink">
              Email
            </label>
            <input
              id="signin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-[48px] w-full border border-rule-strong bg-surface px-3.5 text-base text-ink placeholder:text-ink-faint"
            />
          </div>

          <div>
            <label
              htmlFor="signin-password"
              className="mb-1.5 block text-xs font-semibold text-ink"
            >
              Password
            </label>
            <input
              id="signin-password"
              type="password"
              required
              autoComplete={creating ? "new-password" : "current-password"}
              minLength={creating ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="min-h-[48px] w-full border border-rule-strong bg-surface px-3.5 text-base text-ink placeholder:text-ink-faint"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="border border-danger-rule bg-danger-tint px-3 py-2.5 text-sm font-medium text-danger-ink"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[48px] w-full bg-accent-fill px-4 text-sm font-bold text-accent-on transition-colors hover:bg-accent-fill-hover disabled:opacity-50"
          >
            {busy ? "Please wait…" : creating ? "Create account" : "Sign in to your desk"}
          </button>
          <button
            type="button"
            onClick={() => { setCreating(!creating); setError(""); }}
            className="min-h-[44px] w-full text-sm font-semibold text-ink underline"
          >
            {creating ? "I already have an account" : "New here? Create an account"}
          </button>
        </form>
      </section>

      <footer className="border-t border-rule pt-4 text-xs text-ink-faint">
        Nothing sends or schedules without your approval.
      </footer>
    </main>
  );
}
