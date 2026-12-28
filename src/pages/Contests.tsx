import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead, EmptyNote } from '../components/ui';
import { Select } from '../components/Select';
import { QuestBox, type QuestPick } from '../components/QuestBox';

type Site = 'cf' | 'cc' | 'at' | 'lc';
interface Contest { site: Site; id: string; name: string; kind: string; start_at: number; duration_s: number; url: string; estimated: number }
interface Source { site: Site; name: string; ok_at: number | null; stale: boolean; error: string | null }
interface Entry { site: Site; contest_id: string; name: string; at: number; rank: number | null; old_rating: number | null; new_rating: number | null }
interface Mine { handles: { cf: string | null; at: string | null; lc: string | null }; synced_at: number | null; history: Entry[]; upsolve: QuestPick[] }
interface Progress { ratings: { site: Site; name: string; at: number; rating: number }[]; weeks: { week: string; synced: number; here: number }[]; tags: { tag: string; tried: number; solved: number }[]; topics: { name: string; total: number; solved: number }[] }
interface Next { level: number; items: QuestPick[]; warmup: { contest: Contest; items: QuestPick[] } | null }

const SITE: Record<Site, { name: string; color: string }> = {
  cf: { name: 'Codeforces', color: 'var(--accent)' },
  cc: { name: 'CodeChef', color: 'var(--gold)' },
  at: { name: 'AtCoder', color: 'var(--text)' },
  lc: { name: 'LeetCode', color: 'var(--danger)' },
};
const TABS = [['upcoming', 'Upcoming'], ['mine', 'My contests'], ['progress', 'Progress'], ['next', 'Next for you']] as const;
type Tab = typeof TABS[number][0];

const when = (t: number) => new Date(t * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const until = (t: number) => {
  const s = t - Date.now() / 1000;
  if (s <= 0) return 'Live now';
  const h = Math.floor(s / 3600), d = Math.floor(h / 24);
  return d >= 2 ? `in ${d} days` : h >= 1 ? `in ${h}h ${Math.floor((s % 3600) / 60)}m` : `in ${Math.max(1, Math.floor(s / 60))} min`;
};
const hours = (s: number) => `${Math.floor(s / 3600)}h${s % 3600 ? ` ${Math.round((s % 3600) / 60)}m` : ''}`;

/** Contest companion: what's coming up, how your contests went, how you're moving, and what to solve next. */
export default function Contests() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'upcoming') as Tab;
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Practice" title="Contests" icon="trophy" />
      <nav className="ct-tabs" role="tablist" aria-label="Contest views">
        {TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`ct-tab ${tab === k ? 'is-on' : ''}`} onClick={() => setParams(k === 'upcoming' ? {} : { tab: k }, { replace: true })}>{label}</button>)}
      </nav>
      {tab === 'upcoming' && <Upcoming />}
      {tab === 'mine' && <MyContests />}
      {tab === 'progress' && <ProgressTab />}
      {tab === 'next' && <NextTab />}
    </div>
  );
}

