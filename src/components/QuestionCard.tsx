import { Link } from 'react-router-dom';
import type { QuestionRow } from '../types';
import { relDays } from '../lib';
import { Diff, StatusPill } from './ui';

/** Fixed-shape card: two-line title, one meta line, one status row, so every card in a grid is the same height.
 *  Unrevealed questions with scenarios show the scenario title and keep the canonical name and pattern hidden. */
export function QuestionCard({ q, extra }: { q: QuestionRow; extra?: React.ReactNode }) {
  const hidden = !!q.variant_title && !q.revealed_at;
  return (
    <div className="card group relative flex h-full min-h-[148px] flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-accent/60">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/questions/${q.id}`} className="line-clamp-2 min-h-[2.6em] font-display text-[1.05rem] font-semibold leading-[1.3] after:absolute after:inset-0 group-hover:text-accent">
          {hidden ? q.variant_title : q.title}
        </Link>
        <Diff d={q.difficulty} />
      </div>
      <p className="mt-1.5 truncate text-xs text-muted">
        {hidden ? 'Pattern hidden until you reveal' : q.topic || 'Unassigned topic'}
        {q.variant_count > 0 && !hidden && ` · ${q.variant_count} scenario${q.variant_count > 1 ? 's' : ''}`}
      </p>
      <div className="relative z-10 mt-auto flex min-h-7 items-center justify-between gap-2 pt-3">
        <StatusPill s={q.status} imported={q.imported_accepted} />
        {q.revision_due && <span className="text-xs text-muted">Revision {relDays(q.revision_due)}</span>}
        {extra}
      </div>
    </div>
  );
}
