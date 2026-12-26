import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi } from '../lib';
import type { Collection, Progress, Question, QuestionRow, Topic, Variant } from '../types';
import { PixelIcon } from '../components/Icons';
import { Perch } from '../components/ThemeArt';
import { Diff, ErrorBox, Loading, StatusPill } from '../components/ui';
import { Select } from '../components/Select';

const TABS: [string, string, 'map' | 'flame' | 'star' | 'hourglass'][] = [['', 'All quests', 'map'], ['unsolved', 'To do', 'flame'], ['solved', 'Solved', 'star'], ['due', 'Revisit', 'hourglass']];
const PAGE = 40;

/** First ~520 chars of the text the learner will read first (scenario if hidden, else statement). */
function Preview({ id }: { id: number }) {
  const { data, loading, status } = useApi<{ question: Question; variants: Variant[]; progress: Progress | null }>(`/questions/${id}?peek=1`, [id]);
  if (status === 402) return (
    <div className="fade-in grid h-full place-items-center p-8 text-center">
      <div><span className="premium-gem mx-auto"><PixelIcon name="gem" size={34} /></span><p className="eyebrow mt-4">Premium exclusive</p>
        <p className="h-display mt-1 text-xl">Part of the exclusive OA pack</p><p className="mt-2 text-sm text-muted">Detailed scenarios for frequently-seen patterns.</p>
        <Link to="/premium" className="btn-primary mt-5">See Premium</Link></div>
    </div>
  );
  if (loading && !data) return <div className="p-8"><Loading label="Unrolling the scroll…" /></div>;
  if (!data) return null;
  const { question: q, variants, progress } = data;
  const hidden = variants.length > 0 && !progress?.revealed_at;
  const v = variants[0];
  const text = ((hidden || !q.statement) && v ? `${v.scenario}\n\n${v.statement}` : q.statement || 'The original statement is on its source site.').trim();
  return (
    <div className="fade-in flex h-full flex-col" key={id}>
      <div className="border-b border-line/50 p-6">
        <p className="eyebrow">{hidden ? 'Scenario · pattern hidden' : q.topic || 'Unassigned region'}</p>
        <h2 className="h-display mt-2 text-2xl leading-snug">{hidden ? v.title : q.title}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3"><Diff d={q.difficulty} /><StatusPill s={progress?.status ?? null} imported={progress?.imported_accepted} />
          {variants.length > 0 && <span className="text-xs text-muted">{variants.length} scenario{variants.length > 1 ? 's' : ''}</span>}</div>
      </div>
      <div className="quest-preview relative min-h-0 flex-1 overflow-hidden p-6">
        <p className="reading whitespace-pre-line text-[0.95rem] text-text/85">{text.slice(0, 520)}{text.length > 520 ? '…' : ''}</p>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line/50 p-5">
        <Link to={`/questions/${id}`} className="btn-primary flex-1"><PixelIcon name="arrow" size={14} /> Begin quest</Link>
        <a href={`/questions/${id}`} target="_blank" rel="noreferrer" className="btn-ghost" title="Open in a new tab">New tab ↗</a>
        {!hidden && q.source_url && <a href={q.source_url} target="_blank" rel="noreferrer" className="btn-ghost">Source ↗</a>}
      </div>
    </div>
  );
}

