import { useMemo } from 'react';
import { rng, ridge } from '../../svg';

/** frontier: the wide hero scenery (1200x400), used behind page heroes and empty states. */
export default function Scene() {
  const stars = useMemo(() => { const r = rng(13); return Array.from({ length: 90 }, () => [r() * 1200, r() * 220, r() * 1.2 + 0.3]); }, []);
  // winter dusk: periwinkle sky warming to a sunset, lavender snow, snow-capped pines and two lit cabins
  const trees = useMemo(() => { const r = rng(21); return Array.from({ length: 26 }, (_, i) => [i < 13 ? i * 22 + r() * 10 : 900 + (i - 13) * 24 + r() * 10, 352 + r() * 22, 0.8 + r() * 0.7]); }, []);
  const flakes = useMemo(() => { const r = rng(33); return Array.from({ length: 60 }, () => [r() * 1200, r() * 380, r() * 1.6 + 0.8]); }, []);
  const pine = (x: number, y: number, s: number, k: number) => (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0-46l12 18h-6l13 16h-8l14 16h-50l14-16h-8l13-16h-6z" fill="#24505a" />
      <path d="M0-46l6 9-6-2-6 2zM-6-28q6 4 12 0l5 6q-11 5-22 0zM-9-12q9 5 18 0l6 7q-15 6-30 0z" fill="#f1f0ff" />
    </g>
  );
  const cabin = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M12-50q-8-10 0-18q-8-8 3-16" stroke="#e6e3ff" strokeOpacity=".45" strokeWidth="3" fill="none" />
      <rect x="6" y="-46" width="8" height="14" fill="#5a3c2c" />
      <circle cx="0" cy="-10" r="40" fill="#ffd27a" opacity=".12" />
      <rect x="-26" y="-22" width="52" height="24" fill="#7a5038" />
      <path d="M-34-20L0-44 34-20Q0-26 -34-20Z" fill="#f6f5ff" />
      <rect x="-18" y="-15" width="10" height="9" rx="1" fill="#ffd27a" className="ember" /><rect x="8" y="-15" width="10" height="9" rx="1" fill="#ffd27a" />
      <rect x="-4" y="-12" width="8" height="14" fill="#4a2f22" />
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id="f-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#262757" /><stop offset=".55" stopColor="#4a4c96" /><stop offset=".85" stopColor="#9a7cc0" /><stop offset="1" stopColor="#e6a08a" /></linearGradient>
        <radialGradient id="f-sun"><stop offset="0" stopColor="#ffd9b0" stopOpacity=".7" /><stop offset="1" stopColor="#ffb27a" stopOpacity="0" /></radialGradient>
        <linearGradient id="f-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e3e0fb" /><stop offset="1" stopColor="#b3aee4" /></linearGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#f-sky)" />
      {stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y * 0.8} r={r} fill="#fff6e0" opacity={0.2 + r / 3} />)}
      <ellipse cx="600" cy="330" rx="520" ry="120" fill="url(#f-sun)" />
      <path d="M360 320 L560 160 L620 210 L670 176 L860 320Z" fill="#7d7bc0" />
      <path d="M560 160 L522 196 L550 192 L562 210 L588 186 L620 210Z" fill="#f4f2ff" />
      <path d="M620 210 L670 176 L700 204 L672 200Z" fill="#f4f2ff" opacity=".85" />
      <path d={ridge(51, 320, 60, 1200, 400, 14, 0.4)} fill="#6a67ad" />
      <path d={ridge(63, 350, 26, 1200, 400, 24, 0.8)} fill="url(#f-snow)" />
      {cabin(250, 362, 1)}{cabin(960, 368, 0.8)}
      {trees.map(([x, y, s], i) => pine(x, y, s, i))}
      <rect y="378" width="1200" height="22" fill="#cfcbf3" />
      {flakes.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity=".7" />)}
    </>
  );
}
