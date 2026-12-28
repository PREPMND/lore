import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, relDays, fmtDate, STATUS_META } from '../lib';
import { Diff, Empty, EmptyNote, ErrorBox, Loading, PageHead } from '../components/ui';
import { ReviewButtons, SyncButton, solveUrl } from './Solves';
import { Perch } from '../components/ThemeArt';

export default function Revision() {
  const { data, error, loading, reload } = useApi<{ due: any[]; upcoming: any[]; neglected: any[]; platform: any[] }>('/revision');
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { due, upcoming, neglected, platform } = data!;
  const Row = ({ q, right }: { q: any; right: React.ReactNode }) => (
    <li><Link to={`/questions/${q.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
      <span className="min-w-0 flex-1 truncate">{q.title}{q.topic && <span className="text-xs text-muted"> · {q.topic}</span>}</span><Diff d={q.difficulty} />{right}
    </Link></li>
  );
  // Group upcoming reviews by day for a simple 14-day landscape.
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() + (i + 1) * 864e5).toISOString().slice(0, 10); return { d, n: upcoming.filter((u) => u.revision_due === d).length }; });
  const max = Math.max(1, ...days.map((x) => x.n));

  return (
    <div className="fade-in space-y-8">
      <PageHead eyebrow="Revision queue" icon="hourglass" title={due.length + platform.length ? `${due.length + platform.length} to revisit today` : 'Nothing due today'}>
        <Link to="/solves" className="btn-ghost">Build from solved log</Link><SyncButton onSynced={reload} />
      </PageHead>
      <p className="-mt-4 max-w-2xl text-sm text-muted">How scheduling works: solving a question schedules its first review 3 days later; solving one that is due counts as that day's review, and peeking at a solution brings it back tomorrow. A clean revision doubles the interval (up to 60 days), a struggle resets it to 2 days, and a failure to 1 day. Problems you added from your solved log follow the same rule.</p>
      {due.length > 0 && <ul className="card divide-y divide-line/50">{due.map((q) => <Row key={q.id} q={q} right={<span className="w-24 text-right text-xs text-danger">{relDays(q.revision_due)}</span>} />)}</ul>}
      {platform.length > 0 && (
        <section>
          <h2 className="banner">From your solved log</h2>
          <ul className="card divide-y divide-line/50">{platform.map((p) => (
            <li key={p.source + p.slug} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <a href={solveUrl(p)} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:text-accent">{p.title} ↗</a>
              <span className="text-xs text-danger">{relDays(p.due)}</span><ReviewButtons s={p} onDone={reload} />
            </li>
          ))}</ul>
        </section>
      )}
      {!due.length && !platform.length && <Empty title="The trail is clear">Nothing needs revisiting today. Add problems you have solved before from the <Link to="/solves" className="text-accent">solved log</Link>.</Empty>}

      <section className="perch-host"><Perch kind={2} /><div className="card p-5">
        <p className="eyebrow mb-4">Next 14 days</p>
        <div className="spark-chart flex h-28 items-end gap-1.5" role="img" aria-label={`Upcoming reviews over 14 days: ${upcoming.length} total`}>
          {days.map((x) => (
            <div key={x.d} className="flex flex-1 flex-col items-center gap-1" title={`${fmtDate(x.d)}: ${x.n}`}>
              <span className="text-[10px] text-muted">{x.n || ''}</span>
              <div className={`spark-bar ${x.n ? '' : 'is-zero'}`} style={{ height: x.n ? `${Math.max(8, (x.n / max) * 80)}px` : undefined }} />
              <span className="text-[10px] text-muted">{new Date(x.d + 'T00:00:00').getDate()}</span>
            </div>
          ))}
        </div>
      </div></section>

      <RevisionHistory />

      {neglected.length > 0 && (
        <section>
          <h2 className="h-display mb-1 text-xl">Unscheduled solves</h2>
          <p className="mb-3 text-sm text-muted">Solved, but with no review date. Flag them from the question page if you want them back in rotation.</p>
          <ul className="card divide-y divide-line/50">{neglected.map((q) => <Row key={q.id} q={q} right={<span className="text-xs text-muted">{fmtDate(q.updated_at)}</span>} />)}</ul>
        </section>
      )}
    </div>
  );
}
export { STATUS_META };

const OUTCOMES = { clean: { label: 'Clean', cls: 'text-gold' }, struggled: { label: 'Struggled', cls: 'text-accent' }, failed: { label: 'Missed', cls: 'text-danger' } } as const;
type Hist = { items: { id: number; outcome: keyof typeof OUTCOMES; at: string; question_id: number; source?: string; slug?: string; title: string; difficulty?: string; topic?: string }[]; counts: Record<keyof typeof OUTCOMES, number> };

/** Every review you've logged (bank questions and solved-log problems), filterable by period, result and title. */
function RevisionHistory() {
  const [period, setPeriod] = useState('today'), [outcome, setOutcome] = useState(''), [q, setQ] = useState('');
  const qs = new URLSearchParams({ period, ...(outcome ? { outcome } : {}), ...(q.trim() ? { q: q.trim() } : {}) }).toString();
  const { data } = useApi<Hist>(`/revision/history?${qs}`, [qs]);
  const items = data?.items || [];
  return (
    <section>
      <h2 className="banner">{period === 'today' ? 'Done today' : 'Revision history'}</h2>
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
          const title = <span className="min-w-0 flex-1 truncate">{r.title}{r.topic && <span className="text-xs text-muted"> · {r.topic}</span>}</span>;
          const right = <><span className={`w-20 text-xs font-semibold ${OUTCOMES[r.outcome].cls}`}>{OUTCOMES[r.outcome].label}</span><span className="w-28 text-right text-xs text-muted">{fmtDate(r.at)}</span></>;
          return <li key={r.id}>{r.question_id
            ? <Link to={`/questions/${r.question_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">{title}{r.difficulty && <Diff d={r.difficulty} />}{right}</Link>
            : <a href={solveUrl({ source: r.source!, slug: r.slug! })} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">{title}<span className="text-xs text-muted">solved log ↗</span>{right}</a>}</li>;
        })}</ul>
      ) : data && <EmptyNote className="card p-5" icon="hourglass" title={period === 'today' ? 'Nothing reviewed yet today' : 'No reviews match'}>{period === 'today' ? 'Solving a due question or using the review buttons records one here.' : 'Try a wider period or another result.'}</EmptyNote>}
    </section>
  );
}
