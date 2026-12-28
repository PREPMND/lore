import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { Example, Topic, User } from '../types';
import { PixelIcon } from '../components/Icons';
import { Diff, ErrorBox, Loading, PageHead, EmptyNote } from '../components/ui';
import { Reading } from '../components/Reading';
import { CodeEditor } from '../components/CodeEditor';
import { Avatar } from '../themes/avatars';
import { AVATARS } from '../themes/avatarArt';
import { Select } from '../components/Select';

// ---------------------------------------------------------------- mock OA sets
interface MockSet { id: number; title: string; description: string; minutes: number; problems: number; last: { id: number; done: boolean } | null }
interface Problem { question_id: number; title: string; scenario: string; statement: string; io_desc?: string; examples: Example[]; constraints?: string; canonical?: { title: string; source: string; source_id?: string; difficulty: string } }
interface Attempt { id: number; set: { id: number; title: string; minutes: number }; ends_at: string; now: string; done: boolean; answers: Record<string, string>; review: Record<string, { approach: number; complexity: number; edge: number }>; problems: Problem[] }

export function MocksPage() {
  const nav = useNavigate(), { toast } = useSession();
  const { data, error, loading, reload } = useApi<{ premium: boolean; sets: MockSet[] }>('/mocks');
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const start = async (id: number) => { try { nav(`/mocks/a/${(await api<{ id: number }>(`/mocks/${id}/start`, { method: 'POST' })).id}`); } catch (e: any) { e.status === 402 ? nav('/premium') : toast(e.message, 'err'); } };
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Mock OAs" title="Timed online assessments" icon="hourglass" />
      <p className="-mt-3 max-w-2xl text-sm text-muted">Scenarios on a clock. Problems are revealed at the end.</p>
      {!data!.premium ? <p className="journal p-4 text-sm">Mock OAs are part of <Link to="/premium" className="text-accent">Premium</Link>.</p> : <CustomMock />}
      <div className="grid gap-4 sm:grid-cols-2">
        {data!.sets.map((s) => (
          <article key={s.id} className="guild-card">
            <h2 className="h-display text-xl">{s.title}</h2>
            <p className="mt-1 text-sm text-muted">{s.description}</p>
            <p className="mt-3 text-sm"><PixelIcon name="hourglass" size={12} className="mr-1" />{s.minutes} minutes · {s.problems} problem{s.problems === 1 ? '' : 's'}</p>
            <div className="mt-auto flex gap-2 pt-4">
              <button className="btn-primary" disabled={!data!.premium} onClick={() => start(s.id)}>{s.last && !s.last.done ? 'Resume' : s.last ? 'Take again' : 'Start'}</button>
              {s.last?.done && <Link to={`/mocks/a/${s.last.id}`} className="btn-ghost">Last result</Link>}
            </div>
          </article>
        ))}
        {!data!.sets.length && <EmptyNote className="journal p-5" icon="stopwatch" title="No mock OAs yet">The first timed set will appear here once it's published.</EmptyNote>}
      </div>
    </div>
  );
}

/** Build your own mock: a region or a random mix, how many problems, how long. */
function CustomMock() {
  const nav = useNavigate(), { toast } = useSession();
  const topics = useApi<{ topics: Topic[] }>('/topics').data?.topics || [];
  const [topic, setTopic] = useState(''), [count, setCount] = useState(2), [scen, setScen] = useState(2), [minutes, setMinutes] = useState(45), [busy, setBusy] = useState(false);
  useEffect(() => { if (scen > count) setScen(count); }, [count]);
  const go = async () => { setBusy(true); try { nav(`/mocks/a/${(await api<{ id: number }>('/mocks/custom', { body: { topic: topic || undefined, count, scenarios: scen, minutes } })).id}`); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); } };
  return (
    <section className="journal flex flex-wrap items-end gap-4 p-5">
      <div className="w-full"><p className="label">Build your own</p><p className="text-sm text-muted">Pick a region or let the archive surprise you.</p></div>
      <label className="min-w-[12rem] flex-1"><span className="label">Region</span>
        <Select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">Surprise me (random mix)</option>{topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</Select></label>
      <div><span className="label">Problems</span><div className="quest-tabs">{[1, 2, 3, 4].map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}</div></div>
      <div><span className="label">As scenarios</span><div className="quest-tabs">{Array.from({ length: count + 1 }, (_, n) => <button key={n} aria-pressed={scen === n} onClick={() => setScen(n)}>{n === 0 ? 'None' : n === count ? 'All' : n}</button>)}</div></div>
      <div><span className="label">Time</span><div className="quest-tabs">{[30, 45, 60, 90].map((m) => <button key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} min</button>)}</div></div>
      <button className="btn-primary" disabled={busy} onClick={go}>{busy ? 'Drawing problems…' : 'Start mock'}</button>
    </section>
  );
}

