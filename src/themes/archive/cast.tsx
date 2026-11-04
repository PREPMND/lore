// archive: a private library. An owl archivist, candles, quill and ink, sealed manuscripts, shelves of bound volumes.
import type { ReactElement } from 'react';

const SPINES = ['#6e1f2a', '#3d2a1e', '#8a5a2b', '#2f3a2c', '#5a2333', '#a07a3c', '#4a2c22'];

/** A spectacled owl archivist: the theme's main character. */
export const Owl = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} className="mascot-bob">
    <ellipse cx="0" cy="6" rx="22" ry="26" fill="#6b4a33" />
    <ellipse cx="0" cy="12" rx="14" ry="17" fill="#e9d6b0" />
    {[-6, 0, 6].map((dx) => [6, 13, 20].map((dy) => <path key={`${dx}${dy}`} d={`M${dx - 3} ${dy}q3 3 6 0`} stroke="#b89466" strokeWidth="1.2" fill="none" />))}
    <path d="M-20-12L-14-30-6-18zM20-12L14-30 6-18z" fill="#6b4a33" />
    <circle cx="-8" cy="-8" r="9" fill="#f6ead0" /><circle cx="8" cy="-8" r="9" fill="#f6ead0" />
    <circle cx="-8" cy="-8" r="4.2" fill="#2a1810" /><circle cx="8" cy="-8" r="4.2" fill="#2a1810" />
    <circle cx="-6.6" cy="-9.6" r="1.4" fill="#fff" /><circle cx="9.4" cy="-9.6" r="1.4" fill="#fff" />
    <circle cx="-8" cy="-8" r="10" fill="none" stroke="#d8b45c" strokeWidth="1.6" /><circle cx="8" cy="-8" r="10" fill="none" stroke="#d8b45c" strokeWidth="1.6" /><path d="M-1.5-9h3" stroke="#d8b45c" strokeWidth="1.6" />
    <path d="M-3-2l3 5 3-5z" fill="#d89a3c" />
    <path d="M-20 4q-8 10-2 22M20 4q8 10 2 22" stroke="#553824" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M-7 31l-2 5M-3 31v5M3 31v5M7 31l2 5" stroke="#d89a3c" strokeWidth="1.8" strokeLinecap="round" />
  </g>
);

/** A lit candle in a brass holder, with a soft halo. */
export const Candle = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="0" cy="-34" r="22" fill="#ffcf7a" opacity=".16" className="ember" />
    <path d="M0-46c5 6 5 11 0 14-5-3-5-8 0-14z" fill="#ffd27a" className="ember" /><path d="M0-40c2 3 2 5 0 7-2-2-2-4 0-7z" fill="#fff4d6" />
    <rect x="-5" y="-32" width="10" height="26" rx="2" fill="#f1e4c8" /><path d="M-5-28q3 4 0 8" stroke="#d9c7a2" strokeWidth="2" fill="none" />
    <ellipse cx="0" cy="-5" rx="12" ry="3.5" fill="#b8913f" /><path d="M-9-5q0 6 9 6t9-6" fill="#8f6c2c" />
    <path d="M10-3q8 0 8-6" stroke="#b8913f" strokeWidth="2" fill="none" />
  </g>
);

/** A quill standing in an inkwell. */
export const Quill = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M4-8L22-58q6 10-2 24-6 12-14 26z" fill="#f1e4c8" /><path d="M4-8L22-58" stroke="#c2a98a" strokeWidth="1.2" />
    <path d="M9-20l8-4M12-30l8-4M15-40l7-4" stroke="#d9c7a2" strokeWidth="1" />
    <path d="M-12-10h24l-3 12h-18z" fill="#2a1d33" /><ellipse cx="0" cy="-10" rx="12" ry="3" fill="#3d2b4a" /><rect x="-7" y="-14" width="14" height="4" rx="1" fill="#b8913f" />
  </g>
);

/** A rolled manuscript tied with a ribbon and closed with a burgundy wax seal. */
export const Manuscript = ({ x, y, s = 1, r = 0 }: { x: number; y: number; s?: number; r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <rect x="-30" y="-9" width="60" height="18" rx="9" fill="#f1e4c8" /><ellipse cx="-30" cy="0" rx="5" ry="9" fill="#d9c7a2" /><ellipse cx="30" cy="0" rx="5" ry="9" fill="#e6d4b0" />
    <path d="M-4-9v18M4-9v18" stroke="#7a1f2b" strokeWidth="2.4" />
    <circle cx="0" cy="0" r="8.5" fill="#8c2433" /><circle cx="0" cy="0" r="6" fill="none" stroke="#b8414f" strokeWidth="1.2" />
    <path d="M-3-1l3-3 3 3-3 4z" fill="#d8b45c" />
  </g>
);

/** A stack of bound volumes. */
export const Books = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[[-22, 44, 0], [-18, 38, 1], [-24, 46, 2], [-16, 34, 3]].map(([dx, w, i]) => (
      <g key={i} transform={`translate(0 ${-i * 9})`}>
        <rect x={dx} y="-9" width={w} height="9" rx="1.5" fill={SPINES[i * 2 % SPINES.length]} />
        <path d={`M${dx + 3} -4.5h${w - 6}`} stroke="#d8b45c" strokeWidth=".9" opacity=".8" />
        <rect x={dx + w - 6} y="-8" width="4" height="7" fill="#f1e4c8" opacity=".85" />
      </g>
    ))}
  </g>
);

/** A shelf of book spines filling `w` wide, `h` tall. */
export const Shelf = ({ x, y, w, h = 34, seed = 1 }: { x: number; y: number; w: number; h?: number; seed?: number }) => {
  const books: ReactElement[] = []; let cx = 0, n = seed;
  while (cx < w - 4) {
    n = (n * 9301 + 49297) % 233280; const r = n / 233280;
    const bw = 5 + Math.round(r * 7), bh = h - 4 - Math.round(r * 9);
    books.push(<g key={cx}><rect x={cx} y={h - bh} width={bw} height={bh} fill={SPINES[Math.floor(r * SPINES.length)]} /><rect x={cx + 1} y={h - bh + 4} width={bw - 2} height="1.4" fill="#d8b45c" opacity=".7" /></g>);
    cx += bw + 0.6;
  }
  return <g transform={`translate(${x} ${y})`}>{books}<rect x="-3" y={h} width={w + 6} height="4" fill="#3a2418" /></g>;
};

/** A tall arched window with moonlight. */
export const ArchWindow = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-26 0V-56A26 26 0 0 1 26-56V0Z" fill="#2c3352" /><circle cx="8" cy="-60" r="9" fill="#f3e6c4" opacity=".9" />
    <path d="M0-82V0M-26-40H26" stroke="#3a2418" strokeWidth="3" /><path d="M-26 0V-56A26 26 0 0 1 26-56V0" fill="none" stroke="#5a3a26" strokeWidth="4" />
  </g>
);

const Dust = () => <>{[[30, 30], [70, 18], [112, 44], [160, 22], [204, 40], [236, 16], [52, 62], [184, 70]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.6} fill="#ffdf9e" opacity={0.45 + (i % 3) * 0.15} className="mascot-twinkle" />)}</>;
export { Dust };

// ---- workspace ground strip ----
export const GroundBooks = () => <svg viewBox="-34 -44 70 46" width="70" height="44" aria-hidden><Books x={0} y={0} /></svg>;
export const GroundDesk = () => <svg viewBox="-40 -60 96 62" width="96" height="60" aria-hidden><Candle x={-22} y={0} s={0.85} /><Quill x={16} y={0} s={0.8} /></svg>;
