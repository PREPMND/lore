import { useMemo } from 'react';
import { rng, ridge } from '../../svg';

/** sakura: the wide hero scenery (1200x400), used behind page heroes and empty states. */
export default function Scene() {
  const petals = useMemo(() => { const r = rng(17); return Array.from({ length: 40 }, () => [r() * 1200, r() * 400, r() * 360, 0.6 + r() * 0.8]); }, []);
  const tree = (x: number, y: number, s: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 C-4 -30 6 -50 -2 -80 M-2 -60 C-20 -70 -30 -80 -40 -90 M0 -50 C18 -60 30 -66 44 -80" stroke="#4a3a40" strokeWidth="6" fill="none" strokeLinecap="round" />
      {[[-40, -96, 26], [44, -86, 24], [-4, -104, 30], [-24, -78, 20], [22, -70, 22], [10, -92, 20]].map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 ? '#f6c9d5' : '#f2a7bb'} opacity=".95" />)}
    </g>
  );
  return (
    <>
      <defs><linearGradient id="sk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b3350" /><stop offset=".55" stopColor="#b98aa4" /><stop offset="1" stopColor="#f2c7c4" /></linearGradient></defs>
      <rect width="1200" height="400" fill="url(#sk-sky)" />
      <circle cx="930" cy="120" r="46" fill="#ffd9a8" opacity=".9" />
      <path d="M420 330 L640 120 L700 170 L740 140 L900 330Z" fill="#7d6f8f" opacity=".75" />
      <path d="M640 120 L604 156 L626 152 L642 168 L662 148 L700 170Z" fill="#f4f1ee" />
      <path d={ridge(37, 330, 60, 1200, 400, 12, 0.5)} fill="#5f6f6a" opacity=".8" />
      <path d={ridge(53, 360, 26, 1200, 400, 20, 0.7)} fill="#46504c" />
      <g transform="translate(250 360)" fill="#d9533c">
        <rect x="-38" y="-70" width="8" height="70" /><rect x="30" y="-70" width="8" height="70" />
        <rect x="-52" y="-82" width="104" height="10" rx="3" fill="#2b2326" /><rect x="-44" y="-66" width="88" height="7" />
      </g>
      {tree(110, 380, 1)}{tree(1060, 384, 1.15)}{tree(820, 390, 0.7)}
      {petals.map(([x, y, a, s], i) => <ellipse key={i} cx={x} cy={y} rx={3 * s} ry={5 * s} fill="#ffc4d4" opacity=".75" transform={`rotate(${a} ${x} ${y})`} />)}
    </>
  );
}
