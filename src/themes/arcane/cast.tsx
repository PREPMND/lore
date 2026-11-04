// arcane ("Arcanum"): a midnight academy of spells. An owl familiar, floating candles, glowing potions,
// a bubbling cauldron, an open spellbook shedding runes, sealed grimoires.
import type { ReactElement } from 'react';

const SPINES = ['#4a1d3a', '#2a2350', '#5b3a1e', '#1f3a3a', '#5a2333', '#3d2a66', '#2c2140'];
type P = { x: number; y: number; s?: number };

/** The owl familiar, gold spectacles, eyes that blink. */
export const Owl = ({ x, y, s = 1 }: P) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} className="mascot-bob">
    <ellipse cx="0" cy="6" rx="22" ry="26" fill="#4b3a5e" />
    <ellipse cx="0" cy="12" rx="14" ry="17" fill="#d9cbe8" />
    {[-6, 0, 6].map((dx) => [6, 13, 20].map((dy) => <path key={`${dx}${dy}`} d={`M${dx - 3} ${dy}q3 3 6 0`} stroke="#a493c0" strokeWidth="1.2" fill="none" />))}
    <path d="M-20-12L-14-30-6-18zM20-12L14-30 6-18z" fill="#4b3a5e" />
    <circle cx="-8" cy="-8" r="9" fill="#fff6d8" /><circle cx="8" cy="-8" r="9" fill="#fff6d8" />
    <g className="arc-blink"><circle cx="-8" cy="-8" r="4.4" fill="#2a1e3d" /><circle cx="8" cy="-8" r="4.4" fill="#2a1e3d" /><circle cx="-6.6" cy="-9.6" r="1.5" fill="#fff" /><circle cx="9.4" cy="-9.6" r="1.5" fill="#fff" /></g>
    <circle cx="-8" cy="-8" r="10" fill="none" stroke="#f2c46b" strokeWidth="1.6" /><circle cx="8" cy="-8" r="10" fill="none" stroke="#f2c46b" strokeWidth="1.6" /><path d="M-1.5-9h3" stroke="#f2c46b" strokeWidth="1.6" />
    <path d="M-3-2l3 5 3-5z" fill="#f2a14b" />
    <path d="M-20 4q-8 10-2 22M20 4q8 10 2 22" stroke="#3b2c4d" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M-7 31l-2 5M-3 31v5M3 31v5M7 31l2 5" stroke="#f2a14b" strokeWidth="1.8" strokeLinecap="round" />
  </g>
);