const RUBRIC = [['approach', 'Approach'], ['complexity', 'Complexity'], ['edge', 'Edge cases']] as const;

export function MockRunner() {
  const { aid } = useParams(), { toast } = useSession();
  const { data, error, reload } = useApi<Attempt>(`/mocks/attempt/${aid}`, [aid]);
  const [cur, setCur] = useState(0), [answers, setAnswers] = useState<Record<string, string>>({}), [left, setLeft] = useState(0);
  const [review, setReview] = useState<Attempt['review']>({}), [result, setResult] = useState<Attempt | null>(null);
  const [hideQ, setHideQ] = useState(false); // give the editor the whole width
  const skew = useRef(0);
  const a = result || data;
  useEffect(() => { if (data) { setAnswers(data.answers); setReview(data.review); skew.current = Date.parse(data.now.replace(' ', 'T') + 'Z') - Date.now(); } }, [data]);
  useEffect(() => {
    if (!a || a.done) return;
    const end = Date.parse(a.ends_at.replace(' ', 'T') + 'Z');
    const tick = () => { const ms = end - (Date.now() + skew.current); setLeft(Math.max(0, ms)); if (ms <= 0) submit(); };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [a?.ends_at, a?.done]);
  // autosave answers every few seconds while the clock runs
  useEffect(() => { if (!a || a.done) return; const t = setTimeout(() => api(`/mocks/attempt/${aid}/save`, { body: { answers } }).catch(() => {}), 1500); return () => clearTimeout(t); }, [answers]);
  if (error) return <ErrorBox msg={error} retry={reload} />;
  if (!a) return <Loading />;
  async function submit() { try { await api(`/mocks/attempt/${aid}/save`, { body: { answers } }).catch(() => {}); setResult(await api<Attempt>(`/mocks/attempt/${aid}/submit`, { method: 'POST' })); } catch (e: any) { toast(e.message, 'err'); } }
  const saveReview = async () => { try { const r = await api<{ revision: number }>(`/mocks/attempt/${aid}/review`, { body: { review } }); toast(r.revision ? `${r.revision} problem${r.revision === 1 ? '' : 's'} added to tomorrow's revision.` : 'Review saved. Nicely done!'); } catch (e: any) { toast(e.message, 'err'); } };
  const p = a.problems[cur];
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  const mm = String(Math.floor(left / 60000)).padStart(2, '0'), ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');

  return (
    <div className="fade-in space-y-3">
      <div className="workspace-bar flex flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/mocks" className="text-sm text-muted hover:text-text">← Mock OAs</Link>
        <h1 className="h-display flex-1 truncate text-xl">{a.set.title}</h1>
        {a.done ? <span className="chip border-gold/50 text-gold">Finished</span> : <span className={`font-mono text-lg ${left < 5 * 60e3 ? 'text-danger' : 'text-gold'}`} aria-live="polite">{mm}:{ss}</span>}
        <button className="btn-ghost !min-h-9 !py-1 text-sm max-lg:hidden" onClick={() => setHideQ(!hideQ)} aria-pressed={hideQ}>{hideQ ? 'Show question' : 'Hide question'}</button>
        <button className="btn-ghost !min-h-9 !py-1 text-sm" onClick={full} title="Full screen (Ctrl/⌘ + Shift + F, Esc to leave)"><PixelIcon name="lens" size={12} /> Full screen</button>
        {!a.done && <button className="btn-primary" onClick={() => confirm('Submit now? You can\'t change answers afterwards.') && submit()}>Submit</button>}
      </div>
      <div className="quest-tabs" role="tablist">{a.problems.map((x, i) => <button key={x.question_id} role="tab" aria-selected={cur === i} onClick={() => setCur(i)}>Problem {i + 1}</button>)}</div>
      {p && (
        <div className={`mock-split grid gap-4 ${hideQ ? '' : 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]'}`}>
          <div className={`mock-question paper p-6 text-ink ${hideQ ? 'lg:hidden' : ''}`}>
            {a.done && p.canonical && <p className="mb-3 text-sm"><b>Canonical problem:</b> {p.canonical.title} <Diff d={p.canonical.difficulty} /></p>}
            <h2 className="h-display mb-3 text-2xl">{p.title}</h2>
            <Reading doc={{ scenario: p.scenario, statement: p.statement, io_desc: p.io_desc, examples: p.examples || [], constraints: p.constraints, hints: [] }} />
          </div>
          <div className="mock-answer flex flex-col gap-4">
            <CodeEditor value={answers[p.question_id] || ''} lang="Python" onChange={(v) => !a.done && setAnswers({ ...answers, [p.question_id]: v })} placeholder="Write your solution or approach here. Nothing is run." className="workspace-pane relative h-[72vh] lg:h-auto lg:min-h-[320px] lg:flex-1" />
            {a.done && (
              <div className="journal space-y-3 p-4">
                <p className="label">Self-review</p>
                {RUBRIC.map(([k, l]) => (
                  <div key={k} className="flex items-center gap-3 text-sm"><span className="w-28">{l}</span>
                    {[1, 2, 3].map((n) => <button key={n} className={`result-btn ${review[p.question_id]?.[k] === n ? 'is-on' : ''}`} onClick={() => setReview({ ...review, [p.question_id]: { approach: 2, complexity: 2, edge: 2, ...review[p.question_id], [k]: n } })}>{['Missed', 'Partly', 'Nailed it'][n - 1]}</button>)}
                  </div>
                ))}
                {cur === a.problems.length - 1 && <button className="btn-primary" onClick={saveReview}>Save review</button>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- printable revision sheets
export function SheetsPage() {
  const nav = useNavigate();
  const topics = useApi<{ topics: Topic[] }>('/topics').data?.topics || [];
  const [picked, setPicked] = useState<string[]>([]);
  const { data, error, status } = useApi<any>(picked.length ? `/sheets?topics=${picked.join(',')}` : null, [picked.join(',')]);
  useEffect(() => { if (status === 402) nav('/premium'); }, [status]);
  const toggle = (s: string) => setPicked(picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s]);
  return (
    <div className="fade-in space-y-6">
      <div className="no-print space-y-4">
        <PageHead eyebrow="Revision sheets" title="Your notes, ready to print" icon="ledger"><button className="btn-primary" disabled={!data?.topics?.length} onClick={() => window.print()}>Print or save as PDF</button></PageHead>
        <p className="-mt-3 max-w-2xl text-sm text-muted">Choose regions: each sheet lists the problems you've worked on with your journal notes, tags and recent revision results. Use your browser's "Save as PDF" when printing.</p>
        <div className="flex flex-wrap gap-2">{topics.map((t) => <button key={t.slug} className={`chip ${picked.includes(t.slug) ? '!border-gold !text-gold' : ''}`} onClick={() => toggle(t.slug)}>{t.name}</button>)}</div>
        {error && <ErrorBox msg={String(error)} />}
      </div>
      {data?.topics?.map((t: any) => (
        <section key={t.slug} className="sheet paper p-6 text-ink">
          <h2 className="h-display text-2xl">{t.name}</h2>
          <p className="text-xs text-ink-muted">Revision sheet · {data.name} · {new Date().toLocaleDateString()}</p>
          {t.questions.length ? t.questions.map((q: any) => (
            <div key={q.id} className="mt-4 border-t border-ink/15 pt-3">
              <p className="font-semibold">{q.title} <span className="text-xs font-normal text-ink-muted">· {q.difficulty}{q.tags.length ? ` · ${q.tags.join(', ')}` : ''}</span></p>
              {q.recent.length > 0 && <p className="text-xs text-ink-muted">Recent reviews: {q.recent.join(', ')}</p>}
              {q.notes && Object.entries(q.notes).filter(([, v]) => v).map(([k, v]) => <p key={k} className="mt-1 whitespace-pre-line text-sm"><b className="capitalize">{k}:</b> {String(v)}</p>)}
            </div>
          )) : <p className="mt-3 text-sm text-ink-muted">No problems worked on in this region yet.</p>}
        </section>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- avatar picker (Settings)
export function AvatarPicker() {
  const { user, setUser, toast } = useSession();
  const nav = useNavigate();
  const file = useRef<HTMLInputElement>(null);
  const premium = user?.plan === 'premium';
  // premium cosmetics are unlocked by Premium or by buying them (alone or in a bundle), for life
  const has = (item: string) => !!user?.unlocked?.some((x) => x === '*' || x === item);
  const save = async (body: { avatar?: string | null; deco?: string | null }, item?: string) => {
    if (item && !has(item)) return nav('/premium#store');
    try { const r = await api<{ avatar?: string | null; avatar_deco?: string | null }>('/avatar', { method: 'PUT', body }); setUser({ ...(user as User), ...r }); } catch (e: any) { toast(e.message, 'err'); }
  };
  const upload = (f?: File) => {
    if (!f) return;
    if (f.size > 1024 * 1024) return toast('Pictures must be under 1 MB.', 'err');
    const rd = new FileReader();
    rd.onload = async () => { try { const r = await api<{ avatar: string }>('/avatar/upload', { body: { dataUrl: rd.result } }); setUser({ ...(user as User), avatar: r.avatar }); toast('Picture updated.'); } catch (e: any) { toast(e.message, 'err'); } };
    rd.readAsDataURL(f);
  };
  const own = user?.avatar?.startsWith('img:');
  const ring = (on: boolean) => (on ? 'ring-2 ring-gold' : '');
  return (
    <section className="space-y-6">
      <div>
        <h2 className="h-display mb-1 text-xl">Avatar</h2>
        <p className="mb-4 text-sm text-muted">Pick a member of the expedition crew or upload your own picture. The gold-framed crew come with Premium or can be bought once in the <Link to="/premium#store" className="text-accent">store</Link>.</p>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => save({ avatar: null })} aria-pressed={!user?.avatar} className={`grid h-16 w-16 place-items-center rounded-full border border-line text-xl font-bold ${ring(!user?.avatar)}`}>{user?.name?.[0]?.toUpperCase()}</button>
          <button onClick={() => file.current?.click()} aria-pressed={!!own} title="Upload a picture (PNG, JPEG or WebP, under 1 MB)" className={`relative grid h-16 w-16 place-items-center rounded-full border border-dashed border-line text-xs text-muted hover:text-text ${ring(!!own)}`}>
            {own ? <Avatar id={user?.avatar} size={64} /> : <span><PixelIcon name="satchel" size={16} className="mx-auto mb-0.5" />Upload</span>}
          </button>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </div>
        {([['The crew', AVATARS.filter((a) => a.crew && !a.premium)], ['Premium crew', AVATARS.filter((a) => a.crew && a.premium)], ['Community', AVATARS.filter((a) => !a.crew)]] as const).filter(([, list]) => list.length).map(([label, list]) => (
          <div key={label} className="mt-5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{label}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2">
              {list.map((a) => {
                const locked = a.premium && !has(`avatar:${a.id}`), on = user?.avatar === a.id;
                return (
                  <button key={a.id} onClick={() => save({ avatar: a.id }, a.premium ? `avatar:${a.id}` : undefined)} aria-pressed={on} title={`${a.name}${a.role ? `: ${a.role}` : ''}${locked ? ' · in the store' : ''}`}
                    className={`crew-pick ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`}>
                    <span className="relative"><Avatar id={a.id} size={64} />{locked && <PixelIcon name="gem" size={12} className="absolute -right-1 -top-1 text-gold" />}</span>
                    <span className="block w-full text-xs font-semibold leading-tight">{a.name.replace(/^The /, '')}</span>
                    {a.tie && <span className="block w-full truncate text-[11px] font-medium text-muted">{a.tie}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <Link to="/cosmetics" className="card flex items-center gap-4 p-4 hover:border-accent">
        <Avatar id={user?.avatar || 'fox'} deco={user?.avatar_deco} name={user?.name} size={56} crest={user?.crest} />
        <span className="min-w-0 flex-1"><span className="block font-semibold">Decorations and titles</span><span className="text-sm text-muted">Browse every collection and try them on.</span></span>
        <PixelIcon name="chevronR" size={14} />
      </Link>
    </section>
  );
}

// ---------------------------------------------------------------- Studio: compose mock sets
export function StudioMocksManager() {
  const { toast } = useSession();
  const { data, reload } = useApi<{ sets: any[]; questions: { id: number; title: string; difficulty: string; variants: number }[] }>('/admin/mocks');
  const blank = { id: 0, title: '', description: '', minutes: 60, question_ids: [] as number[], status: 'draft' };
  const [d, setD] = useState(blank), [q, setQ] = useState('');
  if (!data) return <Loading />;
  const save = async () => { try { await api(d.id ? `/admin/mocks/${d.id}` : '/admin/mocks', { method: d.id ? 'PUT' : 'POST', body: d }); toast('Saved'); setD(blank); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const toggle = (id: number) => setD({ ...d, question_ids: d.question_ids.includes(id) ? d.question_ids.filter((x) => x !== id) : [...d.question_ids, id].slice(0, 6) });
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="space-y-3">
        {data.sets.map((s) => (
          <button key={s.id} onClick={() => setD({ id: s.id, title: s.title, description: s.description, minutes: s.minutes, question_ids: s.question_ids, status: s.status })} className="journal block w-full p-4 text-left hover:border-accent">
            <p className="font-medium">{s.title} <span className="text-xs text-muted">· {s.minutes} min · {s.question_ids.length} problems · {s.status}</span></p>
            <p className="text-xs text-muted">{s.description}</p>
          </button>
        ))}
        {!data.sets.length && <p className="text-sm text-muted">No mock sets yet. Compose one on the right.</p>}
      </section>
      <aside className="journal h-fit space-y-3 p-5">
        <p className="label">{d.id ? 'Edit mock' : 'New mock'}</p>
        <input className="input" placeholder="Title, e.g. Product company OA · Graphs" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
        <textarea className="input min-h-16" placeholder="One or two lines for learners" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} />
        <label className="flex items-center gap-2 text-sm">Minutes <input className="input !w-24" type="number" min={10} max={240} value={d.minutes} onChange={(e) => setD({ ...d, minutes: +e.target.value })} /></label>
        <input className="input" placeholder="Filter questions…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="max-h-56 space-y-1 overflow-y-auto text-sm">{data.questions.filter((x) => x.title.toLowerCase().includes(q.toLowerCase())).map((x) => (
          <label key={x.id} className="flex items-center gap-2"><input type="checkbox" checked={d.question_ids.includes(x.id)} onChange={() => toggle(x.id)} /><span className="flex-1 truncate">{x.title}</span><span className="text-xs text-muted">{x.variants ? `${x.variants} scen.` : 'no scenario'}</span></label>
        ))}</div>
        <p className="text-xs text-muted">{d.question_ids.length}/6 picked. Questions with scenarios work best: learners see the scenario, not the title.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.status === 'published'} onChange={(e) => setD({ ...d, status: e.target.checked ? 'published' : 'draft' })} />Published</label>
        <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Save</button>{d.id ? <button className="btn-ghost" onClick={() => setD(blank)}>New</button> : null}</div>
      </aside>
    </div>
  );
}
