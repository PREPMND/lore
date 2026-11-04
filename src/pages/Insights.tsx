import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead } from '../components/ui';

type Day = { day: string; n: number };
interface Data {
  days: number;
  people: Record<'total' | 'new' | 'verified' | 'premium' | 'linked' | 'in_guild' | 'today' | 'week' | 'month', number>;
  series: { active: Day[]; signups: Day[]; solves: Day[] };
  practice: Record<string, number>;
  top_questions: { id: number; title: string; n: number }[];
  themes: { theme: string; n: number }[];
  guilds: { short: string; name: string; n: number }[];
  todo: Record<'events' | 'proofs' | 'colleges' | 'requested' | 'drafts', number>;
}
interface Money { revenue: number; refunds: number; payments: number; all_time: number; by_plan: { plan: string; n: number; amount: number }[]; top_items: { id: string; name: string | null; n: number }[] }

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const PRACTICE: [string, string][] = [['questions_opened', 'Questions opened'], ['solved', 'Solved'], ['revisions', 'Revisions'], ['mocks_started', 'Mock OAs started'], ['mocks_finished', 'Mock OAs finished'], ['ai_scenarios', 'AI scenarios'], ['synced_solves', 'Solves synced']];

/** Studio → Insights: counts only (no names or emails). Money needs the owner key. */
export function InsightsPage() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useApi<Data>(`/admin/insights?days=${days}`, [days]);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load insights.'} retry={reload} />;
  const p = data.people;
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Studio" title="Insights" icon="banner" />
      <div className="quest-tabs w-fit" role="tablist">{[7, 30, 90].map((d) => <button key={d} role="tab" aria-selected={days === d} onClick={() => setDays(d)}>{d} days</button>)}</div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Learners" value={p.total} sub={`+${p.new} in ${days} days`} />
        <Stat label="Active today" value={p.today} sub={`${p.week} this week · ${p.month} this month`} />
        <Stat label="Premium" value={p.premium} sub={p.total ? `${Math.round((p.premium / p.total) * 100)}% of learners` : '—'} />
        <Stat label="Verified email" value={p.verified} sub={`${p.linked} linked LeetCode/CF · ${p.in_guild} in a guild`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Chart title="Active people per day" rows={data.series.active} />
        <Chart title="Sign-ups per day" rows={data.series.signups} />
        <Chart title="Problems solved per day" rows={data.series.solves} />
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card p-4">
          <h2 className="h-display mb-3 text-lg">Practice in {days} days</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">{PRACTICE.map(([k, l]) => <div key={k} className="flex justify-between gap-2 border-b border-line/40 pb-1"><dt className="text-muted">{l}</dt><dd className="font-semibold tabular-nums">{data.practice[k] ?? 0}</dd></div>)}</dl>
        </section>
        <section className="card p-4">
          <h2 className="h-display mb-3 text-lg">Needs you</h2>
          <ul className="space-y-2 text-sm">
            {([['events', 'Events waiting for approval', '/studio/events'], ['proofs', 'Challenge proofs to review', '/studio/challenges'], ['colleges', 'Guild requests', '/studio/colleges'], ['requested', 'Requested problems (not in the bank)', '/studio/requested'], ['drafts', 'Cosmetic drafts', '/studio/cosmetics']] as const).map(([k, l, to]) => (
              <li key={k}><Link to={to} className="flex items-center justify-between gap-2 hover:text-accent"><span>{l}</span><span className={`chip ${data.todo[k] ? '!border-gold/60 !text-gold' : ''}`}>{data.todo[k]}</span></Link></li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <List title="Most opened questions" rows={data.top_questions.map((q) => [q.title, q.n, `/questions/${q.id}`])} />
        <List title="Biggest guilds" rows={data.guilds.map((g) => [g.short || g.name, g.n])} />
        <List title="Themes in use" rows={data.themes.map((t) => [t.theme, t.n])} />
      </div>

      <MoneyPanel days={days} />
    </div>
  );
}

const Stat = ({ label, value, sub }: { label: string; value: number | string; sub: string }) => (
  <div className="card p-4"><p className="label !mb-1">{label}</p><p className="h-display text-3xl tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{sub}</p></div>
);

/** A small bar chart: one bar per day, the latest day highlighted, the total and the peak in the header. */
function Chart({ title, rows }: { title: string; rows: Day[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n)), total = rows.reduce((s, r) => s + r.n, 0), w = 100 / rows.length;
  return (
    <section className="card p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2><span className="text-xs text-muted">{total} total · peak {max === 1 && !total ? 0 : max}</span></div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={`${title}: ${total} in total`}>
        <line x1="0" y1="39.5" x2="100" y2="39.5" stroke="var(--line)" strokeWidth=".5" vectorEffect="non-scaling-stroke" />
        {rows.map((r, i) => { const h = (r.n / max) * 37; return <rect key={r.day} x={i * w + w * 0.15} y={39.5 - h} width={w * 0.7} height={h} rx=".6" fill={i === rows.length - 1 ? 'var(--gold)' : 'var(--accent)'} opacity={i === rows.length - 1 ? 1 : 0.7}><title>{r.day}: {r.n}</title></rect>; })}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted"><span>{rows[0]?.day.slice(5)}</span><span>today</span></div>
    </section>
  );
}

function List({ title, rows }: { title: string; rows: [string, number, string?][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="card p-4">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {!rows.length ? <p className="text-sm text-muted">Nothing yet.</p> : (
        <ul className="space-y-2 text-sm">{rows.map(([l, n, to]) => (
          <li key={l} className="space-y-1">
            <div className="flex justify-between gap-2"><span className="min-w-0 truncate capitalize">{to ? <Link to={to} className="hover:text-accent">{l}</Link> : l}</span><span className="tabular-nums text-muted">{n}</span></div>
            <div className="h-1.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} /></div>
          </li>
        ))}</ul>
      )}
    </section>
  );
}

/** Revenue, refunds and best sellers: owner only, unlocked with the owner key for this visit (never stored). */
function MoneyPanel({ days }: { days: number }) {
  const { toast } = useSession();
  const [key, setKey] = useState(''), [money, setMoney] = useState<Money | null>(null);
  const open = async () => { try { setMoney(await api<Money>('/admin/insights/money', { body: { key, days } })); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <section className="card p-4">
      <h2 className="h-display mb-3 flex items-center gap-2 text-lg"><PixelIcon name="gem" size={14} className="text-gold" />Money</h2>
      {!money ? (
        <div className="flex flex-wrap items-center gap-2">
          <input className="input !w-64" type="password" autoComplete="off" placeholder="Owner key" value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && key && open()} />
          <button className="btn-primary" disabled={!key} onClick={open}>Show</button>
          <span className="text-xs text-muted">Only the owner sees revenue.</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label={`Revenue · ${days} days`} value={inr(money.revenue)} sub={`${money.payments} payments`} />
            <Stat label="Refunds" value={inr(money.refunds)} sub={`in ${days} days`} />
            <Stat label="All time" value={inr(money.all_time)} sub="all paid payments" />
            <Stat label="Average payment" value={money.payments ? inr(money.revenue / money.payments) : '—'} sub={`in ${days} days`} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <List title="By plan or item" rows={money.by_plan.map((b) => [`${b.plan} · ${inr(b.amount)}`, b.n])} />
            <List title="Best-selling store items" rows={money.top_items.map((i) => [i.name || i.id, i.n])} />
          </div>
          <button className="btn-ghost !min-h-8 !py-1 text-sm" onClick={() => { setMoney(null); setKey(''); }}>Hide</button>
        </div>
      )}
    </section>
  );
}
