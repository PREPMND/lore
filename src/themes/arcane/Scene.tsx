import { useMemo } from 'react';
import { rng } from '../../svg';
import { Shelf, FloatCandle, Potion, Cauldron, Spellbook, Owl, RuneCircle } from './cast';

/** arcane: the great hall of a midnight academy (1200x400). Gothic windows onto castle towers and the moon,
 *  spellbook shelves, a row of floating candles, a cauldron, potions, and a spellbook shedding runes. */
export default function Scene() {
  const stars = useMemo(() => { const r = rng(91); return Array.from({ length: 70 }, () => [r() * 1200, r() * 200, r() * 1.2 + 0.3]); }, []);
  const motes = useMemo(() => { const r = rng(17); return Array.from({ length: 40 }, () => [r() * 1200, 60 + r() * 300, r() * 1.5 + 0.6, r()]); }, []);
  const shelves = (x: number, seed: number) => (
    <g>
      <rect x={x - 8} y="0" width="200" height="400" fill="#16112a" />
      {[40, 110, 180, 250].map((y, i) => <Shelf key={y} x={x} y={y} w={184} h={50} seed={seed + i * 5} />)}
      <rect x={x - 8} y="0" width="7" height="400" fill="#241c3d" /><rect x={x + 185} y="0" width="7" height="400" fill="#241c3d" />
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id="an-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d0a18" /><stop offset="1" stopColor="#1c1530" /></linearGradient>
        <linearGradient id="an-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a1645" /><stop offset=".7" stopColor="#3a2f75" /><stop offset="1" stopColor="#6a4fa0" /></linearGradient>
        <radialGradient id="an-moonglow"><stop offset="0" stopColor="#e9e2ff" stopOpacity=".55" /><stop offset="1" stopColor="#e9e2ff" stopOpacity="0" /></radialGradient>
        <radialGradient id="an-floor" cx=".5" cy=".2" r=".7"><stop offset="0" stopColor="#5ef2b8" stopOpacity=".16" /><stop offset="1" stopColor="#5ef2b8" stopOpacity="0" /></radialGradient>
        <linearGradient id="an-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfc4ff" stopOpacity=".2" /><stop offset="1" stopColor="#cfc4ff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#an-wall)" />
      {/* three gothic windows onto a starry night with castle towers */}
      {[340, 525, 710].map((x, k) => (
        <g key={x}>
          <clipPath id={`an-w${k}`}><path d={`M${x} 300V130Q${x} 60 ${x + 75} 40Q${x + 150} 60 ${x + 150} 130V300Z`} /></clipPath>
          <g clipPath={`url(#an-w${k})`}>
            <rect x={x} y="30" width="150" height="280" fill="url(#an-sky)" />
            {stars.filter(([sx]) => sx > x && sx < x + 150).map(([sx, sy, r], i) => <circle key={i} cx={sx} cy={sy + 40} r={r} fill="#fff6dc" className="mascot-twinkle" style={{ animationDelay: `${i % 5 * 0.5}s` }} />)}
            {k === 1 && <><circle cx={x + 95} cy="105" r="46" fill="url(#an-moonglow)" /><circle cx={x + 95} cy="105" r="22" fill="#f1ecff" /><circle cx={x + 88} cy="99" r="4" fill="#d9d2f2" /><circle cx={x + 102} cy="112" r="3" fill="#d9d2f2" /></>}
            <path d={`M${x} 300V240l14-10v-30l10-18 10 18v40l16 6v-60l12-24 12 24v70l18-8v-34l9-14 9 14v44l20 4v58Z`} fill="#0f0b1f" />
            <rect x={x + 44} y="214" width="4" height="7" fill="#ffd27a" className="arc-flicker" /><rect x={x + 92} y="230" width="4" height="6" fill="#ffd27a" className="arc-flicker" style={{ animationDelay: '1s' }} />
          </g>
          <path d={`M${x} 300V130Q${x} 60 ${x + 75} 40Q${x + 150} 60 ${x + 150} 130V300`} fill="none" stroke="#3a2f5c" strokeWidth="10" />
          <path d={`M${x + 75} 40V300M${x} 170H${x + 150}`} stroke="#2a2245" strokeWidth="5" />
          <path d={`M${x} 300L${x - 50} 400H${x + 200}L${x + 150} 300Z`} fill="url(#an-beam)" />
        </g>
      ))}
      {shelves(30, 3)}{shelves(978, 13)}
      {/* floating candles across the hall */}
      {[250, 300, 360, 420, 480, 560, 640, 700, 760, 820, 880, 940].map((x, i) => <FloatCandle key={x} x={x} y={i % 2 ? 46 : 30} s={0.85} d={i * 0.37} />)}
      {/* the floor: rune circle, cauldron, spellbook, potions, owl */}
      <ellipse cx="600" cy="370" rx="420" ry="60" fill="url(#an-floor)" />
      <g transform="translate(600 372) scale(1 .32)"><RuneCircle x={0} y={0} r={150} c="#b18cff" /></g>
      <Cauldron x={420} y={358} s={1.4} />
      <Spellbook x={620} y={350} s={1.3} />
      <Potion x={760} y={366} s={1.1} c="#5ef2b8" /><Potion x={792} y={366} s={0.9} c="#b18cff" shape={1} /><Potion x={818} y={366} s={0.75} c="#ff8ac0" />
      <rect x="840" y="312" width="12" height="60" fill="#2a2245" /><rect x="826" y="306" width="40" height="8" rx="2" fill="#3a2f5c" />
      <Owl x={846} y={278} s={0.8} />
      <rect y="372" width="1200" height="28" fill="#0d0a18" />
      {motes.map(([x, y, r, c], i) => <circle key={i} cx={x} cy={y} r={r} fill={c > 0.5 ? '#d8c3ff' : '#ffdf9e'} opacity=".55" className="mascot-twinkle" style={{ animationDelay: `${(i % 7) * 0.4}s` }} />)}
    </>
  );
}
