import { Component, lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApi, useSession, STATE_META } from '../lib';
import type { QuestionRow, Topic, TopicLink, TopicState } from '../types';
import type { CameraCmd } from './World3D';
import { THEMES } from '../themes';
import { JourneyMap } from '../components/JourneyMap';
import { Scenery } from '../components/Scenery';
import { Bar, Diff, StateMark } from '../components/ui';

const World3D = lazy(() => import('./World3D'));

class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
let gl: boolean | undefined;
/** checked once, the first time a map is shown, and the test context is released straight away */
const webgl = () => gl ??= (() => { try { const c = document.createElement('canvas').getContext('webgl2'); c?.getExtension('WEBGL_lose_context')?.loseContext(); return !!c; } catch { return false; } })();

/** Ambient world for backgrounds (login, onboarding). No landmarks, slow orbit. */
export function AmbientWorld() {
  const { theme, user } = useSession();
  if (!webgl()) return <Scenery />;
  return <GLBoundary fallback={<Scenery />}><Suspense fallback={<Scenery />}><World3D theme={theme} topics={[]} links={[]} ambient reduced={!!user?.reduced_motion} /></Suspense></GLBoundary>;
}

export const Legend = () => (
  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
    {(Object.keys(STATE_META) as TopicState[]).map((s) => <li key={s} className="flex items-center gap-1.5" style={{ color: `var(--st-${s})` }} title={STATE_META[s].desc}>{STATE_META[s].glyph} {STATE_META[s].label}</li>)}
  </ul>
);

/** Region details, docked next to the map (never over it). */
export function RegionPanel({ t, topics, links, platform, onSelect }: { t: Topic; topics: Topic[]; links: TopicLink[]; platform?: number; onSelect: (s: string | null) => void }) {
  const { theme } = useSession();
  const words = THEMES[theme].words;
  const next = useApi<{ items: QuestionRow[] }>(`/questions?topic=${t.slug}&mine=unsolved&limit=3`, [t.slug]).data?.items;
  const due = useApi<{ items: QuestionRow[] }>(`/questions?topic=${t.slug}&mine=due&limit=3`, [t.slug]).data?.items;
  const pre = links.filter((l) => l.to_id === t.id).map((l) => topics.find((x) => x.id === l.from_id)).filter(Boolean) as Topic[];
  const post = links.filter((l) => l.from_id === t.id).map((l) => topics.find((x) => x.id === l.to_id)).filter(Boolean) as Topic[];
  const QLink = ({ q }: { q: QuestionRow }) => {
    const hidden = !!q.variant_title && !q.revealed_at;
    return <Link to={`/questions/${q.id}`} className="flex items-center justify-between gap-2 py-2 text-sm hover:text-accent"><span className="truncate">{hidden ? q.variant_title : q.title}</span><Diff d={q.difficulty} /></Link>;
  };
  return (
    <div className="fade-in" key={t.slug}>
      <div className="flex items-start justify-between gap-3">
        <div><StateMark state={t.state} /><h2 className="h-display mt-1 text-3xl leading-tight">{t.name}</h2></div>
        <button onClick={() => onSelect(null)} className="btn-ghost !min-h-8 !px-2.5" aria-label="Close region">✕</button>
      </div>
      <p className="mt-2 text-sm text-muted">{t.description}</p>
      <div className="ornament my-4" />
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div><dt className="label !mb-0">Solved</dt><dd className="h-display text-2xl">{t.solved}<span className="text-sm text-muted">/{t.total}</span></dd></div>
        <div><dt className="label !mb-0">Due</dt><dd className={`h-display text-2xl ${t.due ? 'text-danger' : ''}`}>{t.due}</dd></div>
        <div title="Problems you solved on LeetCode with this topic's tags (from your linked account)"><dt className="label !mb-0">LeetCode</dt><dd className="h-display text-2xl">{platform ?? '—'}</dd></div>
      </dl>
      <div className="mt-3"><Bar value={t.solved} max={t.total} color={`var(--st-${t.state})`} /></div>
      {due && due.length > 0 && <section className="mt-5"><h3 className="banner">{words.due}</h3><div className="divide-y divide-line/40">{due.map((q) => <QLink key={q.id} q={q} />)}</div></section>}
      <section className="mt-5">
        <h3 className="banner">{words.next}</h3>
        {!next ? <p className="py-2 text-sm text-muted">Reading the trail…</p> : next.length ? <div className="divide-y divide-line/40">{next.map((q) => <QLink key={q.id} q={q} />)}</div>
          : <p className="py-2 text-sm text-muted">{t.total ? 'Every question here is solved. Revisions will bring you back.' : 'No questions published here yet.'}</p>}
      </section>
      {(pre.length > 0 || post.length > 0) && (
        <section className="mt-5 space-y-2 text-sm">
          {pre.length > 0 && <div><span className="label">Builds on</span><div className="flex flex-wrap gap-1.5">{pre.map((p) => <button key={p.slug} className="chip hover:text-text" onClick={() => onSelect(p.slug)}>{p.name}</button>)}</div></div>}
          {post.length > 0 && <div><span className="label">Leads to</span><div className="flex flex-wrap gap-1.5">{post.map((p) => <button key={p.slug} className="chip hover:text-text" onClick={() => onSelect(p.slug)}>{p.name}</button>)}</div></div>}
        </section>
      )}
      <div className="mt-6 flex gap-2">
        {next?.[0] && <Link to={`/questions/${next[0].id}`} className="btn-primary flex-1">Start next</Link>}
        <Link to={`/topics/${t.slug}`} className="btn-ghost flex-1">Open region</Link>
      </div>
    </div>
  );
}