/** A candle floating in the air: halo, flickering flame, slow bob. `d` staggers a row. */
export const FloatCandle = ({ x, y, s = 1, d = 0 }: P & { d?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g className="arc-bob" style={{ animationDelay: `${d}s` }}>
      <circle cx="0" cy="-16" r="16" fill="#ffcf7a" opacity=".2" className="arc-flicker" style={{ animationDelay: `${d}s` }} />
      <path d="M0-26c4 5 4 9 0 12-4-3-4-7 0-12z" fill="#ffd27a" className="arc-flicker" style={{ animationDelay: `${d}s` }} /><path d="M0-21c1.6 2.4 1.6 4 0 5.6-1.6-1.6-1.6-3.2 0-5.6z" fill="#fff6dc" />
      <rect x="-3.5" y="-14" width="7" height="24" rx="1.5" fill="#f4ecdb" /><path d="M-3.5-10q2.6 3 0 7" stroke="#ddd0b8" strokeWidth="1.6" fill="none" />
    </g>
  </g>
);

/** A potion bottle with glowing liquid and rising bubbles. */
export const Potion = ({ x, y, s = 1, c = '#5ef2b8', shape = 0 }: P & { c?: string; shape?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="-12" rx="18" ry="16" fill={c} opacity=".18" className="arc-flicker" />
    {shape ? <path d="M-4-30h8v8l9 14v8a3 3 0 0 1-3 3h-20a3 3 0 0 1-3-3v-8l9-14z" fill="#2a2140" stroke="#cdbfe8" strokeOpacity=".5" />
      : <><rect x="-4" y="-32" width="8" height="9" fill="#2a2140" stroke="#cdbfe8" strokeOpacity=".5" /><circle cx="0" cy="-12" r="12" fill="#2a2140" stroke="#cdbfe8" strokeOpacity=".5" /></>}
    {shape ? <path d="M-10-6h20v6a2 2 0 0 1-2 2h-16a2 2 0 0 1-2-2z" fill={c} /> : <path d="M-11.5-10a12 12 0 0 0 23 0z" fill={c} />}
    <rect x="-5" y="-36" width="10" height="5" rx="1.5" fill="#8a5a2b" />
    {[[-3, -6, 0], [3, -9, 0.7], [0, -4, 1.3]].map(([bx, by, dl], i) => <circle key={i} cx={bx} cy={by} r="1.4" fill="#fff" opacity=".8" className="arc-bubble" style={{ animationDelay: `${dl}s` }} />)}
    <path d="M-7-18q-2 4 0 8" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" fill="none" />
  </g>
);

/** A bubbling cauldron on a small fire: green glow and steam. */
export const Cauldron = ({ x, y, s = 1 }: P) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="-26" rx="34" ry="20" fill="#5ef2b8" opacity=".18" className="arc-flicker" />
    <path d="M-10-34q-6-10 2-16M6-36q6-9-1-16" stroke="#bff7e0" strokeOpacity=".45" strokeWidth="2.5" fill="none" className="arc-steam" />
    <path d="M-12 2l-4 6M12 2l4 6" stroke="#2a2140" strokeWidth="3" />
    <path d="M-10 4q10-8 20 0" fill="#ff9a3c" className="arc-flicker" />
    <path d="M-26-22q0 28 26 28t26-28z" fill="#241c33" /><ellipse cx="0" cy="-22" rx="27" ry="6" fill="#3a2f52" />
    <ellipse cx="0" cy="-22" rx="22" ry="4.2" fill="#5ef2b8" />
    {[[-8, 0], [4, 0.6], [12, 1.2], [-2, 1.8]].map(([bx, dl], i) => <circle key={i} cx={bx} cy="-24" r={i % 2 ? 2.6 : 1.8} fill="#bff7e0" className="arc-bubble" style={{ animationDelay: `${dl}s` }} />)}
    <path d="M-27-20q-6 0-6 5M27-20q6 0 6 5" stroke="#3a2f52" strokeWidth="3" fill="none" />
  </g>
);

/** An open spellbook floating over its stand, glowing pages, runes lifting off. */
export const Spellbook = ({ x, y, s = 1 }: P) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="-22" rx="46" ry="28" fill="#b18cff" opacity=".22" className="arc-flicker" />
    <g className="arc-bob">
      <path d="M-34-14q17-8 34 0v-26q-17-8-34 0z" fill="#f4ecdb" /><path d="M34-14q-17-8-34 0v-26q17-8 34 0z" fill="#ebe0c8" />
      <path d="M-36-12q18-8 36 0q18-8 36 0v3q-18-8-36 0q-18-8-36 0z" fill="#4a1d3a" />
      {[-30, -26, -22].map((yy) => <path key={yy} d={`M-28 ${yy}q12-5 24 0M4 ${yy}q12-5 24 0`} stroke="#9c86c4" strokeWidth="1" fill="none" opacity=".75" />)}
      {['ᚱ', 'ᛟ', 'ᚨ', 'ᛉ'].map((r, i) => <text key={r} x={-14 + i * 9} y={-46} fontSize="9" fill="#d8c3ff" textAnchor="middle" className="arc-rune" style={{ animationDelay: `${i * 0.5}s` }}>{r}</text>)}
    </g>
    <path d="M-6 4h12l-3-14h-6z" fill="#3a2f52" /><rect x="-12" y="4" width="24" height="4" rx="1" fill="#2a2140" />
  </g>
);

