import { Link } from 'react-router-dom';
import { useApi, STATE_META } from '../lib';
import type { Activity, Topic, TopicState } from '../types';
import { Scenery } from '../components/Scenery';
import { ActivityList } from './Dashboard';
import { ErrorBox, Loading, PageHead, StateMark } from '../components/ui';

const MILESTONES = [1, 10, 25, 50, 100, 150, 250];

export default function ProgressPage() {
  const dash = useApi<any>('/dashboard');
  const act = useApi<Activity[]>('/activity');
  if (dash.loading && !dash.data) return <Loading />;
  if (dash.error) return <ErrorBox msg={dash.error} retry={dash.reload} />;
  const topics: Topic[] = dash.data.topics, c = dash.data.counts;
  const solved = (c.independent ?? 0) + (c.hints ?? 0);
  const reached = MILESTONES.filter((m) => solved >= m), next = MILESTONES.find((m) => solved < m);
  const groups = (Object.keys(STATE_META) as TopicState[]).map((s) => [s, topics.filter((t) => t.state === s)] as const);

  return (
    <div className="fade-in space-y-8">
      <PageHead eyebrow="Field report" title="Progress" icon="banner" />
      <section className="card relative overflow-hidden">
        <div className="absolute inset-0 opacity-50"><Scenery slot="milestone" /></div>
        <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/85 to-transparent" />
        <div className="relative p-6 md:p-8">
          <p className="eyebrow">Milestones</p>
          <p className="h-display mt-1 text-2xl">{reached.length ? `${reached[reached.length - 1]} problem${reached[reached.length - 1] > 1 ? 's' : ''} solved — waypoint reached.` : 'No waypoints yet.'}</p>
          <p className="mt-1 text-sm text-muted">Counts questions you marked solved (independently or with hints). {next && `${next - solved} more to reach ${next}.`}</p>
          <ol className="mt-5 flex flex-wrap gap-2">
            {MILESTONES.map((m) => <li key={m} className={`chip ${solved >= m ? 'border-gold/60 text-gold' : ''}`}>{solved >= m ? '▲' : '△'} {m}</li>)}
          </ol>
        </div>
      </section>

      <section>
        <h2 className="h-display mb-1 text-xl">Topic comparison</h2>
        <p className="mb-4 text-sm text-muted">Each bar shows solved (solid) and touched-but-unsolved (faint) questions against the total published in that topic.</p>
        <div className="card divide-y divide-line/40">
          {topics.map((t) => (
            <Link key={t.id} to={`/topics/${t.slug}`} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-4 px-4 py-2.5 hover:bg-surface-2 sm:grid-cols-[12rem_1fr_8rem_6rem]">
              <span className="truncate text-sm">{t.name}</span>
              <div className="relative h-2 overflow-hidden rounded-full bg-line/50">
                <div className="absolute inset-y-0 left-0 opacity-30" style={{ width: `${t.total ? (t.touched / t.total) * 100 : 0}%`, background: `var(--st-${t.state})` }} />
                <div className="absolute inset-y-0 left-0" style={{ width: `${t.total ? (t.solved / t.total) * 100 : 0}%`, background: `var(--st-${t.state})` }} />
              </div>
              <span className="text-right text-xs text-muted">{t.solved}/{t.total}{t.due ? ` · ${t.due} due` : ''}</span>
              <span className="hidden sm:block"><StateMark state={t.state} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {groups.map(([s, ts]) => (
          <div key={s} className="card p-4">
            <StateMark state={s} />
            <p className="h-display mt-1 text-2xl">{ts.length}</p>
            <p className="mt-1 text-xs text-muted">{STATE_META[s].desc}</p>
          </div>
        ))}
      </section>

      <section className="card p-5">
        <p className="eyebrow mb-2">Activity log</p>
        {act.data ? <ActivityList items={act.data} /> : <Loading />}
      </section>
    </div>
  );
}
