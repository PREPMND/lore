import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { User } from '../types';
import { PixelIcon } from '../components/Icons';
import { Empty, ErrorBox, Field, Loading } from '../components/ui';
import { ArenaHead, ArenaNav, Avatar, Crest, STATES, fmtRange, ordinal } from './common';
import { ProjectCard, type Project } from './Exhibition';
import { Select } from '../components/Select';

interface College { id: number; name: string; short?: string; state: string; city?: string; members: number; projects: number }

function RequestForm({ onDone }: { onDone: () => void }) {
  const { toast } = useSession();
  const [v, setV] = useState({ name: '', short: '', state: '', city: '', note: '' });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: any) => setV({ ...v, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try { await api('/arena/colleges/request', { body: v }); toast('Request sent. An admin will review it, and you join automatically once it is approved.'); setV({ name: '', short: '', state: '', city: '', note: '' }); onDone(); }
    catch (x: any) { setErr(x.message); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Full college name"><input className="input" required minLength={4} value={v.name} onChange={set('name')} placeholder="e.g. National Institute of Technology Karnataka" /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Short name"><input className="input" value={v.short} onChange={set('short')} placeholder="NITK" /></Field>
        <Field label="City"><input className="input" value={v.city} onChange={set('city')} placeholder="Surathkal" /></Field>
      </div>
      <Field label="State / UT"><Select className="input" required value={v.state} onChange={set('state')}><option value="">Choose…</option>{STATES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
      <Field label="Note for the admin (optional)"><input className="input" value={v.note} onChange={set('note')} placeholder="Official website, or anything that helps verify it" /></Field>
      {err && <p className="text-sm text-danger" role="alert">{err}</p>}
      <button className="btn-primary w-full">Request this college</button>
    </form>
  );
}

export function Guilds() {
  const { user, setUser, toast } = useSession();
  const [q, setQ] = useState(''), [state, setState] = useState('');
  const qs = `q=${encodeURIComponent(q)}&state=${encodeURIComponent(state)}`;
  const list = useApi<College[]>(`/arena/colleges?${qs}`, [qs]);
  const mine = useApi<{ college: College | null; requests: any[] }>('/arena/colleges/mine');
  const join = async (c: College) => {
    try { await api(`/arena/colleges/${c.id}/join`, { method: 'POST' }); setUser({ ...(user as User), college_id: c.id } as any); toast(`Welcome to ${c.short || c.name}!`); mine.reload(); list.reload(); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  const leave = async () => { await api('/arena/colleges/leave', { method: 'POST' }); toast('You left your guild.'); mine.reload(); list.reload(); };
  const my = mine.data?.college;

  return (
    <div className="arena fade-in">
      <ArenaNav active="guilds" />
      <ArenaHead icon="crest" eyebrow="The Arena · Guilds" title="Climb with your college" sub="Every college is a guild. Join yours to appear on its board, show its projects, and push it up the guild-vs-guild summit. Don't see it? Request it and an admin will approve it." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className="quest-search flex items-center gap-3 px-4">
            <PixelIcon name="lens" size={18} className="text-gold" />
            <input className="h-12 flex-1 bg-transparent outline-none placeholder:text-muted/70" placeholder="Search colleges or cities…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search colleges" />
            <Select className="input !w-auto !py-1.5 text-xs" value={state} onChange={(e) => setState(e.target.value)} aria-label="State"><option value="">All states</option>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
          </div>
          {list.error ? <ErrorBox msg={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !list.data.length ? (
            <Empty title="No guild found">Try another spelling, or request your college on the right.</Empty>
          ) : (
            <div className="grid auto-rows-fr gap-4 sm:grid-cols-2">
              {list.data.map((c) => (
                <div key={c.id} className="guild-card">
                  <Link to={`/guilds/${c.id}`} className="flex items-center gap-4"><Crest name={c.name} short={c.short} size={58} />
                    <span className="min-w-0"><span className="h-display block truncate text-lg leading-tight">{c.short || c.name}</span><span className="block truncate text-xs text-muted">{c.short ? c.name : ''}</span><span className="block text-xs text-muted">{[c.city, c.state].filter(Boolean).join(', ')}</span></span>
                  </Link>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted">
                    <span>{c.members} member{c.members === 1 ? '' : 's'} · {c.projects} exhibit{c.projects === 1 ? '' : 's'}</span>
                    {my?.id === c.id ? <span className="chip !border-gold/60 !text-gold">Your guild</span> : <button className="btn-ghost !min-h-8 !text-xs" onClick={() => join(c)}>{my ? 'Switch here' : 'Join'}</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <aside className="space-y-5">
          <section className="journal p-5">
            <h2 className="banner"><PixelIcon name="crest" size={13} className="mr-2 inline -mt-0.5" />Your guild</h2>
            {my ? (
              <div className="mt-2"><Link to={`/guilds/${my.id}`} className="flex items-center gap-3"><Crest name={my.name} short={my.short} size={52} /><span><span className="h-display block text-lg">{my.short || my.name}</span><span className="text-xs text-muted">{my.state}</span></span></Link>
                <button className="mt-4 text-xs text-muted hover:text-danger" onClick={leave}>Leave guild</button></div>
            ) : <p className="mt-2 text-sm text-muted">You're climbing solo. Join your college from the list.</p>}
          </section>
          <section className="journal p-5">
            <h2 className="banner"><PixelIcon name="quill" size={13} className="mr-2 inline -mt-0.5" />Request a college</h2>
            <div className="mt-3"><RequestForm onDone={mine.reload} /></div>
            {!!mine.data?.requests.length && (
              <ul className="mt-5 space-y-2 border-t border-line/50 pt-4 text-sm">
                {mine.data.requests.map((r) => <li key={r.id} className="flex items-center justify-between gap-2"><span className="truncate">{r.short || r.name}</span><span className={`stamp ${r.status === 'approved' ? 'stamp-solved_independent' : r.status === 'rejected' ? '' : 'stamp-solved_hints'}`}>{r.status}</span></li>)}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function GuildPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<{ college: College & { created_at: string }; members: number; standings: any[]; projects: Project[]; awards: any[] }>(`/arena/colleges/${id}`, [id]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { college: c, members, standings, projects, awards } = data!;
  return (
    <div className="arena fade-in">
      <ArenaNav active="guilds" />
      <section className="guild-hero">
        <Crest name={c.name} short={c.short} size={120} />
        <div><p className="eyebrow">Guild · {[c.city, c.state].filter(Boolean).join(', ')}</p><h1 className="h-display mt-1 text-4xl md:text-5xl">{c.short || c.name}</h1>{c.short && <p className="mt-1 text-muted">{c.name}</p>}
          <div className="mt-4 flex flex-wrap gap-3"><span className="plaque !min-w-0"><span className="plaque-glyph"><PixelIcon name="crest" size={16} /></span><span><span className="h-display text-xl">{members}</span><span className="block text-[11px] uppercase tracking-[0.14em] text-muted">members</span></span></span>
            <span className="plaque !min-w-0"><span className="plaque-glyph"><PixelIcon name="spark" size={16} /></span><span><span className="h-display text-xl">{projects.length}</span><span className="block text-[11px] uppercase tracking-[0.14em] text-muted">exhibits</span></span></span>
            <span className="plaque !min-w-0"><span className="plaque-glyph"><PixelIcon name="trophy" size={16} /></span><span><span className="h-display text-xl">{awards.length}</span><span className="block text-[11px] uppercase tracking-[0.14em] text-muted">laurels</span></span></span></div>
        </div>
      </section>
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          <h2 className="banner !text-lg"><PixelIcon name="spark" size={15} className="mr-2 inline -mt-1" />Exhibits</h2>
          {projects.length ? <div className="mt-3 grid auto-rows-fr gap-4 sm:grid-cols-2">{projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
            : <Empty title="No exhibits yet" action={<Link to="/exhibition/new" className="btn-primary">Exhibit a project</Link>}>Members can showcase their projects for every guild to see.</Empty>}
        </section>
        <aside className="space-y-5">
          <section className="journal p-5">
            <h2 className="banner"><PixelIcon name="crown" size={13} className="mr-2 inline -mt-0.5" />This month's climbers</h2>
            {standings.length ? <ol className="mt-1 divide-y divide-line/40">{standings.map((u, i) => (
              <li key={u.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="w-6 text-right font-semibold text-muted">{i + 1}</span><Avatar name={u.name} size={30} crowned={u.awards > 0} /><span className="min-w-0 flex-1 truncate">{u.name}</span><span className="font-semibold">{u.points}</span></li>
            ))}</ol> : <p className="mt-2 text-sm text-muted">No one has climbed this month yet.</p>}
          </section>
          {awards.length > 0 && <section className="journal p-5">
            <h2 className="banner"><PixelIcon name="trophy" size={13} className="mr-2 inline -mt-0.5" />Laurels</h2>
            <ul className="mt-1 divide-y divide-line/40 text-sm">{awards.map((a) => <li key={a.id} className="py-2"><span className="font-medium">{a.name}</span> <span className="text-muted">· {a.scope === 'guild' ? 'best in guild' : `${ordinal(a.rank)} overall`} · {fmtRange({ start: a.period_start, end: a.period_end })}</span></li>)}</ul>
          </section>}
        </aside>
      </div>
    </div>
  );
}
