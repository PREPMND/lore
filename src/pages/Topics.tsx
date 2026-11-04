import { Link, useParams } from 'react-router-dom';
import { useApi, STATE_META } from '../lib';
import type { QuestionRow, Topic } from '../types';
import { THEMES } from '../themes';
import { useSession } from '../lib';
import { Scenery } from '../components/Scenery';
import { QuestionCard } from '../components/QuestionCard';
import { Bar, Empty, ErrorBox, Loading, PageHead, StateMark } from '../components/ui';

export function TopicsPage() {
  const { data, error, loading, reload } = useApi<{ topics: Topic[] }>('/topics');
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return (
    <div className="fade-in">
      <PageHead eyebrow="Regions" title="Topics" icon="peaks" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data!.topics.map((t) => (
          <Link key={t.id} to={`/topics/${t.slug}`} className="card group p-5 transition-colors hover:border-accent/50 hover:bg-surface-2">
            <div className="flex items-start justify-between gap-2"><h2 className="h-display text-xl group-hover:text-accent">{t.name}</h2><StateMark state={t.state} /></div>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{t.description}</p>
            <div className="mt-4 flex items-center gap-3 text-xs text-muted"><Bar value={t.solved} max={t.total} color={`var(--st-${t.state})`} /><span className="shrink-0">{t.solved}/{t.total}</span></div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function TopicPage() {
  const { slug } = useParams();
  const { theme } = useSession();
  const { data, error, loading, reload } = useApi<{ topic: Topic; linked: { slug: string; name: string; rel: string }[]; questions: QuestionRow[] }>(`/topics/${slug}`, [slug]);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { topic: t, linked, questions } = data!;
  const art = t.image_url || THEMES[theme].topics?.[t.slug];
  const pre = linked.filter((l) => l.rel === 'prerequisite'), next = linked.filter((l) => l.rel !== 'prerequisite');
  return (
    <div className="fade-in">
      <section className="card relative mb-6 overflow-hidden">
        <div className="absolute inset-0 opacity-70">{art ? <img src={art} alt="" className="h-full w-full object-cover" /> : <Scenery />}</div>
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-bg/20" />
        <div className="relative p-6 md:p-10">
          <nav className="mb-3 text-xs text-muted"><Link to={`/map?t=${t.slug}`} className="hover:text-text">← Back to map</Link></nav>
          <StateMark state={t.state} />
          <h1 className="h-display mt-1 text-4xl">{t.name}</h1>
          <p className="mt-2 max-w-xl text-muted">{t.description}</p>
          <div className="mt-5 flex max-w-sm items-center gap-3 text-sm"><Bar value={t.solved} max={t.total} color={`var(--st-${t.state})`} /><span className="shrink-0 text-muted">{t.solved} of {t.total} solved{t.due ? ` · ${t.due} due` : ''}</span></div>
          <p className="mt-2 text-xs text-muted">{STATE_META[t.state].desc}.</p>
        </div>
      </section>
      {(pre.length > 0 || next.length > 0) && (
        <div className="mb-6 flex flex-wrap gap-6 text-sm">
          {pre.length > 0 && <div><p className="label">Builds on</p><div className="flex flex-wrap gap-1.5">{pre.map((l) => <Link key={l.slug} to={`/topics/${l.slug}`} className="chip hover:text-text">{l.name}</Link>)}</div></div>}
          {next.length > 0 && <div><p className="label">Leads to</p><div className="flex flex-wrap gap-1.5">{next.map((l) => <Link key={l.slug} to={`/topics/${l.slug}`} className="chip hover:text-text">{l.name}</Link>)}</div></div>}
        </div>
      )}
      {questions.length ? (
        <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3">{questions.map((q) => <QuestionCard key={q.id} q={q} />)}</div>
      ) : <Empty title="No landmarks charted here yet">Questions published to this topic in the Question Studio will appear here.</Empty>}
    </div>
  );
}
export { PageHead };
