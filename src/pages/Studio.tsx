import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { studioOf } from '../studios';
import { api, useApi, useSession, fmtDate, ApiError } from '../lib';
import type { Example, Pub, Question, QuestionRow, Topic, TopicLink, Variant } from '../types';
import { Reading } from '../components/Reading';
import { JourneyMap } from '../components/JourneyMap';
import { Confirm, Diff, Empty, ErrorBox, Field, Loading, PageHead } from '../components/ui';
import { Select } from '../components/Select';
import { StudioStoreManager } from './Store';
import { CouponManager, type Coupon } from './StudioCoupons';
import { StudioMocksManager } from './Practice';
import { LoreSettings } from '../components/LoreIntro';
import { StudioChallengesManager, StudioEventsManager } from './StudioChallenges';
import { StudioCosmeticsManager } from './Cosmetics';

/** Tabs of the current studio only (Question, Store, Arena or Experience Studio). */
export function StudioTabs() {
  const loc = useLocation();
  const studio = studioOf(loc.pathname.startsWith('/studio/q/') ? '/studio/new' : loc.pathname);
  return (
    <nav className="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b border-line/60 text-sm" aria-label={studio.name}>
      {studio.tabs.map(([to, l]) =>
        <NavLink key={to} to={to} end className={({ isActive }) => `-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 ${isActive ? 'border-gold text-text' : 'border-transparent text-muted hover:text-text'}`}>{l}</NavLink>)}
    </nav>
  );
}
export const PubBadge = ({ s }: { s: Pub }) => <span className={`chip ${s === 'published' ? 'border-accent/50 text-accent' : s === 'archived' ? 'opacity-60' : 'border-gold/50 text-gold'}`}>{s}</span>;

