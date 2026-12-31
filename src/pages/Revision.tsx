import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApi, relDays, fmtDate, STATUS_META } from '../lib';
import { Diff, Empty, EmptyNote, ErrorBox, Loading, PageHead } from '../components/ui';
import { PixelIcon } from '../components/Icons';
import { ReviewButtons, SyncButton, solveUrl } from './Solves';
import { Perch } from '../components/ThemeArt';

interface BankItem { id: number; title: string; difficulty: string; topic?: string; revision_due: string }
interface LogItem { source: string; slug: string; title: string; due: string }
interface Data { due: BankItem[]; upcoming: BankItem[]; neglected: (BankItem & { updated_at: string })[]; platform: LogItem[]; platformUpcoming?: LogItem[] }

const TABS = [['due', 'Due today'], ['soon', 'Coming up'], ['history', 'History'], ['unscheduled', 'Not scheduled']] as const;
type Tab = typeof TABS[number][0];
const HELP_KEY = 'dsa-revision-help-hidden';
const site = (s: string) => (s === 'codeforces' ? 'Codeforces' : 'LeetCode');

/**
 * Revision, organised for someone opening it the first time: a three-step "how it works" strip (dismissible),
 * then one tab at a time. "Due today" merges bank questions and solved-log problems into one list, each row with
 * its own clear action.
 */
export default function Revision() {
  const { data, error, loading, reload } = useApi<Data>('/revision');
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'due') as Tab;
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load revision.'} retry={reload} />;
  const { due, upcoming, neglected, platform } = data;
  const soon = upcoming.length + (data.platformUpcoming?.length || 0);
  const today = due.length + platform.length;
  const counts: Record<Tab, number | null> = { due: today, soon, history: null, unscheduled: neglected.length };
  const go = (t: Tab) => setParams(t === 'due' ? {} : { tab: t }, { replace: true });
  const hideHelp = (hide: boolean) => { setHelp(!hide); try { hide ? localStorage.setItem(HELP_KEY, '1') : localStorage.removeItem(HELP_KEY); } catch { /* private mode */ } };

  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Revision" icon="hourglass" title={today ? `${today} to revisit today` : 'Nothing due today'}>
        {!help && <button type="button" className="btn-ghost" onClick={() => hideHelp(false)}><PixelIcon name="lantern" size={13} />How it works</button>}
        <Link to="/solves" className="btn-ghost">Add from solved log</Link><SyncButton onSynced={reload} />
      </PageHead>

      {help && (
        <section className="rev-help card" aria-label="How revision works">
          <ol className="rev-steps">
            <li><span className="rev-num">1</span><span><b>Solve a question.</b> It comes back for review in 3 days. Problems from your solved log can join too.</span></li>
            <li><span className="rev-num">2</span><span><b>When it's due, solve it again.</b> Open it from <i>Due today</i>, or mark how it went for solved-log problems.</span></li>
            <li><span className="rev-num">3</span><span><b>The gap adapts.</b> Clean doubles it (up to 60 days), a struggle resets it to 2 days, a miss brings it back tomorrow.</span></li>
          </ol>
          <button type="button" className="btn-ghost !min-h-9 shrink-0 self-start text-sm" onClick={() => hideHelp(true)}>Got it</button>
        </section>
      )}

      <nav className="quest-tabs rev-tabs" role="tablist" aria-label="Revision views">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)}>
            {l}{counts[k] ? <span className={`rev-count ${k === 'due' ? 'is-due' : ''}`}>{counts[k]}</span> : null}
          </button>
        ))}
      </nav>

      {tab === 'due' && <DueToday data={data} reload={reload} onSoon={() => go('soon')} />}
      {tab === 'soon' && <ComingUp data={data} />}
      {tab === 'history' && <RevisionHistory />}
      {tab === 'unscheduled' && (
        <section>
          <p className="mb-3 max-w-2xl text-sm text-muted">Solved, but with no review date (for example, ones you marked as not needing revision). Open one and flag it for revision to put it back in rotation.</p>
          {neglected.length ? <ul className="card divide-y divide-line/50">{neglected.map((q) => (
            <li key={q.id}><Link to={`/questions/${q.id}`} className="rev-row">
              <span className="rev-title">{q.title}</span><Diff d={q.difficulty} /><span className="rev-when text-muted">solved {fmtDate(q.updated_at)}</span>
            </Link></li>
          ))}</ul> : <EmptyNote className="card p-5" icon="check" title="Everything is scheduled">Every question you've solved has a review date.</EmptyNote>}
        </section>
      )}
    </div>
  );
}

