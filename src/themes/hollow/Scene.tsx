import { useMemo } from 'react';
import { rng, ridge } from '../../svg';

/** hollow: the wide hero scenery (1200x400), used behind page heroes and empty states. */
function deadTree(seed: number, x: number, y: number, len: number, depth = 6) {
  const r = rng(seed), segs: string[] = [];
  const grow = (x1: number, y1: number, ang: number, l: number, d: number) => {
    const x2 = x1 + Math.cos(ang) * l, y2 = y1 + Math.sin(ang) * l;
    const bend = (r() - 0.5) * l * 0.5;
    segs.push(`M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2 + bend).toFixed(1)} ${((y1 + y2) / 2).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    if (d > 0) { grow(x2, y2, ang - 0.35 - r() * 0.4, l * (0.62 + r() * 0.15), d - 1); grow(x2, y2, ang + 0.3 + r() * 0.45, l * (0.6 + r() * 0.15), d - 1); }
  };
  grow(x, y, -Math.PI / 2 + (r() - 0.5) * 0.3, len, depth);
  return segs;
}
export default function Scene() {
  const stars = useMemo(() => { const r = rng(13); return Array.from({ length: 60 }, () => [r() * 1200, r() * 200, r() * 1 + 0.3]); }, []);
  const trees = useMemo(() => [deadTree(5, 120, 360, 70, 7), deadTree(17, 1070, 365, 80, 7), deadTree(29, 300, 352, 38, 5)], []);
  const graves = useMemo(() => { const r = rng(41); return Array.from({ length: 9 }, (_, i) => [640 + i * 46 + r() * 20, 352 + r() * 10, 0.7 + r() * 0.5, (r() - 0.5) * 14]); }, []);
  return (
    <>
      <defs>
        <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c0812" /><stop offset=".6" stopColor="#24162f" /><stop offset="1" stopColor="#4a2422" /></linearGradient>
        <radialGradient id="h-moon" cx=".42" cy=".4"><stop offset="0" stopColor="#fff6dc" /><stop offset=".7" stopColor="#f2d9a0" /><stop offset="1" stopColor="#d9b276" /></radialGradient>
        <radialGradient id="h-halo"><stop offset="0" stopColor="#f2c46d" stopOpacity=".35" /><stop offset="1" stopColor="#f2c46d" stopOpacity="0" /></radialGradient>
        <radialGradient id="h-ember"><stop offset="0" stopColor="#ffb760" /><stop offset=".4" stopColor="#e8863a" stopOpacity=".6" /><stop offset="1" stopColor="#e8863a" stopOpacity="0" /></radialGradient>
        <linearGradient id="h-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9b8d6" stopOpacity="0" /><stop offset=".5" stopColor="#c9b8d6" stopOpacity=".16" /><stop offset="1" stopColor="#c9b8d6" stopOpacity="0" /></linearGradient>
        <filter id="h-blur"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <rect width="1200" height="400" fill="url(#h-sky)" />
      {stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#efe6d8" opacity={0.2 + r / 3} />)}
      <circle cx="820" cy="120" r="170" fill="url(#h-halo)" />
      <circle cx="820" cy="120" r="78" fill="url(#h-moon)" />
      {[[795, 100, 12], [845, 140, 8], [830, 92, 5], [800, 150, 6]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#c9a46a" opacity=".35" />)}
      {/* castle on the far hill, silhouetted against the moon */}
      <path d={ridge(71, 300, 60, 1200, 400, 8, 0.6)} fill="#1d1426" />
      <g fill="#140e1b">
        <path d="M700 300 V214 h14 v-10 h8 v10 h10 v-38 l12 -26 l12 26 v38 h12 v-60 l16 -34 l16 34 v60 h10 v-24 l10 -20 l10 20 v24 h14 v86Z" />
        <rect x="748" y="206" width="5" height="9" fill="#f2c46d" className="ember" />
        <rect x="788" y="180" width="4" height="8" fill="#f2c46d" className="ember" style={{ animationDelay: '.8s' }} />
      </g>
      {[[560, 90, 1], [610, 70, 0.7], [950, 60, 0.8], [1000, 95, 0.6], [470, 130, 0.5]].map(([x, y, s], i) => (
        <path key={i} className="bat" style={{ animationDelay: `${i * 0.13}s` }} transform={`translate(${x} ${y}) scale(${s})`} d="M0 0 C-6 -8 -14 -8 -22 -2 C-16 -2 -14 2 -12 5 C-9 1 -5 2 0 6 C5 2 9 1 12 5 C14 2 16 -2 22 -2 C14 -8 6 -8 0 0Z" fill="#0c0812" />
      ))}
      <path d={ridge(83, 345, 40, 1200, 400, 10, 0.7)} fill="#120d19" />
      <g className="fog-drift"><rect x="-60" y="300" width="1320" height="70" fill="url(#h-fog)" filter="url(#h-blur)" /></g>
      {graves.map(([x, y, s, rot], i) => (
        <path key={i} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} d={i % 3 ? 'M-9 14 V-6 Q-9 -16 0 -16 Q9 -16 9 -6 V14Z' : 'M-2 14 V-4 H-9 V-9 H-2 V-18 H2 V-9 H9 V-4 H2 V14Z'} fill="#0f0b15" />
      ))}
      <rect y="368" width="1200" height="32" fill="#0d0a12" />
      {trees.map((segs, k) => <g key={k} fill="none" stroke="#0a070e" strokeLinecap="round">{segs.map((d, i) => <path key={i} d={d} strokeWidth={Math.max(1, 7 - i * 0.05 - k * 1.5)} />)}</g>)}
      <path d="M180 395 C320 370 430 380 560 362 S760 350 900 360" fill="none" stroke="#e8863a" strokeOpacity=".4" strokeWidth="1.5" strokeDasharray="1 7" strokeLinecap="round" />
      {[[330, 376], [600, 359], [880, 360]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r="22" fill="url(#h-ember)" className="ember" style={{ animationDelay: `${i * 0.7}s` }} />
          <ellipse rx="8" ry="6.5" fill="#d9752c" /><path d="M-1 -6 q1 -4 3 -5" stroke="#3d2a14" strokeWidth="1.5" fill="none" />
          <path d="M-4 -1 l1.5 -2 l1.5 2Z M1 -1 l1.5 -2 l1.5 2Z M-4 2 q4 3 8 0" fill="#ffd27a" stroke="#ffd27a" strokeWidth=".6" />
        </g>
      ))}
    </>
  );
}