/**
 * Map in a themed frame + a docked side panel. Nothing is drawn on top of the map except
 * its own controls in the frame corners. `children` fill the panel when no region is selected.
 */
export function WorldExplorer({ topics, links, route, selected, onSelect, children, tall, full }: {
  topics: Topic[]; links: TopicLink[]; route: string[]; selected: string | null; onSelect: (s: string | null) => void; children?: ReactNode; tall?: boolean;
  /** full: the map alone fills the screen; regions open from their label's "Open region" action */
  full?: boolean;
}) {
  const nav = useNavigate();
  const { theme, user } = useSession();
  const [cmd, setCmd] = useState<CameraCmd>();
  const [active, setActive] = useState(false); // wheel-zoom only after the map is clicked, so page scrolling never gets hijacked
  const compass = useRef<HTMLSpanElement>(null);
  // the 3D engine (about 280 KB) loads only once the map comes near the screen; until then it costs nothing
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = frame.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const go = (type: CameraCmd['type'], extra: Partial<CameraCmd> = {}) => setCmd({ type, n: Date.now() + Math.random(), ...extra });
  const onKey = (e: KeyboardEvent) => {
    const k: Record<string, () => void> = {
      ArrowLeft: () => go('pan', { dx: -1 }), ArrowRight: () => go('pan', { dx: 1 }), ArrowUp: () => go('pan', { dz: -1 }), ArrowDown: () => go('pan', { dz: 1 }),
      '+': () => go('zoomIn'), '=': () => go('zoomIn'), '-': () => go('zoomOut'), q: () => go('rotL'), e: () => go('rotR'), '0': () => go('home'), Escape: () => onSelect(null),
    };
    if (k[e.key]) { e.preventDefault(); k[e.key](); }
  };
  const platform: Record<string, number> | undefined = user?.platform_stats?.leetcode?.topics;
  const sel = topics.find((t) => t.slug === selected);
  const reduced = !!user?.reduced_motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svg = <div className="absolute inset-0 grid place-items-center p-4"><div className="aspect-[5/3] h-full max-w-full"><JourneyMap topics={topics} links={links} route={route} selected={selected} onSelect={onSelect} /></div></div>;
  const h = full ? 'lg:h-[calc(100svh-150px)]' : tall ? 'lg:h-[min(78vh,820px)]' : 'lg:h-[min(64vh,640px)]';

  return (
    <div className={full ? '' : 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]'}>
      <div ref={frame} className={`world-frame relative overflow-hidden ${full ? 'h-[calc(100svh-170px)] min-h-[420px]' : 'h-[58vh] min-h-[380px]'} ${h}`}>
        <div className="absolute inset-0 outline-none" tabIndex={0} onKeyDown={onKey} onPointerDown={() => setActive(true)} onPointerLeave={() => setActive(false)} onBlur={() => setActive(false)} aria-label="Journey map. Arrow keys pan, plus and minus zoom, Q and E rotate, 0 resets the view.">
          {webgl() && !near ? <div className="absolute inset-0 grid place-items-center text-sm text-muted">Drawing the continent…</div> : webgl() ? (
            <GLBoundary fallback={svg}>
              <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-sm text-muted">Drawing the continent…</div>}>
                <World3D theme={theme} topics={topics} links={links} route={route} selected={selected} onSelect={onSelect} reduced={reduced} platform={platform} cmd={cmd} compass={compass} wheel={active} onOpen={(s) => nav(`/topics/${s}`)} />
              </Suspense>
            </GLBoundary>
          ) : svg}
        </div>
        <span className="world-frame-title">{THEMES[theme].words.world}</span>
        <div className="absolute bottom-3 right-3 z-10 flex flex-col items-center gap-2">
          <button className="world-compass" onClick={() => { onSelect(null); go('home'); }} title="Reset view (0)" aria-label="Reset view">
            <span ref={compass} className="block h-full w-full"><svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden>
              <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeOpacity=".35" /><circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeOpacity=".2" strokeDasharray="1 3" />
              <path d="M32 4 L37 32 L32 60 L27 32Z" fill="currentColor" fillOpacity=".25" /><path d="M32 4 L37 32 L27 32Z" fill="var(--accent)" /><path d="M4 32 L32 28 L60 32 L32 36Z" fill="currentColor" fillOpacity=".18" />
              <text x="32" y="16" textAnchor="middle" fontSize="7" fill="currentColor" fontFamily="var(--font-display)">N</text></svg></span>
          </button>
          <div className="world-pad">
            <button onClick={() => go('zoomIn')} aria-label="Zoom in" title="Zoom in (+)">+</button>
            <button onClick={() => go('zoomOut')} aria-label="Zoom out" title="Zoom out (−)">−</button>
            <button onClick={() => go('rotL')} aria-label="Turn left" title="Turn left (Q)">↺</button>
            <button onClick={() => go('rotR')} aria-label="Turn right" title="Turn right (E)">↻</button>
          </div>
        </div>
        {full && sel && (
          // details for the focused region live in the map's own bottom bar, never over page text
          <div className="world-regionbar fade-in" role="status">
            <span className="rb-info min-w-0 flex-1"><span className="h-display block truncate text-lg leading-tight">{sel.name}</span>
              <span className="text-xs text-muted">{STATE_META[sel.state].label} · {sel.solved}/{sel.total} solved{sel.due ? ` · ${sel.due} due` : ''}{platform?.[sel.slug] ? ` · LeetCode ${platform[sel.slug]}` : ''}</span></span>
            <button className="rb-open btn-primary !min-h-9 whitespace-nowrap" onClick={() => nav(`/topics/${sel.slug}`)}>Open region →</button>
            <button className="rb-close btn-ghost !min-h-9 !px-3" onClick={() => onSelect(null)} aria-label="Close">✕</button>
          </div>
        )}
        <p className={`world-hint absolute bottom-3 left-3 z-10 hidden ${full && sel ? "" : "md:block"}`}>{active ? 'Drag to move · right-drag to turn · scroll to zoom' : 'Click the map to use scroll-zoom · drag to move · click a landmark'}</p>
      </div>
      {!full && (
        <aside className={`journal scroll-theme overflow-y-auto p-5 ${h}`} aria-live="polite">
          {sel ? <RegionPanel t={sel} topics={topics} links={links} platform={platform?.[sel.slug]} onSelect={onSelect} /> : children}
        </aside>
      )}
    </div>
  );
}
