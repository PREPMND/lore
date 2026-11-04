import type { ReactNode } from 'react';

/*
 * The collections: original avatar decorations, drawn in the avatar's -40..40 space. The avatar circle has radius 38;
 * decorations live between radius ~36 and ~58 (outside the face) and never cover the middle. Gradients use fixed ids:
 * repeated definitions on a page are identical, so sharing them is safe.
 * Animated pieces use the .deco-* classes, which only run on large avatars and never under reduced motion.
 */
export interface Crest { a: string; b: string; m: string }
export interface DecoArt { id: string; name: string; art: ReactNode | ((o: { crest?: Crest }) => ReactNode) }

const polar = (r: number, deg: number) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
const range = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - 1));

/** A five-petal blossom. */
const Blossom = ({ x, y, r = 4, c = '#f7e7ec', core = '#b23a5a', rot = 0 }: { x: number; y: number; r?: number; c?: string; core?: string; rot?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy={-r * 0.62} rx={r * 0.48} ry={r * 0.66} fill={c} transform={`rotate(${a})`} />)}<circle r={r * 0.28} fill={core} /></g>
);
/** A cluster of cloud scrolls (auspicious clouds), with a spiral curl. */
const Cloud = ({ x, y, s = 1, c = '#eef2ff', line = '#7b8cc4' }: { x: number; y: number; s?: number; c?: string; line?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-16 4q-6-8 2-12q2-8 11-6q5-7 13-2q9-1 9 8q6 4 1 10q-1 4-6 4h-26q-6 0-4-2z" fill={c} stroke={line} strokeWidth="1.2" />
    <path d="M-6 0q0-5 5-5q4 0 4 4q0 3-3 3" fill="none" stroke={line} strokeWidth="1.1" /><path d="M6-3q4-4 7 0" fill="none" stroke={line} strokeWidth="1.1" />
  </g>
);

export const COLLECTION_DECOS: DecoArt[] = [
  // ---------------------------------------------------------------- Dragon Dynasty
  {
    id: 'imperial-coil', name: 'Imperial Coil', art: (
      <g>
        <defs>
          <linearGradient id="cx-jade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1f7a5a" /><stop offset=".55" stopColor="#3fb38a" /><stop offset="1" stopColor="#c99a2e" /></linearGradient>
          <radialGradient id="cx-pearl"><stop offset="0" stopColor="#fffef6" /><stop offset=".6" stopColor="#ffe6a6" /><stop offset="1" stopColor="#e3a83a" /></radialGradient>
        </defs>
        <g className="deco-drift"><Cloud x={-46} y={40} s={0.7} c="#f4f1e6" line="#b49a5a" /></g><g className="deco-drift" style={{ animationDelay: '-3s' }}><Cloud x={42} y={44} s={0.55} c="#f4f1e6" line="#b49a5a" /></g>
        <g className="deco-float">
        {/* body: thick jade coil with a cream belly and scale pattern */}
        <path d="M-30 44C-58 24-60-14-42-36C-26-56 8-60 30-48C42-40 50-28 50-14" fill="none" stroke="#123d2e" strokeWidth="11" strokeLinecap="round" />
        <path d="M-30 44C-58 24-60-14-42-36C-26-56 8-60 30-48C42-40 50-28 50-14" fill="none" stroke="url(#cx-jade)" strokeWidth="8.5" strokeLinecap="round" />
        <path d="M-27 40C-52 22-54-12-38-32C-24-50 6-54 27-43" fill="none" stroke="#f3e6c0" strokeWidth="2.2" strokeLinecap="round" opacity=".85" />
        <path d="M-30 44C-58 24-60-14-42-36C-26-56 8-60 30-48C42-40 50-28 50-14" fill="none" stroke="#8fe0bd" strokeWidth="1.3" strokeDasharray="1.5 3.5" strokeLinecap="round" opacity=".9" />
        {/* dorsal fins */}
        {[[-54, 6, -100], [-55, -14, -80], [-48, -30, -55], [-32, -48, -30], [-10, -57, -5], [12, -56, 15], [32, -47, 40]].map(([x, y, r], i) => (
          <path key={i} d="M0 0l-3-7 3 2 3-6 1 8z" fill="#c99a2e" stroke="#7a5a12" strokeWidth=".6" transform={`translate(${x} ${y}) rotate(${r})`} />
        ))}
        {/* claws */}
        <g transform="translate(-50 -26) rotate(-30)"><path d="M0 0l-7-3m7 3l-7 1m7-1l-6 5" stroke="#c99a2e" strokeWidth="1.8" strokeLinecap="round" /></g>
        <g transform="translate(22 -53) rotate(-80)"><path d="M0 0l-7-3m7 3l-7 1m7-1l-6 5" stroke="#c99a2e" strokeWidth="1.8" strokeLinecap="round" /></g>
        {/* tail flame */}
        <path d="M-30 44q-8 6-16 4q6-2 8-8q-7 2-11-2q8-1 11-6z" fill="#c99a2e" />
        {/* head, looking down at the pearl */}
        <g transform="translate(50 -12) rotate(96)">
          <path d="M-6-6q12-10 26-3q2 4-2 6q4 2 2 6q-10 6-26 0z" fill="url(#cx-jade)" stroke="#123d2e" strokeWidth="1" />
          <path d="M8 4q6 3 12 0" stroke="#f3e6c0" strokeWidth="1.2" fill="none" />
          <circle cx="6" cy="-2" r="2" fill="#ffe08a" /><circle cx="6.4" cy="-2" r=".9" fill="#1b1305" />
          <path d="M-2-8q-2-10 6-14M2-8q2-9 10-11" stroke="#e8d7a6" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="M-6-4q-8-4-10 2q-6-2-8 4q6 0 8 4q-6 2-6 6q8-2 12-6" fill="#c99a2e" opacity=".9" />
          <path d="M20 2q10 2 16-6M20 4q10 6 18 2" stroke="#e8d7a6" strokeWidth=".9" fill="none" />
        </g>
        </g>
        <circle cx="40" cy="12" r="10" fill="#ffe6a6" opacity=".3" className="deco-pulse" /><circle cx="40" cy="12" r="5" fill="url(#cx-pearl)" />
      </g>
    ),
  },
  {
    id: 'cloudborn', name: 'Cloudborn', art: (
      <g>
        <path d="M-58 40q10-14 26-8q8-12 24-6q10-10 24-2q14-8 26 4q12 0 14 12z" fill="#eef1fb" stroke="#8a97c8" strokeWidth="1.3" />
        <path d="M-50 44q12-8 22-2q10-8 22-2q12-6 24 0q12-6 22 2" fill="none" stroke="#8a97c8" strokeWidth="1" />
        <g className="deco-drift"><Cloud x={-44} y={-40} s={0.6} c="#eef1fb" line="#8a97c8" /></g>
        {/* a young dragon rising from the clouds at the lower right, looking up */}
        <g className="deco-float"><g transform="translate(36 30)">
          <path d="M-4 10q2-16 8-24q4-6 10-6" fill="none" stroke="#c0392b" strokeWidth="6" strokeLinecap="round" />
          <path d="M-4 10q2-16 8-24" fill="none" stroke="#f5c76b" strokeWidth="1.5" strokeDasharray="1.5 3" />
          <g transform="translate(14 -20) rotate(-35)">
            <path d="M-4-5q10-8 20-2q1 3-2 5q3 2 1 5q-8 4-19-1z" fill="#c0392b" stroke="#6e1712" strokeWidth=".9" />
            <circle cx="6" cy="-1.5" r="1.6" fill="#ffe08a" /><path d="M-2-6q0-8 6-10M1-6q3-7 9-7" stroke="#f5c76b" strokeWidth="1.3" fill="none" strokeLinecap="round" />
            <path d="M14 1q6 1 10-4M14 3q6 4 11 2" stroke="#f5c76b" strokeWidth=".8" fill="none" />
          </g>
        </g></g>
      </g>
    ),
  },
  {
    id: 'obsidian-wyrm', name: 'Obsidian Wyrm', art: (
      <g>
        <defs><linearGradient id="cx-wing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2230" /><stop offset="1" stopColor="#120c14" /></linearGradient></defs>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}><g className="deco-wing">
            <path d="M20-30Q40-62 62-50Q52-46 56-36Q46-36 48-26Q38-28 38-18Q30-22 26-12Z" fill="url(#cx-wing)" stroke="#e0562f" strokeWidth="1.2" />
            <path d="M20-30L62-50M24-24L56-36M28-18L48-26" stroke="#5a3a40" strokeWidth="1" />
          </g></g>
        ))}
        <path d="M-36 30q-14 14 0 24q14 8 30 2q-12 0-18-8q14 4 22-2" fill="none" stroke="#1d151f" strokeWidth="6" strokeLinecap="round" />
        <path d="M-36 30q-14 14 0 24q14 8 30 2" fill="none" stroke="#e0562f" strokeWidth="1" opacity=".7" />
        {[[30, 34], [44, 14], [-46, 6], [-26, 48], [12, 52]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1.2 : 1.7} fill="#ff8a3c" className="deco-ember" style={{ animationDelay: `${i * 0.35}s` }} />)}
      </g>
    ),
  },
  // ---------------------------------------------------------------- Japan After Dark
  {
    id: 'moonlit-torii', name: 'Moonlit Torii', art: (
      <g>
        <circle cx="-30" cy="-50" r="16" fill="#f4ecd2" opacity=".22" className="deco-pulse" /><path d="M-34-62a14 14 0 1 0 12 22a11 11 0 1 1-12-22z" fill="#f4ecd2" />
        <path d="M-60-48q60-10 120 0l-4 6q-56-8-112 0z" fill="#1c1a2a" />
        <path d="M-56-42h112v5h-112z" fill="#c0392b" />
        <rect x="-50" y="-34" width="100" height="4" fill="#c0392b" />
        <rect x="-49" y="-42" width="6" height="92" fill="#c0392b" /><rect x="43" y="-42" width="6" height="92" fill="#c0392b" />
        <rect x="-51" y="46" width="10" height="5" fill="#1c1a2a" /><rect x="41" y="46" width="10" height="5" fill="#1c1a2a" />
        <rect x="-3" y="-41" width="6" height="7" fill="#1c1a2a" />
        <path d="M-60 52q20-6 40-2t40 0t40-2" fill="none" stroke="#3b4a7a" strokeWidth="5" opacity=".55" /><path d="M-60 52q20-6 40-2t40 0t40-2" fill="none" stroke="#c9d4ff" strokeWidth="1" strokeDasharray="4 14" className="deco-dash" />
      </g>
    ),
  },
  {
    id: 'kitsune-mask', name: 'Kitsune Mask', art: (
      <g>
        <path d="M44-6q8 14 2 30" fill="none" stroke="#c99a2e" strokeWidth="1.6" />
        <g transform="translate(46 26)"><g className="deco-swing"><circle r="3" fill="#c99a2e" /><path d="M-3 2q3 12 0 16M0 2q0 12 0 18M3 2q-3 12 0 16" stroke="#c0392b" strokeWidth="1.6" fill="none" /></g></g>
        <g transform="translate(32 -40) rotate(24)">
          <path d="M-16-6l-6-16 12 9M16-6l6-16-12 9" fill="#fbf7ef" stroke="#2b2230" strokeWidth="1" />
          <path d="M-18-8q18-12 36 0q2 14-8 22q-6 6-10 10q-4-4-10-10q-10-8-8-22z" fill="#fbf7ef" stroke="#2b2230" strokeWidth="1.1" />
          <path d="M-20-20l4 6M20-20l-4 6" stroke="#c0392b" strokeWidth="1.6" />
          <path d="M-12-2q4-3 8 0q-4 2-8 0zM4-2q4-3 8 0q-4 2-8 0z" fill="#2b2230" />
          <path d="M-12-6q-2-6 2-10M12-6q2-6-2-10" stroke="#c0392b" strokeWidth="1.4" fill="none" />
          <path d="M-2 10h4l-2 3z" fill="#2b2230" /><path d="M-8 6q8 6 16 0" stroke="#c0392b" strokeWidth="1.2" fill="none" />
        </g>
      </g>
    ),
  },
  {
    id: 'yozakura', name: 'Yozakura Branch', art: (
      <g>
        <path d="M-58 36Q-50 4-44-14Q-36-40-12-52Q4-58 14-56" fill="none" stroke="#2b1d22" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M-46-10q-12-6-14-16M-30-42q-2-10 6-16M-6-54q4-8 12-8M-52 14q-10 2-14-6" fill="none" stroke="#2b1d22" strokeWidth="2" strokeLinecap="round" />
        {[[-46, -18, 5], [-38, -36, 6], [-22, -50, 5.5], [-2, -56, 5], [14, -56, 4.5], [-54, 4, 4.5], [-58, -26, 4], [-24, -60, 3.6], [-52, 22, 3.8]].map(([x, y, r], i) => (
          <Blossom key={i} x={x} y={y} r={r} c={i % 3 ? '#fbeef2' : '#f6cfdb'} core="#9b2c4b" rot={i * 33} />
        ))}
        {[[18, -46], [34, -30], [44, -14], [26, -52]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="2.4" ry="1.5" fill="#f6cfdb" className="deco-fall" style={{ animationDelay: `${i * 1.1}s` }} />)}
      </g>
    ),
  },
  // ---------------------------------------------------------------- India: epics and heritage
  {
    id: 'mayura', name: 'Mayura', art: (
      <g>
        <defs>
          <linearGradient id="cx-vane" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#0e6b62" stopOpacity=".2" /><stop offset=".6" stopColor="#1aa38c" /><stop offset="1" stopColor="#5bd16b" /></linearGradient>
        </defs>
        {range(11, -168, -12).map((deg, i) => {
          const [x1, y1] = polar(36, deg), [x2, y2] = polar(58, deg), [ex, ey] = polar(53, deg);
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#c99a2e" strokeWidth=".9" />
              <ellipse cx={ex} cy={ey} rx="5.4" ry="8.4" fill="url(#cx-vane)" transform={`rotate(${deg + 90} ${ex} ${ey})`} className="deco-twinkle" style={{ animationDelay: `${i * 0.18}s` }} />
              <ellipse cx={ex} cy={ey} rx="3.6" ry="4.6" fill="#e9b949" transform={`rotate(${deg + 90} ${ex} ${ey})`} />
              <ellipse cx={ex} cy={ey} rx="2.6" ry="3.4" fill="#0f7f8c" transform={`rotate(${deg + 90} ${ex} ${ey})`} />
              <ellipse cx={ex} cy={ey} rx="1.5" ry="2" fill="#1b2a6b" transform={`rotate(${deg + 90} ${ex} ${ey})`} />
            </g>
          );
        })}
        <circle r="38.5" fill="none" stroke="#c99a2e" strokeWidth="1.6" />
      </g>
    ),
  },
  {
    id: 'indigo-mandala', name: 'Indigo Mandala', art: (
      <g>
        <circle r="47" fill="none" stroke="#1d2a6b" strokeWidth="18" opacity=".92" />
        <g className="deco-spin">{range(24, 0, 345).map((deg, i) => { const [x, y] = polar(47, deg); return <ellipse key={i} cx={x} cy={y} rx="3" ry="7.5" fill={i % 2 ? '#d6a93c' : '#f1d27a'} transform={`rotate(${deg + 90} ${x} ${y})`} />; })}
        </g>
        {range(24, 7.5, 352.5).map((deg, i) => { const [x, y] = polar(54.5, deg); return <circle key={i} cx={x} cy={y} r="1.6" fill="#f1d27a" className="deco-twinkle" style={{ animationDelay: `${(i % 6) * 0.4}s` }} />; })}
        <circle r="39.5" fill="none" stroke="#f1d27a" strokeWidth="1.2" /><circle r="56.5" fill="none" stroke="#d6a93c" strokeWidth="1" strokeDasharray="1 3" />
        {range(8, 0, 315).map((deg, i) => { const [x, y] = polar(47, deg); return <rect key={i} x={x - 2} y={y - 2} width="4" height="4" fill="#c0392b" transform={`rotate(45 ${x} ${y})`} />; })}
      </g>
    ),
  },
  {
    id: 'toran-arch', name: 'Toran Arch', art: (
      <g>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <rect x="40" y="-12" width="10" height="64" fill="#d9a066" stroke="#8a5a2b" strokeWidth=".8" />
            <path d="M38-14h14v4h-14zM38 50h14v4h-14z" fill="#b5793f" />
            {[-2, 10, 22, 34].map((y) => <path key={y} d={`M42 ${y}h6`} stroke="#8a5a2b" strokeWidth=".8" />)}
          </g>
        ))}
        <path d="M-50-12Q-48-58 0-62Q48-58 50-12" fill="none" stroke="#d9a066" strokeWidth="7" />
        <path d="M-50-12Q-48-58 0-62Q48-58 50-12" fill="none" stroke="#8a5a2b" strokeWidth="1" strokeDasharray="3 3" />
        <path d="M-42-36Q0-46 42-36" fill="none" stroke="#c99a2e" strokeWidth="1.2" />
        {range(11, -38, 38).map((x, i) => <path key={i} d={`M${x} ${-40 + Math.abs(x) * 0.12}l-3 8 3 3 3-3z`} fill={i % 2 ? '#2f8a3a' : '#e8a020'} className="deco-flutter" style={{ animationDelay: `${i * 0.2}s` }} />)}
        {[-44, 44].map((x) => <g key={x}><path d={`M${x}-34v6`} stroke="#c99a2e" /><path d={`M${x - 3}-28h6l-1 4h-4z`} fill="#c99a2e" /></g>)}
      </g>
    ),
  },
  {
    id: 'nakshatra', name: 'Nakshatra Orbit', art: (
      <g>
        <circle r="48" fill="none" stroke="#3b4a8a" strokeWidth="1.2" />
        <circle r="54" fill="none" stroke="#3b4a8a" strokeWidth=".6" strokeDasharray="1 4" />
        {range(27, 0, 360 - 360 / 27).map((deg, i) => { const [x, y] = polar(48, deg); return <circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.8} fill="#e6e9ff" />; })}
        <path d={`M${polar(48, -60).join(' ')}L${polar(54, -48).join(' ')}L${polar(48, -36).join(' ')}M${polar(48, 120).join(' ')}L${polar(54, 132).join(' ')}L${polar(48, 144).join(' ')}`} stroke="#aab4ff" strokeWidth=".6" fill="none" />
        <g className="deco-spin-slow">
          <circle cx="0" cy="-48" r="4.2" fill="#f2b84b" /><circle cx="0" cy="-48" r="7" fill="#f2b84b" opacity=".2" />
          <circle cx="41.6" cy="24" r="3" fill="#dfe3f2" /><circle cx="-41.6" cy="24" r="2.6" fill="#d9583b" />
        </g>
      </g>
    ),
  },
  // ---------------------------------------------------------------- Cosmic and fantasy
  {
    id: 'eclipse', name: 'Eclipse', art: (
      <g>
        <defs><radialGradient id="cx-corona"><stop offset=".62" stopColor="#fff6dc" stopOpacity=".9" /><stop offset=".8" stopColor="#f2c46b" stopOpacity=".35" /><stop offset="1" stopColor="#f2c46b" stopOpacity="0" /></radialGradient></defs>
        <circle r="60" fill="url(#cx-corona)" className="deco-pulse" />
        <g className="deco-spin-slow">{range(36, 0, 350).map((deg, i) => { const [x1, y1] = polar(39, deg), [x2, y2] = polar(46 + (i * 7) % 12, deg); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff3c9" strokeWidth={i % 3 ? 0.7 : 1.4} strokeLinecap="round" />; })}</g>
        <circle r="38.5" fill="none" stroke="#fff6dc" strokeWidth="1.6" />
        <g className="deco-glint"><circle cx="27" cy="-27" r="3.4" fill="#fff" /><path d="M27-35v16M19-27h16" stroke="#fff" strokeWidth=".9" /></g>
      </g>
    ),
  },
  {
    id: 'crystal-spire', name: 'Crystal Spire', art: (
      <g>
        {[[-42, 40, 9, 26, -28], [-30, 46, 7, 20, -8], [-52, 28, 6, 16, -52], [-20, 50, 5, 12, 12], [40, -40, 5, 14, 40], [48, -28, 4, 10, 62]].map(([x, y, w, h, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <path d={`M${-w} 0L${-w} ${-h * 0.7}L0 ${-h}L${w} ${-h * 0.7}L${w} 0Z`} fill={i % 2 ? '#7d6be0' : '#5fc7e6'} opacity=".95" />
            <path d={`M0 ${-h}L0 0M${-w} ${-h * 0.7}L0 ${-h * 0.45}L${w} ${-h * 0.7}`} stroke="#fff" strokeWidth=".7" opacity=".6" fill="none" />
            <path d={`M${-w} 0L${-w} ${-h * 0.7}L0 ${-h}Z`} fill="#fff" opacity=".35" className="deco-twinkle" style={{ animationDelay: `${i * 0.5}s` }} />
          </g>
        ))}
      </g>
    ),
  },
  // ---------------------------------------------------------------- Developer and competitive coding
  {
    id: 'graph-walker', name: 'Graph Walker', art: (
      <g>
        {(() => {
          const nodes = range(10, -90, 234).map((d) => polar(47, d));
          const chords: [number, number][] = [[0, 3], [2, 6], [5, 8], [7, 1]];
          return <>
            {nodes.map(([x, y], i) => { const [x2, y2] = nodes[(i + 1) % nodes.length]; return <line key={i} x1={x} y1={y} x2={x2} y2={y2} stroke="#6f86c9" strokeWidth="1.2" />; })}
            {chords.map(([a, b], i) => <path key={i} d={`M${nodes[a].join(' ')}Q0 0 ${nodes[b].join(' ')}`} fill="none" stroke="#6f86c9" strokeWidth=".6" opacity=".35" />)}
            {nodes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 3 : 4} fill="#141a2e" stroke={i === 0 ? '#ffd27a' : '#9fb4ff'} strokeWidth="1.6" />)}
          </>;
        })()}
        <g className="deco-spin"><circle cx="0" cy="-47" r="2.2" fill="#ffd27a" /><circle cx="0" cy="-47" r="5" fill="#ffd27a" opacity=".25" /></g>
      </g>
    ),
  },
  {
    id: 'circuit-trace', name: 'Circuit Trace', art: (
      <g stroke="#d89b4a" strokeWidth="1.5" fill="none" strokeLinecap="round">
        {[[-40, -14, -50, -14, -50, -30], [-30, -30, -38, -40, -38, -52], [10, -40, 10, -50, 24, -50], [32, -24, 46, -24, 46, -40], [40, 12, 52, 12, 52, 26], [-36, 22, -48, 30, -48, 44]].map(([a, b, c, d, e, f], i) => (
          <g key={i}><path d={`M${a} ${b}L${c} ${d}L${e} ${f}`} /><path d={`M${a} ${b}L${c} ${d}L${e} ${f}`} stroke="#9ff5ff" strokeDasharray="3 40" className="deco-dash" style={{ animationDelay: `${i * 0.3}s` }} /><circle cx={e} cy={f} r="2.6" fill="#0f2a2c" /></g>
        ))}
        <rect x="22" y="34" width="20" height="14" rx="2" fill="#0f2a2c" stroke="#d89b4a" />
        {[25, 30, 35, 40].map((x) => <path key={x} d={`M${x} 48v4M${x} 34v-4`} strokeWidth="1" />)}
        <circle r="38.5" stroke="#d89b4a" strokeWidth="1.2" strokeDasharray="6 3" />
      </g>
    ),
  },
  {
    id: 'grandmaster-laurel', name: 'Grandmaster Laurel', art: (
      <g>
        <defs><linearGradient id="cx-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".5" stopColor="#e3b04b" /><stop offset="1" stopColor="#a8742a" /></linearGradient></defs>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M8 50Q46 40 46-6Q44-34 30-50" fill="none" stroke="#a8742a" strokeWidth="1.6" />
            {range(9, 80, -55).map((deg, i) => { const [x, y] = polar(46, deg); return <ellipse key={i} cx={x} cy={y} rx="3.4" ry="7.5" fill="url(#cx-gold)" transform={`rotate(${deg + 30} ${x} ${y})`} />; })}
          </g>
        ))}
        <path d="M-14 46l-6 12 8-3 4 7 4-12zM14 46l6 12-8-3-4 7-4-12z" fill="#b8282f" />
        <circle cx="0" cy="48" r="11" fill="#ffe9a8" opacity=".25" className="deco-pulse" /><circle cx="0" cy="48" r="7" fill="url(#cx-gold)" stroke="#a8742a" /><path d="M0 43l1.5 3.3 3.6.3-2.8 2.3.9 3.5L0 50.5l-3.2 1.9.9-3.5-2.8-2.3 3.6-.3z" fill="#b8282f" />
      </g>
    ),
  },
  // ---------------------------------------------------------------- Campus legends
  {
    id: 'collegiate-crest', name: 'Collegiate Crest', art: ({ crest }) => {
      const c = crest || { a: '#7a1f2b', b: '#d8b45c', m: '' };
      return (
        <g>
          <circle r="39.5" fill="none" stroke={c.a} strokeWidth="3" /><circle r="42.5" fill="none" stroke={c.b} strokeWidth="1.4" />
          <g transform="translate(0 48)">
            <path d="M-14-12h28v12q0 12-14 18q-14-6-14-18z" fill={c.a} stroke={c.b} strokeWidth="1.6" />
            <path d="M-14-2l14 8 14-8v-4l-14 8-14-8z" fill={c.b} />
            {c.m && <text y="-3" textAnchor="middle" fontSize={c.m.length > 2 ? 6.5 : 8} fontWeight="700" fill={c.b} fontFamily="Georgia, serif">{c.m}</text>}
            {[-1, 1].map((s) => <path key={s} d={`M${s * 16}-6q${s * 8}-2 ${s * 10}-10M${s * 16}-2q${s * 9} 0 ${s * 12}-6`} stroke={c.b} strokeWidth="1.2" fill="none" />)}
          </g>
        </g>
      );
    },
  },
  {
    id: 'guild-champion', name: 'Guild Champion', art: (
      <g>
        <circle r="40" fill="none" stroke="#e3b04b" strokeWidth="3" /><circle r="44" fill="none" stroke="#e3b04b" strokeWidth=".8" />
        <g transform="translate(0 -50)"><path d="M-16 8l-4-16 11 8 9-14 9 14 11-8-4 16z" fill="#e3b04b" stroke="#8a5a12" strokeWidth="1.1" /><circle cx="0" cy="-2" r="2.4" fill="#b8282f" /><circle cx="0" cy="-2" r="5" fill="#ffd27a" opacity=".4" className="deco-pulse" /></g>
        {[-1, 1].map((s) => <path key={s} d="M40 14l14 6-4 6 4 6-14 6z" transform={`scale(${s} 1)`} fill="#b8282f" stroke="#7a1218" strokeWidth=".8" />)}
      </g>
    ),
  },
  {
    id: 'intercollege-victor', name: 'Inter-college Victor', art: (
      <g>
        <circle r="40" fill="none" stroke="#5fb0e6" strokeWidth="2.4" />
        {range(7, -150, -30).map((deg, i) => { const [x, y] = polar(50, deg); return <path key={i} d={`M${x} ${y - 3.4}l1 2.4 2.6.2-2 1.7.6 2.6-2.2-1.4-2.2 1.4.6-2.6-2-1.7 2.6-.2z`} fill="#ffd27a" className="deco-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />; })}
        <g transform="translate(0 50)">
          <path d="M-10-12h20v6q0 10-10 12q-10-2-10-12z" fill="#e3b04b" stroke="#8a5a12" strokeWidth="1" />
          <path d="M-10-10q-8 0-6 7q2 4 6 3M10-10q8 0 6 7q-2 4-6 3" fill="none" stroke="#e3b04b" strokeWidth="1.8" />
          <rect x="-3" y="6" width="6" height="4" fill="#8a5a12" /><rect x="-7" y="10" width="14" height="3" rx="1" fill="#e3b04b" />
        </g>
      </g>
    ),
  },
];