// ---------------- question list ----------------
export function StudioList() {
  const [params, setParams] = useSearchParams();
  const qs = params.toString();
  const { data, error, loading, reload } = useApi<{ items: QuestionRow[]; total: number; page: number; pages: number }>(`/admin/questions?${qs}`, [qs]);
  const topics = useApi<{ topics: Topic[] }>('/topics').data?.topics || [];
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); p.delete('page'); setParams(p, { replace: true }); };
  return (
    <div className="fade-in">
      <PageHead eyebrow="Question Studio" title="Content workshop" icon="quill"><a href="/api/admin/content/snapshot?public=1" download="snapshot.json" className="btn-ghost" title="The question bank as content/snapshot.json, to commit to git. No user data, no Premium questions.">Download snapshot</a><Link to="/studio/new" className="btn-primary">New question</Link></PageHead>
      <StudioTabs />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Search…" defaultValue={params.get('q') || ''} onChange={(e) => set('q', e.target.value)} aria-label="Search" />
        <Select className="input !w-auto" value={params.get('pub') || ''} onChange={(e) => set('pub', e.target.value)} aria-label="Publication status"><option value="">All statuses</option><option value="draft">Drafts</option><option value="published">Published</option><option value="archived">Archived</option></Select>
        <Select className="input !w-auto" value={params.get('topic') || ''} onChange={(e) => set('topic', e.target.value)} aria-label="Topic"><option value="">All topics</option>{topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</Select>
        <Select className="input !w-auto" value={params.get('sort') || ''} onChange={(e) => set('sort', e.target.value)} aria-label="Sort"><option value="">Map order</option><option value="recent">Last updated</option><option value="title">Title</option></Select>
      </div>
      {error ? <ErrorBox msg={error} retry={reload} /> : !data ? <Loading /> : !data.items.length ? (
        <Empty title="No questions here" action={<Link to="/studio/new" className="btn-primary">Create a question</Link>}>Create one by hand or bring in a batch with Bulk import.</Empty>
      ) : (
        <div className={`card overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr className="border-b border-line/60">{['Title', 'Topic', 'Difficulty', 'Source', 'Status', 'Variants', 'Updated'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line/40">
              {data.items.map((q) => (
                <tr key={q.id} className="hover:bg-surface-2">
                  <td className="px-4 py-3"><Link to={`/studio/q/${q.id}`} className="font-medium hover:text-accent">{q.title}</Link></td>
                  <td className="px-4 py-3 text-muted">{q.topic || '—'}</td>
                  <td className="px-4 py-3"><Diff d={q.difficulty} /></td>
                  <td className="px-4 py-3 text-muted">{q.source}{q.source_id && <span className="text-xs"> · {q.source_id}</span>}</td>
                  <td className="px-4 py-3"><PubBadge s={q.pub} /></td>
                  <td className="px-4 py-3 text-muted">{q.variant_count}</td>
                  <td className="px-4 py-3 text-muted">{fmtDate(q.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.pages > 1 && <div className="flex justify-end gap-2 p-3"><button className="btn-ghost" disabled={data.page <= 1} onClick={() => { const p = new URLSearchParams(params); p.set('page', String(data.page - 1)); setParams(p); }}>Previous</button><button className="btn-ghost" disabled={data.page >= data.pages} onClick={() => { const p = new URLSearchParams(params); p.set('page', String(data.page + 1)); setParams(p); }}>Next</button></div>}
        </div>
      )}
    </div>
  );
}

// ---------------- topics & map ----------------
export function StudioTopics() {
  const { toast } = useSession();
  const { data, error, loading, reload } = useApi<{ topics: (Topic & { n: number })[]; links: TopicLink[] }>('/admin/topics');
  const [sel, setSel] = useState<number | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const [newName, setNewName] = useState('');
  useEffect(() => {
    const t = data?.topics.find((x) => x.id === sel);
    if (t) setEdit({ ...t, prereqs: data!.links.filter((l) => l.to_id === t.id).map((l) => l.from_id) });
  }, [sel, data]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const live = data!.topics.map((t) => (edit && t.id === edit.id ? { ...t, ...edit } : t)).map((t) => ({ ...t, state: 'progress', total: t.n, solved: 0, due: 0 }) as Topic).filter((t) => !t.archived);
  const links = edit ? [...data!.links.filter((l) => l.to_id !== edit.id), ...edit.prereqs.map((p: number) => ({ from_id: p, to_id: edit.id, kind: 'prereq' }))] : data!.links;
  const saveT = async () => {
    try { await api(`/admin/topics/${edit.id}`, { method: 'PUT', body: edit }); toast('Topic saved'); }
    catch (e: any) { toast(e.message, 'err'); }
    reload();
  };
  const create = async () => { try { const r = await api('/admin/topics', { body: { name: newName } }); setNewName(''); toast('Topic created — position it on the map'); await reload(); setSel(r.id); } catch (e: any) { toast(e.message, 'err'); } };
  const f = (k: string, num = false) => (e: any) => setEdit({ ...edit, [k]: num ? +e.target.value : e.target.value });

  return (
    <div className="fade-in">
      <PageHead eyebrow="Question Studio" title="Topics & map" />
      <StudioTabs />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className="card aspect-[5/3] overflow-hidden"><JourneyMap topics={live} links={links} selected={live.find((t) => t.id === sel)?.slug} onSelect={(s) => setSel(live.find((t) => t.slug === s)!.id)} compact /></div>
          <div className="card divide-y divide-line/40">
            {data!.topics.map((t) => (
              <button key={t.id} onClick={() => setSel(t.id)} className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-surface-2 ${sel === t.id ? 'bg-surface-2' : ''} ${t.archived ? 'opacity-50' : ''}`}>
                <span>{t.ord}. {t.name}{t.archived ? ' (archived)' : ''}{!t.on_map ? ' · hidden from map' : ''}</span><span className="text-xs text-muted">{t.n} questions</span>
              </button>
            ))}
          </div>
          <div className="flex gap-2"><input className="input" placeholder="New topic name" value={newName} onChange={(e) => setNewName(e.target.value)} /><button className="btn-primary shrink-0" disabled={!newName.trim()} onClick={create}>Add topic</button></div>
        </div>
        <aside className="card self-start p-5">
          {!edit ? <p className="text-sm text-muted">Select a topic on the map or in the list to edit it. Drag-free positioning: adjust X/Y and watch the map update live.</p> : (
            <div className="space-y-3" key={edit.id}>
              <Field label="Name"><input className="input" value={edit.name} onChange={f('name')} /></Field>
              <Field label="Description"><textarea className="input" rows={3} value={edit.description} onChange={f('description')} /></Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Order"><input type="number" className="input" value={edit.ord} onChange={f('ord', true)} /></Field>
                <Field label="Map X %"><input type="number" min={2} max={98} className="input" value={edit.map_x} onChange={f('map_x', true)} /></Field>
                <Field label="Map Y %"><input type="number" min={4} max={96} className="input" value={edit.map_y} onChange={f('map_y', true)} /></Field>
              </div>
              <Field label="Illustration URL" hint="Optional; overrides theme scenery on the topic page."><input className="input" value={edit.image_url || ''} onChange={f('image_url')} /></Field>
              <div>
                <span className="label">Prerequisites</span>
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-auto">{data!.topics.filter((t) => t.id !== edit.id && !t.archived).map((t) => (
                  <button key={t.id} type="button" aria-pressed={edit.prereqs.includes(t.id)} className={`chip ${edit.prereqs.includes(t.id) ? 'border-accent text-accent' : 'hover:text-text'}`}
                    onClick={() => setEdit({ ...edit, prereqs: edit.prereqs.includes(t.id) ? edit.prereqs.filter((x: number) => x !== t.id) : [...edit.prereqs, t.id] })}>{t.name}</button>
                ))}</div>
                <p className="mt-1 text-xs text-muted">Cycles are rejected by the server.</p>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!edit.on_map} onChange={(e) => setEdit({ ...edit, on_map: e.target.checked ? 1 : 0 })} /> Show on journey map</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!edit.archived} onChange={(e) => setEdit({ ...edit, archived: e.target.checked ? 1 : 0 })} /> Archived (hidden everywhere; questions keep their data)</label>
              <button className="btn-primary w-full" onClick={saveT}>Save topic</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// ---------------- bulk import ----------------
