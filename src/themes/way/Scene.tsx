import { useMemo } from 'react';
import { rng, ridge } from '../../svg';

/** way: the wide hero scenery (1200x400), used behind page heroes and empty states. */
export default function Scene() {
  const pines = useMemo(() => { const r = rng(5); return Array.from({ length: 26 }, (_, i) => [i * 48 + r() * 30, 318 + r() * 20, 0.6 + r() * 0.6]); }, []);
  return (
    <>
      <defs>
        <linearGradient id="w-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d2029" /><stop offset="1" stopColor="#2b2e38" /></linearGradient>
        <linearGradient id="w-mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ede6d6" stopOpacity="0" /><stop offset="1" stopColor="#ede6d6" stopOpacity=".16" /></linearGradient>
        <filter id="w-soft"><feGaussianBlur stdDeviation="1.4" /></filter>
      </defs>
      <rect width="1200" height="400" fill="url(#w-sky)" />
      <circle cx="905" cy="110" r="34" fill="#c9573f" fillOpacity=".85" />
      <path d={ridge(7, 210, 130, 1200, 400, 9, 0.3)} fill="#3a3e4c" filter="url(#w-soft)" />
      <rect y="150" width="1200" height="140" fill="url(#w-mist)" />
      <path d={ridge(19, 270, 110, 1200, 400, 12, 0.35)} fill="#2a2d38" filter="url(#w-soft)" />
      <rect y="220" width="1200" height="110" fill="url(#w-mist)" />
      <path d={ridge(33, 330, 70, 1200, 400, 16, 0.5)} fill="#1b1d24" />
      {pines.map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`} fill="#15161b">
          <rect x="-1.5" y="-4" width="3" height="26" /><path d="M-16 0 Q0 -10 16 0Z M-12 -9 Q0 -18 12 -9Z M-8 -17 Q0 -25 8 -17Z" />
        </g>
      ))}
      <path d="M140 400 C260 360 380 372 470 352 S640 338 700 320" fill="none" stroke="#ede6d6" strokeOpacity=".35" strokeWidth="1.5" strokeDasharray="1 7" strokeLinecap="round" />
    </>
  );
}
