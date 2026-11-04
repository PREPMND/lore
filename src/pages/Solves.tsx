import { AiScenarioButton } from './Ai';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession, relDays } from '../lib';
import type { PlatformStats, User } from '../types';
import { Diff, Empty, ErrorBox, Loading, PageHead } from '../components/ui';

export interface Solve {
  source: string; slug: string; title: string; first_solved: number; last_solved: number; question_id: number | null;
  reviews: number; difficulty?: string; topic?: string; status?: string; due?: string | null; variants?: number;
}
export const solveUrl = (s: Pick<Solve, 'source' | 'slug'>) =>
  s.source === 'leetcode' ? `https://leetcode.com/problems/${s.slug}/` : `https://codeforces.com/problemset/problem/${s.slug.replace(/[A-Z]\d?$/, '')}/${s.slug.match(/[A-Z]\d?$/)?.[0]}`;
const ago = (unix: number) => {
  const d = Math.floor((Date.now() / 1000 - unix) / 86400);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : new Date(unix * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

/** Pull the latest accepted problems from linked accounts. Only runs when pressed. */
export function SyncButton({ onSynced, className = 'btn-primary' }: { onSynced?: () => void; className?: string }) {
  const { user, setUser, toast } = useSession();
  const [busy, setBusy] = useState(false);
  if (!user?.lc_username && !user?.cf_handle) return <Link to="/settings" className="btn-ghost">Link LeetCode / Codeforces</Link>;
  const sync = async () => {
    setBusy(true);
    try {
      const s = await api<PlatformStats & { added?: number; history?: number }>('/me/sync', { method: 'POST' });
      setUser({ ...(user as User), platform_stats: s });
      const errs = Object.values(s.errors || {});
      toast(errs.length ? errs.join(' ') : `Synced. ${s.added ?? 0} new solve${s.added === 1 ? '' : 's'}, ${s.history ?? 0} in your log.`, errs.length ? 'err' : 'ok');
      onSynced?.();
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return <button className={className} onClick={sync} disabled={busy}>{busy ? 'Syncing…' : 'Sync now'}</button>;
}

/** One-tap review: records the outcome and pushes the next review out by the spacing rule. */
export function ReviewButtons({ s, onDone }: { s: Pick<Solve, 'source' | 'slug' | 'title'>; onDone: () => void }) {
  const { toast } = useSession();
  const review = async (outcome: string) => {
    try { const r = await api('/me/solves/review', { body: { source: s.source, slug: s.slug, outcome } }); toast(`${s.title}: next review in ${r.next_in_days} day${r.next_in_days > 1 ? 's' : ''}.`); onDone(); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  return (
    <span className="flex gap-1">
      {[['clean', 'Clean', 'Solved it cleanly again'], ['struggled', 'Struggled', 'Got there with effort'], ['failed', 'Failed', 'Could not solve it']].map(([k, l, t]) => (
        <button key={k} title={t} onClick={() => review(k)} className="btn-ghost !min-h-8 !px-2.5 !text-xs">{l}</button>
      ))}
    </span>
  );
}

const FILTERS: [string, string][] = [['', 'All'], ['unscheduled', 'Not in checklist'], ['scheduled', 'In checklist'], ['due', 'Due now']];

export default function Solves() {
  const { user, toast } = useSession();
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const { data, error, loading, reload } = useApi<{ items: Solve[]; total: number; due: number; unscheduled: number }>(`/me/solves?filter=${filter}`, [filter]);
  const key = (s: Solve) => `${s.source}:${s.slug}`;
  const items = useMemo(() => (data?.items || []).filter((s) => !q || s.title.toLowerCase().includes(q.toLowerCase())), [data, q]);
  const stats = user?.platform_stats;

  const schedule = async (days: number | null) => {
    const keys = items.filter((s) => picked.has(key(s))).map((s) => ({ source: s.source, slug: s.slug }));
    try {
      const r = await api('/me/solves/schedule', { body: { keys, days } });
      toast(days === null ? `Removed ${r.updated} from the checklist.` : `Added ${r.updated} to your revision checklist${days ? `, first review in ${days} days` : ', due today'}.`);
      setPicked(new Set()); reload();
    } catch (e: any) { toast(e.message, 'err'); }
  };
  const allPicked = items.length > 0 && items.every((s) => picked.has(key(s)));

  return (
    <div className="fade-in">
      <PageHead eyebrow="Solved log" title="What you have already solved" icon="ledger">
        <SyncButton onSynced={reload} />
      </PageHead>
      <p className="-mt-3 mb-6 max-w-3xl text-sm text-muted">
        Every accepted problem from your linked accounts is saved here and kept. LeetCode only shows your latest ~50 accepted problems publicly, so press <span className="text-text">Sync now</span> after a session and your history keeps growing.
        Tick problems to turn them into a revision checklist; each review is one tap. Problems that are in our bank show their practice scenarios;
        scenarios for the rest are being added (AI-generated scenarios for any problem are planned as a premium option).
        {stats?.synced_at && <> Last synced {new Date(stats.synced_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.</>}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-theme border border-line p-0.5 text-sm" role="tablist">
          {FILTERS.map(([v, l]) => (
            <button key={v} role="tab" aria-selected={filter === v} onClick={() => { setFilter(v); setPicked(new Set()); }} className={`rounded-theme px-3 py-1.5 ${filter === v ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'}`}>
              {l}{v === 'due' && data?.due ? <span className="ml-1 text-danger">{data.due}</span> : v === 'unscheduled' && data ? <span className="ml-1 text-muted">{data.unscheduled}</span> : null}
            </button>
          ))}
        </div>
        <input className="input max-w-xs" placeholder="Filter by title…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter solved problems" />
      </div>

      {picked.size > 0 && (
        <div className="journal sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
          <span className="mr-auto">{picked.size} selected</span>
          <span className="text-muted">Add to revision:</span>
          <button className="btn-primary !min-h-8" onClick={() => schedule(0)}>Today</button>
          <button className="btn-ghost !min-h-8" onClick={() => schedule(3)}>In 3 days</button>
          <button className="btn-ghost !min-h-8" onClick={() => schedule(7)}>In a week</button>
          <button className="btn-ghost !min-h-8" onClick={() => schedule(null)}>Remove from checklist</button>
        </div>
      )}

      {error ? <ErrorBox msg={error} retry={reload} /> : !data ? <Loading /> : !data.total ? (
        <Empty title="Your log is empty" action={<SyncButton onSynced={reload} />}>Link your LeetCode or Codeforces account in Settings, then sync to bring in what you have already solved.</Empty>
      ) : !items.length ? <p className="card p-6 text-sm text-muted">Nothing matches this filter.</p> : (
        <div className="journal overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line/50 px-4 py-2.5 text-xs text-muted">
            <input type="checkbox" className="accent-[var(--accent)]" checked={allPicked} aria-label="Select all"
              onChange={() => setPicked(allPicked ? new Set() : new Set(items.map(key)))} />
            <span>{items.length} problem{items.length === 1 ? '' : 's'}</span>
          </div>
          <ul className="divide-y divide-line/40">
            {items.map((s) => {
              const due = s.due && s.due <= new Date().toISOString().slice(0, 10);
              return (
                <li key={key(s)} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${picked.has(key(s)) ? 'bg-surface-2/60' : ''}`}>
                  <input type="checkbox" className="accent-[var(--accent)]" checked={picked.has(key(s))} aria-label={`Select ${s.title}`}
                    onChange={() => { const n = new Set(picked); n.has(key(s)) ? n.delete(key(s)) : n.add(key(s)); setPicked(n); }} />
                  <span className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] sm:basis-0">
                    {s.question_id ? <Link to={`/questions/${s.question_id}`} className="font-medium hover:text-accent">{s.title}</Link>
                      : <a href={solveUrl(s)} target="_blank" rel="noreferrer" className="font-medium hover:text-accent">{s.title} ↗</a>}
                    <span className="block text-xs text-muted">{s.source === 'leetcode' ? 'LeetCode' : 'Codeforces'} · solved {ago(s.last_solved)}{s.topic ? ` · ${s.topic}` : ''}{s.reviews ? ` · reviewed ${s.reviews}×` : ''}</span>
                  </span>
                  {s.question_id && (s.variants ?? 0) > 0
                    ? <Link to={`/questions/${s.question_id}`} className="chip !border-gold/60 !text-gold hover:!text-text" title="Practise this pattern through an original OA-style scenario">Practice scenario →</Link>
                    : s.question_id ? <span className="chip opacity-70" title="In the bank, no scenario written yet">in bank</span>
                    : <span className="chip opacity-60" title="Not in the question bank yet; it links straight to the source">source only</span>}
                  {!s.question_id && user?.role === 'admin' && <Link className="chip hover:text-text" to={`/studio/new?${new URLSearchParams({ source: s.source, source_id: s.slug, title: s.title, url: solveUrl(s) })}`}>+ Add to bank</Link>}
                  {s.difficulty && <Diff d={s.difficulty} />}
                  {s.due ? <span className={`chip ${due ? '!border-danger/60 !text-danger' : ''}`}>{due ? relDays(s.due) : `review ${relDays(s.due)}`}</span> : <span className="chip opacity-60">not in checklist</span>}
                  {due && <ReviewButtons s={s} onDone={reload} />}
                  <AiScenarioButton source={s.source} slug={s.slug} />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
