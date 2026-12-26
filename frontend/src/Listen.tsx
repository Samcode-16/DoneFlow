import { useRef, useState } from "react";

const language = (t: string) =>
  /[\u0C80-\u0CFF]/.test(t) ? "kn-IN" : /[\u0900-\u097F]/.test(t) ? "hi-IN" : "en-IN";

// Speech is generated only on click, and reused on replay, to save credits.
export default function Listen({ token, text }: { token: string; text: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);

  async function play() {
    setBusy(true); setError("");
    try {
      if (!audio.current) {
        const r = await fetch("/api/speech", { method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ text: text.slice(0, 500), language: language(text) }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.detail);
        audio.current = new Audio(`data:audio/wav;base64,${d.audio}`);
      }
      audio.current.currentTime = 0;
      await audio.current.play();
    } catch (e) {
      audio.current = null;
      setError((e as Error).message || "Could not play audio");
    }
    setBusy(false);
  }
  return (
    <span className="ml-2">
      <button type="button" onClick={play} disabled={busy} className="underline disabled:opacity-50">
        {busy ? "Loading…" : "Listen"}
      </button>
      {error && <span role="alert" className="ml-2">{error}</span>}
    </span>
  );
}
