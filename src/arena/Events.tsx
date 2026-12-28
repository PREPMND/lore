import { useEffect, useRef, useState } from 'react';
import { api, useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { Loading, EmptyNote } from '../components/ui';
import { Select } from '../components/Select';
import { ArenaHead, ArenaNav } from './common';

interface Ev { id: number; kind: 'hackathon' | 'inter-college' | 'intra-college'; title: string; description: string; link: string | null; banner_url: string | null; starts_on: string | null; ends_on: string | null; results: string | null; college: string | null; organizer: string; mine: number }
const KINDS = { hackathon: 'Hackathon', 'inter-college': 'Inter-college', 'intra-college': 'Intra-college' } as const;
const when = (e: Ev) => [e.starts_on, e.ends_on].filter(Boolean).join(' → ');

/** Hackathons and inter-/intra-college competitions, posted by organisers and approved by admins. */
export default function EventsPage() {
  const [kind, setKind] = useState('');
  const { data, reload } = useApi<{ events: Ev[]; pending: { id: number; title: string; status: string }[] }>(`/events${kind ? `?kind=${kind}` : ''}`, [kind]);
  const [posting, setPosting] = useState(false);
  return (
    <div className="arena fade-in">
      <ArenaNav active="events" />
      <ArenaHead eyebrow="Events" icon="banner" title="Hackathons & competitions" sub="Hackathons and college competitions.">
        <button className="btn-primary" onClick={() => setPosting(!posting)}>{posting ? 'Close' : 'Post an event'}</button>
      </ArenaHead>
      {posting && <PostEvent onDone={() => { setPosting(false); reload(); }} />}
      {data?.pending.length ? <p className="mt-4 text-sm text-muted">Waiting for approval: {data.pending.map((p) => `${p.title} (${p.status})`).join(', ')}</p> : null}
      <div className="quest-tabs mt-5" role="tablist">{[['', 'All'], ...Object.entries(KINDS)].map(([v, l]) => <button key={v} role="tab" aria-selected={kind === v} onClick={() => setKind(v)}>{l}</button>)}</div>
      {!data ? <Loading /> : (
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {data.events.map((e) => <EventCard key={e.id} e={e} onChange={reload} />)}
          {!data.events.length && <EmptyNote className="journal p-6" icon="banner" title="No events yet">Be the first to post one.</EmptyNote>}
        </div>
      )}
    </div>
  );
}

function EventCard({ e, onChange }: { e: Ev; onChange: () => void }) {
  const { toast } = useSession();
  const [results, setResults] = useState(e.results || ''), [edit, setEdit] = useState(false);
  const save = async () => { try { await api(`/events/${e.id}/results`, { method: 'PUT', body: { results } }); setEdit(false); onChange(); } catch (x: any) { toast(x.message, 'err'); } };
  return (
    <article className="store-card">
      {e.banner_url ? <img src={e.banner_url} alt="" className="aspect-[16/7] w-full object-cover" loading="lazy" /> : <div className="store-art store-art-plain"><PixelIcon name="banner" size={40} /></div>}
      <div className="flex flex-1 flex-col p-5">
        <p className="label">{KINDS[e.kind]}{e.college ? ` · ${e.college}` : ''}{when(e) ? ` · ${when(e)}` : ''}</p>
        <h3 className="h-display mt-1 text-xl leading-tight">{e.title}</h3>
        <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-muted">{e.description}</p>
        {e.results && !edit && <p className="mt-3 whitespace-pre-line text-sm"><b className="text-gold">Results:</b> {e.results}</p>}
        {edit && <><textarea className="input mt-3 min-h-20" value={results} onChange={(x) => setResults(x.target.value)} placeholder="Winners and highlights" /><button className="btn-primary mt-2" onClick={save}>Save results</button></>}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          {e.link && <a href={e.link} target="_blank" rel="noreferrer nofollow" className="btn-ghost">Details ↗</a>}
          {!!e.mine && !edit && <button className="btn-ghost" onClick={() => setEdit(true)}>{e.results ? 'Edit results' : 'Post results'}</button>}
          <span className="ml-auto self-center text-xs text-muted">by {e.organizer}</span>
        </div>
      </div>
    </article>
  );
}

function PostEvent({ onDone }: { onDone: () => void }) {
  const { toast } = useSession();
  const file = useRef<HTMLInputElement>(null);
  const [d, setD] = useState({ kind: 'hackathon', title: '', description: '', link: '', starts_on: '', ends_on: '', banner_url: '' });
  const upload = (f?: File) => {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast('Banners must be under 2 MB.', 'err');
    const rd = new FileReader();
    rd.onload = async () => { try { setD({ ...d, banner_url: (await api<{ url: string }>('/events/banner', { body: { dataUrl: rd.result } })).url }); } catch (e: any) { toast(e.message, 'err'); } };
    rd.readAsDataURL(f);
  };
  const post = async () => { try { const r = await api<{ status: string }>('/events', { body: d }); toast(r.status === 'approved' ? 'Event posted' : 'Sent for approval'); onDone(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <section className="journal mt-5 grid gap-3 p-5 md:grid-cols-2">
      <label><span className="label">Kind</span><Select className="input" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })}>{Object.entries(KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></label>
      <label><span className="label">Title</span><input className="input" maxLength={100} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
      <label className="md:col-span-2"><span className="label">What it is, who can join, prizes</span><textarea className="input min-h-24" maxLength={3000} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} /></label>
      <label><span className="label">Starts</span><input className="input" type="date" value={d.starts_on} onChange={(e) => setD({ ...d, starts_on: e.target.value })} /></label>
      <label><span className="label">Ends</span><input className="input" type="date" value={d.ends_on} onChange={(e) => setD({ ...d, ends_on: e.target.value })} /></label>
      <label className="md:col-span-2"><span className="label">Registration link</span><input className="input" placeholder="https://…" value={d.link} onChange={(e) => setD({ ...d, link: e.target.value })} /></label>
      <div className="flex items-center gap-3 md:col-span-2">
        {d.banner_url ? <img src={d.banner_url} alt="" className="h-16 w-36 rounded object-cover" /> : null}
        <button className="btn-ghost" onClick={() => file.current?.click()}>{d.banner_url ? 'Change banner' : 'Upload banner (16:7 works best)'}</button>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        <button className="btn-primary ml-auto" disabled={d.title.trim().length < 4} onClick={post}>Post</button>
      </div>
    </section>
  );
}

/** This month's guild champions (last month's top four) and their private room. */
export function ChampionsPage() {
  const { data } = useApi<{ period: string; champions: { place: number; name: string }[]; isChampion: boolean }>('/champions');
  const { user } = useSession();
  return (
    <div className="arena fade-in">
      <ArenaNav active="summit" />
      <ArenaHead eyebrow="Guild champions" icon="crown" title="This month's champions" sub={`The top four of each guild in ${data?.period || 'last month'}'s Arena hold the title this month and share a private room.`} />
      <ol className="card mt-5 divide-y divide-line/50">
        {(data?.champions || []).map((c) => <li key={c.place} className="flex items-center gap-3 px-4 py-3"><PixelIcon name="crown" size={14} className="text-gold" /><span className="font-mono text-muted">#{c.place}</span>{c.name}</li>)}
        {data && !data.champions.length && <li className="p-5 text-sm text-muted">{user?.college_id ? 'No champions in your guild yet. Climb this month to take the title next month!' : 'Join a guild to compete for the title.'}</li>}
      </ol>
      {data?.isChampion && <p className="chip mt-4 border-gold/60 text-gold"><PixelIcon name="crown" size={12} className="mr-1" />You are a guild champion this month</p>}
      {data?.isChampion && <ChampionsChat />}
      {user?.role === 'admin' && <AdminRooms />}
    </div>
  );
}

/** Admins: open any guild's champions' room. */
function AdminRooms() {
  const rooms = useApi<{ id: number; name: string; short: string; champions: number; messages: number }[]>('/admin/events/rooms').data || [];
  const [room, setRoom] = useState<number | null>(null);
  return (
    <section className="mt-6">
      <p className="label">Admin · champions' rooms this month</p>
      <div className="mt-2 flex flex-wrap gap-2">{rooms.map((r) => <button key={r.id} className={`chip ${room === r.id ? '!border-gold !text-gold' : ''}`} onClick={() => setRoom(r.id)}>{r.short || r.name} · {r.messages}</button>)}
        {!rooms.length && <span className="text-sm text-muted">No guild has champions yet this month.</span>}</div>
      {room && <ChampionsChat key={room} college={room} />}
    </section>
  );
}

function ChampionsChat({ college }: { college?: number }) {
  const { toast } = useSession();
  const [msgs, setMsgs] = useState<{ id: number; body: string; at: string; name: string; mine: number }[]>([]), [text, setText] = useState('');
  const last = useRef(0), box = useRef<HTMLDivElement>(null);
  // light polling: every 8 seconds, only for new messages
  useEffect(() => {
    const load = () => api<typeof msgs>(`/champions/chat?after=${last.current}${college ? `&college=${college}` : ''}`).then((m) => { if (m.length) { last.current = m[m.length - 1].id; setMsgs((x) => [...x, ...m].slice(-200)); setTimeout(() => box.current?.scrollTo(0, 1e6), 0); } }).catch(() => {});
    load(); const t = setInterval(load, 8000); return () => clearInterval(t);
  }, []);
  const send = async () => { if (!text.trim()) return; try { await api('/champions/chat', { body: { body: text, college } }); setText(''); const m = await api<typeof msgs>(`/champions/chat?after=${last.current}${college ? `&college=${college}` : ''}`); if (m.length) { last.current = m[m.length - 1].id; setMsgs((x) => [...x, ...m]); } } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <section className="journal mt-6 p-5">
      <p className="label">Champions' room</p>
      <div ref={box} className="scroll-theme mt-2 h-72 space-y-2 overflow-y-auto pr-1">
        {msgs.map((m) => <p key={m.id} className={`max-w-[85%] rounded-theme px-3 py-2 text-sm ${m.mine ? 'ml-auto bg-surface-2' : 'bg-bg-2'}`}><b className="text-xs text-gold">{m.name}</b><br />{m.body}</p>)}
        {!msgs.length && <p className="text-sm text-muted">Say hello to your fellow champions.</p>}
      </div>
      <div className="mt-3 flex gap-2"><input className="input flex-1" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Message the champions" /><button className="btn-primary" onClick={send}>Send</button></div>
    </section>
  );
}
