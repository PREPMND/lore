import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Diff } from './ui';
import { PixelIcon } from './Icons';

export interface QuestPick { id: number | string; title: string; difficulty: string; topic: string | null; reason: string; href?: string }

/**
 * A small fixed window of picks: 4 rows (5 on large screens), each with room to breathe. Shuffle shows the next set
 * instead of scrolling. Rows open the question, or call onPick (the interviewer's picker uses that).
 */
export function QuestBox({ title, items, loading, empty = 'Nothing to suggest right now.', onPick, pickLabel = 'Open', icon = 'compass', action, rows }: {
  title: string; items: QuestPick[] | undefined; loading?: boolean; empty?: string; onPick?: (q: QuestPick) => void; pickLabel?: string; icon?: 'compass' | 'target' | 'stopwatch' | 'star'; action?: ReactNode; rows?: number;
}) {
  const [page, setPage] = useState(0);
  const [topic, setTopic] = useState(''), [diff, setDiff] = useState('');
  const list = useMemo(() => (items || []).filter((q) => (!topic || q.topic === topic) && (!diff || q.difficulty === diff)), [items, topic, diff]);
  const topics = useMemo(() => [...new Set((items || []).map((q) => q.topic).filter(Boolean))].slice(0, 6) as string[], [items]);
  const per = rows || (typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches ? 5 : 4);
  const pages = Math.max(1, Math.ceil(list.length / per));
  const shown = list.slice((page % pages) * per, (page % pages) * per + per);
  const chip = (on: boolean) => `qb-chip ${on ? 'is-on' : ''}`;
  return (
    <section className="qb card" aria-label={title} style={{ ['--rows' as string]: per }}>
      <header className="qb-head">
        <h2 className="h-display flex min-w-0 items-center gap-2 text-lg"><PixelIcon name={icon} size={16} className="shrink-0 text-gold" /><span className="truncate">{title}</span></h2>
        <span className="flex items-center gap-2">{action}<button type="button" className="btn-ghost !min-h-9 !px-3 !py-1 text-sm" onClick={() => setPage((p) => p + 1)} disabled={pages < 2}><PixelIcon name="spark" size={12} />Shuffle</button></span>
      </header>
      {(topics.length > 1 || (items?.length || 0) > per) && (
        <div className="qb-filters" role="toolbar" aria-label="Filter picks">
          {['Easy', 'Medium', 'Hard'].map((d) => <button key={d} type="button" className={chip(diff === d)} aria-pressed={diff === d} onClick={() => { setDiff(diff === d ? '' : d); setPage(0); }}>{d}</button>)}
          <span className="qb-sep" aria-hidden />
          {topics.map((t) => <button key={t} type="button" className={chip(topic === t)} aria-pressed={topic === t} onClick={() => { setTopic(topic === t ? '' : t); setPage(0); }}>{t}</button>)}
        </div>
      )}
      <ol className="qb-list">
        {loading && !items ? Array.from({ length: per }, (_, i) => <li key={i} className="qb-row is-ghost" aria-hidden />) : !shown.length ? <li className="qb-empty">{empty}</li> : shown.map((q) => {
          const body = (
            <>
              <span className="min-w-0">
                <span className="qb-title" title={q.title}>{q.title}</span>
                <span className="qb-meta"><Diff d={q.difficulty} />{q.topic && <span className="qb-topic">{q.topic}</span>}</span>
                <span className="qb-reason">{q.reason}</span>
              </span>
              <span className="qb-open">{pickLabel}<PixelIcon name="chevronR" size={11} /></span>
            </>
          );
          return <li key={q.id}>{onPick ? <button type="button" className="qb-row" onClick={() => onPick(q)}>{body}</button> : q.href ? <a href={q.href} target="_blank" rel="noreferrer" className="qb-row">{body}</a> : <Link to={`/questions/${q.id}`} className="qb-row">{body}</Link>}</li>;
        })}
      </ol>
    </section>
  );
}
