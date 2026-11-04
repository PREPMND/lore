import { useState } from 'react';
import { api, useApi, useSession } from '../lib';
import { Loading } from '../components/ui';
import { Select } from '../components/Select';

interface Winner { id: number; place: number; status: string; note: string | null; submitted_at: string | null; proof_type: string | null; new_college: string | null; rewards_granted: string | null; user_id: number; name: string; email: string }
interface Challenge { id: number; title: string; description: string; status: string; rewards: { premium_days: number; items: string[]; badge: { label: string; icon: string; days: number } | null; institution_change: boolean }; winners: Winner[] }
const ICONS = ['trophy', 'crown', 'gem', 'flame', 'spark', 'crest'];

/** Experience Studio → Challenges: create a challenge with rewards, name winners, review their proof, fix mistakes. */
export function StudioChallengesManager() {
  const { toast } = useSession();
  const { data, reload } = useApi<{ challenges: Challenge[]; items: { id: string; name: string }[] }>('/admin/challenges');
  const blank = { title: '', description: '', premium_days: 0, items: [] as string[], badge: 'Weekly champion', icon: 'trophy', days: 7, institution_change: true };
  const [d, setD] = useState(blank);
  const [win, setWin] = useState<Record<number, { email: string; place: number }>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  if (!data) return <Loading />;
  const create = async () => {
    try { await api('/admin/challenges', { body: { title: d.title, description: d.description, rewards: { premium_days: d.premium_days, items: d.items, badge: d.badge ? { label: d.badge, icon: d.icon, days: d.days } : null, institution_change: d.institution_change } } }); toast('Challenge created'); setD(blank); reload(); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  const addWinner = async (cid: number) => { const w = win[cid]; try { await api(`/admin/challenges/${cid}/winners`, { body: w }); toast('Winner added and emailed'); setWin({ ...win, [cid]: { email: '', place: (w?.place || 1) + 1 } }); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const review = async (wid: number, approve: boolean) => { try { await api(`/admin/challenges/winners/${wid}/review`, { body: { approve, note: notes[wid] } }); toast(approve ? 'Verified: rewards granted' : 'Sent back with your note'); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const remove = async (wid: number) => { if (!confirm('Remove this winner?')) return; await api(`/admin/challenges/winners/${wid}`, { method: 'DELETE' }); reload(); };
  const revoke = async (uid: number) => { if (!confirm('Take the badge away now?')) return; await api('/admin/challenges/badge/revoke', { body: { user_id: uid } }); toast('Badge revoked'); };
  const toggleItem = (id: string) => setD({ ...d, items: d.items.includes(id) ? d.items.filter((x) => x !== id) : [...d.items, id] });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="space-y-4">
        {data.challenges.map((c) => (
          <article key={c.id} className="card space-y-3 p-5">
            <div><h2 className="h-display text-xl">{c.title}</h2><p className="text-xs text-muted">{[c.rewards.badge && `badge “${c.rewards.badge.label}” ${c.rewards.badge.days}d`, c.rewards.premium_days && `${c.rewards.premium_days}d Premium`, c.rewards.items.length && `${c.rewards.items.length} items`, c.rewards.institution_change && 'institution change'].filter(Boolean).join(' · ')}</p></div>
            <ul className="divide-y divide-line/40 text-sm">{c.winners.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="w-8 font-mono text-muted">#{w.place}</span>
                <span className="min-w-0 flex-1 truncate">{w.name} · <span className="text-muted">{w.email}</span>{w.new_college && <span className="text-xs text-muted"> · wants {w.new_college}</span>}</span>
                <span className={`text-xs font-semibold ${w.status === 'verified' ? 'text-gold' : w.status === 'in_review' ? 'text-accent' : 'text-muted'}`}>{w.status.replace('_', ' ')}</span>
                {w.status === 'in_review' && <>
                  <a className="btn-ghost !min-h-8 !py-1 text-xs" href={`/api/admin/challenges/winners/${w.id}/proof`}>Download proof ({w.proof_type})</a>
                  <input className="input !w-40 !py-1 text-xs" placeholder="Note if rejecting" value={notes[w.id] || ''} onChange={(e) => setNotes({ ...notes, [w.id]: e.target.value })} />
                  <button className="btn-primary !min-h-8 !py-1 text-xs" onClick={() => review(w.id, true)}>Approve</button>
                  <button className="btn-ghost !min-h-8 !py-1 text-xs" onClick={() => review(w.id, false)}>Reject</button>
                </>}
                {w.status === 'verified' && <button className="text-xs text-muted hover:text-danger" onClick={() => revoke(w.user_id)}>Revoke badge</button>}
                <button className="text-xs text-muted hover:text-danger" onClick={() => remove(w.id)} aria-label="Remove winner">✕</button>
              </li>
            ))}{!c.winners.length && <li className="py-2 text-muted">No winners yet.</li>}</ul>
            <div className="flex flex-wrap gap-2">
              <input className="input flex-1" placeholder="winner@email.com" value={win[c.id]?.email || ''} onChange={(e) => setWin({ ...win, [c.id]: { place: win[c.id]?.place || 1, email: e.target.value } })} />
              <input className="input !w-20" type="number" min={1} value={win[c.id]?.place || 1} onChange={(e) => setWin({ ...win, [c.id]: { email: win[c.id]?.email || '', place: +e.target.value } })} aria-label="Place" />
              <button className="btn-primary" disabled={!win[c.id]?.email} onClick={() => addWinner(c.id)}>Add winner</button>
            </div>
          </article>
        ))}
        {!data.challenges.length && <p className="text-sm text-muted">No challenges yet. Create one on the right.</p>}
        <p className="text-xs text-muted">Proof files are private: download them to check, then approve or reject. They're deleted from the server as soon as you decide.</p>
      </section>
      <aside className="journal h-fit space-y-3 p-5">
        <p className="label">New challenge</p>
        <input className="input" placeholder="Title, e.g. October DP Sprint" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
        <textarea className="input min-h-16" placeholder="What it is and how winners are decided" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} />
        <p className="label">Rewards</p>
        <div className="flex gap-2"><input className="input flex-1" placeholder="Badge label" value={d.badge} onChange={(e) => setD({ ...d, badge: e.target.value })} />
          <Select className="input !w-28" value={d.icon} onChange={(e) => setD({ ...d, icon: e.target.value })}>{ICONS.map((i) => <option key={i} value={i}>{i}</option>)}</Select></div>
        <label className="flex items-center gap-2 text-sm">Badge lasts <input className="input !w-20" type="number" min={1} max={90} value={d.days} onChange={(e) => setD({ ...d, days: +e.target.value })} /> days</label>
        <label className="flex items-center gap-2 text-sm">Premium days <input className="input !w-24" type="number" min={0} max={365} value={d.premium_days} onChange={(e) => setD({ ...d, premium_days: +e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.institution_change} onChange={(e) => setD({ ...d, institution_change: e.target.checked })} />Winners may change their institution</label>
        <div className="max-h-40 space-y-1 overflow-y-auto text-sm">{data.items.map((i) => <label key={i.id} className="flex items-center gap-2"><input type="checkbox" checked={d.items.includes(i.id)} onChange={() => toggleItem(i.id)} />{i.name}</label>)}</div>
        <button className="btn-primary w-full" disabled={!d.title.trim()} onClick={create}>Create challenge</button>
      </aside>
    </div>
  );
}

/** Arena Studio → Events: approve or hide posted events; moderate the champions' rooms. */
export function StudioEventsManager() {
  const { toast } = useSession();
  const { data, reload } = useApi<{ events: { id: number; title: string; kind: string; status: string; organizer: string; email: string; link: string | null; banner_url: string | null; description: string }[]; messages: { id: number; body: string; at: string; name: string; college: string | null }[] }>('/admin/events');
  if (!data) return <Loading />;
  const set = async (id: number, status: string) => { try { await api(`/admin/events/${id}`, { method: 'PATCH', body: { status } }); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const del = async (id: number) => { await api(`/admin/events/messages/${id}`, { method: 'DELETE' }); reload(); };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="space-y-3">
        {data.events.map((e) => (
          <article key={e.id} className="card flex flex-wrap items-center gap-3 p-4">
            {e.banner_url && <img src={e.banner_url} alt="" className="h-14 w-28 rounded object-cover" />}
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{e.title}</p><p className="truncate text-xs text-muted">{e.kind} · {e.organizer} ({e.email}){e.link ? ` · ${e.link}` : ''}</p><p className="line-clamp-2 text-xs text-muted">{e.description}</p></div>
            <span className={`text-xs font-semibold ${e.status === 'approved' ? 'text-gold' : e.status === 'pending' ? 'text-accent' : 'text-muted'}`}>{e.status}</span>
            {e.status !== 'approved' && <button className="btn-primary !min-h-8 !py-1 text-xs" onClick={() => set(e.id, 'approved')}>Approve</button>}
            {e.status !== 'hidden' && <button className="btn-ghost !min-h-8 !py-1 text-xs" onClick={() => set(e.id, 'hidden')}>Hide</button>}
          </article>
        ))}
        {!data.events.length && <p className="text-sm text-muted">No events posted yet.</p>}
      </section>
      <aside className="journal h-fit p-5">
        <p className="label">Champions' rooms · latest messages</p>
        <ul className="mt-2 divide-y divide-line/40 text-sm">{data.messages.map((m) => <li key={m.id} className="flex gap-2 py-2"><span className="min-w-0 flex-1"><b>{m.name}</b>{m.college && <span className="text-xs text-muted"> · {m.college}</span>}<br />{m.body}</span><button className="text-xs text-muted hover:text-danger" onClick={() => del(m.id)} aria-label="Delete message">✕</button></li>)}
          {!data.messages.length && <li className="py-2 text-muted">No messages yet.</li>}</ul>
      </aside>
    </div>
  );
}
