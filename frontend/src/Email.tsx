import { useEffect, useState } from "react";

type Draft = { id: string; recipient: string; subject: string; body: string; status: string };
const button = "rounded border px-3 py-1 disabled:opacity-50";

export default function Email({ token, version }: { token: string; version: number }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function api(path: string, method = "GET") {
    const r = await fetch(`/api/email/${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail ?? "Email request failed");
    return d;
  }
  async function load() {
    try { setDrafts(await api("drafts")); }
    catch (e) { setNote((e as Error).message); }
  }
  useEffect(() => { load(); }, [version]);
  async function act(path: string) {
    setBusy(true);
    try { setNote((await api(path, "POST")).message); }
    catch (e) { setNote((e as Error).message); }
    await load(); setBusy(false);
  }
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Email drafts</h2>
      {note && <p role="status">{note}</p>}
      {drafts.length === 0 && <p>No drafts yet.</p>}
      {drafts.slice(0, 5).map(d => (
        <div key={d.id} className="space-y-1 rounded border p-3">
          <p>To: {d.recipient}</p>
          <p className="font-semibold">{d.subject}</p>
          <p className="whitespace-pre-wrap">{d.body}</p>
          {d.status === "draft" ? (
            <div className="flex gap-2">
              <button className={button} disabled={busy} onClick={() => act(`drafts/${d.id}/approve-and-send`)}>
                Approve and send</button>
              <button className={button} disabled={busy} onClick={() => act(`drafts/${d.id}/reject`)}>Reject</button>
            </div>
          ) : <p>Status: {d.status}</p>}
        </div>))}
    </section>
  );
}