/** Quest Log: search on top, the list on the left, a readable preview on the right. */
export default function Bank() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [more, setMore] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [sel, setSel] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const topics = useApi<{ topics: Topic[] }>('/topics').data?.topics || [];
  const cols = useApi<Collection[]>('/collections').data || [];
  const qs = useMemo(() => { const p = new URLSearchParams(params); p.set('limit', String(limit)); return p.toString(); }, [params, limit]);
  const { data, error, loading, reload } = useApi<{ items: QuestionRow[]; total: number }>(`/questions?${qs}`, [qs]);

  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); setLimit(PAGE); };
  useEffect(() => { const t = setTimeout(() => q !== (params.get('q') || '') && set('q', q), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (data?.items.length && !data.items.some((x) => x.id === sel)) setSel(data.items[0].id); }, [data]);
  const items = data?.items || [];
  const extra = ['topic', 'difficulty', 'source', 'collection', 'sort'].filter((k) => params.get(k)).length;

  // On desktop the list and preview fill exactly the space left in the window, so the page itself never
  // scrolls: the heading and filters stay in view, only the list scrolls, and "Begin quest" is always visible.
  const paneRef = useRef<HTMLDivElement>(null);
  const [paneH, setPaneH] = useState<number | undefined>();
  useLayoutEffect(() => {
    const fit = () => {
      const el = paneRef.current;
      if (!el || window.innerWidth < 1024) return setPaneH(undefined);
      const top = el.getBoundingClientRect().top + window.scrollY;
      setPaneH(Math.max(280, Math.floor(window.innerHeight - top - 100))); // room for the key hint and page padding
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [more, !!data, !!items.length]);

  const onKey = (e: KeyboardEvent) => {
    const i = items.findIndex((x) => x.id === sel);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = items[Math.min(items.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      if (n) { setSel(n.id); listRef.current?.querySelector(`[data-id="${n.id}"]`)?.scrollIntoView({ block: 'nearest' }); }
    }
    if (e.key === 'Enter' && sel) nav(`/questions/${sel}`);
  };
  const Sel = ({ k, label, opts }: { k: string; label: string; opts: [string, string][] }) => (
    <label className="min-w-[10rem] flex-1"><span className="label">{label}</span>
      <Select className="input" value={params.get(k) || ''} onChange={(e) => set(k, e.target.value)}>
        <option value="">Any</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
    </label>
  );

  return (
    <div className="fade-in">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Quest log</p><h1 className="h-display mt-1 text-3xl md:text-4xl">Every landmark, one search away</h1></div>
        {data && <span className="text-sm text-muted">{data.total} quest{data.total === 1 ? '' : 's'}</span>}
      </header>

      <div className="quest-search mb-4 flex items-center gap-3 px-4">
        <PixelIcon name="lens" size={18} className="text-gold" />
        <input className="h-12 flex-1 bg-transparent text-base outline-none placeholder:text-muted/70" placeholder="Search by title, tag or words in the problem…" value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} aria-label="Search quests" />
        {q && <button className="text-xs text-muted hover:text-text" onClick={() => setQ('')}>Clear</button>}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="quest-tabs" role="tablist">
          {TABS.map(([v, l, ic]) => <button key={v} role="tab" aria-selected={(params.get('mine') || '') === v} onClick={() => set('mine', v)}><PixelIcon name={ic} size={13} className="mr-1.5" />{l}</button>)}
        </div>
        <div className="quest-tabs" role="group" aria-label="Difficulty">
          {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
            <button key={d} aria-pressed={params.get('difficulty') === d} onClick={() => set('difficulty', params.get('difficulty') === d ? '' : d)} title={d}><Diff d={d} /></button>
          ))}
        </div>
        <button className={`btn-ghost !min-h-9 ${extra ? '!border-gold/60' : ''}`} onClick={() => setMore(!more)} aria-expanded={more}>More filters{extra ? ` · ${extra}` : ''}</button>
        {[...params.keys()].length > 0 && <button className="text-xs text-muted hover:text-text" onClick={() => { setQ(''); setParams({}, { replace: true }); }}>Reset</button>}
      </div>
      {more && (
        <div className="journal fade-in mb-5 flex flex-wrap gap-3 p-4">
          <Sel k="topic" label="Region" opts={topics.map((t) => [t.slug, t.name])} />
          <Sel k="source" label="Source" opts={[['leetcode', 'LeetCode'], ['codeforces', 'Codeforces'], ['original', 'Original / company']]} />
          <Sel k="collection" label="Collection" opts={cols.map((c) => [String(c.id), c.name])} />
          <Sel k="sort" label="Order" opts={[['difficulty', 'Difficulty'], ['title', 'Title A–Z'], ['recent', 'Recently added'], ['visited', 'Recently visited']]} />
        </div>
      )}

      {error ? <ErrorBox msg={error} retry={reload} /> : !data ? <Loading /> : !items.length ? (
        <div className="journal p-10 text-center"><PixelIcon name="map" size={40} className="mx-auto text-muted" /><p className="h-display mt-4 text-xl">No quests match</p><p className="mt-1 text-sm text-muted">Try fewer filters or a broader word.</p></div>
      ) : (
        <div ref={paneRef} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <div className="perch-host"><Perch kind={0} />
          <div className="journal flex flex-col overflow-hidden" style={paneH ? { height: paneH } : undefined}>
            <ul ref={listRef} className={`quest-list scroll-theme min-h-0 flex-1 overflow-y-auto ${paneH ? '' : 'max-h-[68vh]'} ${loading ? 'opacity-60' : ''}`} role="listbox" aria-label="Quests" tabIndex={0} onKeyDown={onKey}
              aria-activedescendant={sel ? `quest-${sel}` : undefined}>
              {items.map((x) => {
                const hidden = !!x.variant_title && !x.revealed_at;
                return (
                  <li key={x.id} id={`quest-${x.id}`} data-id={x.id} role="option" aria-selected={sel === x.id}
                    onClick={() => (window.innerWidth < 1024 ? nav(`/questions/${x.id}`) : setSel(x.id))} onDoubleClick={() => nav(`/questions/${x.id}`)}
                    className="quest-row">
                    <span className={`quest-mark state-${x.status || 'none'} ${x.premium ? 'is-premium' : ''}`} aria-hidden><PixelIcon name={x.premium ? 'gem' : x.status?.startsWith('solved') || x.status === 'mastered' ? 'star' : x.revision_due ? 'hourglass' : hidden ? 'lens' : 'tome'} size={14} /></span>
                    <span className="min-w-0 flex-1">
                      {/* a real link: Ctrl/⌘/middle-click opens the quest in a new tab, a plain click previews it */}
                      <Link to={`/questions/${x.id}`} className="block truncate font-medium hover:text-accent"
                        onClick={(e) => { if (!(e.ctrlKey || e.metaKey || e.shiftKey) && window.innerWidth >= 1024) { e.preventDefault(); setSel(x.id); } }}>
                        {hidden ? x.variant_title : x.title}
                      </Link>
                      <span className="block truncate text-xs text-muted">{x.premium ? <span className="text-gold">Premium · </span> : null}{hidden ? 'Pattern hidden' : x.topic || 'Unassigned'}{x.imported_accepted ? ' · synced' : ''}</span>
                    </span>
                    <Diff d={x.difficulty} />
                  </li>
                );
              })}
            </ul>
            {data.total > items.length && <button className="w-full shrink-0 border-t border-line/50 py-3 text-sm text-muted hover:text-text" onClick={() => setLimit(limit + PAGE)}>Show more ({data.total - items.length} left)</button>}
          </div></div>
          <div className="journal hidden h-[68vh] overflow-hidden lg:block" style={paneH ? { height: paneH } : undefined}>{sel && <Preview id={sel} />}</div>
        </div>
      )}
      <p className="mt-4 hidden text-xs text-muted lg:block">↑ ↓ move through quests · Enter or double-click to begin · Ctrl-click a title to open it in a new tab</p>
    </div>
  );
}
