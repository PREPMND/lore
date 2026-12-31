import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead, EmptyNote } from '../components/ui';
import { Select } from '../components/Select';
import { Avatar } from '../themes/avatars';

interface Person { id: number; name: string; avatar: string | null }
interface StudyRoom { id: number; title: string; cap: number; live: number; question: string | null; people: Person[] }
interface Slot { id: number; start_at: number; level: string; lang: string; note: string; host_id: number; host_name: string; host_avatar: string | null; host_reliability: number }
interface MySlot { id: number; start_at: number; level: string; lang: string; status: 'open' | 'booked'; host_id: number; guest_id: number | null; host_name: string; guest_name: string | null; room_id: number | null }
interface Data { rooms: StudyRoom[]; slots: Slot[]; mine: MySlot[]; standby: { until: number; level: string } | null; me: { verified: boolean; score: number; shows: number; missed: number } }

const when = (t: number) => new Date(t * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const LEVELS = ['Easy', 'Medium', 'Hard'];
/** a Date as the value a datetime-local input expects, in the viewer's own time zone */
const local = (ms: number) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
const LANGS = ['Any', 'Python', 'Java', 'C++', 'JavaScript', 'TypeScript', 'Go', 'C#'];

/** Study rooms you can hop into, and booked 1-on-1 mock interviews with a partner. Voice only, always free. */
export default function Rooms() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'mocks' ? 'mocks' : 'rooms';
  const { data, error, loading, reload } = useApi<Data>('/rooms');
  useEffect(() => { const t = setInterval(reload, 20000); return () => clearInterval(t); }, []);
  if (loading && !data) return <Loading label="Finding open rooms…" />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load rooms.'} retry={reload} />;
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Practice" title="Rooms" icon="chat" />
      <p className="max-w-2xl text-muted">Hop on a voice call, solve together in one shared editor, and talk it through. Or book a 1-on-1 mock where you take turns as interviewer. Free, nothing recorded.</p>
      {!data.me.verified && <p className="card p-4 text-sm">Calls are for confirmed accounts. <Link to="/settings" className="underline">Confirm your email</Link> to join or host.</p>}
      <nav className="ct-tabs" role="tablist" aria-label="Room types">
        {[['rooms', 'Study rooms'], ['mocks', 'Mock interviews']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`ct-tab ${tab === k ? 'is-on' : ''}`} onClick={() => setParams(k === 'rooms' ? {} : { tab: k }, { replace: true })}>{l}</button>)}
      </nav>
      {tab === 'rooms' ? <StudyRooms data={data} reload={reload} /> : <Mocks data={data} reload={reload} />}
    </div>
  );
}

