import { useRef, useState } from "react";

type Props = { token: string; onText: (t: string) => void; onError: (m: string) => void };

export default function Mic({ token, onText, onError }: Props) {
  const [state, setState] = useState<"idle" | "recording" | "working">("idle");
  const recorder = useRef<MediaRecorder | null>(null);

  async function upload(audio: Blob) {
    setState("working");
    try {
      const r = await fetch("/api/voice", { method: "POST", body: audio,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": audio.type } });
      const d = await r.json();
      if (r.ok) onText(d.text);
      else onError(`Failed: ${d.detail}`);
    } catch { onError("Failed: cannot reach the backend."); }
    setState("idle");
  }
  async function toggle() {
    if (state === "recording") return recorder.current?.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const limit = setTimeout(() => rec.state === "recording" && rec.stop(), 29000);
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => {
        clearTimeout(limit);
        stream.getTracks().forEach(t => t.stop());
        upload(new Blob(chunks, { type: rec.mimeType }));
      };
      recorder.current = rec;
      rec.start();
      setState("recording");
    } catch { onError("Failed: microphone access was not allowed."); }
  }
  return (
    <button type="button" onClick={toggle} disabled={state === "working"}
      className="rounded border px-3 py-2 disabled:opacity-50">
      {state === "recording" ? "Stop" : state === "working" ? "Listening…" : "Speak"}
    </button>
  );
}
