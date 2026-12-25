import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

function App() {
  const [text, setText] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function send(e: FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true); setText("");
    setLog(l => [...l, `You: ${message}`]);
    try {
      const r = await fetch("/api/chat", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
      const d = await r.json();
      setLog(l => [...l, r.ok ? `DoneFlow: ${d.reply}` : `Failed: ${d.detail}`]);
    } catch { setLog(l => [...l, "Failed: cannot reach the backend."]); }
    setBusy(false);
  }
  return (
    <main className="mx-auto max-w-2xl p-6 dark:text-slate-100">
      <h1 className="text-2xl font-semibold">DoneFlow</h1>
      <div className="my-4 space-y-3">{log.map((m, i) => <p key={i} className="whitespace-pre-wrap">{m}</p>)}</div>
      <form onSubmit={send} className="flex gap-2">
        <input aria-label="Task" value={text} onChange={e => setText(e.target.value)} maxLength={2000}
          placeholder="What needs doing?" className="flex-1 rounded border p-2" />
        <button disabled={busy} className="rounded bg-indigo-700 px-4 text-white disabled:opacity-50">
          {busy ? "Sending" : "Send"}</button>
      </form>
    </main>
  );
}
document.documentElement.style.colorScheme = "light dark";
createRoot(document.getElementById("root")!).render(<App />);