function StudyRooms({ data, reload }: { data: Data; reload: () => void }) {
  const nav = useNavigate();
  const { toast } = useSession();
  const [title, setTitle] = useState('');
  const [cap, setCap] = useState('4');
  const [problem, setProblem] = useState('random');
  const [level, setLevel] = useState('Medium');
  const create = async () => {
    try {
      const r = await api<{ id: number }>('/rooms', { method: 'POST', body: { title: title.trim(), cap: +cap, question_id: problem === 'random' ? 'random' : null, level } });
      nav(`/rooms/${r.id}`);
    } catch (e) { toast((e as Error).message, 'err'); reload(); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="card p-4 sm:p-5">
        <h2 className="h-display text-xl">Open now</h2>
        {data.rooms.length ? (
          <ul className="ct-list mt-3">
            {data.rooms.map((r) => (
              <li key={r.id}>
                <Link to={`/rooms/${r.id}`} className={`ct-row room-row ${r.live >= r.cap ? 'is-full' : ''}`} aria-disabled={r.live >= r.cap} onClick={(e) => { if (r.live >= r.cap) { e.preventDefault(); toast('That room is full. Try another or start your own.'); } }}>
                  <span className="room-faces">{r.people.length ? r.people.slice(0, 4).map((p) => <Avatar key={p.id} id={p.avatar} name={p.name} size={28} />) : <PixelIcon name="chat" size={18} className="text-muted" />}</span>
                  <span className="min-w-0"><span className="ct-name">{r.title}</span><span className="ct-meta">{r.question ? `${r.question} · ` : 'Open discussion · '}{r.live}/{r.cap} here</span></span>
                  <span className="ct-when">{r.live >= r.cap ? 'Full' : 'Join'}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <EmptyNote big className="mt-10" icon="chat" title="The camp is quiet">No rooms are open right now. Start one and share the link with friends.</EmptyNote>}
      </section>
      <section className="card space-y-3 p-4">
        <h2 className="h-display text-lg">Start a room</h2>
        <input className="input w-full" placeholder="Room name, e.g. Graphs before the OA" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Room name" />
        <div className="grid grid-cols-2 gap-2">
          <Select className="input" aria-label="Room size" value={cap} onChange={(e) => setCap(e.target.value)}>{[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} people</option>)}</Select>
          <Select className="input" aria-label="Problem" value={problem} onChange={(e) => setProblem(e.target.value)}><option value="random">Pick a problem</option><option value="none">Open discussion</option></Select>
        </div>
        {problem === 'random' && <Select className="input" aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select>}
        <button type="button" className="btn-primary w-full" disabled={!data.me.verified} onClick={create}><PixelIcon name="spark" size={12} />Open room</button>
        <p className="text-xs text-muted">Voice only. Rooms close by themselves 10 minutes after everyone leaves.</p>
      </section>
    </div>
  );
}

function Mocks({ data, reload }: { data: Data; reload: () => void }) {
  const nav = useNavigate();
  const { user, toast } = useSession();
  const [start, setStart] = useState('');
  const [level, setLevel] = useState('Medium');
  const [lang, setLang] = useState('Any');
  const [note, setNote] = useState('');
  const [sbHours, setSbHours] = useState('2');
  const fb = useApi<{ received: { solving: number; talking: number; code: number; note: string; at: number; title: string }[] }>('/rooms/feedback/mine');
  const go = (fn: () => Promise<unknown>, ok?: string) => fn().then(() => { if (ok) toast(ok); reload(); }).catch((e) => { toast((e as Error).message, 'err'); reload(); });
  const book = (id: number) => api<{ room_id: number }>(`/rooms/slots/${id}/claim`, { method: 'POST' }).then(() => { toast('Booked. Join from "Your mocks" at the time.'); reload(); }).catch((e) => { toast((e as Error).message, 'err'); reload(); });
  const t = Date.now() / 1000;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <section className="card p-4 sm:p-5">
          <h2 className="h-display text-xl">Your mocks</h2>
          {data.mine.length ? (
            <ul className="ct-list mt-3">
              {data.mine.map((s) => {
                const partner = s.host_id === user?.id ? s.guest_name : s.host_name;
                const ready = s.status === 'booked' && s.room_id && s.start_at - t < 10 * 60;
                return (
                  <li key={s.id} className="ct-row is-static">
                    <span className="ct-site" style={{ ['--site' as string]: s.status === 'booked' ? 'var(--accent)' : 'var(--muted)' }}>{s.status === 'booked' ? 'Booked' : 'Waiting'}</span>
                    <span className="min-w-0"><span className="ct-name">{when(s.start_at)}</span><span className="ct-meta">{s.level} · {s.lang}{partner ? ` · with ${partner}` : ' · no partner yet'}</span></span>
                    <span className="flex gap-2">
                      {ready && <button type="button" className="btn-primary !min-h-9 !py-1 text-sm" onClick={() => nav(`/rooms/${s.room_id}`)}>Join</button>}
                      <button type="button" className="btn-ghost !min-h-9 !py-1 text-sm" onClick={() => go(() => api(`/rooms/slots/${s.id}`, { method: 'DELETE' }), 'Cancelled')}>Cancel</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-2 text-sm text-muted">Nothing booked. Pick an open slot below or post your own time.</p>}
          {data.mine.some((s) => s.status === 'booked') && <p className="mt-2 text-xs text-muted">Cancelling less than 2 hours before counts against your reliability.</p>}
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="h-display text-xl">Open slots</h2>
          {data.slots.length ? (
            <ul className="ct-list mt-3">
              {data.slots.map((s) => (
                <li key={s.id} className="ct-row is-static room-row">
                  <span className="room-faces"><Avatar id={s.host_avatar} name={s.host_name} size={28} /></span>
                  <span className="min-w-0"><span className="ct-name">{when(s.start_at)}</span><span className="ct-meta">{s.host_name} · {s.level} · {s.lang} · reliability {s.host_reliability}%{s.note ? ` · ${s.note}` : ''}</span></span>
                  <button type="button" className="btn-primary !min-h-9 !py-1 text-sm" disabled={!data.me.verified} onClick={() => book(s.id)}>Book</button>
                </li>
              ))}
            </ul>
          ) : <EmptyNote className="mt-2" icon="calendar" title="No open slots">Post a time and someone can book it.</EmptyNote>}
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="h-display text-xl">Feedback you got</h2>
          {fb.data?.received.length ? (
            <ul className="mt-3 space-y-3">{fb.data.received.map((f, i) => <li key={i} className="text-sm"><p className="text-xs text-muted">{new Date(f.at * 1000).toLocaleDateString()} · solving {f.solving}/4 · communication {f.talking}/4 · code {f.code}/4</p>{f.note && <p className="mt-0.5">{f.note}</p>}</li>)}</ul>
          ) : <p className="mt-2 text-sm text-muted">After a mock, your partner's notes show up here.</p>}
        </section>
      </div>
      <aside className="space-y-4">
        <section className="card space-y-3 p-4">
          <h2 className="h-display text-lg">Post a time</h2>
          <input type="datetime-local" className="input w-full" min={local(Date.now() + 11 * 60000)} max={local(Date.now() + 14 * 86400000)} value={start} onChange={(e) => setStart(e.target.value)} aria-label="Start time" />
          <div className="grid grid-cols-2 gap-2">
            <Select className="input" aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</Select>
            <Select className="input" aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)}>{LANGS.map((l) => <option key={l}>{l}</option>)}</Select>
          </div>
          <input className="input w-full" maxLength={120} placeholder="Note (optional), e.g. prepping for Amazon OA" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
          <button type="button" className="btn-primary w-full" disabled={!start || !data.me.verified} onClick={() => go(() => api('/rooms/slots', { method: 'POST', body: { start_at: Math.floor(new Date(start).getTime() / 1000), level, lang, note: note.trim() } }), 'Posted')}>Post slot</button>
          <p className="text-xs text-muted">About 80 minutes: you interview for 40, then swap. Each half: 5 min intro, 30 solving, 5 wrap-up.</p>
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="h-display text-lg">Standby</h2>
          <p className="text-sm text-muted">Free for a while? If someone's partner doesn't show, you can be pulled in.</p>
          {data.standby ? (
            <>
              <p className="text-sm">On standby until {new Date(data.standby.until * 1000).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}. Keep this page open.</p>
              <StandbyWatch />
              <button type="button" className="btn-ghost w-full" onClick={() => go(() => api('/rooms/standby', { method: 'PUT', body: { hours: 0 } }))}>Stop standby</button>
            </>
          ) : (
            <div className="flex gap-2">
              <Select className="input" aria-label="How long" value={sbHours} onChange={(e) => setSbHours(e.target.value)}>{[1, 2, 3, 4, 6].map((h) => <option key={h} value={h}>{h} hour{h > 1 ? 's' : ''}</option>)}</Select>
              <button type="button" className="btn-primary shrink-0" disabled={!data.me.verified} onClick={() => go(() => api('/rooms/standby', { method: 'PUT', body: { hours: +sbHours, level } }), 'You are on standby')}>Go on standby</button>
            </div>
          )}
        </section>
        <section className="card p-4">
          <h2 className="h-display text-lg">Your reliability</h2>
          <p className="h-display mt-1 text-4xl tabular-nums">{data.me.score}%</p>
          <p className="mt-1 text-sm text-muted">{data.me.shows} mocks attended, {data.me.missed} missed or cancelled late. Partners see this when booking.</p>
        </section>
      </aside>
    </div>
  );
}

function StandbyWatch() {
  const nav = useNavigate();
  useEffect(() => {
    const t = setInterval(() => api<{ room_id: number | null }>('/rooms/standby/check').then((r) => { if (r.room_id) nav(`/rooms/${r.room_id}`); }).catch(() => {}), 15000);
    return () => clearInterval(t);
  }, []);
  return null;
}