function Upcoming() {
  const { data, error, loading, reload } = useApi<{ contests: Contest[]; sources: Source[] }>('/contests');
  const [site, setSite] = useState<'' | Site>('');
  const [span, setSpan] = useState('14');
  if (loading && !data) return <Loading label="Gathering the calendars…" />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load contests.'} retry={reload} />;
  const limit = Date.now() / 1000 + +span * 86400;
  const list = data.contests.filter((c) => (!site || c.site === site) && c.start_at <= limit);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="h-display mr-auto text-xl">Coming up</h2>
          <Select className="input !w-auto !py-1.5 text-sm" aria-label="Site" value={site} onChange={(e) => setSite(e.target.value as Site | '')}>
            <option value="">All sites</option>
            {(Object.keys(SITE) as Site[]).map((s) => <option key={s} value={s}>{SITE[s].name}</option>)}
          </Select>
          <Select className="input !w-auto !py-1.5 text-sm" aria-label="Time span" value={span} onChange={(e) => setSpan(e.target.value)}>
            <option value="2">Next 2 days</option><option value="7">Next week</option><option value="14">Next 2 weeks</option><option value="60">Everything</option>
          </Select>
        </div>
        {list.length ? (
          <ol className="ct-list mt-3">
            {list.map((c) => (
              <li key={`${c.site}-${c.id}`}>
                <a href={c.url} target="_blank" rel="noreferrer" className="ct-row">
                  <span className="ct-site" style={{ ['--site' as string]: SITE[c.site].color }}>{SITE[c.site].name}</span>
                  <span className="min-w-0">
                    <span className="ct-name">{c.name}</span>
                    <span className="ct-meta">{when(c.start_at)} · {hours(c.duration_s)}{c.estimated ? ' · usual time' : ''}</span>
                  </span>
                  <span className="ct-when">{until(c.start_at)}</span>
                </a>
              </li>
            ))}
          </ol>
        ) : <p className="mt-4 text-sm text-muted">Nothing in this window. Try a longer span.</p>}
      </section>
      <aside className="space-y-4">
        <section className="card p-4">
          <h2 className="h-display text-lg">Sources</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {data.sources.map((s) => (
              <li key={s.site} className="flex items-center justify-between gap-2">
                <span>{s.name}</span>
                <span className={`chip ${s.stale ? 'ct-stale' : ''}`} title={s.error || undefined}>{s.stale ? 'May be out of date' : 'Fresh'}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Times are in your timezone. A site marked out of date couldn't be reached lately.</p>
        </section>
        <CalendarCard />
      </aside>
    </div>
  );
}

function CalendarCard() {
  const { user, toast } = useSession();
  const { data, reload } = useApi<{ on: boolean; sites: Site[]; digest: boolean }>(user ? '/contests/calendar' : null);
  const [sites, setSites] = useState<Site[]>([]);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setSites(data.sites); }, [data]);
  if (!user) return null;
  const make = async () => {
    setBusy(true);
    try { const r = await api<{ url: string }>('/contests/calendar', { method: 'POST', body: { sites } }); setUrl(r.url); reload(); }
    catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  const off = async () => { await api('/contests/calendar', { method: 'DELETE' }); setUrl(''); reload(); toast('Calendar link turned off'); };
  const digest = async (on: boolean) => {
    try { await api('/contests/digest', { method: 'PUT', body: { on } }); reload(); toast(on ? 'Daily email on' : 'Daily email off'); }
    catch (e) { toast((e as Error).message, 'err'); }
  };
  return (
    <section className="card p-4">
      <h2 className="h-display text-lg">Reminders</h2>
      <p className="mt-1 text-sm text-muted">A private calendar link for Google, Apple or Outlook. Each contest gets a 30-minute alert.</p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Sites in your calendar">
        {(Object.keys(SITE) as Site[]).map((s) => {
          const on = sites.includes(s);
          return <button key={s} type="button" className={`qb-chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => setSites(on ? sites.filter((x) => x !== s) : [...sites, s])}>{SITE[s].name}</button>;
        })}
      </div>
      {url && (
        <div className="mt-3">
          <input className="input w-full text-xs" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Calendar link" />
          <p className="mt-1 text-xs text-muted">Shown once. Anyone with it sees only the contest list. Subscribe by URL in your calendar app.</p>
          <button type="button" className="btn-ghost mt-2 !min-h-9 !py-1 text-sm" onClick={() => navigator.clipboard?.writeText(url).then(() => toast('Copied'))}>Copy link</button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-primary !min-h-9 !py-1 text-sm" disabled={busy || !sites.length} onClick={make}>{data?.on ? 'New link' : 'Get calendar link'}</button>
        {data?.on && <button type="button" className="btn-ghost !min-h-9 !py-1 text-sm" onClick={off}>Turn off</button>}
      </div>
      {data?.on && !url && <p className="mt-2 text-xs text-muted">A link is active. Making a new one stops the old one.</p>}
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={!!data?.digest} onChange={(e) => digest(e.target.checked)} />
        <span>Morning email with the day's contests{!user.email_verified && <span className="block text-xs text-muted">Confirm your email first.</span>}</span>
      </label>
    </section>
  );
}

function SignIn({ what }: { what: string }) {
  return <section className="card p-6 text-center"><p className="text-muted">Sign in to see {what}.</p><Link to="/login" className="btn-primary mt-3 inline-flex">Sign in</Link></section>;
}

function MyContests() {
  const { user, toast } = useSession();
  const { data, error, loading, reload } = useApi<Mine>(user ? '/contests/mine' : null);
  const [at, setAt] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setAt(data.handles.at || ''); }, [data]);
  if (!user) return <SignIn what="your contests" />;
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load your contests.'} retry={reload} />;
  const sync = async () => {
    setBusy(true);
    try {
      const r = await api<{ errors: string[]; contests: number }>('/contests/sync', { method: 'POST', body: { at_handle: at.trim() } });
      toast(r.errors.length ? r.errors.join(' · ') : `Synced ${r.contests} contests`, r.errors.length ? 'err' : 'ok');
      reload();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  };
  const linked = data.handles.cf || data.handles.lc;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="text-xs text-muted">AtCoder username</span>
            <input className="input mt-1 w-full" value={at} onChange={(e) => setAt(e.target.value)} placeholder="optional" maxLength={16} autoComplete="off" />
          </label>
          <button type="button" className="btn-primary !min-h-10" disabled={busy} onClick={sync}><PixelIcon name="spark" size={12} />{busy ? 'Syncing…' : 'Sync contests'}</button>
        </div>
        <p className="mt-2 text-xs text-muted">
          Uses {[data.handles.cf && `Codeforces ${data.handles.cf}`, data.handles.lc && `LeetCode ${data.handles.lc}`].filter(Boolean).join(' and ') || 'no linked accounts yet'}.
          {!linked && <> Link them in <Link to="/settings" className="underline">Settings</Link>.</>}
          {data.synced_at && ` Last synced ${new Date(data.synced_at * 1000).toLocaleString()}.`}
        </p>
        <h2 className="h-display mt-5 text-lg">History</h2>
        {data.history.length ? (
          <ol className="ct-list mt-2">
            {data.history.map((h) => {
              const d = h.new_rating != null && h.old_rating != null ? h.new_rating - h.old_rating : null;
              return (
                <li key={`${h.site}-${h.contest_id}`} className="ct-row is-static">
                  <span className="ct-site" style={{ ['--site' as string]: SITE[h.site].color }}>{SITE[h.site].name}</span>
                  <span className="min-w-0"><span className="ct-name">{h.name}</span><span className="ct-meta">{new Date(h.at * 1000).toLocaleDateString()}{h.rank ? ` · rank ${h.rank}` : ''}{h.new_rating != null ? ` · ${h.new_rating}` : ''}</span></span>
                  {d != null && <span className={`ct-delta ${d >= 0 ? 'is-up' : 'is-down'}`}>{d >= 0 ? '+' : ''}{d}</span>}
                </li>
              );
            })}
          </ol>
        ) : <EmptyNote className="mt-2" icon="trophy" title="No rated contests yet">Sync after your next one.</EmptyNote>}
      </section>
      <QuestBox title="Upsolve" icon="target" items={data.upsolve} empty="Nothing left to upsolve from Codeforces contests you entered." pickLabel="Solve" />
    </div>
  );
}

function ProgressTab() {
  const { user } = useSession();
  const { data, error, loading, reload } = useApi<Progress>(user ? '/contests/progress' : null);
  if (!user) return <SignIn what="your progress" />;
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load progress.'} retry={reload} />;
  const max = Math.max(1, ...data.weeks.map((w) => w.synced + w.here));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-4 sm:p-5 lg:col-span-2">
        <h2 className="h-display text-lg">Ratings</h2>
        <RatingChart points={data.ratings} />
      </section>
      <section className="card p-4 sm:p-5">
        <h2 className="h-display text-lg">Solves per week</h2>
        <div className="ct-bars mt-3" role="img" aria-label="Solves in each of the last 12 weeks">
          {data.weeks.map((w) => (
            <span key={w.week} className="ct-bar" title={`Week of ${w.week}: ${w.synced} on LeetCode/Codeforces, ${w.here} here`}>
              <span className="ct-bar-stack" style={{ height: `${((w.synced + w.here) / max) * 100}%` }}>
                <span style={{ flex: w.here, background: 'var(--gold)' }} /><span style={{ flex: w.synced, background: 'var(--accent)' }} />
              </span>
            </span>
          ))}
        </div>
        <p className="mt-2 flex gap-4 text-xs text-muted"><span><i className="ct-key" style={{ background: 'var(--accent)' }} />Synced solves</span><span><i className="ct-key" style={{ background: 'var(--gold)' }} />Solved here</span></p>
      </section>
      <section className="card p-4 sm:p-5">
        <h2 className="h-display text-lg">Codeforces tags</h2>
        {data.tags.length ? (
          <ul className="mt-3 space-y-2">{data.tags.map((t) => <Meter key={t.tag} label={t.tag} value={t.solved} total={t.tried} />)}</ul>
        ) : <p className="mt-2 text-sm text-muted">Sync a Codeforces handle to see how each tag goes.</p>}
      </section>
      <section className="card p-4 sm:p-5 lg:col-span-2">
        <h2 className="h-display text-lg">Topic coverage here</h2>
        <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">{data.topics.map((t) => <Meter key={t.name} label={t.name} value={t.solved || 0} total={t.total} />)}</ul>
      </section>
    </div>
  );
}

function Meter({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <li>
      <span className="flex justify-between gap-2 text-sm"><span className="truncate">{label}</span><span className="tabular-nums text-muted">{value}/{total}</span></span>
      <span className="ct-meter"><span style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></span>
    </li>
  );
}

function RatingChart({ points }: { points: Progress['ratings'] }) {
  const sites = useMemo(() => [...new Set(points.map((p) => p.site))], [points]);
  const [site, setSite] = useState<Site | ''>('');
  const pick = site && sites.includes(site) ? site : sites[0];
  if (!points.length) return <EmptyNote className="mt-2" icon="trophy" title="No rating yet">Sync from My contests after a rated round.</EmptyNote>;
  const pts = points.filter((p) => p.site === pick);
  const W = 640, H = 200, P = 28;
  const lo = Math.min(...pts.map((p) => p.rating)), hi = Math.max(...pts.map((p) => p.rating));
  const t0 = pts[0].at, t1 = pts[pts.length - 1].at;
  const x = (t: number) => P + (t1 > t0 ? ((t - t0) / (t1 - t0)) * (W - 2 * P) : (W - 2 * P) / 2);
  const y = (r: number) => H - P - (hi > lo ? ((r - lo) / (hi - lo)) * (H - 2 * P) : (H - 2 * P) / 2);
  const last = pts[pts.length - 1];
  return (
    <div>
      {sites.length > 1 && (
        <div className="mt-2 flex gap-1.5">{sites.map((s) => <button key={s} type="button" className={`qb-chip ${s === pick ? 'is-on' : ''}`} aria-pressed={s === pick} onClick={() => setSite(s)}>{SITE[s].name}</button>)}</div>
      )}
      <p className="mt-2 text-sm text-muted">{SITE[pick].name}: <b className="text-text tabular-nums">{last.rating}</b> after {pts.length} contests · range {lo}–{hi}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="ct-chart mt-2" role="img" aria-label={`${SITE[pick].name} rating over time`}>
        <line x1={P} x2={W - P} y1={H - P} y2={H - P} className="ct-axis" />
        <text x={P} y={H - 8} className="ct-tick">{new Date(t0 * 1000).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })}</text>
        <text x={W - P} y={H - 8} textAnchor="end" className="ct-tick">{new Date(t1 * 1000).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })}</text>
        <polyline fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" points={pts.map((p) => `${x(p.at)},${y(p.rating)}`).join(' ')} />
        {pts.map((p) => <circle key={p.at} cx={x(p.at)} cy={y(p.rating)} r="3.5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2"><title>{p.name}: {p.rating}</title></circle>)}
      </svg>
    </div>
  );
}

function NextTab() {
  const { user } = useSession();
  const { data, error, loading, reload } = useApi<Next>(user ? '/contests/next' : null);
  if (!user) return <SignIn what="your picks" />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <QuestBox title="Next for you" items={data?.items} loading={loading} empty="Sync your contests or solve a few problems, and picks will appear here." action={data ? <span className="chip" title="Your comfort level, from your rating or your solves">Level {data.level}</span> : undefined} />
      {data?.warmup ? (
        <QuestBox title={`Warm-up · ${data.warmup.contest.name}`} icon="stopwatch" items={data.warmup.items} pickLabel="Warm up" />
      ) : (
        <section className="card p-5"><h2 className="h-display text-lg">Warm-up</h2><p className="mt-2 text-sm text-muted">A short warm-up set shows up here when a contest is within 36 hours.</p></section>
      )}
    </div>
  );
}
