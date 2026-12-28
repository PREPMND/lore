import { Aura, Blossom, Cloud, DragonHead, Lin, Motes, PetalDefs, Pumpkin, PumpkinDefs, Rad, Sparkle, Sparks, Strand, dur, f, polar, range, rnd, strandEnd, strandPoints, type DecoArt, type StrandLook, type StrandP } from './kit';

/*
 * The classic decorations, drawn with the shared kit (kit.tsx). The free laurel is a still, hand-tied wreath; every
 * premium piece is layered (a back layer behind the avatar and a front layer), lit, and alive with small motion.
 */
const H = Math.PI / 2;

const DRAGON: StrandP = { from: 150, to: 318, R: 46.5, amp: 6, waves: 1.5, phase: -H, w: 7.6, split: 45 };
const DRAGON_LOOK: StrandLook = { edge: '#0c3324', base: '#2f9a62', light: '#a6f2c6', belly: '#f3e6b0', scale: '#1d6e45', spine: '#f2c46b' };
const STORM: StrandP = { from: 25, to: -150, R: 46.5, amp: 6, waves: 1.5, phase: -H, w: 7.2, split: 45 };
const STORM_LOOK: StrandLook = { edge: '#0b1431', base: '#2f4f99', light: '#a9e2ff', belly: '#dff3ff', scale: '#1c3066', spine: '#e8f6ff' };
const VINE: StrandP = { from: 112, to: 332, R: 46, amp: 4, waves: 2.5, phase: -H, w: 3.2, taper: 0.55, split: 44.8 };
const BRANCH: StrandP = { from: 96, to: 444, R: 46, amp: 2.8, waves: 3, w: 2.8, taper: 0.5, split: 45.4 };

const Flake = ({ x, y, r, d = 0 }: { x: number; y: number; r: number; d?: number }) => (
  <g transform={`translate(${x} ${y})`} stroke="#f2fbff" strokeWidth=".9" strokeLinecap="round" className="deco-twinkle" style={{ animationDelay: `${d}s` }}>
    <circle r={r * 1.3} fill="#cfeeff" opacity=".18" stroke="none" />
    {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d={`M0 0V${-r}M0 ${-r * 0.55}l${-r * 0.28} ${-r * 0.24}M0 ${-r * 0.55}l${r * 0.28} ${-r * 0.24}`} transform={`rotate(${a})`} fill="none" />)}
  </g>
);
const RUNES = ['M0-3V3M0-3L2.4-1.2M0-.6L2.4 1.2', 'M-1.6-3V3M-1.6-3L1.6 0L-1.6 3', 'M0-3V3M-2-1L2 1', 'M-2-3L2 3M2-3L-2 3M0-3V3', 'M0-3V3M0-3L-2-1M0-3L2-1', 'M-1.6 3V-3L1.6 0V3'];

