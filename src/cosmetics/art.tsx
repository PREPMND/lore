import { Aura, Blossom, Cloud, DragonHead, Lin, Motes, PetalDefs, Rad, Sparkle, Sparks, Strand, dur, f, polar, range, rnd, strandEnd, type Crest, type DecoArt, type StrandLook, type StrandP } from './kit';

export type { Crest, DecoArt } from './kit';

/*
 * The collections: original avatar decorations in the avatar's -40..40 space, drawn with the shared kit (kit.tsx).
 * Decorations live between radius ~40 and ~62 and never cover the middle. Free pieces are still; premium and
 * achievement pieces are layered (a `back` layer behind the avatar), lit, and animated with the .deco-* classes,
 * which only run on large avatars and never under reduced motion. Which items are premium is decided by the server.
 */
const H = Math.PI / 2;
const IMPERIAL: StrandP = { from: 40, to: 318, R: 47, amp: 7, waves: 2.5, phase: -H, w: 9, split: 45.6 };
const IMPERIAL_LOOK: StrandLook = { edge: '#0f3527', base: '#2f9a72', light: '#b8f5d8', belly: '#f6e7b8', scale: '#1c6a4c', spine: '#e3b04b', spineEvery: 3 };
const CLOUDBORN: StrandP = { from: 72, to: -58, R: 50, amp: 4, waves: 1, phase: H, w: 7, taper: 0.45, split: 40 };
const CLOUDBORN_LOOK: StrandLook = { edge: '#4a0c0a', base: '#c8402f', light: '#ffb38a', belly: '#f5d58a', scale: '#9a2a1e', spine: '#f5c76b' };

const Gold = ({ id }: { id: string }) => <Lin id={id} stops={[[0, '#fff3c4'], [0.45, '#f0c25c'], [1, '#a8701c']]} />;

