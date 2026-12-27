import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Mic from "./Mic";
import Calendar from "./Calendar";
import Email from "./Email";
import Listen from "./Listen";

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
type Task = { id: string; title: string; due_date: string | null; status: string };
const box = "rounded border p-2";
const button = "rounded bg-indigo-700 px-4 py-2 text-white disabled:opacity-50";

function App() {
  const [token, setToken] = useState(sessionStorage.getItem("token") ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [text, setText] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [deletes, setDeletes] = useState<{ id: string; title: string }[]>([]);
  const say = (m: string) => setLog(l => [...l, m]);
  const auth = { Authorization: `Bearer ${token}` };

  function signOut() {
    sessionStorage.removeItem("token");
    setToken(""); setTasks([]); setLog([]);
  }
  async function loadTasks() {
    try {
      const r = await fetch("/api/tasks", { headers: auth });
      if (r.status === 401) return signOut();
      if (r.ok) setTasks(await r.json());
      else say(`Failed to load tasks: ${(await r.json()).detail}`);
    } catch { say("Failed: cannot reach the backend."); }
  }
  useEffect(() => { if (token) loadTasks(); }, [token]);

  async function signIn(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: "POST",
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }) });
      const d = await r.json();
      if (!r.ok) return say("Sign-in failed. Check the email and password.");
      sessionStorage.setItem("token", d.access_token);
      setLog([]); setPassword(""); setToken(d.access_token);
    } catch { say("Sign-in failed. Check frontend/.env.local."); }
  }
  // The last three exchanges, so follow-up replies make sense.
  const history = () => log.filter(m => m.startsWith("You: ") || m.startsWith("DoneFlow: ")).slice(-6)
    .map(m => ({ role: m.startsWith("You: ") ? "user" : "assistant",
      content: m.slice(m.indexOf(": ") + 2, 1900) }));

  async function remove(id: string, title: string) {
    try {
      const r = await fetch(`/api/tasks/${id}?confirm=true`, { method: "DELETE", headers: auth });
      say(r.ok ? `DoneFlow: Deleted ${title}` : `Failed to delete ${title}`);
      if (r.ok) setDeletes(all => all.filter(d => d.id !== id));
      await loadTasks();
    } catch { say("Failed: cannot reach the backend."); }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true); setText(""); say(`You: ${message}`);
    try {
      const r = await fetch("/api/chat", { method: "POST",
        headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ message, history: history() }) });
      if (r.status === 401) return signOut();
      const d = await r.json();
      say(r.ok ? `DoneFlow: ${d.reply}` : `Failed: ${d.detail}`);
      setDeletes(d.deletes ?? []);
      await loadTasks();
    } catch { say("Failed: cannot reach the backend."); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6 dark:text-slate-100">
      <h1 className="text-2xl font-semibold">DoneFlow</h1>
      {log.map((m, i) => <p key={i} className="whitespace-pre-wrap">{m}
        {token && m.startsWith("DoneFlow: ") && <Listen token={token} text={m.slice(10)} />}</p>)}
      {!token ? (
        <form onSubmit={signIn} className="flex flex-col gap-2">
          <input aria-label="Email" type="email" required placeholder="Email" className={box}
            value={email} onChange={e => setEmail(e.target.value)} />
          <input aria-label="Password" type="password" required placeholder="Password" className={box}
            value={password} onChange={e => setPassword(e.target.value)} />
          <button className={button}>Sign in</button>
        </form>
      ) : (<>
        <form onSubmit={send} className="flex gap-2">
          <input aria-label="Task" value={text} onChange={e => setText(e.target.value)} maxLength={2000}
            placeholder="What needs doing?" className={`flex-1 ${box}`} />
          <Mic token={token} onText={setText} onError={say} />
          <button disabled={busy} className={button}>{busy ? "Sending" : "Send"}</button>
        </form>
        <Calendar token={token} version={log.length} />
        <Email token={token} version={log.length} />
        {deletes.map(d => <p key={d.id} className="flex gap-2">
          <button className={button} onClick={() => remove(d.id, d.title)}>Delete “{d.title}”</button>
          <button className="underline" onClick={() => setDeletes(all => all.filter(x => x.id !== d.id))}>Keep it</button>
        </p>)}
        <h2 className="font-semibold">Your tasks</h2>
        <ul className="space-y-1">{tasks.map(t =>
          <li key={t.id}>{t.title} · {t.due_date ?? "no date"} · {t.status}</li>)}</ul>
        <button onClick={signOut} className="underline">Sign out</button>
      </>)}
    </main>
  );
}
document.documentElement.style.colorScheme = "light dark";
createRoot(document.getElementById("root")!).render(<App />);
