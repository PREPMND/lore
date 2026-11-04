import { useMemo } from 'react';
import { rng } from '../../svg';
import { Shelf, Candle, Manuscript, Books, Owl } from './cast';

/** archive: a private library at night (1200x400): moonlit arched windows between tall shelves, a reading desk with a sealed manuscript. */
export default function Scene() {
  const motes = useMemo(() => { const r = rng(71); return Array.from({ length: 46 }, () => [r() * 1200, 40 + r() * 300, r() * 1.4 + 0.5]); }, []);
  const shelfCol = (x: number, seed: number) => (
    <g>
      <rect x={x - 8} y="0" width="236" height="400" fill="#2a1a12" />
      {[30, 100, 170, 240].map((y, i) => <Shelf key={y} x={x} y={y} w={220} h={52} seed={seed + i * 7} />)}
      <rect x={x - 8} y="0" width="8" height="400" fill="#3a2418" /><rect x={x + 220} y="0" width="8" height="400" fill="#3a2418" />
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id="ar-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a100c" /><stop offset="1" stopColor="#2e1c14" /></linearGradient>
        <radialGradient id="ar-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffcf7a" stopOpacity=".42" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
        <linearGradient id="ar-moon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9d3f0" stopOpacity=".22" /><stop offset="1" stopColor="#c9d3f0" stopOpacity="0" /></linearGradient>
        <linearGradient id="ar-win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4470" /><stop offset="1" stopColor="#1e2340" /></linearGradient>
      </defs>
      <rect width="1200" height="400" fill="url(#ar-wall)" />
      {shelfCol(40, 3)}{shelfCol(940, 11)}
      {/* two arched windows with moonlight falling across the floor */}
      {[430, 690].map((x) => (
        <g key={x}>
          <path d={`M${x} 290V120a80 80 0 0 1 160 0V290Z`} fill="url(#ar-win)" />
          <path d={`M${x + 80} 40V290M${x} 180H${x + 160}`} stroke="#3a2418" strokeWidth="6" />
          <path d={`M${x} 290V120a80 80 0 0 1 160 0V290`} fill="none" stroke="#5a3a26" strokeWidth="10" />
          <path d={`M${x} 290L${x - 60} 400H${x + 220}L${x + 160} 290Z`} fill="url(#ar-moon)" />
        </g>
      ))}
      <circle cx="650" cy="110" r="22" fill="#f3e6c4" opacity=".9" />
      {[[470, 80], [520, 140], [740, 70], [800, 150], [560, 60]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.4" fill="#f3e6c4" opacity=".7" />)}
      {/* reading desk */}
      <ellipse cx="600" cy="300" rx="260" ry="90" fill="url(#ar-lamp)" />
      <rect x="440" y="318" width="320" height="16" rx="3" fill="#4a2c1e" /><rect x="460" y="334" width="14" height="66" fill="#3a2418" /><rect x="726" y="334" width="14" height="66" fill="#3a2418" />
      <path d="M520 318l70-14 70 14z" fill="#f1e4c8" /><path d="M590 304v14" stroke="#d9c7a2" strokeWidth="2" />
      {[312, 316].map((y) => <path key={y} d={`M532 ${y - 6}h48M600 ${y - 6}h48`} stroke="#b89466" strokeWidth="1" opacity=".7" />)}
      <g transform="translate(470 318)"><Candle x={0} y={0} s={1.1} /></g>
      <Manuscript x={700} y={310} s={0.9} r={-8} />
      <Books x={760} y={318} s={0.9} />
      <Owl x={1010} y={262} s={0.9} />
      <rect y="384" width="1200" height="16" fill="#1f130d" />
      {motes.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#ffdf9e" opacity=".35" />)}
    </>
  );
}