export const COLLECTION_DECOS: DecoArt[] = [
  // ---------------------------------------------------------------- Dragon Dynasty
  {
    id: 'imperial-coil', name: 'Imperial Coil',
    back: ({ u }) => (
      <g>
        <Aura u={u} id="imperial" color="#ffd27a" op={0.4} className="deco-pulse" />
        <g className="deco-drift"><Cloud x={-46} y={-44} s={0.55} fill="#fbf6e6" shade="#e8d8a8" line="#b49a5a" /></g>
        <g className="deco-float"><Strand p={IMPERIAL} look={IMPERIAL_LOOK} layer="back" /></g>
      </g>
    ),
    art: ({ u }) => {
      const e = strandEnd(IMPERIAL), [px, py] = polar(55, 352);
      return (
        <g>
          <defs><Rad id={`${u}-pearl`} cx={0.35} cy={0.3} stops={[[0, '#ffffff'], [0.5, '#fff0c2'], [1, '#e3a83a']]} /></defs>
          <g className="deco-float">
            <Strand p={IMPERIAL} look={IMPERIAL_LOOK} layer="front" />
            <path d={`M${polar(40, 40).join(' ')}q8 7 6 14q-3-6-9-6q2 6-1 10q-2-8-6-10z`} fill="#e3b04b" stroke="#0f3527" strokeWidth=".6" />
            <DragonHead x={e.x} y={e.y} rot={e.rot} s={1} base="#2f9a72" edge="#0f3527" light="#b8f5d8" mane="#e3b04b" horn="#f6e7b8" />
          </g>
          <circle cx={px} cy={py} r="10" fill="#ffe6a6" opacity=".35" className="deco-pulse" />
          <circle cx={px} cy={py} r="5" fill={`url(#${u}-pearl)`} stroke="#a8742a" strokeWidth=".5" />
          <Sparkle x={px - 1.6} y={py - 1.8} r={1.4} fill="#ffffff" />
          <g className="deco-drift"><Cloud x={-48} y={44} s={0.68} fill="#fbf6e6" shade="#e8d8a8" line="#b49a5a" /></g>
          <g className="deco-drift" style={{ animationDelay: '-2s' }}><Cloud x={30} y={52} s={0.5} fill="#fbf6e6" shade="#e8d8a8" line="#b49a5a" /></g>
          <Sparks n={10} r0={52} r1={62} color="#ffe9a8" seed={51} />
        </g>
      );
    },
  },
  {
    id: 'cloudborn', name: 'Cloudborn',
    back: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-ray`} stops={[[0, '#fff3c4', 0.7], [1, '#ffd27a', 0]]} /></defs>
        <Aura u={u} id="dawn" color="#ffc98a" op={0.38} />
        <g className="deco-pulse">{range(13, -165, -15).map((deg, i) => { const [x1, y1] = polar(40, deg), [x2, y2] = polar(i % 2 ? 56 : 63, deg); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffe3a8" strokeWidth={i % 2 ? 1.2 : 2.4} strokeLinecap="round" opacity=".55" />; })}</g>
      </g>
    ),
    art: () => {
      const e = strandEnd(CLOUDBORN);
      return (
        <g>
          <g className="deco-float">
            <Strand p={CLOUDBORN} look={CLOUDBORN_LOOK} layer="front" />
            <DragonHead x={e.x} y={e.y} rot={e.rot} s={0.82} flip base="#c8402f" edge="#4a0c0a" light="#ffb38a" mane="#f5c76b" horn="#fbe8c0" />
          </g>
          <Cloud x={50} y={30} s={0.72} fill="#f4f1ff" shade="#d2ccef" line="#8a86c0" />
          <Cloud x={34} y={48} s={0.8} fill="#f4f1ff" shade="#d2ccef" line="#8a86c0" />
          <Cloud x={6} y={56} s={0.78} fill="#f4f1ff" shade="#d2ccef" line="#8a86c0" />
          <Cloud x={-24} y={52} s={0.7} fill="#f4f1ff" shade="#d2ccef" line="#8a86c0" />
          <Cloud x={-46} y={38} s={0.62} fill="#f4f1ff" shade="#d2ccef" line="#8a86c0" />
          <g className="deco-drift"><Cloud x={-42} y={-42} s={0.5} fill="#f4f1ff" shade="#d2ccef" line="#8a86c0" /></g>
          <Sparks n={6} r0={50} r1={60} from={-170} to={-20} color="#fff3c4" seed={61} />
        </g>
      );
    },
  },
  {
    id: 'obsidian-wyrm', name: 'Obsidian Wyrm',
    back: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-wing`} stops={[[0, '#3a2a3e'], [1, '#0e0a12']]} /></defs>
        <Aura u={u} id="lava" color="#ff5a2a" op={0.36} className="deco-pulse" />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}><g className="deco-flap">
            <path d="M16-28Q32-64 66-56Q57-49 61-38Q51-38 53-27Q43-29 43-18Q35-22 28-11Z" fill={`url(#${u}-wing)`} stroke="#1a0e10" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M16-28L66-56M20-24L61-38M24-19L53-27M27-14L43-18" stroke="#5a3a40" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M30-36Q44-46 58-50M33-28Q46-32 56-33" fill="none" stroke="#ff8a3c" strokeWidth=".7" opacity=".7" className="deco-ember" />
            <path d="M66-56l5-3-2 5z" fill="#d8c8b8" />
          </g></g>
        ))}
      </g>
    ),
    art: () => (
      <g>
        <circle r="41.6" fill="none" stroke="#1a1218" strokeWidth="4.4" />
        <circle r="41.6" fill="none" stroke="#ff6a2a" strokeWidth="1.2" strokeDasharray="7 3 2 5 11 4" className="deco-pulse" opacity=".9" />
        <path d="M-34 32q-16 14-2 25q14 8 30 1q-12 0-18-8q14 4 22-2" fill="none" stroke="#1d151f" strokeWidth="6" strokeLinecap="round" />
        <path d="M-34 32q-16 14-2 25q14 8 30 1" fill="none" stroke="#ff6a2a" strokeWidth=".9" opacity=".75" />
        <path d="M-4 58l8-3-6 7z" fill="#1d151f" />
        <Motes pts={[[30, 36], [44, 16], [-48, 6], [-26, 50], [12, 54], [50, -8]]} color="#ff8a3c" r={1.1} />
      </g>
    ),
  },
  // ---------------------------------------------------------------- Japan After Dark
  {
    id: 'moonlit-torii', name: 'Moonlit Torii',
    back: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Lin id={`${u}-lacquer`} x2={1} y2={0} stops={[[0, '#8f1f1a'], [0.45, '#d9432f'], [1, '#9a2a1e']]} /></defs>
        <Aura u={u} id="moon" color="#f4ecd2" r={20} inner={0} op={0.45} cx={-32} cy={-54} />
        <path d="M-36-66a12 12 0 1 0 10 20a9.6 9.6 0 1 1-10-20z" fill="#f6efd6" />
        <rect x="-50" y="-38" width="7" height="94" fill={`url(#${u}-lacquer)`} stroke="#3a0c08" strokeWidth=".8" />
        <rect x="43" y="-38" width="7" height="94" fill={`url(#${u}-lacquer)`} stroke="#3a0c08" strokeWidth=".8" />
        <rect x="-56" y="-33" width="112" height="4.6" fill={`url(#${u}-lacquer)`} stroke="#3a0c08" strokeWidth=".8" />
        <path d="M-58-45H58V-40H-58Z" fill={`url(#${u}-lacquer)`} stroke="#3a0c08" strokeWidth=".8" />
        <path d="M-66-52Q0-60 66-52L63-45Q0-52-63-45Z" fill="#1c1a2a" stroke="#0a0910" strokeWidth=".8" />
        <rect x="-3.4" y="-41" width="6.8" height="8" fill="#1c1a2a" />
      </g>
    ),
    art: () => (
      <g>
        <rect x="-52" y="52" width="11" height="5" rx="1" fill="#2a2834" /><rect x="41" y="52" width="11" height="5" rx="1" fill="#2a2834" />
        <path d="M-62 58q20-5 40-1t40 0t40-2" fill="none" stroke="#3b4a7a" strokeWidth="4" opacity=".5" strokeLinecap="round" />
        <path d="M-44 60h12M-6 60h16M26 59h12" stroke="#c9d4ff" strokeWidth=".9" opacity=".6" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'kitsune-mask', name: 'Kitsune Mask',
    back: ({ u }) => (
      <g>
        <Aura u={u} id="shrine" color="#ffb36b" op={0.26} />
        <path d={`M${polar(52, 196).join(' ')}Q0-66 ${polar(52, 344).join(' ')}`} fill="none" stroke="#7a5a2a" strokeWidth="6.4" strokeLinecap="round" />
        <path d={`M${polar(52, 196).join(' ')}Q0-66 ${polar(52, 344).join(' ')}`} fill="none" stroke="#e2c58c" strokeWidth="4.4" strokeLinecap="round" />
        <path d={`M${polar(52, 196).join(' ')}Q0-66 ${polar(52, 344).join(' ')}`} fill="none" stroke="#9a7a42" strokeWidth="4.4" strokeDasharray="1.4 2.6" />
      </g>
    ),
    art: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Lin id={`${u}-mask`} stops={[[0, '#ffffff'], [1, '#efe4d2']]} /></defs>
        {[-36, -14, 14].map((x, i) => (
          <g key={x} transform={`translate(${x} ${-55 + Math.abs(x) * 0.12})`}><g className="deco-flutter" style={{ animationDelay: `${i * 0.3}s` }}>
            <path d="M-2 0H2V4H-1V8H3V12H0V16" fill="none" stroke="#fffaf0" strokeWidth="2.4" />
            <path d="M-2 0H2V4H-1V8H3V12H0V16" fill="none" stroke="#c9bfae" strokeWidth=".4" />
          </g></g>
        ))}
        <g transform="translate(37 -34) rotate(24)">
          <path d="M-16-6l-6-17 12 9M16-6l6-17-12 9" fill={`url(#${u}-mask)`} stroke="#2b2230" strokeWidth="1" />
          <path d="M-14-11l-4-8 6 5M14-11l4-8-6 5" fill="#e04848" />
          <path d="M-18-8q18-12 36 0q2 14-8 22q-6 6-10 10q-4-4-10-10q-10-8-8-22z" fill={`url(#${u}-mask)`} stroke="#2b2230" strokeWidth="1.1" />
          <path d="M-12-3q4-3 8 0q-4 2-8 0zM4-3q4-3 8 0q-4 2-8 0z" fill="#2b2230" />
          <path d="M-11-3.6q2-1 4 0M5-3.6q2-1 4 0" stroke="#e8b04a" strokeWidth=".8" fill="none" />
          <path d="M-12-7q-2-6 2-10M12-7q2-6-2-10M-14 2q3 2 6 1M14 2q-3 2-6 1" stroke="#e04848" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M-2 10h4l-2 3z" fill="#2b2230" /><path d="M-7 6q7 5 14 0" stroke="#e04848" strokeWidth="1.1" fill="none" />
        </g>
        <path d="M46-14q6 14 2 30" fill="none" stroke="#c99a2e" strokeWidth="1.4" />
        <g transform="translate(48 16)"><g className="deco-swing"><circle r="2.8" fill="#e8b04a" stroke="#7a5a12" strokeWidth=".5" /><path d="M-2.4 2q2 9 0 13M0 2v15M2.4 2q-2 9 0 13" stroke="#d9432f" strokeWidth="1.5" fill="none" strokeLinecap="round" /></g></g>
        {[[-52, -4], [-44, 30]].map(([x, y], i) => <g key={x} transform={`translate(${x} ${y})`} className="deco-ember" style={{ animationDelay: `${i * 0.6}s` }}><circle r="5.4" fill="#7fd8ff" opacity=".22" /><path d="M0 3.6C-3.6 3.6-4.2-1-2.2-3.2C-1.4-1.4 0-1.4 0-3.8C1.8-2.2 4 0 3.2 2.2C2.6 3.2 1.4 3.6 0 3.6Z" fill="#dff7ff" /></g>)}
      </g>
    ),
  },
  {
    id: 'yozakura', name: 'Yozakura Branch',
    art: ({ u }) => (
      <g strokeLinecap="round">
        <PetalDefs u={u} />
        <Aura u={u} id="lantern" color="#ffb36b" r={13} inner={0} op={0.55} cx={44} cy={-26} />
        <path d="M-58 38Q-50 4-44-14Q-36-40-12-52Q8-60 30-52Q40-48 46-40" fill="none" stroke="#2b1d22" strokeWidth="3.8" />
        <path d="M-58 38Q-50 4-44-14Q-36-40-12-52" fill="none" stroke="#5a4048" strokeWidth="1.2" />
        <path d="M-46-10q-12-6-14-16M-30-42q-2-10 6-16M-6-54q4-8 12-8M-52 14q-10 2-14-6M18-56q4-6 10-6" fill="none" stroke="#2b1d22" strokeWidth="1.9" />
        <path d="M44-42V-34" stroke="#2b1d22" strokeWidth=".8" />
        <g transform="translate(44 -26)" strokeLinejoin="round">
          <rect x="-4" y="-8.6" width="8" height="2" rx=".5" fill="#1c1a2a" />
          <ellipse rx="6" ry="7.4" fill="#ff7a4a" stroke="#7a2a14" strokeWidth=".6" />
          <ellipse rx="2.8" ry="4.4" fill="#ffd59a" opacity=".85" />
          <path d="M-5.6-3H5.6M-6 0H6M-5.6 3H5.6" stroke="#c45a2a" strokeWidth=".5" />
          <rect x="-4" y="6.6" width="8" height="2" rx=".5" fill="#1c1a2a" />
        </g>
        {[[-46, -18, 5.2], [-38, -36, 6], [-22, -50, 5.6], [-2, -57, 5.2], [16, -57, 4.6], [-54, 4, 4.8], [-59, -26, 4.2], [-26, -61, 3.6], [-52, 22, 4], [30, -54, 4]].map(([x, y, r], i) => (
          <Blossom key={i} x={x} y={y} r={r} u={u} tone={i % 3 ? 'white' : 'pink'} rot={i * 33} />
        ))}
        {[[-34, -58], [6, -64], [-62, -10]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="1.6" ry="2.4" fill="#ffc6d8" stroke="#b4506e" strokeWidth=".3" />)}
      </g>
    ),
  },
  // ---------------------------------------------------------------- India: epics and heritage
  {
    id: 'mayura', name: 'Mayura',
    back: ({ u }) => {
      const eye = (deg: number, r: number, k: number, s: number) => {
        const [x, y] = polar(r, deg), [sx, sy] = polar(35, deg), rot = f(deg + 90);
        return (
          <g key={`${deg}${k}`}>
            <line x1={sx} y1={sy} x2={x} y2={y} stroke="#c9a24a" strokeWidth=".8" />
            <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
              <ellipse rx="6.4" ry="10.4" fill={`url(#${u}-vane)`} />
              <path d="M0 10V-10M0 4l-5-4M0 4l5-4M0-2l-5-4M0-2l5-4" stroke="#7fe0a8" strokeWidth=".4" opacity=".55" />
              <ellipse cy="-1.4" rx="3.9" ry="5" fill="#e9b949" />
              <ellipse cy="-1.4" rx="2.9" ry="3.8" fill="#0f7f8c" />
              <ellipse cy="-1" rx="1.7" ry="2.3" fill="#1b2a6b" />
              <ellipse cy="-1.4" rx="3.9" ry="5" fill="#9ff5ff" className="deco-twinkle" opacity=".35" style={{ animationDelay: `${f(rnd(k, 3) * 2.4)}s` }} />
            </g>
          </g>
        );
      };
      return (
        <g>
          <defs><Rad id={`${u}-vane`} stops={[[0, '#5bd16b'], [0.6, '#1aa38c'], [1, '#0e6b62', 0.15]]} /></defs>
          <Aura u={u} id="mayura" color="#1aa38c" op={0.35} className="deco-pulse" />
          {range(16, -205, 25).map((deg, i) => eye(deg, 47, i + 40, 0.78))}
          {range(15, -197, 17).map((deg, i) => eye(deg, 55, i, 1))}
        </g>
      );
    },
    art: ({ u }) => (
      <g>
        <defs><Gold id={`${u}-gold`} /></defs>
        <circle r="40.8" fill="none" stroke={`url(#${u}-gold)`} strokeWidth="3.2" />
        <circle r="40.8" fill="none" stroke="#7a4f12" strokeWidth=".5" strokeDasharray="1 2" />
        {range(5, 60, 120).map((deg, i) => { const [x, y] = polar(42, deg); return <g key={i} transform={`translate(${x} ${y})`}><g className="deco-swing" style={{ animationDelay: `${i * 0.2}s` }}><path d="M0 0v3" stroke="#c99a2e" strokeWidth=".8" /><path d="M0 3q-2.6 3 0 6q2.6-3 0-6z" fill={i % 2 ? '#1aa38c' : '#e0344f'} stroke="#7a4f12" strokeWidth=".4" /></g></g>; })}
        <Sparks n={8} r0={56} r1={64} from={-200} to={20} color="#fff3c4" seed={71} />
      </g>
    ),
  },
  {
    id: 'indigo-mandala', name: 'Indigo Mandala',
    back: () => (
      <g>
        <circle r="47" fill="none" stroke="#141d4f" strokeWidth="18" opacity=".95" />
        <g className="deco-spin-slow">
          {range(16, 0, 337.5).map((deg, i) => { const [x, y] = polar(49, deg); return <path key={i} d="M0 7C-5 3-5-4 0-9C5-4 5 3 0 7Z" fill="#2c3d96" stroke="#e8c26a" strokeWidth=".7" transform={`translate(${x} ${y}) rotate(${f(deg + 90)})`} />; })}
        </g>
        <g className="deco-spin-rev">
          {range(16, 11.25, 348.75).map((deg, i) => { const [x, y] = polar(44.6, deg); return <path key={i} d="M0 5C-3.4 2-3.4-3 0-6C3.4-3 3.4 2 0 5Z" fill="#4a64c8" stroke="#f1d27a" strokeWidth=".6" transform={`translate(${x} ${y}) rotate(${f(deg + 90)})`} />; })}
        </g>
      </g>
    ),
    art: () => (
      <g>
        <circle r="40.6" fill="none" stroke="#f1d27a" strokeWidth="1.2" />
        <circle r="56.6" fill="none" stroke="#d6a93c" strokeWidth=".9" strokeDasharray="1 3" />
        {range(24, 7.5, 352.5).map((deg, i) => { const [x, y] = polar(56.6, deg); return <circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.8} fill="#f1d27a" className="deco-twinkle" style={{ animationDelay: `${(i % 6) * 0.4}s` }} />; })}
        {range(8, 0, 315).map((deg, i) => { const [x, y] = polar(41, deg); return <path key={i} d={`M${x} ${y - 2.6}L${x + 2} ${y}L${x} ${y + 2.6}L${x - 2} ${y}Z`} fill="#d9343f" stroke="#7a1218" strokeWidth=".4" />; })}
      </g>
    ),
  },
  {
    id: 'toran-arch', name: 'Toran Arch',
    back: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Lin id={`${u}-wood`} x2={1} y2={0} stops={[[0, '#a8703c'], [0.5, '#e0a868'], [1, '#9a6432']]} /></defs>
        {[-1, 1].map((side) => <g key={side} transform={`scale(${side} 1)`}><rect x="41" y="-14" width="9" height="70" fill={`url(#${u}-wood)`} stroke="#5a3a1a" strokeWidth=".8" /><path d="M39-16h13v4h-13zM39 52h13v4h-13z" fill="#7a4e24" />{[0, 14, 28, 42].map((y) => <path key={y} d={`M43 ${y}h5M43 ${y + 3}h5`} stroke="#7a4e24" strokeWidth=".6" />)}</g>)}
        <path d="M-50-14Q-48-62 0-66Q48-62 50-14" fill="none" stroke="#5a3a1a" strokeWidth="9" />
        <path d="M-50-14Q-48-62 0-66Q48-62 50-14" fill="none" stroke={`url(#${u}-wood)`} strokeWidth="7" />
        <path d="M-50-14Q-48-62 0-66Q48-62 50-14" fill="none" stroke="#7a4e24" strokeWidth=".8" strokeDasharray="3 3" />
      </g>
    ),
    art: () => (
      <g>
        {[[-46, -24, -22, -46], [-22, -46, 22, -46], [22, -46, 46, -24]].map(([x1, y1, x2, y2], k) => {
          const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + 9;
          return range(9, 0, 1).map((t, i) => { const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2, y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2; return <circle key={`${k}${i}`} cx={f(x)} cy={f(y)} r="2.4" fill={i % 2 ? '#ffb020' : '#ff7a1a'} stroke="#a8480a" strokeWidth=".4" />; });
        })}
        {range(9, -36, 36).map((x, i) => <path key={i} d={`M${f(x)} ${f(-52 + Math.abs(x) * 0.18)}q-3 6 0 11q3-5 0-11z`} fill={i % 2 ? '#2f8a3a' : '#4aa84f'} stroke="#1f5a26" strokeWidth=".4" />)}
        {[-46, 46].map((x) => <g key={x}><path d={`M${x}-24v5`} stroke="#c99a2e" strokeWidth=".8" /><path d={`M${x - 3}-19q3-4 6 0l1 4h-8z`} fill="#e3b04b" stroke="#7a5a12" strokeWidth=".5" /><circle cx={x} cy={-14} r=".9" fill="#7a5a12" /></g>)}
      </g>
    ),
  },
  {
    id: 'nakshatra', name: 'Nakshatra Orbit',
    back: ({ u }) => (
      <g>
        <Aura u={u} id="night" color="#6f7fe8" op={0.3} />
        <circle r="48" fill="none" stroke="#b08a3a" strokeWidth="2.4" />
        <circle r="48" fill="none" stroke="#f1d27a" strokeWidth=".6" />
        <circle r="55.6" fill="none" stroke="#b08a3a" strokeWidth="1" />
        {range(27, 0, 360 - 360 / 27).map((deg, i) => { const [x1, y1] = polar(53.4, deg), [x2, y2] = polar(55.6, deg); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f1d27a" strokeWidth=".7" />; })}
      </g>
    ),
    art: ({ u }) => (
      <g>
        <defs>
          <Rad id={`${u}-sun`} cx={0.35} cy={0.3} stops={[[0, '#fff6d6'], [0.5, '#f2b84b'], [1, '#c7741e']]} />
          <Lin id={`${u}-tail`} x2={1} y2={0} stops={[[0, '#bfe0ff', 0], [1, '#ffffff']]} />
        </defs>
        {range(27, 0, 360 - 360 / 27).map((deg, i) => { const [x, y] = polar(51.6, deg); return <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.4} fill="#e6e9ff" className={i % 3 ? undefined : 'deco-twinkle'} style={{ animationDelay: `${(i % 9) * 0.3}s` }} />; })}
        <g className="deco-spin" style={dur(34)}><circle cx="0" cy="-48" r="8" fill="#f2b84b" opacity=".25" /><circle cx="0" cy="-48" r="4.4" fill={`url(#${u}-sun)`} /></g>
        <g className="deco-spin-rev" style={dur(22)}><circle cx="41.6" cy="24" r="3" fill="#e6e9f2" /><circle cx="42.6" cy="23" r="3" fill="#2a2f5a" opacity=".55" /></g>
        <g className="deco-spin" style={dur(26, -9)}><circle cx="-39" cy="38" r="2.6" fill="#d9583b" /></g>
        <g className="deco-spin" style={dur(12)}><g transform="translate(0 -60)"><path d="M-14-1.2L0-1.6L0 1.6L-14 1.2Z" fill={`url(#${u}-tail)`} /><circle r="1.8" fill="#ffffff" /></g></g>
      </g>
    ),
  },
  // ---------------------------------------------------------------- Cosmic and fantasy
  {
    id: 'eclipse', name: 'Eclipse',
    back: ({ u }) => (
      <g>
        <defs><Rad id={`${u}-corona`} stops={[[0.6, '#fff6dc', 0.95], [0.72, '#f2c46b', 0.5], [1, '#f2c46b', 0]]} /></defs>
        <circle r="64" fill={`url(#${u}-corona)`} className="deco-pulse" />
        <g className="deco-spin-slow">{range(48, 0, 352.5).map((deg, i) => { const [x1, y1] = polar(39, deg), [x2, y2] = polar(47 + rnd(i, 2) * 15, deg); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff3c9" strokeWidth={i % 3 ? 0.6 : 1.4} strokeLinecap="round" opacity={f(0.5 + rnd(i, 3) * 0.5)} />; })}</g>
        <g className="deco-spin-rev">{range(24, 3.75, 348.75).map((deg, i) => { const [x1, y1] = polar(40, deg), [x2, y2] = polar(52 + rnd(i, 5) * 6, deg); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd27a" strokeWidth=".5" strokeLinecap="round" opacity=".7" />; })}</g>
      </g>
    ),
    art: () => (
      <g>
        <circle r="39.8" fill="none" stroke="#fffaf0" strokeWidth="1.6" />
        {[[200, 14], [120, 10], [330, 8]].map(([deg, h], i) => { const [x1, y1] = polar(39.8, deg - 6), [x2, y2] = polar(39.8, deg + 6), [cx, cy] = polar(39.8 + h * 1.8, deg); return <path key={i} d={`M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`} fill="none" stroke="#ff6a4a" strokeWidth="1.8" strokeLinecap="round" className="deco-pulse" style={{ animationDelay: `${i * 0.7}s` }} />; })}
        <g transform="translate(27 -29)"><circle r="6" fill="#ffffff" opacity=".3" className="deco-pulse" /><Sparkle x={0} y={0} r={8} fill="#ffffff" className="deco-glint" /></g>
      </g>
    ),
  },
  {
    id: 'crystal-spire', name: 'Crystal Spire',
    back: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Lin id={`${u}-amethyst`} x2={1} y2={0} stops={[[0, '#c8b8ff'], [0.5, '#8a70e8'], [1, '#4a3aa8']]} /></defs>
        {[[42, -40, 6, 22, 40], [52, -26, 4.4, 15, 62], [30, -50, 4, 13, 22]].map(([x, y, w, h, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><path d={`M${-w} 0V${-h * 0.7}L0 ${-h}L${w} ${-h * 0.7}V0Z`} fill={`url(#${u}-amethyst)`} stroke="#2a1f6a" strokeWidth=".6" /><path d={`M0 ${-h}V0`} stroke="#ffffff" strokeWidth=".5" opacity=".5" /></g>
        ))}
      </g>
    ),
    art: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Lin id={`${u}-aqua`} x2={1} y2={0} stops={[[0, '#d8fbff'], [0.5, '#5fc7e6'], [1, '#2a6fa8']]} /></defs>
        {[[-42, 42, 9, 28, -28], [-29, 48, 7, 21, -6], [-53, 30, 6, 17, -52], [-17, 52, 5, 13, 14], [-50, 46, 4, 10, -38]].map(([x, y, w, h, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <path d={`M${-w} 0V${-h * 0.7}L0 ${-h}L${w} ${-h * 0.7}V0Z`} fill={`url(#${u}-aqua)`} stroke="#164a72" strokeWidth=".6" />
            <path d={`M${-w} ${-h * 0.7}L0 ${-h * 0.5}L${w} ${-h * 0.7}M0 ${-h}V${-h * 0.5}`} stroke="#ffffff" strokeWidth=".6" opacity=".7" fill="none" />
            <path d={`M${-w} 0V${-h * 0.7}L0 ${-h * 0.5}V0Z`} fill="#ffffff" opacity=".28" />
          </g>
        ))}
        <path d="M-60 54Q-36 48-8 56" fill="none" stroke="#2a3a5a" strokeWidth="2.4" strokeLinecap="round" opacity=".6" />
        <Sparkle x={-38} y={18} r={2.2} fill="#ffffff" className="" /><Sparkle x={46} y={-58} r={1.8} fill="#ffffff" className="" />
      </g>
    ),
  },
  // ---------------------------------------------------------------- Developer and competitive coding
  {
    id: 'graph-walker', name: 'Graph Walker',
    art: () => {
      const nodes = range(10, -90, 234).map((d) => polar(48, d));
      const chords: [number, number][] = [[0, 3], [2, 6], [5, 8], [7, 1]];
      return (
        <g>
          {nodes.map(([x, y], i) => { const [x2, y2] = nodes[(i + 1) % nodes.length]; return <line key={i} x1={x} y1={y} x2={x2} y2={y2} stroke={i < 3 ? '#ffd27a' : '#6f86c9'} strokeWidth={i < 3 ? 2 : 1.3} strokeLinecap="round" />; })}
          {chords.map(([a, b], i) => <path key={i} d={`M${nodes[a].join(' ')}Q0 0 ${nodes[b].join(' ')}`} fill="none" stroke="#6f86c9" strokeWidth=".6" opacity=".3" strokeDasharray="2 2" />)}
          {nodes.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={i % 3 ? 3.4 : 4.4} fill="#141a2e" stroke={i <= 3 ? '#ffd27a' : '#9fb4ff'} strokeWidth="1.6" />
              <circle cx={x} cy={y} r={i % 3 ? 1.2 : 1.8} fill={i <= 3 ? '#ffd27a' : '#3a4a7a'} />
            </g>
          ))}
          <circle cx={nodes[0][0]} cy={nodes[0][1]} r="7" fill="none" stroke="#ffd27a" strokeWidth=".7" strokeDasharray="1.4 1.4" />
        </g>
      );
    },
  },
  {
    id: 'circuit-trace', name: 'Circuit Trace',
    back: () => (
      <g>
        <circle r="47" fill="none" stroke="#0d3326" strokeWidth="14" opacity=".96" />
        <circle r="40.4" fill="none" stroke="#c88a3a" strokeWidth=".8" /><circle r="53.6" fill="none" stroke="#c88a3a" strokeWidth=".8" />
      </g>
    ),
    art: () => {
      const traces = range(10, 0, 324).map((deg, i) => { const [a, b] = polar(41, deg), [c, d] = polar(i % 2 ? 46 : 50, deg), [e, g] = polar(i % 2 ? 46 : 50, deg + 22); return `M${a} ${b}L${c} ${d}L${e} ${g}`; });
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {traces.map((d, i) => <path key={i} d={d} stroke="#d89b4a" strokeWidth="1.3" />)}
          {traces.map((d, i) => <path key={`p${i}`} d={d} stroke="#9ff5ff" strokeWidth="1.6" strokeDasharray="2.4 40" className="deco-dash" style={{ animationDelay: `${f(i * 0.26)}s` }} />)}
          {range(10, 22, 346).map((deg, i) => { const [x, y] = polar(i % 2 ? 46 : 50, deg); return <circle key={i} cx={x} cy={y} r="1.6" fill="#0d3326" stroke="#e0a85a" strokeWidth=".8" />; })}
          {[[0, '#5ef2b8'], [120, '#ff6a6a'], [240, '#5ef2b8']].map(([deg, c], i) => { const [x, y] = polar(56.6, deg as number); return <g key={i} className="deco-ember" style={{ animationDelay: `${i * 0.5}s` }}><circle cx={x} cy={y} r="3.6" fill={c as string} opacity=".25" /><circle cx={x} cy={y} r="1.7" fill={c as string} /></g>; })}
          <g transform="translate(36 38) rotate(-42)">
            <rect x="-9" y="-6" width="18" height="12" rx="1.6" fill="#141a1e" stroke="#d89b4a" strokeWidth=".9" />
            {[-6, -2, 2, 6].map((x) => <path key={x} d={`M${x} 6v3M${x}-6v-3`} stroke="#d89b4a" strokeWidth=".9" />)}
            <circle cx="-5.4" cy="-2.6" r=".9" fill="#d89b4a" />
          </g>
        </g>
      );
    },
  },
  {
    id: 'grandmaster-laurel', name: 'Grandmaster Laurel',
    back: ({ u }) => <Aura u={u} id="gm" color="#ffd27a" op={0.42} className="deco-pulse" />,
    art: ({ u }) => (
      <g>
        <defs><Gold id={`${u}-gold`} /><Rad id={`${u}-medal`} cx={0.35} cy={0.3} stops={[[0, '#fff6d6'], [0.5, '#f0c25c'], [1, '#a8701c']]} /></defs>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M8 50Q46 41 47-6Q46-34 31-51" fill="none" stroke="#a8742a" strokeWidth="1.6" strokeLinecap="round" />
            {range(12, 76, -58).map((deg, i) => { const [x, y] = polar(i % 2 ? 51 : 45.6, deg); return <g key={i} transform={`translate(${x} ${y}) rotate(${f(deg + (i % 2 ? 24 : -24))})`}><path d="M0 4.6Q-3.4-.6 0-6.8Q3.4-.6 0 4.6Z" fill={`url(#${u}-gold)`} stroke="#7a4f12" strokeWidth=".5" /><path d="M0 3.6V-5.4" stroke="#7a4f12" strokeWidth=".35" /></g>; })}
          </g>
        ))}
        <path d="M-12 46l-7 13 8-3 4 7 4-12zM12 46l7 13-8-3-4 7-4-12z" fill="#b8282f" stroke="#5a0f14" strokeWidth=".5" strokeLinejoin="round" />
        <circle cy="48" r="12" fill="#ffe9a8" opacity=".25" className="deco-pulse" />
        <circle cy="48" r="7.6" fill={`url(#${u}-medal)`} stroke="#7a4f12" strokeWidth=".8" />
        <circle cy="48" r="5.6" fill="none" stroke="#7a4f12" strokeWidth=".4" strokeDasharray=".8 .8" />
        <path d="M0 43.4l1.5 3.2 3.5.4-2.6 2.3.8 3.4L0 51l-3.2 1.7.8-3.4-2.6-2.3 3.5-.4z" fill="#b8282f" />
        <Sparkle x={-30} y={-42} r={2.6} fill="#ffffff" className="deco-glint" /><Sparkle x={34} y={-38} r={2} fill="#ffffff" className="deco-glint" d={1.4} />
      </g>
    ),
  },
  // ---------------------------------------------------------------- Campus legends
  {
    id: 'collegiate-crest', name: 'Collegiate Crest', art: ({ crest }) => {
      const c: Crest = crest || { a: '#7a1f2b', b: '#d8b45c', m: '' };
      return (
        <g strokeLinejoin="round">
          <circle r="41" fill="none" stroke={c.a} strokeWidth="3.6" />
          <circle r="41" fill="none" stroke="#ffffff" strokeWidth=".6" strokeDasharray="1.6 1.6" opacity=".45" />
          <circle r="43.8" fill="none" stroke={c.b} strokeWidth="1.3" />
          {[-1, 1].map((s) => <g key={s} transform={`scale(${s} 1)`}>{range(4, 64, 40).map((deg, i) => { const [x, y] = polar(47, deg); return <path key={i} d="M0 3Q-2.4-1 0-4.6Q2.4-1 0 3Z" fill={c.b} stroke="#00000055" strokeWidth=".3" transform={`translate(${x} ${y}) rotate(${f(deg - 20)})`} />; })}</g>)}
          <g transform="translate(0 46)">
            <path d="M-13-12h26v11q0 11-13 17q-13-6-13-17z" fill={c.a} stroke={c.b} strokeWidth="1.6" />
            <path d="M-13-12h26v4h-26z" fill={c.b} opacity=".35" />
            {c.m ? <text y="3" textAnchor="middle" fontSize={c.m.length > 2 ? 7 : 9} fontWeight="800" fill={c.b} fontFamily="Georgia, serif">{c.m}</text>
              : <path d="M-8 2l8-6 8 6v2l-8-6-8 6z" fill={c.b} />}
          </g>
          <g transform="translate(0 64)">
            <path d="M-20-3h40l-3 3 3 3h-40l3-3z" fill={c.b} stroke="#00000066" strokeWidth=".5" />
            <path d="M-14-3h28v6h-28z" fill={c.b} />
            <path d="M-14-3h28" stroke="#ffffff" strokeWidth=".5" opacity=".5" />
          </g>
        </g>
      );
    },
  },
  {
    id: 'guild-champion', name: 'Guild Champion',
    back: ({ u }) => (
      <g>
        <Aura u={u} id="champ" color="#ffd27a" op={0.4} className="deco-pulse" />
        {[-1, 1].map((s) => <g key={s} transform={`scale(${s} 1)`}><path d="M34-40V30" stroke="#7a5a2a" strokeWidth="1.6" /><circle cx="34" cy="-41" r="1.8" fill="#e3b04b" /></g>)}
      </g>
    ),
    art: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Gold id={`${u}-gold`} /><Lin id={`${u}-banner`} stops={[[0, '#d9343f'], [1, '#7a1218']]} /></defs>
        <circle r="41" fill="none" stroke={`url(#${u}-gold)`} strokeWidth="3.4" />
        <circle r="44.8" fill="none" stroke="#e3b04b" strokeWidth=".8" />
        {[-1, 1].map((s) => (
          <g key={s} transform={`scale(${s} 1) translate(35 -36)`}><g className="deco-flutter" style={{ animationDelay: `${s > 0 ? 0 : 0.4}s` }}>
            <path d="M0 0H16V26L8 21L0 26Z" fill={`url(#${u}-banner)`} stroke="#5a0f14" strokeWidth=".7" />
            <path d="M0 2.4H16" stroke="#e3b04b" strokeWidth="1.2" />
            <path d="M8 8l1.4 3 3.2.3-2.4 2.1.7 3.1L8 15l-2.9 1.5.7-3.1-2.4-2.1 3.2-.3z" fill="#e3b04b" />
          </g></g>
        ))}
        <g transform="translate(0 -51)">
          <path d="M-17 8l-4-16 11 8 10-15 10 15 11-8-4 16z" fill={`url(#${u}-gold)`} stroke="#6e4a10" strokeWidth="1" />
          <rect x="-17.4" y="6.6" width="34.8" height="5" rx="1.4" fill={`url(#${u}-gold)`} stroke="#6e4a10" strokeWidth=".9" />
          <circle cy="9" r="5.6" fill="#ff5a6a" opacity=".3" className="deco-pulse" />
          <ellipse cy="9" rx="2.6" ry="2.1" fill="#d9343f" stroke="#4a0a14" strokeWidth=".5" />
          <Sparkle x={0} y={-7} r={2.4} fill="#ffffff" className="deco-glint" />
        </g>
        <Sparks n={6} r0={50} r1={60} from={20} to={160} color="#fff3c4" seed={81} />
      </g>
    ),
  },
  {
    id: 'intercollege-victor', name: 'Inter-college Victor',
    back: ({ u }) => <Aura u={u} id="victor" color="#5fb0e6" op={0.36} className="deco-pulse" />,
    art: ({ u }) => (
      <g strokeLinejoin="round">
        <defs><Gold id={`${u}-gold`} /></defs>
        <circle r="41" fill="none" stroke="#5fb0e6" strokeWidth="2.8" />
        <circle r="44.2" fill="none" stroke="#bfe0ff" strokeWidth=".7" strokeDasharray="2 2" />
        {range(7, -150, -30).map((deg, i) => { const [x, y] = polar(52, deg), s = i === 3 ? 1.5 : 1; return <path key={i} d={`M0-4l1.2 2.7 3 .3-2.3 2 .7 3L0 2.5l-2.6 1.5.7-3-2.3-2 3-.3z`} transform={`translate(${x} ${y}) scale(${s})`} fill={`url(#${u}-gold)`} stroke="#7a4f12" strokeWidth=".4" className="deco-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />; })}
        <g transform="translate(0 52)">
          <path d="M-10-13h20v6q0 10-10 12q-10-2-10-12z" fill={`url(#${u}-gold)`} stroke="#7a4f12" strokeWidth=".9" />
          <path d="M-10-11q-8 0-6 7q2 4 6 3M10-11q8 0 6 7q-2 4-6 3" fill="none" stroke="#e3b04b" strokeWidth="1.8" />
          <path d="M-6-11q1 8 4 13" stroke="#ffffff" strokeWidth="1" opacity=".6" fill="none" />
          <rect x="-3" y="5" width="6" height="4" fill="#a8701c" /><rect x="-8" y="9" width="16" height="3.4" rx="1" fill={`url(#${u}-gold)`} stroke="#7a4f12" strokeWidth=".6" />
        </g>
        {[[-30, -60, '#ff6a8a'], [24, -62, '#5ef2b8'], [-48, -40, '#ffd27a'], [44, -44, '#7fc8ff'], [6, -66, '#b18cff']].map(([x, y, c], i) => <rect key={i} x={x as number} y={y as number} width="2.4" height="1.4" fill={c as string} className="deco-fall" style={dur(3.6 + i * 0.4, i * 0.7)} />)}
      </g>
    ),
  },
];