export const CLASSIC_DECOS: DecoArt[] = [
  {
    id: 'laurel', name: 'Laurel wreath', art: ({ u }) => (
      <g>
        <defs>
          <Lin id={`${u}-leaf`} x2={1} y2={0} stops={[[0, '#3f6b2c'], [0.5, '#6f9c4a'], [1, '#a7c97a']]} />
          <Lin id={`${u}-bow`} stops={[[0, '#d9534a'], [1, '#8f2320']]} />
        </defs>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M4 50Q40 43 48 6Q50-18 38-39" fill="none" stroke="#5a4a2a" strokeWidth="1.5" strokeLinecap="round" />
            {range(10, 66, -50).map((deg, i) => {
              const [x, y] = polar(i % 2 ? 50.6 : 45.4, deg);
              return <g key={i} transform={`translate(${x} ${y}) rotate(${f(deg + (i % 2 ? 26 : -26))})`}><path d="M0 4.6Q-3.3-.6 0-6.4Q3.3-.6 0 4.6Z" fill={`url(#${u}-leaf)`} stroke="#2f4f20" strokeWidth=".5" /><path d="M0 3.6V-5" stroke="#2f4f20" strokeWidth=".4" /></g>;
            })}
            {[30, -14].map((deg) => { const [x, y] = polar(52.6, deg); return <circle key={deg} cx={x} cy={y} r="1.5" fill="#3b2a52" stroke="#1a1026" strokeWidth=".4" />; })}
          </g>
        ))}
        <g transform="translate(0 50)" stroke="#5e1512" strokeWidth=".6" strokeLinejoin="round">
          <path d="M-1 1L-7 12L-3.6 10.6L-1.6 13.6ZM1 1L7 12L3.6 10.6L1.6 13.6Z" fill={`url(#${u}-bow)`} />
          <path d="M0 0C-8-6-14-2-12 3C-10 7-4 4 0 0ZM0 0C8-6 14-2 12 3C10 7 4 4 0 0Z" fill={`url(#${u}-bow)`} />
          <circle r="2.4" fill="#e0675c" />
        </g>
      </g>
    ),
  },
  {
    id: 'dragon', name: 'Dragon', premium: true,
    back: ({ u }) => <g className="deco-float"><Aura u={u} id="jade" color="#5ef2b8" op={0.28} /><Strand p={DRAGON} look={DRAGON_LOOK} layer="back" /></g>,
    art: ({ u }) => {
      const e = strandEnd(DRAGON), [px, py] = polar(53, 343);
      return (
        <g>
          <defs><Rad id={`${u}-pearl`} cx={0.35} cy={0.3} stops={[[0, '#ffffff'], [0.5, '#fff0c2'], [1, '#e3a83a']]} /></defs>
          <g className="deco-float">
            <Strand p={DRAGON} look={DRAGON_LOOK} layer="front" />
            <path d={`M${polar(40, 150).join(' ')}q-9 5-15 1q6-1 8-7q-6 1-9-3q7 0 10-5z`} fill="#f2c46b" stroke="#0c3324" strokeWidth=".6" />
            <DragonHead x={e.x} y={e.y} rot={e.rot} s={0.86} base="#2f9a62" edge="#0c3324" light="#a6f2c6" mane="#f2c46b" horn="#f3e6c0" />
          </g>
          <circle cx={px} cy={py} r="9" fill="#ffe6a6" opacity=".35" className="deco-pulse" />
          <circle cx={px} cy={py} r="4.4" fill={`url(#${u}-pearl)`} stroke="#a8742a" strokeWidth=".5" />
          <Sparks n={6} r0={52} r1={60} from={150} to={330} color="#ffe9a8" seed={3} />
        </g>
      );
    },
  },
  {
    id: 'crown', name: 'Crown', premium: true,
    back: ({ u }) => <Aura u={u} id="crown" color="#ffd27a" r={26} inner={0} op={0.55} cx={0} cy={-46} className="deco-pulse" />,
    art: ({ u }) => (
      <g transform="translate(0 -46)" strokeLinejoin="round">
        <defs>
          <Lin id={`${u}-gold`} stops={[[0, '#fff3c4'], [0.45, '#f0c25c'], [1, '#a8701c']]} />
          <Rad id={`${u}-ruby`} cx={0.35} cy={0.3} stops={[[0, '#ffd0d6'], [0.4, '#e0344f'], [1, '#7a0f22']]} />
        </defs>
        <path d="M-20 8L-23-9L-14-1L-7-15L0-4L7-15L14-1L23-9L20 8Z" fill={`url(#${u}-gold)`} stroke="#6e4a10" strokeWidth="1" />
        <path d="M-14-1L-12 7M0-4V7M14-1L12 7" stroke="#b07a22" strokeWidth=".7" />
        {[[-23, -9], [-7, -15], [7, -15], [23, -9]].map(([x, y]) => <path key={x} d={`M${x - 2.4} ${y + 3.6}L${x} ${y}L${x + 2.4} ${y + 3.6}L${x + 1} ${y + 2.8}L${x} ${y + 3.8}L${x - 1} ${y + 2.8}Z`} fill="#ffffff" stroke="#9fb8d0" strokeWidth=".4" />)}
        <rect x="-20.5" y="6" width="41" height="6.4" rx="1.6" fill={`url(#${u}-gold)`} stroke="#6e4a10" strokeWidth="1" />
        <path d="M-18 9.2H18" stroke="#fff3c4" strokeWidth=".6" strokeDasharray="1 1.6" />
        <ellipse cy="9.2" rx="3.2" ry="2.6" fill={`url(#${u}-ruby)`} stroke="#4a0a14" strokeWidth=".5" />
        <circle cx="-11" cy="9.2" r="1.9" fill="#5fb7ff" stroke="#1a3a6a" strokeWidth=".5" /><circle cx="11" cy="9.2" r="1.9" fill="#5ef2b8" stroke="#145a40" strokeWidth=".5" />
        <Sparkle x={8} y={-14} r={3.4} fill="#ffffff" className="deco-glint" />
        <Sparkle x={-19} y={-6} r={1.6} fill="#fff3c4" d={0.8} /><Sparkle x={21} y={3} r={1.3} fill="#fff3c4" d={1.6} />
      </g>
    ),
  },
  {
    id: 'pumpkin-vine', name: 'Pumpkin vine', premium: true,
    back: ({ u }) => <g><Aura u={u} id="dusk" color="#ff9a3c" op={0.2} /><Strand p={VINE} look={{ edge: '#1d3510', base: '#4f8a2a', light: '#8fcf5a' }} layer="back" /></g>,
    art: ({ u }) => {
      const pts = strandPoints(VINE);
      return (
        <g>
          <PumpkinDefs u={u} />
          <defs><Lin id={`${u}-vleaf`} stops={[[0, '#8fcf5a'], [1, '#3f7a22']]} /></defs>
          <Strand p={VINE} look={{ edge: '#1d3510', base: '#4f8a2a', light: '#8fcf5a' }} layer="front" />
          {[12, 28, 44, 58].map((i, k) => { const p = pts[i]; if (p.r < 44.8) return null; return <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${f(p.a + (k % 2 ? 50 : -40))})`}><path d="M0 0C3-5 9-5 10 0C13 1 13 6 8 7C6 11 0 9 0 4Z" fill={`url(#${u}-vleaf)`} stroke="#1d3510" strokeWidth=".6" /><path d="M0 1L8 3" stroke="#1d3510" strokeWidth=".4" /></g>; })}
          {[20, 50].map((i) => { const p = pts[i]; const [ox, oy] = polar(5, p.a); return <path key={i} d={`M${p.x} ${p.y}q${ox} ${oy} ${f(ox + 2)} ${f(oy - 3)}q-1-3-3-2q-1 2 1 3`} fill="none" stroke="#4f8a2a" strokeWidth=".8" strokeLinecap="round" />; })}
          <Pumpkin x={polar(48, 120)[0]} y={polar(48, 120)[1]} s={0.62} u={u} />
          <Pumpkin x={polar(51, 248)[0]} y={polar(51, 248)[1]} s={0.36} u={u} />
          <Pumpkin x={polar(50, 334)[0]} y={polar(50, 334)[1]} s={0.46} u={u} />
          <Motes pts={[[-48, -6], [-20, -52], [40, -38], [52, 6], [10, 50]]} color="#ffe27a" r={1} />
        </g>
      );
    },
  },
  {
    id: 'sakura-wreath', name: 'Sakura wreath', premium: true,
    back: ({ u }) => <g><Aura u={u} id="blush" color="#ffb3cb" op={0.3} /><Strand p={BRANCH} look={{ edge: '#24141a', base: '#5a3a3e', light: '#8a6066' }} layer="back" /></g>,
    art: ({ u }) => (
      <g>
        <PetalDefs u={u} />
        <Strand p={BRANCH} look={{ edge: '#24141a', base: '#5a3a3e', light: '#8a6066' }} layer="front" />
        {range(14, 0, 360 - 360 / 14).map((deg, i) => { const [x, y] = polar(45 + rnd(i, 2) * 6, deg + rnd(i) * 10); return <Blossom key={i} x={x} y={y} r={4 + rnd(i, 3) * 2.4} u={u} tone={i % 4 === 0 ? 'deep' : i % 3 ? 'pink' : 'white'} rot={i * 37} />; })}
        {range(7, 20, 330).map((deg, i) => { const [x, y] = polar(52 + rnd(i, 6) * 3, deg); return <ellipse key={i} cx={x} cy={y} rx="1.6" ry="2.4" fill="#ff8fb1" stroke="#b4506e" strokeWidth=".3" transform={`rotate(${f(deg + 90)} ${x} ${y})`} />; })}
        {[[-30, -46], [20, -50], [48, -20], [-52, 0]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="2" ry="1.3" fill="#ffc6d8" className="deco-fall" style={dur(4.4 + i * 0.5, i * 1.1)} />)}
      </g>
    ),
  },
  {
    id: 'frost', name: 'Frost', premium: true,
    back: ({ u }) => <Aura u={u} id="frost" color="#9fd8ff" op={0.45} className="deco-pulse" />,
    art: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-ice`} stops={[[0, '#ffffff'], [0.5, '#c4e8ff'], [1, '#6fa8de']]} /></defs>
        {range(13, -168, -12).map((deg, i) => {
          const [x, y] = polar(38.5, deg), L = 7 + Math.sin(((deg + 180) / 180) * Math.PI) * 9 + rnd(i, 4) * 4, w = 2.4 + rnd(i, 5) * 1.6;
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${f(deg + 90)})`} strokeLinejoin="round">
              <path d={`M${f(-w)} 0L0 ${f(-L)}L${f(w)} 0L0 2Z`} fill={`url(#${u}-ice)`} stroke="#4d86bf" strokeWidth=".5" />
              <path d={`M${f(-w)} 0L0 ${f(-L)}L0 2Z`} fill="#ffffff" opacity=".45" />
            </g>
          );
        })}
        <Flake x={-48} y={22} r={5} /><Flake x={49} y={18} r={4.2} d={0.9} /><Flake x={-26} y={48} r={3.4} d={1.6} /><Flake x={30} y={46} r={3} d={0.4} />
        {[[-12, -58], [18, -56], [40, -44], [-42, -40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.1" fill="#ffffff" className="deco-fall" style={dur(5 + i * 0.6, i * 1.3)} />)}
        <Sparks n={5} r0={50} r1={58} from={-170} to={-10} color="#ffffff" size={1.6} seed={8} />
      </g>
    ),
  },
  {
    id: 'rune-ring', name: 'Rune ring', premium: true,
    back: ({ u }) => <Aura u={u} id="rune" color="#b18cff" op={0.5} className="deco-pulse" />,
    art: () => (
      <g>
        <circle r="47" fill="none" stroke="#1c1240" strokeWidth="10.4" opacity=".94" />
        <circle r="41.8" fill="none" stroke="#e8c97a" strokeWidth=".9" /><circle r="52.2" fill="none" stroke="#e8c97a" strokeWidth=".9" />
        <g className="deco-spin">
          {range(12, 0, 330).map((deg, i) => { const [x, y] = polar(47, deg); return <g key={i} transform={`translate(${x} ${y}) rotate(${f(deg + 90)})`} fill="none" strokeLinecap="round"><path d={RUNES[i % RUNES.length]} stroke="#b18cff" strokeWidth="2.6" opacity=".35" /><path d={RUNES[i % RUNES.length]} stroke="#efe2ff" strokeWidth="1.05" /></g>; })}
        </g>
        <g className="deco-spin-rev">
          <circle r="55.4" fill="none" stroke="#b18cff" strokeWidth=".7" strokeDasharray="1 4" />
          {[0, 90, 180, 270].map((deg) => { const [x, y] = polar(55.4, deg); return <path key={deg} d={`M${x} ${y - 2.4}L${x + 1.8} ${y}L${x} ${y + 2.4}L${x - 1.8} ${y}Z`} fill="#e8c97a" />; })}
        </g>
      </g>
    ),
  },
  {
    id: 'phoenix', name: 'Phoenix', premium: true,
    back: ({ u }) => (
      <g>
        <defs><Rad id={`${u}-plume`} units cx={12} cy={-26} r={52} stops={[[0, '#fff3b0'], [0.3, '#ffd25a'], [0.6, '#ff8a1f'], [1, '#d8322a']]} /></defs>
        <Aura u={u} id="fire" color="#ff8a1f" op={0.42} className="deco-pulse" />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}><g className="deco-flap">
            {range(7, -96, 6).map((deg, i) => {
              const [tx, ty] = polar(61 - Math.abs(deg + 45) * 0.08, deg), rx = 12, ry = -26, mx = (rx + tx) / 2, my = (ry + ty) / 2, len = Math.hypot(tx - rx, ty - ry), nx = -(ty - ry) / len, ny = (tx - rx) / len, w = 5.4;
              return <g key={i}><path d={`M${rx} ${ry}Q${f(mx + nx * w)} ${f(my + ny * w)} ${tx} ${ty}Q${f(mx - nx * w)} ${f(my - ny * w)} ${rx} ${ry}Z`} fill={`url(#${u}-plume)`} stroke="#8a1c12" strokeWidth=".5" /><path d={`M${rx} ${ry}L${tx} ${ty}`} stroke="#fff3b0" strokeWidth=".45" opacity=".7" /></g>;
            })}
          </g></g>
        ))}
      </g>
    ),
    art: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-flame`} stops={[[0, '#fff3b0'], [0.4, '#ffb347'], [1, '#e0362a']]} /></defs>
        <g transform="translate(0 40)">
          {[[-1, 0], [0, 0.25], [1, 0.5]].map(([s, d]) => <path key={s} d={`M${s * 4} 0C${s * 10 - 6} 8 ${s * 14 - 4} 14 ${s * 12} 22C${s * 8 + 4} 14 ${s * 4 + 4} 8 ${s * 4 + 2} 0Z`} fill={`url(#${u}-flame)`} stroke="#8a1c12" strokeWidth=".5" className="deco-flame" style={{ animationDelay: `${d}s` }} />)}
        </g>
        <g transform="translate(0 -45)" strokeLinejoin="round">
          {[-1, 0, 1].map((s) => <path key={s} d={`M${s * 2.6} -3C${s * 6 - 2} -10 ${s * 6} -15 ${s * 8} -18C${s * 5 + 2} -12 ${s * 3 + 2} -8 ${s * 2.6 + 2} -3Z`} fill={`url(#${u}-flame)`} className="deco-flame" style={{ animationDelay: `${(s + 1) * 0.2}s` }} />)}
          <circle r="5" fill="#ffc94a" stroke="#8a1c12" strokeWidth=".7" />
          <path d="M4-1L9 1L4 2.6Z" fill="#f3e6c0" stroke="#8a1c12" strokeWidth=".5" />
          <circle cx="1.6" cy="-1" r="1.1" fill="#3a0d08" /><circle cx="1.9" cy="-1.3" r=".35" fill="#fff" />
        </g>
        <Motes pts={[[-50, 20], [-38, 44], [46, 30], [30, 50], [-8, 56], [52, -10]]} color="#ffb347" r={1.1} />
      </g>
    ),
  },
  {
    id: 'storm-dragon', name: 'Storm dragon', premium: true,
    back: ({ u }) => (
      <g>
        <Aura u={u} id="storm" color="#7fc8ff" op={0.3} />
        <g className="deco-drift"><Cloud x={-30} y={-50} s={0.95} fill="#56658c" shade="#3a4566" line="#1f2944" /></g>
        <g className="deco-drift" style={{ animationDelay: '-3s' }}><Cloud x={32} y={-52} s={0.8} fill="#56658c" shade="#3a4566" line="#1f2944" /></g>
        <g className="deco-float"><Strand p={STORM} look={STORM_LOOK} layer="back" /></g>
      </g>
    ),
    art: () => {
      const e = strandEnd(STORM);
      return (
        <g>
          <g className="deco-float">
            <Strand p={STORM} look={STORM_LOOK} layer="front" />
            <path d={`M${polar(40, 25).join(' ')}q10 4 15-1q-6 0-8-6q6 1 9-3q-7-1-10-5z`} fill="#e8f6ff" stroke="#0b1431" strokeWidth=".6" />
            <DragonHead x={e.x} y={e.y} rot={e.rot} s={0.84} flip base="#2f4f99" edge="#0b1431" light="#a9e2ff" mane="#e8f6ff" horn="#c9d8f0" eye="#bff0ff" whisker="#dff3ff" />
          </g>
          {[[52, 12, 0], [-55, 14, 0.8], [8, 56, 1.5]].map(([x, y, d]) => (
            <g key={x} className="deco-bolt" style={{ animationDelay: `${d}s` }}>
              <path d={`M${x} ${y - 8}l-5 8h4l-4 9`} stroke="#7fc8ff" strokeWidth="3.4" fill="none" opacity=".45" strokeLinejoin="round" />
              <path d={`M${x} ${y - 8}l-5 8h4l-4 9`} stroke="#f2fbff" strokeWidth="1.3" fill="none" strokeLinejoin="round" />
            </g>
          ))}
          <Sparks n={6} r0={50} r1={58} color="#bff0ff" seed={11} />
        </g>
      );
    },
  },
  {
    id: 'galaxy', name: 'Galaxy', premium: true,
    back: ({ u }) => {
      const arm = (start: number) => range(28, 0, 1).map((k, i) => { const [x, y] = polar(36 + 24 * k, start + 300 * k); return `${i ? 'L' : 'M'}${x} ${y}`; }).join('');
      return (
        <g>
          <Aura u={u} id="nebula" color="#8a6cff" op={0.38} />
          <g className="deco-spin-slow">
            {[0, 180].map((s, i) => (
              <g key={s} fill="none" strokeLinecap="round">
                <path d={arm(s)} stroke={i ? '#5ef2d0' : '#b18cff'} strokeWidth="10" opacity=".16" />
                <path d={arm(s)} stroke={i ? '#5ef2d0' : '#ff8ac0'} strokeWidth="4.6" opacity=".34" />
                <path d={arm(s)} stroke="#ffffff" strokeWidth="1" opacity=".75" />
              </g>
            ))}
            {Array.from({ length: 26 }, (_, i) => { const [x, y] = polar(40 + rnd(i, 2) * 20, rnd(i, 3) * 360); return <circle key={i} cx={x} cy={y} r={f(0.4 + rnd(i, 4) * 0.7)} fill="#fff" opacity={f(0.5 + rnd(i, 5) * 0.5)} />; })}
          </g>
        </g>
      );
    },
    art: ({ u }) => (
      <g>
        <defs><Rad id={`${u}-planet`} cx={0.35} cy={0.3} stops={[[0, '#ffe6b0'], [0.5, '#f2a65a'], [1, '#9a4a2a']]} /></defs>
        <g className="deco-spin" style={dur(26)}>
          <g transform="translate(0 -53)">
            <circle r="5" fill={`url(#${u}-planet)`} />
            <ellipse rx="9" ry="2.4" fill="none" stroke="#ffe9c2" strokeWidth="1.1" transform="rotate(-18)" />
          </g>
        </g>
        <g className="deco-spin-rev" style={dur(18)}><circle cx="50" cy="12" r="2.4" fill="#cfe6ff" /><circle cx="50" cy="12" r="5" fill="#cfe6ff" opacity=".2" /></g>
        <Sparks n={9} r0={44} r1={60} color="#ffffff" size={1.7} seed={21} />
      </g>
    ),
  },
  {
    id: 'koi', name: 'Koi', premium: true,
    back: () => (
      <g>
        <circle r="47" fill="none" stroke="#2a86b0" strokeWidth="15" opacity=".32" />
        <circle r="47" fill="none" stroke="#7fd8ff" strokeWidth="15" opacity=".12" strokeDasharray="3 9" />
        <circle r="42" fill="none" stroke="#bfeaff" strokeWidth=".7" strokeDasharray="6 10" className="deco-dash" opacity=".7" />
        <circle r="52.4" fill="none" stroke="#bfeaff" strokeWidth=".7" strokeDasharray="10 12" className="deco-dash" style={{ animationDirection: 'reverse' }} opacity=".6" />
      </g>
    ),
    art: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-koi`} x2={1} y2={0} stops={[[0, '#fff4ea'], [1, '#ffffff']]} /></defs>
        <g className="deco-spin-slow">
          {[[0, '#ff6a2a'], [180, '#1d1a24']].map(([r, spot]) => (
            <g key={r} transform={`rotate(${r}) translate(0 -47)`} strokeLinejoin="round">
              <path d="M-11 0L-20-6.4Q-16.6 0-20 6.4Z" fill={spot as string} opacity=".9" stroke="#5a2a14" strokeWidth=".5" />
              <path d="M-12 0C-8-5.4 4-6 10.6-2C12.6 0 12.6 0 10.6 2C4 6-8 5.4-12 0Z" fill={`url(#${u}-koi)`} stroke="#5a2a14" strokeWidth=".6" />
              <path d="M-4-4.6C0-6 4-4 6-2.4C2-1 0-2-4-4.6ZM-6 2.4C-2 4.6 2 4 3 2.6C0 1.6-3 1.6-6 2.4Z" fill={spot as string} />
              <path d="M-1 3.6L-4 8L1 4.4ZM-1-3.6L-4-8L1-4.4Z" fill={spot as string} opacity=".75" />
              <circle cx="7.6" cy="-1.4" r=".8" fill="#1d1a24" />
            </g>
          ))}
        </g>
        <g transform="translate(38 40)" strokeLinejoin="round">
          <path d="M-10 2A10 4.6 0 1 1 9 3.6L0 1Z" fill="#3f8f4a" stroke="#1f4f26" strokeWidth=".6" />
          {[-50, -20, 10, 40, -80, 70].map((a, i) => <ellipse key={a} cy="-4" rx="2.2" ry={i > 3 ? 3.4 : 4.6} fill={i > 3 ? '#ff8fb1' : '#ffc6d8'} stroke="#b4506e" strokeWidth=".4" transform={`translate(0 -2) rotate(${a})`} />)}
          <circle cy="-3" r="1.6" fill="#ffe08a" />
        </g>
        <Sparks n={5} r0={44} r1={54} color="#e9f8ff" size={1.3} seed={31} />
      </g>
    ),
  },
  {
    id: 'kitsune', name: 'Kitsune tails', premium: true,
    back: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-tail`} y1={1} y2={0} stops={[[0, '#c24a14'], [0.5, '#ff8a2a'], [1, '#ffc27a']]} /></defs>
        <Aura u={u} id="fox" color="#ff9a3c" op={0.3} />
        {range(9, -100, 100).map((deg, i) => (
          <g key={i} transform={`rotate(${f(deg)}) scale(${i % 2 ? -1 : 1} ${i === 4 ? 1.08 : 1 - Math.abs(i - 4) * 0.03})`}><g className="deco-tail" style={{ animationDelay: `${f(i * 0.18)}s` }}>
            <path d="M-5-30C-13-38-6-46-11-54C-15-61-8-68 0-66C7-64 9-57 6-50C3-44 9-38 5-30Z" fill={`url(#${u}-tail)`} stroke="#6a240a" strokeWidth=".6" strokeLinejoin="round" />
            <path d="M-11-54C-15-61-8-68 0-66C5-65 7-61 6-58C1-60-5-59-11-54Z" fill="#fffaf0" stroke="#6a240a" strokeWidth=".5" strokeLinejoin="round" />
            <path d="M-7-40q2 1 2 4M4-43q-2 1-1 4M-8-51q2 0 3 2" fill="none" stroke="#a83c10" strokeWidth=".55" strokeLinecap="round" />
          </g></g>
        ))}
      </g>
    ),
    art: ({ u }) => (
      <g>
        <defs><Lin id={`${u}-foxfire`} y1={1} y2={0} stops={[[0, '#ffffff'], [0.4, '#9fe8ff'], [1, '#4a7dff', 0.2]]} /></defs>
        <g className="deco-spin" style={dur(16)}>
          {[100, 220, 340].map((deg, i) => { const [x, y] = polar(52, deg); return <g key={deg} transform={`translate(${x} ${y})`} className="deco-ember" style={{ animationDelay: `${i * 0.4}s` }}><circle r="6" fill="#7fd8ff" opacity=".22" /><path d="M0 4C-4 4-4.6-1-2.4-3.4C-1.6-1.6 0-1.6 0-4C2-2.4 4.4 0 3.6 2.4C3 3.6 1.6 4 0 4Z" fill={`url(#${u}-foxfire)`} /></g>; })}
        </g>
        <Sparks n={5} r0={44} r1={56} from={20} to={160} color="#ffd9a8" size={1.4} seed={41} />
      </g>
    ),
  },
];
