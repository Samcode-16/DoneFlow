import { useEffect, useState } from "react";

type Run = { id: string; status: string; input: { title: string; start: string; minutes: number } };
const button = "rounded border px-3 py-1 disabled:opacity-50";

export default function Calendar({ token, version }: { token: string; version: number }) {
  const [connected, setConnected] = useState(false);
  const [runs, setRuns] = useState<Run[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function api(path: string, method = "GET", body?: object) {
    const r = await fetch(`/api/${path}`, { method, body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
    const d = await r.json();
    if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : "Check the event details");
    return d;
  }
  async function load() {
    try {
      setRuns(await api("calendar/pending"));
      setConnected((await api("google/status")).connected);
    } catch (e) { setNote((e as Error).message); }
  }
  useEffect(() => { load(); }, [version]);
  async function act(path: string, body?: object) {
    setBusy(true);
    try {
      const d = await api(path, "POST", body);
      if (d.url) window.location.href = d.url;
      else setNote(d.message);
    } catch (e) { setNote((e as Error).message); }
    await load(); setBusy(false);
  }
  const edit = (id: string, change: object) =>
    setRuns(all => all.map(r => r.id === id ? { ...r, input: { ...r.input, ...change } } : r));
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Calendar approvals</h2>
      {connected ? <p>Google connected</p> :
        <button className={button} disabled={busy} onClick={() => act("google/connect")}>Connect Google</button>}
      {note && <p role="status">{note}</p>}
      {runs.map(r => (
        <div key={r.id} className="space-y-2 rounded border p-3">
          {r.status === "failed" && <p>Last attempt failed</p>}
          <input aria-label="Title" className={`w-full ${button}`} value={r.input.title}
            onChange={e => edit(r.id, { title: e.target.value })} />
          <input aria-label="Start (IST)" type="datetime-local" className={button} value={r.input.start.slice(0, 16)}
            onChange={e => edit(r.id, { start: e.target.value })} />
          <label className="ml-2">Minutes <input type="number" min={5} max={480} className={`w-20 ${button}`}
            value={r.input.minutes} onChange={e => edit(r.id, { minutes: Number(e.target.value) })} /></label>
          <div className="flex gap-2">
            <button className={button} disabled={busy || !connected}
              onClick={() => act(`calendar/${r.id}/approve`, r.input)}>Approve</button>
            <button className={button} disabled={busy} onClick={() => act(`calendar/${r.id}/reject`)}>Reject</button>
          </div>
        </div>))}
    </section>
  );
}
