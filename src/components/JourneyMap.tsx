import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Topic, TopicLink } from '../types';
import { STATE_META } from '../lib';
import { rng, smooth, contours } from '../svg';
import { Bar, StateMark } from './ui';

const W = 1000, H = 600;
const pos = (t: Topic) => [t.map_x * W / 100, t.map_y * H / 100];

/** The interactive atlas. Regions, prerequisite roads, and the learner's recorded route. */
export function JourneyMap({ topics, links, route = [], selected, onSelect, compact }: {
  topics: Topic[]; links: TopicLink[]; route?: string[]; selected?: string | null; onSelect: (slug: string) => void; compact?: boolean;
}) {
  const shown = topics.filter((t) => t.on_map);
  const byId = Object.fromEntries(shown.map((t) => [t.id, t]));
  const land = useMemo(() => {
    const r = rng(77);
    return smooth(Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * Math.PI * 2, k = 0.86 + r() * 0.16;
      return [500 + Math.cos(a) * 485 * k, 300 + Math.sin(a) * 285 * k];
    }));
  }, []);
  const rings = useMemo(() => [...contours(4, 300, 380, 4, 40, 26), ...contours(8, 720, 200, 5, 46, 30), ...contours(12, 560, 470, 3, 50, 28)], []);
  const blobs = useMemo(() => Object.fromEntries(shown.map((t) => {
    const r = rng(t.id * 97 + 3), [x, y] = pos(t);
    return [t.id, smooth(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, k = 0.75 + r() * 0.4; return [x + Math.cos(a) * 62 * k, y + Math.sin(a) * 44 * k]; }))];
  })), [shown.map((t) => `${t.id}:${t.map_x}:${t.map_y}`).join()]);
  const routeTopics = route.map((s) => shown.find((t) => t.slug === s)).filter(Boolean) as Topic[];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full select-none" role="group" aria-label="Journey map of DSA topics">
      <defs>
        <pattern id="fog" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="var(--muted)" strokeOpacity=".22" strokeWidth="1.5" />
        </pattern>
        <radialGradient id="vignette"><stop offset=".6" stopColor="var(--map-water)" stopOpacity="0" /><stop offset="1" stopColor="var(--map-water)" stopOpacity=".7" /></radialGradient>
      </defs>
      <rect width={W} height={H} fill="var(--map-water)" />
      {[0, 1, 2].map((i) => <path key={i} d={land} fill="none" stroke="var(--line)" strokeOpacity={0.5 - i * 0.15} transform={`translate(500 300) scale(${1.02 + i * 0.025}) translate(-500 -300)`} />)}
      <path d={land} fill="var(--map-land)" stroke="var(--gold)" strokeOpacity=".35" />
      {rings.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--map-contour)" strokeWidth="1.2" />)}

      {links.map((l, i) => {
        const a = byId[l.from_id], b = byId[l.to_id];
        if (!a || !b) return null;
        const [x1, y1] = pos(a), [x2, y2] = pos(b), mx = (x1 + x2) / 2 + (y2 - y1) * 0.15, my = (y1 + y2) / 2 - (x2 - x1) * 0.15;
        return <path key={i} d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`} fill="none" stroke="var(--muted)" strokeOpacity=".4" strokeWidth="1.4" strokeDasharray="3 6" />;
      })}

      {routeTopics.length > 1 && (
        <path d={'M' + routeTopics.map((t) => pos(t).join(' ')).join(' L')} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" opacity=".85">
          <title>Your route: topics in the order you first recorded progress</title>
        </path>
      )}

      {shown.map((t) => {
        const [x, y] = pos(t), col = `var(--st-${t.state})`, sel = selected === t.slug, unexplored = t.state === 'unexplored';
        const frac = t.total ? t.solved / t.total : 0, R = 13, C = 2 * Math.PI * R;
        return (
          <g key={t.id} role="button" tabIndex={0} aria-pressed={sel}
            aria-label={`${t.name}: ${STATE_META[t.state].label}, ${t.solved} of ${t.total} solved${t.due ? `, ${t.due} due for revision` : ''}`}
            onClick={() => onSelect(t.slug)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(t.slug))}
            className="cursor-pointer outline-none [&:focus-visible_.ring]:stroke-[var(--gold)] [&:focus-visible_.ring]:opacity-100 [&:hover_.region]:opacity-90">
            <path className="region transition-opacity" d={blobs[t.id]} fill={unexplored ? 'url(#fog)' : col} fillOpacity={unexplored ? 1 : 0.16} opacity={sel ? 1 : 0.75}
              stroke={col} strokeOpacity={unexplored ? 0.35 : 0.6} strokeDasharray={unexplored ? '4 4' : undefined} />
            {!unexplored && <circle cx={x} cy={y} r={R + 18} fill={col} opacity=".12" className="ember" style={{ animationDelay: `${t.id * 0.37}s` }} />}
            <circle className="ring" cx={x} cy={y} r={R + 8} fill="none" stroke={sel ? 'var(--gold)' : 'transparent'} strokeWidth="1.5" opacity={sel ? 1 : 0} />
            <circle cx={x} cy={y} r={R} fill="var(--bg)" stroke={col} strokeOpacity=".35" strokeWidth="3" />
            {frac > 0 && <circle cx={x} cy={y} r={R} fill="none" stroke={col} strokeWidth="3" strokeDasharray={`${C * frac} ${C}`} transform={`rotate(-90 ${x} ${y})`} />}
            <path d={`M${x - 6} ${y + 4} L${x - 1} ${y - 5} L${x + 1.5} ${y - 1} L${x + 3} ${y - 3} L${x + 7} ${y + 4}Z`} fill={col} opacity={unexplored ? 0.5 : 1} />
            <text x={x} y={y + R + 16} textAnchor="middle" fill="var(--text)" fillOpacity={unexplored ? 0.6 : 0.95} style={{ font: `600 ${compact ? 18 : 16}px var(--font-display)` }}>{t.name}</text>
            {!compact && <text x={x} y={y + R + 30} textAnchor="middle" fill="var(--muted)" style={{ font: "12.5px var(--font-sans)" }}>{t.total ? `${t.solved}/${t.total} solved` : 'no questions yet'}{t.due ? ` · ${t.due} due` : ''}</text>}
          </g>
        );
      })}
      <rect width={W} height={H} fill="url(#vignette)" pointerEvents="none" />
    </svg>
  );
}

export const MapLegend = () => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1">
    {(Object.keys(STATE_META) as (keyof typeof STATE_META)[]).map((s) => <li key={s}><StateMark state={s} /></li>)}
    <li className="flex items-center gap-1.5 text-xs text-muted"><span className="inline-block h-0.5 w-5 bg-gold" /> your route</li>
  </ul>
);

/** Small-screen alternative: a vertical trail of topics, in map order. */
export function RoadmapList({ topics }: { topics: Topic[] }) {
  return (
    <ol className="relative ml-3 border-l border-dashed border-line">
      {topics.map((t) => (
        <li key={t.id} className="relative pb-4 pl-6">
          <span className="absolute -left-[7px] top-1.5 h-3.5 w-3.5 rounded-full border-2 bg-bg" style={{ borderColor: `var(--st-${t.state})` }} aria-hidden />
          <Link to={`/topics/${t.slug}`} className="card block p-3 hover:bg-surface-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-semibold">{t.name}</span><StateMark state={t.state} />
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-muted"><Bar value={t.solved} max={t.total} color={`var(--st-${t.state})`} /><span className="shrink-0">{t.solved}/{t.total}</span></div>
          </Link>
        </li>
      ))}
    </ol>
  );
}