/** A closed grimoire bound with a glowing seal: a trial not yet revealed. */
export const Grimoire = ({ x, y, s = 1, r = 0 }: P & { r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <rect x="-24" y="-30" width="48" height="60" rx="4" fill="#4a1d3a" /><rect x="-24" y="-30" width="8" height="60" rx="3" fill="#3a142d" />
    <rect x="-18" y="-26" width="38" height="52" rx="2" fill="none" stroke="#f2c46b" strokeWidth="1.4" opacity=".8" />
    {[[-14, -22], [16, -22], [-14, 22], [16, 22]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="2" fill="#f2c46b" />)}
    <circle cx="2" cy="0" r="13" fill="#b18cff" opacity=".28" className="arc-flicker" />
    <circle cx="2" cy="0" r="9" fill="#8c2a5c" stroke="#f2c46b" strokeWidth="1.4" /><path d="M2-5l4 5-4 5-4-5z" fill="#f2c46b" />
  </g>
);

/** A shelf of spellbooks filling `w` wide, `h` tall, with a few glowing vials. */
export const Shelf = ({ x, y, w, h = 34, seed = 1 }: P & { w: number; h?: number; seed?: number }) => {
  const books: ReactElement[] = []; let cx = 0, n = seed;
  while (cx < w - 10) {
    n = (n * 9301 + 49297) % 233280; const r = n / 233280;
    const bw = 5 + Math.round(r * 7), bh = h - 4 - Math.round(r * 9);
    books.push(r > 0.86
      ? <circle key={cx} cx={cx + 5} cy={h - 6} r="5" fill={r > 0.93 ? '#5ef2b8' : '#b18cff'} opacity=".9" className="arc-flicker" />
      : <g key={cx}><rect x={cx} y={h - bh} width={bw} height={bh} fill={SPINES[Math.floor(r * SPINES.length)]} /><rect x={cx + 1} y={h - bh + 4} width={bw - 2} height="1.4" fill="#f2c46b" opacity=".65" /></g>);
    cx += r > 0.86 ? 11 : bw + 0.6;
  }
  return <g transform={`translate(${x} ${y})`}>{books}<rect x="-3" y={h} width={w + 6} height="4" fill="#2a2140" /></g>;
};

/** A slowly turning rune circle. */
export const RuneCircle = ({ x, y, r = 40, c = '#b18cff' }: P & { r?: number; c?: string }) => (
  <g transform={`translate(${x} ${y})`}><g className="arc-spin">
    <circle r={r} fill="none" stroke={c} strokeOpacity=".55" strokeWidth="1.4" /><circle r={r - 7} fill="none" stroke={c} strokeOpacity=".35" strokeDasharray="3 5" />
    {['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ'].map((g, i) => <text key={g} x={Math.cos(i * Math.PI / 4) * (r - 14)} y={Math.sin(i * Math.PI / 4) * (r - 14) + 3} fontSize={r / 5} fill={c} fillOpacity=".75" textAnchor="middle">{g}</text>)}
    <path d={`M0 ${-r + 20}L${(r - 20) * 0.87} ${(r - 20) / 2}L${-(r - 20) * 0.87} ${(r - 20) / 2}Z`} fill="none" stroke={c} strokeOpacity=".4" />
  </g></g>
);

/** Starry sky with a few twinkles. */
export const Stars = ({ at }: { at: number[][] }) => <>{at.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff6dc" className="mascot-twinkle" style={{ animationDelay: `${(i % 5) * 0.4}s` }} />)}</>;

/** Drifting motes of magic light. */
export const Motes = () => <>{[[30, 30], [70, 18], [112, 44], [160, 22], [204, 40], [236, 16], [52, 62], [184, 70]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 1.7} fill={i % 2 ? '#d8c3ff' : '#ffdf9e'} opacity=".8" className="mascot-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />)}</>;

// ---- workspace ground strip ----
export const GroundPotions = () => <svg viewBox="-20 -46 86 50" width="86" height="48" aria-hidden><Potion x={0} y={0} c="#5ef2b8" /><Potion x={28} y={0} s={0.8} c="#b18cff" shape={1} /><Potion x={52} y={0} s={0.65} c="#ff8ac0" /></svg>;
export const GroundCauldron = () => <svg viewBox="-40 -58 80 68" width="66" height="56" aria-hidden><Cauldron x={0} y={0} s={0.9} /></svg>;