function DueToday({ data, reload, onSoon }: { data: Data; reload: () => void; onSoon: () => void }) {
  const { due, platform } = data;
  if (!due.length && !platform.length) return (
    <Empty title="The trail is clear">
      Nothing needs revisiting today. {data.upcoming.length + (data.platformUpcoming?.length || 0) ? <button type="button" className="text-accent underline" onClick={onSoon}>See what's coming up</button> : <>Solve a question or add ones you've solved before from the <Link to="/solves" className="text-accent">solved log</Link>.</>}
    </Empty>
  );
  return (
    <section className="space-y-2">
      <p className="text-sm text-muted">Most overdue first. Quest log questions are reviewed by solving them again; solved-log problems open on {platform.some((p) => p.source === 'codeforces') ? 'LeetCode or Codeforces' : 'LeetCode'}, then you mark how it went here.</p>
      <ul className="card divide-y divide-line/50">
        {due.map((q) => (
          <li key={`q${q.id}`}>
            <Link to={`/questions/${q.id}`} className="rev-row">
              <span className="rev-src">Quest log</span>
              <span className="rev-title">{q.title}{q.topic && <span className="text-xs text-muted"> · {q.topic}</span>}</span>
              <Diff d={q.difficulty} />
              <span className="rev-when text-danger">{relDays(q.revision_due)}</span>
              <span className="btn-primary !min-h-9 !py-1 text-sm">Revise</span>
            </Link>
          </li>
        ))}
        {platform.map((p) => (
          <li key={p.source + p.slug} className="rev-row is-log">
            <span className="rev-src">{site(p.source)}</span>
            <a href={solveUrl(p)} target="_blank" rel="noreferrer" className="rev-title hover:text-accent">{p.title} ↗</a>
            <span className="rev-when text-danger">{relDays(p.due)}</span>
            <span className="rev-actions"><ReviewButtons s={p} onDone={reload} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ComingUp({ data }: { data: Data }) {
  const log = data.platformUpcoming || [];
  const all = [
    ...data.upcoming.map((q) => ({ key: `q${q.id}`, day: q.revision_due, title: q.title, diff: q.difficulty, to: `/questions/${q.id}`, href: '' })),
    ...log.map((p) => ({ key: p.source + p.slug, day: p.due, title: p.title, diff: '', to: '', href: solveUrl(p) })),
  ].sort((a, b) => a.day.localeCompare(b.day));
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() + (i + 1) * 864e5).toISOString().slice(0, 10); return { d, n: all.filter((u) => u.day === d).length }; });
  const max = Math.max(1, ...days.map((x) => x.n));
  const groups = all.reduce<Record<string, typeof all>>((g, x) => ((g[x.day] ||= []).push(x), g), {});
  return (
    <div className="space-y-6 pt-4">
      <section className="perch-host"><Perch kind={2} /><div className="card p-5">
        <p className="eyebrow mb-4">Next 14 days</p>
        <div className="spark-chart flex h-28 items-end gap-1.5" role="img" aria-label={`Upcoming reviews over 14 days: ${all.length} total`}>
          {days.map((x) => (
            <div key={x.d} className="flex flex-1 flex-col items-center gap-1" title={`${fmtDate(x.d)}: ${x.n}`}>
              <span className="text-[10px] text-muted">{x.n || ''}</span>
              <div className={`spark-bar ${x.n ? '' : 'is-zero'}`} style={{ height: x.n ? `${Math.max(8, (x.n / max) * 80)}px` : undefined }} />
              <span className="text-[10px] text-muted">{new Date(x.d + 'T00:00:00').getDate()}</span>
            </div>
          ))}
        </div>
      </div></section>
      {all.length ? Object.entries(groups).map(([day, items]) => (
        <section key={day}>
          <h3 className="rev-day">{fmtDate(day)} <span className="text-muted">· {relDays(day)}</span></h3>
          <ul className="card divide-y divide-line/50">{items.map((x) => (
            <li key={x.key}>{x.to
              ? <Link to={x.to} className="rev-row"><span className="rev-src">Quest log</span><span className="rev-title">{x.title}</span>{x.diff && <Diff d={x.diff} />}</Link>
              : <a href={x.href} target="_blank" rel="noreferrer" className="rev-row"><span className="rev-src">Solved log</span><span className="rev-title">{x.title} ↗</span></a>}</li>
          ))}</ul>
        </section>
      )) : <EmptyNote className="card p-5" icon="hourglass" title="Nothing scheduled in the next two weeks">Solve questions and they'll appear here on the day they come back.</EmptyNote>}
    </div>
  );
}
export { STATUS_META };

const OUTCOMES = { clean: { label: 'Clean', cls: 'text-gold' }, struggled: { label: 'Struggled', cls: 'text-accent' }, failed: { label: 'Missed', cls: 'text-danger' } } as const;
type Hist = { items: { id: number; outcome: keyof typeof OUTCOMES; at: string; question_id: number; source?: string; slug?: string; title: string; difficulty?: string; topic?: string }[]; counts: Record<keyof typeof OUTCOMES, number> };

/** Every review you've logged (bank questions and solved-log problems), filterable by period, result and title. */
function RevisionHistory() {
  const [period, setPeriod] = useState('7'), [outcome, setOutcome] = useState(''), [q, setQ] = useState('');
  const qs = new URLSearchParams({ period, ...(outcome ? { outcome } : {}), ...(q.trim() ? { q: q.trim() } : {}) }).toString();
  const { data } = useApi<Hist>(`/revision/history?${qs}`, [qs]);
  const items = data?.items || [];
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="quest-tabs" role="tablist" aria-label="Period">
          {[['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All']].map(([v, l]) => <button key={v} role="tab" aria-selected={period === v} onClick={() => setPeriod(v)}>{l}</button>)}
        </div>
        <div className="quest-tabs" role="group" aria-label="Result">
          {[['', 'Any result'], ['clean', 'Clean'], ['struggled', 'Struggled'], ['failed', 'Missed']].map(([v, l]) => <button key={v} aria-pressed={outcome === v} onClick={() => setOutcome(v)}>{l}</button>)}
        </div>
        <input className="input !w-56" placeholder="Search titles…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search revision history" />
      </div>
      {data && <p className="mb-3 text-sm text-muted">{items.length} review{items.length === 1 ? '' : 's'} · <span className="text-gold">{data.counts.clean} clean</span> · {data.counts.struggled} struggled · {data.counts.failed} missed</p>}
      {items.length ? (
        <ul className="card divide-y divide-line/50">{items.map((r) => {
          const title = <span className="rev-title">{r.title}{r.topic && <span className="text-xs text-muted"> · {r.topic}</span>}</span>;
          const right = <><span className={`w-20 text-xs font-semibold ${OUTCOMES[r.outcome].cls}`}>{OUTCOMES[r.outcome].label}</span><span className="w-28 text-right text-xs text-muted">{fmtDate(r.at)}</span></>;
          return <li key={r.id}>{r.question_id
            ? <Link to={`/questions/${r.question_id}`} className="rev-row">{title}{r.difficulty && <Diff d={r.difficulty} />}{right}</Link>
            : <a href={solveUrl({ source: r.source!, slug: r.slug! })} target="_blank" rel="noreferrer" className="rev-row">{title}<span className="text-xs text-muted">solved log ↗</span>{right}</a>}</li>;
        })}</ul>
      ) : data && <EmptyNote className="card p-5" icon="hourglass" title={period === 'today' ? 'Nothing reviewed yet today' : 'No reviews match'}>{period === 'today' ? 'Solving a due question or using the review buttons records one here.' : 'Try a wider period or another result.'}</EmptyNote>}
    </section>
  );
}
