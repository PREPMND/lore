import { useMemo } from 'react';
import type { Topic } from '../types';
import { STATE_META } from '../lib';

/** Long names wrap onto two balanced lines so labels never reach a neighbouring stop. */
function wrap(name: string): string[] {
  if (name.length <= 13 || !name.includes(' ')) return [name];
  const words = name.split(' ');
  let best = [name], diff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    if (Math.abs(a.length - b.length) < diff) { diff = Math.abs(a.length - b.length); best = [a, b]; }
  }
  return best;
}

/**
 * The trail: every region in order as a numbered waypoint on one winding path.
 * Stops alternate high and low; each label sits on the outer side of its stop (above high stops,
 * below low ones), so text never crosses the path or another stop.
 */
export function Trail({ topics, selected, onSelect }: { topics: Topic[]; selected?: string | null; onSelect: (slug: string) => void }) {
  const STEP = 108, W = Math.max(1000, 80 + (topics.length - 1) * STEP), H = 320, n = topics.length;
  const pts = useMemo(() => topics.map((_, i) => [40 + i * STEP, H / 2 + (i % 2 ? 48 : -48)] as const), [n]);
  const path = pts.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = pts[i - 1], mx = (px + x) / 2;
    return `${d} C${mx} ${py} ${mx} ${y} ${x} ${y}`;
  }, '');
  const reach = topics.reduce((m, t, i) => (t.state !== 'unexplored' ? i : m), -1);
  const len = reach < 0 ? 0 : (reach / Math.max(1, n - 1)) * 100;

  return (
    <div className="trail -mx-2 overflow-x-auto px-2 pb-2">
      <svg viewBox={`0 0 ${W} ${H}`} style={{ minWidth: W * 0.92 }} className="select-none" role="list" aria-label="Topic trail">
        <path d={path} fill="none" stroke="var(--line)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
        <path d={path} fill="none" stroke="var(--gold)" strokeWidth="3.5" strokeLinecap="round" pathLength={100} strokeDasharray={`${len} 100`} className="trail-walked" />
        {topics.map((t, i) => {
          const [x, y] = pts[i], frac = t.total ? t.solved / t.total : 0, r = 22, C = 2 * Math.PI * r, col = `var(--st-${t.state})`, sel = selected === t.slug, up = i % 2 === 0;
          const lines = wrap(t.name), lh = 15;
          // label block sits outside the stop: above high stops, below low ones
          const nameY = up ? y - 40 - (lines.length - 1) * lh : y + 46;
          const countY = up ? y - 58 - (lines.length - 1) * lh : y + 46 + lines.length * lh + 2;
          return (
            <g key={t.id} role="listitem" tabIndex={0} className="trail-node cursor-pointer outline-none" onClick={() => onSelect(t.slug)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(t.slug))}
              aria-label={`${i + 1}. ${t.name}: ${STATE_META[t.state].label}, ${t.solved} of ${t.total} solved`}>
              {sel && <circle cx={x} cy={y} r={r + 9} fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="3 3" className="trail-sel" />}
              <circle cx={x} cy={y} r={r} fill="var(--surface)" stroke="var(--line)" strokeWidth="5" />
              {frac > 0 && <circle cx={x} cy={y} r={r} fill="none" stroke={col} strokeWidth="5" strokeDasharray={`${C * frac} ${C}`} transform={`rotate(-90 ${x} ${y})`} strokeLinecap="round" />}
              <circle cx={x} cy={y} r={r - 6} fill={t.state === 'unexplored' ? 'var(--bg-2)' : col} fillOpacity={t.state === 'unexplored' ? 1 : 0.22} />
              <text x={x} y={y + 5} textAnchor="middle" fill="var(--text)" style={{ font: '700 14px var(--font-display)' }}>{i + 1}</text>
              {t.state === 'revision' && <circle cx={x + 17} cy={y - 17} r="6" fill="var(--st-revision)"><title>Due for revision</title></circle>}
              {t.state === 'strong' && <path d={`M${x + 11} ${y - 25} l4 6 7 1 -5 5 1 7 -7 -3 -7 3 1 -7 -5 -5 7 -1z`} fill="var(--st-strong)" />}
              <text x={x} y={nameY} textAnchor="middle" fill={t.state === 'unexplored' ? 'var(--muted)' : 'var(--text)'} style={{ font: '600 12.5px var(--font-sans)' }}>
                {lines.map((l, k) => <tspan key={k} x={x} dy={k ? lh : 0}>{l}</tspan>)}
              </text>
              <text x={x} y={countY} textAnchor="middle" fill="var(--muted)" style={{ font: '11px var(--font-sans)' }}>{t.total ? `${t.solved}/${t.total}` : '—'}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