const SAMPLE = `[
  {
    "title": "Contains Duplicate",
    "source": "leetcode",
    "source_id": "contains-duplicate",
    "source_url": "https://leetcode.com/problems/contains-duplicate/",
    "difficulty": "Easy",
    "topic": "arrays-hashing",
    "tags": ["hash set"],
    "statement": "Decide whether any value appears at least twice in the list.",
    "examples": [{ "input": "[3, 1, 3]", "output": "true" }],
    "hints": ["What have you already seen?"],
    "status": "draft",
    "variants": [{ "title": "Double-Booked Badges", "scenario": "...", "statement": "...", "io_desc": "...", "examples": [] }]
  }
]`;

export function StudioBulk() {
  const { toast } = useSession();
  const [raw, setRaw] = useState('');
  const [parseErr, setParseErr] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  const [checked, setChecked] = useState<any[] | null>(null);
  const preview = async () => {
    setParseErr(''); setChecked(null);
    let parsed: any;
    try { parsed = JSON.parse(raw); } catch (e: any) { return setParseErr(`Invalid JSON: ${e.message}`); }
    if (!Array.isArray(parsed)) return setParseErr('Expected a JSON array of question objects.');
    setRows(parsed);
    try { setChecked(await api('/admin/bulk/preview', { body: { rows: parsed } })); } catch (e: any) { setParseErr(e.message); }
  };
  const apply = async () => {
    try { const r = await api('/admin/bulk/apply', { body: { rows } }); toast(`Created ${r.created} question${r.created === 1 ? '' : 's'}; skipped ${r.skipped}.`); setChecked(null); setRaw(''); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  const ok = checked?.filter((c) => !Object.keys(c.errors).length && !c.duplicate).length || 0;
  return (
    <div className="fade-in">
      <PageHead eyebrow="Question Studio" title="Bulk import" />
      <StudioTabs />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3 p-5">
          <p className="text-sm text-muted">Paste a JSON array or load a <code>.json</code> file. Use topic slugs in <code>topic</code>. Variants import as drafts. Existing questions (same source and identifier) are never overwritten.</p>
          <label className="btn-ghost cursor-pointer">Load file<input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => e.target.files?.[0]?.text().then(setRaw)} /></label>
          <textarea className="input min-h-80 font-mono text-xs" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={SAMPLE} aria-label="Questions JSON" />
          {parseErr && <p className="text-sm text-danger" role="alert">{parseErr}</p>}
          <div className="flex gap-2"><button className="btn-primary" disabled={!raw.trim()} onClick={preview}>Validate & preview</button><button className="btn-ghost" onClick={() => setRaw(SAMPLE)}>Insert example</button></div>
        </section>
        <section className="space-y-3">
          {!checked ? <Empty title="Nothing to review yet">Validation results appear here: new, duplicate and invalid rows, each listed separately.</Empty> : (
            <>
              <div className="card p-4 text-sm"><span className="text-accent">{ok} new</span> · <span className="text-gold">{checked.filter((c) => c.duplicate).length} duplicate</span> · <span className="text-danger">{checked.filter((c) => Object.keys(c.errors).length).length} invalid</span></div>
              <ul className="card max-h-[28rem] divide-y divide-line/40 overflow-auto">
                {checked.map((c) => (
                  <li key={c.index} className="px-4 py-2.5 text-sm">
                    <div className="flex justify-between gap-2"><span>#{c.index + 1} {c.title}</span>
                      <span className={Object.keys(c.errors).length ? 'text-danger' : c.duplicate ? 'text-gold' : 'text-accent'}>{Object.keys(c.errors).length ? 'invalid' : c.duplicate ? 'duplicate — skipped' : 'new'}</span></div>
                    {Object.values(c.errors).map((e: any) => <p key={e} className="text-xs text-danger">{e}</p>)}
                    {c.duplicate && <p className="text-xs text-muted">Matches existing “{c.duplicate.title}”.</p>}
                  </li>
                ))}
              </ul>
              <button className="btn-primary" disabled={!ok} onClick={apply}>Import {ok} question{ok === 1 ? '' : 's'}</button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------- requested by learners ----------------
/** Problems learners solved on LeetCode/Codeforces that the bank doesn't cover yet, most-solved first. */
export function StudioRequested() {
  const { data, error, loading, reload } = useApi<{ source: string; slug: string; title: string; learners: number; last_solved: number }[]>('/admin/requested');
  const url = (r: { source: string; slug: string }) => r.source === 'leetcode' ? `https://leetcode.com/problems/${r.slug}/` : `https://codeforces.com/problemset/problem/${r.slug.replace(/[A-Z]d?$/, '')}/${r.slug.match(/[A-Z]d?$/)?.[0]}`;
  return (
    <div className="fade-in">
      <PageHead eyebrow="Question Studio" title="Requested by learners" />
      <StudioTabs />
      <p className="mb-5 max-w-3xl text-sm text-muted">Problems your learners have solved that aren't in the bank yet. Adding one (with 2–3 scenarios) gives everyone who solved it a scenario to practise. The most-solved are at the top.</p>
      {error ? <ErrorBox msg={error} retry={reload} /> : loading && !data ? <Loading /> : !data?.length ? (
        <Empty title="Nothing requested">Once learners sync their accounts, problems outside the bank show up here.</Empty>
      ) : (
        <ul className="journal divide-y divide-line/40">
          {data.map((r) => (
            <li key={r.source + r.slug} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <a href={url(r)} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium hover:text-accent">{r.title} ↗</a>
              <span className="text-xs text-muted">{r.source === 'leetcode' ? 'LeetCode' : 'Codeforces'} · {r.learners} learner{r.learners === 1 ? '' : 's'}</span>
              <Link className="btn-primary !min-h-8 !text-xs" to={`/studio/new?${new URLSearchParams({ source: r.source, source_id: r.slug, title: r.title, url: url(r) })}`}>Compose</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------- colleges (guild requests) ----------------
/** Review college requests from learners; approved colleges become guilds and the requester joins automatically. */
export function StudioColleges() {
  const { toast } = useSession();
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const { data, error, loading, reload } = useApi<any[]>(`/arena/admin/colleges?status=${status}`, [status]);
  const [edit, setEdit] = useState<any>(null);
  const act = async (c: any, body: any, msg: string) => { try { await api(`/arena/admin/colleges/${c.id}`, { method: 'PATCH', body }); toast(msg); setEdit(null); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="fade-in">
      <PageHead eyebrow="Arena Studio" title="College requests" icon="crest" />
      <StudioTabs />
      <div className="mb-4 flex gap-2">{(['pending', 'approved', 'rejected'] as const).map((s) => <button key={s} className={status === s ? 'btn-primary' : 'btn-ghost'} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
      {error ? <ErrorBox msg={error} retry={reload} /> : loading && !data ? <Loading /> : !data?.length ? <Empty title={`No ${status} colleges`}>{status === 'pending' ? 'New requests from learners appear here.' : 'Nothing here yet.'}</Empty> : (
        <ul className="journal divide-y divide-line/40">
          {data.map((c) => (
            <li key={c.id} className="px-5 py-4">
              {edit?.id === c.id ? (
                <div className="grid gap-2 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                  <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-label="Name" />
                  <input className="input" value={edit.short || ''} onChange={(e) => setEdit({ ...edit, short: e.target.value })} placeholder="Short" aria-label="Short name" />
                  <input className="input" value={edit.city || ''} onChange={(e) => setEdit({ ...edit, city: e.target.value })} placeholder="City" aria-label="City" />
                  <input className="input" value={edit.state} onChange={(e) => setEdit({ ...edit, state: e.target.value })} aria-label="State" />
                  <span className="flex gap-2"><button className="btn-primary" onClick={() => act(c, edit, 'Saved')}>Save</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button></span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1"><span className="block font-medium">{c.name}{c.short ? ` (${c.short})` : ''}</span>
                    <span className="block text-xs text-muted">{[c.city, c.state].filter(Boolean).join(', ')} · {c.requester ? `requested by ${c.requester} (${c.requester_email})` : 'seeded'} · {c.members} members{c.note ? ` · “${c.note}”` : ''}</span></span>
                  <button className="btn-ghost !min-h-8 !text-xs" onClick={() => setEdit(c)}>Edit</button>
                  {c.status !== 'approved' && <button className="btn-primary !min-h-8 !text-xs" onClick={() => act(c, { status: 'approved' }, `${c.short || c.name} approved`)}>Approve</button>}
                  {c.status !== 'rejected' && <button className="btn-danger !min-h-8 !text-xs" onClick={() => act(c, { status: 'rejected' }, 'Rejected')}>Reject</button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------- premium ----------------
/** Members, payments, and manual grants (useful before payments are switched on, or for comps). */
export function StudioPremium() {
  const { toast } = useSession();
  const { data, error, loading, reload } = useApi<{ configured: boolean; members: any[]; payments: any[]; coupons: Coupon[]; sharing: { id: number; name: string; email: string; networks: number }[] }>('/admin/premium');
  const [email, setEmail] = useState(''), [days, setDays] = useState('30');
  const grant = async (d: number) => { try { const r = await api('/admin/premium/grant', { body: { email, days: d } }); toast(r.premium_until ? `Premium until ${r.premium_until.slice(0, 10)}` : 'Premium removed'); setEmail(''); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="fade-in">
      <PageHead eyebrow="Store Studio" title="Premium" icon="gem" />
      <StudioTabs />
      {error ? <ErrorBox msg={error} retry={reload} /> : loading && !data ? <Loading /> : (
        <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <section className="journal h-fit space-y-3 p-5">
            <p className="text-sm">Payments: {data!.configured ? <span className="text-gold">switched on</span> : <span className="text-muted">off (add Razorpay keys to .env)</span>}</p>
            <p className="label">Grant or remove Premium</p>
            <input className="input" placeholder="learner@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <div className="flex gap-2"><input className="input !w-24" type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} aria-label="Days" /><button className="btn-primary flex-1" disabled={!email} onClick={() => grant(+days)}>Grant days</button></div>
            <button className="btn-ghost w-full" disabled={!email} onClick={() => grant(0)}>Remove Premium</button>
            <p className="text-xs text-muted">Mark questions as Premium exclusives with the checkbox in Compose.</p>
            <TraceLeak />
          </section>
          <section className="space-y-6">
            <CouponManager coupons={data!.coupons} reload={reload} />
            <div className="journal p-5"><p className="label">Active members ({data!.members.length})</p>
              {data!.members.length ? <ul className="divide-y divide-line/40 text-sm">{data!.members.map((m) => <li key={m.id} className="flex justify-between gap-2 py-2"><span className="truncate">{m.name} · <span className="text-muted">{m.email}</span></span><span className="shrink-0 text-muted">until {String(m.premium_until).slice(0, 10)}</span></li>)}</ul> : <p className="text-sm text-muted">No members yet.</p>}</div>
            {data!.sharing?.length > 0 && (
              <div className="journal p-5"><p className="label">Possible account sharing (many networks in 7 days)</p>
                <ul className="divide-y divide-line/40 text-sm">{data!.sharing.map((s) => <li key={s.id} className="flex justify-between gap-2 py-2"><span className="truncate">{s.name} · <span className="text-muted">{s.email}</span></span><span className="shrink-0 text-danger">{s.networks} networks</span></li>)}</ul>
                <p className="mt-2 text-xs text-muted">Networks are stored as keyed hashes, never as IP addresses. Travel and mobile data can raise the count; contact the member before acting.</p>
              </div>
            )}
            <div className="journal p-5"><p className="label">Recent payments</p>
              {data!.payments.length ? <ul className="divide-y divide-line/40 text-sm">{data!.payments.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{p.name} · {p.plan} · ₹{(p.amount / 100).toLocaleString('en-IN')}</span><span className={p.status === 'paid' ? 'text-gold' : 'text-muted'}>{p.status} · {String(p.paid_at || p.created_at).slice(0, 10)}</span></li>)}</ul> : <p className="text-sm text-muted">No payments yet.</p>}</div>
          </section>
        </div>
      )}
    </div>
  );
}

export function StudioStore() {
  return (
    <div className="fade-in">
      <PageHead eyebrow="Store Studio" title="Store" icon="satchel" />
      <StudioTabs />
      <StudioStoreManager />
    </div>
  );
}

export function StudioMocks() {
  return (
    <div className="fade-in">
      <PageHead eyebrow="Experience Studio" title="Mock OAs" icon="hourglass" />
      <StudioTabs />
      <StudioMocksManager />
    </div>
  );
}

export function StudioLore() {
  const { toast } = useSession();
  return (
    <div className="fade-in">
      <PageHead eyebrow="Experience Studio" title="Lore intro" icon="quill" />
      <StudioTabs />
      <LoreSettings api={api} toast={toast} />
    </div>
  );
}

/** Trace a leak: paste text copied from a premium scenario; the invisible fingerprint names the account it was served to. */
function TraceLeak() {
  const { toast } = useSession();
  const [text, setText] = useState(''), [found, setFound] = useState<{ id: number; name: string; email: string }[] | null>(null);
  const trace = async () => { try { setFound((await api<{ accounts: { id: number; name: string; email: string }[] }>('/admin/premium/trace', { body: { text } })).accounts); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="space-y-2 border-t border-line/50 pt-3">
      <p className="label">Trace a leak</p>
      <textarea className="input min-h-24" placeholder="Paste text copied from a leaked premium scenario" value={text} onChange={(e) => { setText(e.target.value); setFound(null); }} />
      <button className="btn-ghost w-full" disabled={!text.trim()} onClick={trace}>Trace</button>
      {found && <p className="text-sm">{found.length ? found.map((a) => `${a.name} (${a.email})`).join(', ') : 'No fingerprint found. The text may have been retyped or cleaned.'}</p>}
    </div>
  );
}

export function StudioChallenges() {
  return (
    <div className="fade-in">
      <PageHead eyebrow="Experience Studio" title="Challenges" icon="trophy" />
      <StudioTabs />
      <StudioChallengesManager />
    </div>
  );
}

export function StudioEvents() {
  return (
    <div className="fade-in">
      <PageHead eyebrow="Arena Studio" title="Events & champions" icon="banner" />
      <StudioTabs />
      <StudioEventsManager />
    </div>
  );
}

export function StudioCosmetics() {
  return (
    <div className="fade-in">
      <PageHead eyebrow="Store Studio" title="Cosmetics" icon="mask" />
      <StudioTabs />
      <StudioCosmeticsManager />
    </div>
  );
}

/** Studio → Admins: add or remove admins. Each change asks for the owner key (OWNER_KEY in the server's env). */
export function StudioAdmins() {
  const { user, setUser, toast } = useSession();
  const { data, reload } = useApi<{ enabled: boolean; admins: { id: number; name: string; email: string; created_at: string }[]; log: { action: string; target: string; at: string; actor: string }[] }>('/admin/team');
  const [form, setForm] = useState({ email: '', password: '', key: '' });
  const [removing, setRemoving] = useState<{ id: number; email: string } | null>(null);
  const [key, setKey] = useState('');
  const add = async () => { try { await api('/admin/team', { body: form }); toast(`${form.email} is now an admin.`); setForm({ email: '', password: '', key: '' }); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const remove = async () => {
    if (!removing) return;
    try { const r = await api<{ self: boolean }>(`/admin/team/${removing.id}`, { method: 'DELETE', body: { key } }); toast('Admin removed.'); setRemoving(null); setKey(''); if (r.self) setUser(null); else reload(); } catch (e: any) { toast(e.message, 'err'); }
  };
  return (
    <div className="fade-in">
      <PageHead eyebrow="Experience Studio" title="Admins" icon="crest" />
      <StudioTabs />
      {!data ? <Loading /> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section className="card divide-y divide-line/50">
            {data.admins.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 p-4">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.name}{a.id === user?.id && <span className="text-muted"> · you</span>}</span><span className="block truncate text-sm text-muted">{a.email}</span></span>
                <button className="btn-ghost !min-h-8 !py-1 text-sm" disabled={!data.enabled || data.admins.length <= 1} onClick={() => setRemoving(a)}>Remove</button>
              </div>
            ))}
          </section>
          <aside className="journal h-fit space-y-3 p-5">
            <p className="label">Add an admin</p>
            {!data.enabled ? <p className="text-sm text-muted">Set <code>OWNER_KEY</code> (12+ characters) in the server's env to turn this on.</p> : <>
              <input className="input" type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input className="input" type="password" autoComplete="new-password" placeholder="Password (only for a new account)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <input className="input" type="password" autoComplete="off" placeholder="Owner key" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} />
              <p className="text-xs text-muted">If the email already has an account, it's promoted. Otherwise a new admin account is created with that password.</p>
              <button className="btn-primary w-full" disabled={!form.email || !form.key} onClick={add}>Add admin</button>
            </>}
            {data.log.length > 0 && <>
              <p className="label pt-3">Recent changes</p>
              <ul className="space-y-1 text-xs text-muted">{data.log.map((l, i) => <li key={i}>{l.actor || 'Someone'} {l.action} {l.target} · {fmtDate(l.at)}</li>)}</ul>
            </>}
          </aside>
        </div>
      )}
      {data?.enabled && <BackupCard />}
      <Confirm open={!!removing} title="Remove this admin?" confirm="Remove" danger onClose={() => { setRemoving(null); setKey(''); }} onYes={remove}
        body={<div className="space-y-3"><p>{removing?.email} becomes a learner and is signed out everywhere.</p><input className="input" type="password" autoComplete="off" placeholder="Owner key" value={key} onChange={(e) => setKey(e.target.value)} /></div>} />
    </div>
  );
}

/** Owner only: download both databases to keep a copy off the server. */
function BackupCard() {
  const { toast } = useSession();
  const [key, setKey] = useState('');
  const importBank = async (f?: File) => {
    if (!f) return;
    try {
      const r = await api<{ rows: number }>('/admin/team/import-content', { body: { key, snapshot: JSON.parse(await f.text()) } });
      toast(`Imported ${r.rows} rows.`);
    } catch (e: any) { toast(e.message || 'Import failed.', 'err'); }
  };
  const grab = async (which: 'users' | 'content') => {
    const r = await fetch('/api/admin/team/backup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, which }), credentials: 'same-origin' });
    if (!r.ok) return toast((await r.json().catch(() => ({}))).error || 'Backup failed.', 'err');
    const url = URL.createObjectURL(await r.blob()), a = document.createElement('a');
    a.href = url; a.download = `${which}-${new Date().toISOString().slice(0, 10)}.db`; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <section className="journal mt-6 max-w-3xl space-y-3 p-5">
      <p className="label">Full backup</p>
      <p className="text-sm text-muted">Download a complete copy of each database to keep on your own computer. Users holds accounts, progress and payments, so store it somewhere private.</p>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input !w-64" type="password" autoComplete="off" placeholder="Owner key" value={key} onChange={(e) => setKey(e.target.value)} />
        <button className="btn-primary" disabled={!key} onClick={() => grab('users')}>Download users.db</button>
        <button className="btn-ghost" disabled={!key} onClick={() => grab('content')}>Download content.db</button>
      </div>
      <p className="pt-2 text-sm text-muted">Import a question bank file (<code>content/bank.full.json</code> from <code>npm run content:export -- --full</code>). It replaces questions and scenarios only; accounts are never touched.</p>
      <label className={`btn-ghost inline-flex cursor-pointer ${key ? '' : 'pointer-events-none opacity-50'}`}>Import question bank<input type="file" accept="application/json,.json" className="hidden" onChange={(e) => importBank(e.target.files?.[0])} /></label>
    </section>
  );
}
