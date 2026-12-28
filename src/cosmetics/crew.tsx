import type { ReactNode } from 'react';

/**
 * The Expedition Crew: the built-in avatars. Each one is a bust portrait of a member of the expedition, standing in
 * front of a small scene from the theme they belong to, and framed by a medallion (see Medallion in themes/avatars.tsx).
 *
 * Drawing space: SVG units, centre (0,0). The portrait is clipped to radius 34; the medallion rim covers 34–39.
 * Every figure shares one construction so the set reads as a family: the head is an ellipse centred at (0,-3)
 * (10 wide, 11 tall radii), the neck runs from y 4 to 14, the shoulders start at y 13, and everything is outlined
 * in the same ink at the same weight. Ids are the original avatar ids (saved choices and store purchases use them).
 * `art(u)` takes a unique prefix for gradient ids, so the same avatar can appear many times on one page.
 */
export interface CrewMember {
  id: string;
  name: string;
  role: string;
  tie: string;
  premium?: boolean;
  gem?: string;
  art: (u: string) => ReactNode;
}

const INK = '#241b2b';
const S = { stroke: INK, strokeWidth: 1.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const NO = { stroke: 'none' };

type Eyes = 'open' | 'smile' | 'closed' | 'stern' | 'brow';
type Mouth = 'smile' | 'grin' | 'flat' | 'smirk';

/** The shared face, drawn around the head's centre. */
function Face({ skin, eyes = 'open', mouth = 'smile', blush = true, freckles }: { skin: string; eyes?: Eyes; mouth?: Mouth; blush?: boolean; freckles?: boolean }) {
  return (
    <g>
      <ellipse rx="10" ry="11" fill={skin} />
      {blush && <g {...NO} fill="#ff7f86" opacity=".42"><ellipse cx="-6.4" cy="4.6" rx="1.9" ry="1.15" /><ellipse cx="6.4" cy="4.6" rx="1.9" ry="1.15" /></g>}
      {freckles && <g {...NO} fill="#a0583a" opacity=".55">{[[-7, 3.2], [-5.6, 4.2], [-7.4, 4.8], [7, 3.2], [5.6, 4.2], [7.4, 4.8]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".42" />)}</g>}
      {(eyes === 'open' || eyes === 'brow') && (
        <g>
          <g {...NO} fill={INK}><ellipse cx="-4" cy="1.5" rx="1.3" ry="1.75" /><ellipse cx="4" cy="1.5" rx="1.3" ry="1.75" /></g>
          <g {...NO} fill="#fff"><circle cx="-3.6" cy=".9" r=".5" /><circle cx="4.4" cy=".9" r=".5" /></g>
          {eyes === 'brow' && <path d="M1.8-2.6Q4-4.4 6.4-3" fill="none" strokeWidth="1" />}
        </g>
      )}
      {eyes === 'smile' && <path d="M-5.6 2Q-4 .2-2.4 2M2.4 2Q4 .2 5.6 2" fill="none" strokeWidth="1.15" />}
      {eyes === 'closed' && <path d="M-5.8 1.2Q-4 2.9-2.2 1.2M2.2 1.2Q4 2.9 5.8 1.2" fill="none" strokeWidth="1.05" />}
      {eyes === 'stern' && <path d="M-5.8 1.8H-2.4M2.4 1.8H5.8M-6.2-1.2L-2.4-.2M6.2-1.2L2.4-.2" fill="none" strokeWidth="1.25" />}
      {mouth === 'smile' && <path d="M-2 5.8Q0 7.6 2 5.8" fill="none" strokeWidth="1" />}
      {mouth === 'grin' && <path d="M-2.7 5.5Q0 9.2 2.7 5.5Z" fill="#8a3442" strokeWidth=".9" />}
      {mouth === 'flat' && <path d="M-1.7 6.4H1.7" fill="none" strokeWidth="1" />}
      {mouth === 'smirk' && <path d="M-1.8 6.5Q.8 7.4 2.8 5.3" fill="none" strokeWidth="1" />}
    </g>
  );
}

/** Head group: everything inside is drawn relative to the head's centre. */
const Head = ({ children }: { children: ReactNode }) => <g transform="translate(0 -3)">{children}</g>;
const Neck = ({ skin }: { skin: string }) => <path d="M-3.8 3V15H3.8V3Z" fill={skin} />;
const Body = ({ fill, w = 27, y = 13 }: { fill: string; w?: number; y?: number }) => <path d={`M${-w} 42C${-w} ${y + 10} ${-w * 0.62} ${y} 0 ${y}C${w * 0.62} ${y} ${w} ${y + 10} ${w} 42Z`} fill={fill} />;
const Sky = ({ u, stops }: { u: string; stops: string[] }) => (
  <>
    <defs><linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">{stops.map((c, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />)}</linearGradient></defs>
    <rect x="-40" y="-40" width="80" height="80" fill={`url(#${u}-sky)`} />
  </>
);
const Glow = ({ u, id, color, cx, cy, r, className }: { u: string; id: string; color: string; cx: number; cy: number; r: number; className?: string }) => (
  <>
    <defs><radialGradient id={`${u}-${id}`}><stop offset="0" stopColor={color} stopOpacity=".85" /><stop offset=".45" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient></defs>
    <circle cx={cx} cy={cy} r={r} fill={`url(#${u}-${id})`} className={className} />
  </>
);
const Star = ({ x, y, r = 2, fill = '#fff6d6', className, delay }: { x: number; y: number; r?: number; fill?: string; className?: string; delay?: number }) => (
  <path d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={fill} stroke="none" className={className} style={delay ? { animationDelay: `${delay}s` } : undefined} />
);
const Blossom = ({ x, y, r = 3, c = '#ffc4d6' }: { x: number; y: number; r?: number; c?: string }) => (
  <g transform={`translate(${x} ${y})`} stroke="none">
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy={-r * 0.62} rx={r * 0.48} ry={r * 0.66} fill={c} transform={`rotate(${a})`} />)}
    <circle r={r * 0.3} fill="#e0567f" />
  </g>
);
const MiniGhost = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0-12C7-12 10-7 10-1V10L7 7.5L3.5 10L0 7.5L-3.5 10L-7 7.5L-10 10V-1C-10-7-7-12 0-12Z" fill="#f7f3ff" strokeWidth={1.2 / s} />
    <g fill={INK} stroke="none"><ellipse cx="-3.4" cy="-3" rx="1.5" ry="2" /><ellipse cx="3.4" cy="-3" rx="1.5" ry="2" /><path d="M-2 1Q0 3.4 2 1Z" /></g>
  </g>
);

export const CREW: CrewMember[] = [
  {
    id: 'fox', name: 'The Scout', role: 'Reads the snow for the safe pass', tie: 'Frontier',
    art: (u) => (
      <>
        <Sky u={u} stops={['#f7cfba', '#b6a4d6', '#6f78b6']} />
        <circle cx="17" cy="-18" r="4.6" fill="#fff4e6" opacity=".9" />
        <path d="M-40 16Q-24 6-8 14Q10 4 40 12V40H-40Z" fill="#e9eefb" />
        <path d="M-29 15h-5l5-13 5 13zM-22 16h-4l4-9 4 9zM28 13h-5l5-14 5 14z" fill="#5a649b" />
        <g fill="#fff" opacity=".85">{[[-20, -21], [-11, -29], [25, -4], [-30, -7], [8, -31], [30, -14]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".9" />)}</g>
        <g {...S}>
          <path d="M-14-11L-16.5-27.5L-4.5-20Z" fill="#cf6a3b" /><path d="M14-11L16.5-27.5L4.5-20Z" fill="#cf6a3b" />
          <path d="M-12.6-14L-14-23.5L-7.6-19.4ZM12.6-14L14-23.5L7.6-19.4Z" fill="#f6e3c9" {...NO} />
          <path d="M-17.5 7C-19.5-12-10-22.5 0-22.5C10-22.5 19.5-12 17.5 7Z" fill="#cf6a3b" />
          <Body fill="#b9562f" />
          <path d="M-9 25h5M-9 30.5h5M4 25h5" stroke="#f6ecd8" strokeWidth="2" />
          <ellipse cy="-3" rx="13.6" ry="14.6" fill="#f6ecd8" />
          <path d="M-13.2-7Q-12-5-13.4-2M13.2-7Q12-5 13.4-2M-11-13Q-9-12-9.6-10M11-13Q9-12 9.6-10" fill="none" stroke="#c9b89a" strokeWidth=".8" />
          <Head><Face skin="#f2d0b5" /></Head>
          <path d="M-11.2-11.6H11.2" stroke="#5b4636" strokeWidth="2.3" />
          <circle cx="-4.7" cy="-11.6" r="3.3" fill="#ffcf6b" /><circle cx="4.7" cy="-11.6" r="3.3" fill="#ffcf6b" />
          <path d="M-6.2-12.8l1.4-1.2M3.2-12.8l1.4-1.2" stroke="#fff" strokeWidth="1" />
          <path d="M-12.5 9Q0 15.5 12.5 9L13.4 15Q0 21.5-13.4 15Z" fill="#3d8c88" />
          <path d="M5 15L8 33L14.2 31.4L11 14Z" fill="#3d8c88" />
          <path d="M-6 11.8l-.4 5M0 12.8v5.6M6 11.8l.4 5M8.7 22.4l4.4-1.1M9.7 26.6l4.4-1.1" stroke="#f6ecd8" strokeWidth="1.5" />
        </g>
      </>
    ),
  },
  {
    id: 'owl', name: 'The Archivist', role: 'Knows where every answer is shelved', tie: 'The Archive',
    art: (u) => {
      const books: [number, number, number, string][] = [[-35, 4, 12, '#c9a24a'], [-30.5, 5, 10, '#2f5a4a'], [-25, 3.6, 13, '#e8dcc0'], [-21, 4.6, 11, '#8a3b2e'], [15, 4, 12, '#2f5a4a'], [19.5, 5, 10, '#c9a24a'], [25, 3.6, 13, '#e8dcc0'], [29, 5, 11, '#41557a']];
      return (
        <>
          <Sky u={u} stops={['#72283a', '#4a1622', '#2e0d15']} />
          {[-21, 1].map((shelf, r) => (
            <g key={shelf}>
              {books.filter((_, i) => r === 0 || i > 1).map(([x, w, h, c], i) => <g key={i}><rect x={x + r * 1.5} y={shelf - h} width={w} height={h} fill={c} opacity=".82" /><path d={`M${x + r * 1.5} ${shelf - h + 2.4}h${w}`} stroke="#f3dfa8" strokeWidth=".6" opacity=".6" /></g>)}
              <rect x="-40" y={shelf} width="80" height="2.6" fill="#24090f" />
            </g>
          ))}
          <Glow u={u} id="candle" color="#ffcf6b" cx={-30} cy={-9} r={9} />
          <rect x="-31.6" y="-7" width="3.2" height="8" fill="#f3e7cf" />
          <ellipse cx="-30" cy="-9.4" rx="1.4" ry="2.4" fill="#ffd27a" />
          <g {...S}>
            <path d="M-9.6-10.6L-13.8-17.6L-6.4-14.2ZM9.6-10.6L13.8-17.6L6.4-14.2Z" fill="#e9e3d6" />
            <path d="M-9.6-9Q-14-4-12.4 2Q-11.6 5-9.4 6ZM9.6-9Q14-4 12.4 2Q11.6 5 9.4 6Z" fill="#e9e3d6" />
            <path d="M9-9Q15.5-20 20-31Q13.5-23 9-9Z" fill="#f6ecd8" /><path d="M10-11.5Q14-20 18.5-28" fill="none" strokeWidth=".7" />
            <Neck skin="#d49b77" />
            <Body fill="#273b3d" />
            <path d="M-6.5 13L0 21.5L6.5 13Z" fill="#f1e8d6" />
            <path d="M-9.5 13L0 24.5L9.5 13" fill="none" stroke="#d4a94e" strokeWidth="2.2" />
            <Head>
              <Face skin="#d49b77" mouth="flat" blush={false} />
              <path d="M-4.6 5.4Q-2.2 3.7 0 5Q2.2 3.7 4.6 5.4Q2.2 7.2 0 5.9Q-2.2 7.2-4.6 5.4Z" fill="#e9e3d6" strokeWidth=".8" />
              <path d="M-6.6-2Q-4.4-3.6-2.2-2.4M6.6-2Q4.4-3.6 2.2-2.4" fill="none" stroke="#e9e3d6" strokeWidth="1.6" />
              <circle cx="-4.2" cy="1.5" r="3.3" fill="#fff" fillOpacity=".22" stroke="#c9a24a" strokeWidth="1.15" />
              <circle cx="4.2" cy="1.5" r="3.3" fill="#fff" fillOpacity=".22" stroke="#c9a24a" strokeWidth="1.15" />
              <path d="M-.9 1.2Q0 .3.9 1.2" fill="none" stroke="#c9a24a" strokeWidth="1" />
            </Head>
            <path d="M-10.6-7Q-9.4-15.4 0-15.4Q9.4-15.4 10.6-7Q6.4-10.8 0-10.2Q-6.4-10.8-10.6-7Z" fill="#e9e3d6" />
            <g transform="translate(-2 27) rotate(-8)">
              <rect x="-11.5" y="-6.5" width="23" height="13" rx="1.6" fill="#7a1f2b" />
              <rect x="-9.2" y="-4.4" width="18.4" height="8.8" rx=".6" fill="none" stroke="#d4a94e" strokeWidth=".8" />
              <path d="M0-2.6L2.2 0L0 2.6L-2.2 0Z" fill="#d4a94e" strokeWidth=".6" />
            </g>
          </g>
        </>
      );
    },
  },
  {
    id: 'crane', name: 'The Ronin', role: 'Walks the road ahead and clears it', tie: 'Way',
    art: (u) => (
      <>
        <Sky u={u} stops={['#f3e9d4', '#e4d6b9', '#d4c29f']} />
        <circle cy="-13" r="19" fill="#c8402f" opacity=".92" />
        <path d="M-40 22L-25 8L-15 16L-3 4L12 18L22 10L40 22V40H-40Z" fill="#2b2622" opacity=".2" />
        <path d="M-38 30Q-10 25 36 31" stroke="#2b2622" strokeWidth="3" opacity=".14" fill="none" strokeLinecap="round" />
        <g {...S}>
          <path d="M17 38L-20.5-3.5" stroke={INK} strokeWidth="3" />
          <path d="M-14 3.4L-20.5-3.5" stroke="#a8302a" strokeWidth="3.6" />
          <path d="M-16-1.4l1.4-1.2M-18-.4l1.2-1.4" stroke="#f3e9d4" strokeWidth=".7" />
          <ellipse cx="-13.4" cy="4.2" rx="3" ry="1.4" fill="#c9a24a" transform="rotate(47 -13.4 4.2)" />
          <Neck skin="#e2b38d" />
          <Body fill="#2c3048" />
          <path d="M-10.5 13L2 34" fill="none" stroke="#efe7d6" strokeWidth="2.8" /><path d="M10.5 13L-1 26" fill="none" stroke="#efe7d6" strokeWidth="2.8" />
          <circle cx="13" cy="25" r="3.2" fill="#efe7d6" strokeWidth=".9" /><circle cx="13" cy="25" r="1.1" fill="#c8402f" {...NO} />
          <path d="M-10.4-5V3L-8.6-2.2ZM10.4-5V3L8.6-2.2Z" fill="#1d1a24" />
          <Head>
            <Face skin="#e2b38d" eyes="stern" mouth="flat" blush={false} />
            <path d="M-7.6 2.6L-5.2 6.6" stroke="#a0604a" strokeWidth=".8" />
          </Head>
          <path d="M-27.5-8.6L0-26.5L27.5-8.6Q0-3.4-27.5-8.6Z" fill="#cfa96d" />
          <path d="M-18.4-11.4L0-26.5M-9.2-12.6L0-26.5M9.2-12.6L0-26.5M18.4-11.4L0-26.5M-22-11Q0-7 22-11" fill="none" stroke="#8d6a3a" strokeWidth=".7" />
        </g>
      </>
    ),
  },
  {
    id: 'lucky-cat', name: 'The Lantern-keeper', role: 'Keeps a light on for the late climbers', tie: 'Sakura',
    art: (u) => (
      <>
        <Sky u={u} stops={['#2b1d52', '#6b3b88', '#d66c9b']} />
        <Star x={22} y={-24} r={1.6} /><Star x={28} y={-10} r={1.2} /><Star x={-6} y={-30} r={1.1} />
        <path d="M-42-24Q-28-24-20-31Q-12-36-2-35" fill="none" stroke="#4a2b3a" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M-30-25.5Q-34-18-36-14" fill="none" stroke="#4a2b3a" strokeWidth="1.6" strokeLinecap="round" />
        <Blossom x={-30} y={-27} /><Blossom x={-19} y={-31.5} r={3.4} /><Blossom x={-9} y={-35} r={2.8} /><Blossom x={-35.5} y={-15} r={2.8} />
        <g fill="#ffc4d6"><ellipse cx="-24" cy="-6" rx="1.1" ry="1.7" transform="rotate(30 -24 -6)" /><ellipse cx="27" cy="6" rx="1.1" ry="1.7" transform="rotate(-20 27 6)" /></g>
        <Glow u={u} id="lamp" color="#ffb36b" cx={15.5} cy={23.5} r={16} />
        <g {...S}>
          <path d="M-13.2-1C-15.4-16-8-19.5 0-19.5C8-19.5 15.4-16 13.2-1L13.4 8Q8.6 6.2 7.4 2.6H-7.4Q-8.6 6.2-13.4 8Z" fill="#2a2342" />
          <Neck skin="#f3d6c2" />
          <Body fill="#e07aa0" />
          <path d="M-8 13L0 23L8 13" fill="none" stroke="#fff1f5" strokeWidth="1.6" />
          <path d="M-11.5 13L0 30L11.5 13" fill="none" stroke="#7a2e55" strokeWidth="3" />
          <Head><Face skin="#f3d6c2" eyes="smile" /></Head>
          <path d="M-10.7-6Q-10-15.4 0-15.4Q10-15.4 10.7-6Q7.4-9.4 4.4-8Q2-11.4 0-8.2Q-3-10.6-5.4-7.6Q-8-9.4-10.7-6Z" fill="#2a2342" />
          <Blossom x={8.6} y={-12} r={3.2} c="#fff0f5" />
          <path d="M9.4-9.4V-5" stroke="#ffcf6b" strokeWidth=".8" /><circle cx="9.4" cy="-4.2" r=".9" fill="#ffcf6b" strokeWidth=".5" />
          <g transform="translate(-2.5 -2.5)">
          <path d="M9 23Q12 18 17 16.5" fill="none" stroke="#e07aa0" strokeWidth="4.2" />
          <path d="M15 17.6Q18 13.6 21 17.6" fill="none" strokeWidth="1" />
          <ellipse cx="18" cy="27" rx="7.6" ry="9" fill="#ff8a4c" />
          <ellipse cx="18" cy="27" rx="3.6" ry="5" fill="#ffd59a" {...NO} opacity=".85" />
          <path d="M11 24.5Q18 23 25 24.5M10.6 28Q18 27 25.4 28M11.4 31.5Q18 30.5 24.6 31.5" fill="none" stroke="#c95a2a" strokeWidth=".7" />
          <rect x="13.4" y="17.2" width="9.2" height="2.6" rx=".6" fill={INK} /><rect x="13.4" y="34.4" width="9.2" height="2.6" rx=".6" fill={INK} />
          <circle cx="17" cy="16.6" r="2.4" fill="#f3d6c2" />
          </g>
        </g>
      </>
    ),
  },
  {
    id: 'snowman', name: 'The Cartographer', role: 'Draws the map as the crew walks it', tie: 'The map',
    art: (u) => (
      <>
        <Sky u={u} stops={['#f1e3c2', '#e6d2a6', '#d6bd8a']} />
        <g stroke="#b0905a" strokeWidth=".5" opacity=".45">{[-30, -20, -10, 0, 10, 20, 30].map((v) => <path key={v} d={`M${v}-40V40M-40 ${v}H40`} />)}</g>
        <path d="M-34 22Q-20 6-28-10Q-31-23-15-30" fill="none" stroke="#b0412e" strokeWidth="1.2" strokeDasharray="2 2.2" />
        <path d="M-17.5-33l5 5M-12.5-33l-5 5" stroke="#b0412e" strokeWidth="1.6" strokeLinecap="round" />
        <g transform="translate(25 -21)" fill="#5a4a32" opacity=".75">
          <path d="M0-7L1.6-1.6L7 0L1.6 1.6L0 7L-1.6 1.6L-7 0L-1.6-1.6Z" /><circle r="4.4" fill="none" stroke="#5a4a32" strokeWidth=".6" />
        </g>
        <g {...S}>
          <g fill="#a8452c"><circle cx="-10.6" cy="-7.6" r="3.2" /><circle cx="-11.8" cy="-2.4" r="3" /><circle cx="10.6" cy="-7.6" r="3.2" /><circle cx="11.8" cy="-2.4" r="3" /></g>
          <path d="M-11-6L-16.5 5" stroke={INK} strokeWidth="3.2" /><path d="M-11-6L-16.5 5" stroke="#e8b04a" strokeWidth="1.8" /><path d="M-16.5 5l-.9 2" stroke={INK} strokeWidth="1.4" />
          <Neck skin="#e4ad86" />
          <Body fill="#5f6e3e" />
          <path d="M-9 13L-3 27M9 13L3 27" fill="none" stroke="#3e4a26" strokeWidth="1" />
          <circle cx="0" cy="31" r="1.3" fill="#e8b04a" strokeWidth=".7" /><circle cx="0" cy="37" r="1.3" fill="#e8b04a" strokeWidth=".7" />
          <path d="M-8.6 11.6Q0 17.2 8.6 11.6L3.4 21.6H-3.4Z" fill="#b0412e" />
          <Head>
            <Face skin="#e4ad86" mouth="grin" freckles />
            <circle cx="4.2" cy="1.5" r="3.4" fill="#fff" fillOpacity=".2" stroke="#c9a24a" strokeWidth="1.2" />
            <path d="M7.6 2.2Q10.4 8 7 12" fill="none" stroke="#c9a24a" strokeWidth=".6" />
          </Head>
          <path d="M-9.4-14Q-9.4-24.5 0-24.5Q9.4-24.5 9.4-14Z" fill="#7b5a3a" />
          <path d="M-9.2-16H9.2" stroke="#b0412e" strokeWidth="2.2" />
          <path d="M8-18Q16-24 19.5-31.5Q12-27 8-18Z" fill="#3d8c88" />
          <ellipse cy="-13.4" rx="17.5" ry="3.6" fill="#8a6743" />
          <g transform="translate(-17 31) rotate(-24)">
            <rect x="-10.5" y="-3.2" width="21" height="6.4" rx="3.2" fill="#f3e6c6" />
            <ellipse cx="10.4" rx="2" ry="3.2" fill="#dcc496" /><path d="M2-3.2V3.2" stroke="#b0412e" strokeWidth="1.4" />
          </g>
        </g>
      </>
    ),
  },
  {
    id: 'cat', name: 'The Courier', role: 'Runs word between camps, cat included', tie: 'The road',
    art: (u) => (
      <>
        <Sky u={u} stops={['#ffd08f', '#f28c7a', '#8c4f86']} />
        <circle cx="-20" cy="-14" r="6" fill="#fff0c8" opacity=".75" />
        <path d="M-40 17L-31 9L-22 17V23H-13L-5 15L3 23H12V16L21 9L30 16V22H40V40H-40Z" fill="#3b2a46" />
        <g fill="#ffcf6b">{[[-33, 19], [-8, 20], [22, 18], [33, 25]].map(([x, y]) => <rect key={x} x={x} y={y} width="2" height="2.4" />)}</g>
        <g {...S}>
          <path d="M-12.4-4L-16-12L-10.4-12L-11.6-19.6L-5.4-15.4L-2-21.6L2-16.4L7.4-20.6L8.2-14.4L14.4-15.4L11.4-8.4L14.6-4Z" fill="#2a1f2a" />
          <Neck skin="#a8714f" />
          <Body fill="#f0e2c8" />
          <path d="M-27 42C-27 28-22 18-10 14L-6 42ZM27 42C27 28 22 18 10 14L6 42Z" fill="#2f7d7a" />
          <path d="M-14 15L17 39" stroke={INK} strokeWidth="4.4" /><path d="M-14 15L17 39" stroke="#7a4e2a" strokeWidth="2.6" />
          <Head><Face skin="#a8714f" mouth="grin" /></Head>
          <path d="M-10.6-7.6Q0-11 10.6-7.6L10.8-4.6Q0-8-10.8-4.6Z" fill="#e04848" />
          <path d="M10-7Q18-9.4 24.4-4.4Q18-6.2 12-4ZM10-5.6Q17-3 22 3.4Q15-1.6 11-3.6Z" fill="#e04848" />
          <rect x="-22.5" y="19.5" width="7.5" height="6" fill="#fffaf0" transform="rotate(-14 -18.7 22.5)" strokeWidth=".9" />
          <path d="M-17.6 21.4L-15.4 14.4L-12.4 19.6ZM-9.4 21.4L-11.6 14.4L-14.6 19.6Z" fill="#1a1420" />
          <ellipse cx="-13.5" cy="22.4" rx="5.4" ry="4.4" fill="#1a1420" />
          <g {...NO}><ellipse cx="-15.6" cy="22" rx="1.4" ry="1.6" fill="#ffd34a" /><ellipse cx="-11.4" cy="22" rx="1.4" ry="1.6" fill="#ffd34a" /><path d="M-15.6 20.8v2.4M-11.4 20.8v2.4" stroke="#1a1420" strokeWidth=".7" /></g>
          <path d="M-27 25.5H-5V42H-27Z" fill="#8a5a33" />
          <path d="M-27 25.5H-5V31Q-16 34.4-27 31Z" fill="#a8703f" />
          <circle cx="-16" cy="31.6" r="1.2" fill="#e8b04a" strokeWidth=".7" />
        </g>
      </>
    ),
  },
  {
    id: 'pumpkin', name: 'The Pumpkin Warden', role: 'Guards the camp on Hollow Moon nights', tie: 'Hollow Moon', premium: true, gem: '#ff9a3c',
    art: (u) => (
      <>
        <defs>
          <radialGradient id={`${u}-bg`} cy="38%"><stop offset="0" stopColor="#6a2f8a" /><stop offset=".6" stopColor="#2c1544" /><stop offset="1" stopColor="#160a26" /></radialGradient>
          <radialGradient id={`${u}-moon`} cx="40%" cy="35%"><stop offset="0" stopColor="#fffbe6" /><stop offset="1" stopColor="#ffd98a" /></radialGradient>
          <radialGradient id={`${u}-face`}><stop offset="0" stopColor="#fff6b8" /><stop offset="1" stopColor="#ffb02e" /></radialGradient>
        </defs>
        <rect x="-40" y="-40" width="80" height="80" fill={`url(#${u}-bg)`} />
        <circle cy="-9" r="27" fill="#ffb347" opacity=".2" className="crew-pulse" />
        <circle cy="-9" r="21" fill={`url(#${u}-moon)`} />
        <g fill="#e8c27a" opacity=".55"><circle cx="-8" cy="-16" r="2.6" /><circle cx="9" cy="-2" r="2" /></g>
        <g fill="#160a26">
          <path d="M-29-23q3-3 5 0q2-2 3 1q-2-.6-3 1.4q-1-1.6-2.5-1q-1-2-2.5-1.4z" className="crew-float" />
          <path d="M23-28q2.4-2.4 4 0q1.6-1.6 2.4.8q-1.6-.5-2.4 1.1q-.8-1.3-2-.8q-.8-1.6-2-1.1z" className="crew-float" style={{ animationDelay: '.8s' }} />
        </g>
        <Star x={-26} y={-6} r={1.6} className="crew-twinkle" /><Star x={28} y={-12} r={1.3} className="crew-twinkle" delay={1.1} />
        <g {...S}>
          <path d="M-32 42Q-30 15-14 10.5H14Q30 15 32 42Z" fill="#5b2a8a" />
          <Body fill="#3e3a58" w={23} />
          <ellipse cx="-19" cy="23" rx="9.4" ry="7" fill="#57527a" /><ellipse cx="19" cy="23" rx="9.4" ry="7" fill="#57527a" />
          <path d="M-26 21.6Q-19 17-12 21.6M12 21.6Q19 17 26 21.6" fill="none" stroke="#e8b04a" strokeWidth="1.1" />
          <g fill="#e8b04a" strokeWidth=".6"><circle cx="-23" cy="25" r="1" /><circle cx="-15" cy="25" r="1" /><circle cx="15" cy="25" r="1" /><circle cx="23" cy="25" r="1" /></g>
          <path d="M-11 12.4Q0 18.6 11 12.4L11.4 18Q0 24.4-11.4 18Z" fill="#57527a" />
          <path d="M-3.4 30A4 4 0 1 0 3.4 30A3.2 3.2 0 1 1-3.4 30Z" fill="#e8b04a" strokeWidth=".8" />
          <path d="M-1-15.4C-1.6-21 2-24.6 6.4-24" fill="none" stroke="#3f6a22" strokeWidth="2.6" />
          <path d="M2.6-20Q8-26 12-22Q8-17.6 2.6-20Z" fill="#6aa33a" strokeWidth=".9" />
          <ellipse cx="-9" cy="-3" rx="9.6" ry="12.4" fill="#e06a00" /><ellipse cx="9" cy="-3" rx="9.6" ry="12.4" fill="#e06a00" />
          <ellipse cy="-3" rx="10" ry="13.4" fill="#ff8a1f" />
          <path d="M-4-15.4Q-6-3-4 9.6M4-15.4Q6-3 4 9.6" fill="none" stroke="#c45400" strokeWidth=".8" />
          <g className="crew-flicker" fill={`url(#${u}-face)`} strokeWidth=".8">
            <path d="M-10.4-5.4L-5.6-10.4L-3.2-3.6Z" /><path d="M10.4-5.4L5.6-10.4L3.2-3.6Z" />
            <path d="M-10 1.4Q0 11 10 1.4L7.6 3.2L5.6 1L3.4 4.4L1.2 1.6L-1.2 4.6L-3.4 1.6L-5.6 4.2L-7.6 1.8Z" />
          </g>
          <path d="M-11.6 9Q0 14.6 11.6 9L10.4 13.4Q0 18-10.4 13.4Z" fill="#3e3a58" />
        </g>
      </>
    ),
  },
  {
    id: 'ghost', name: 'The Wisp Guide', role: 'Leads lost travellers home by ghost-light', tie: 'Hollow Moon', premium: true, gem: '#7ff5d0',
    art: (u) => (
      <>
        <Sky u={u} stops={['#1c2850', '#3a2a68', '#5c3b7e']} />
        <g fill="#d6ecff" opacity=".12"><ellipse cx="-14" cy="24" rx="30" ry="5" /><ellipse cx="18" cy="30" rx="26" ry="4.4" /></g>
        <Star x={-28} y={0} r={1.3} className="crew-twinkle" /><Star x={10} y={-30} r={1.2} className="crew-twinkle" delay={.9} />
        <g className="crew-float"><MiniGhost x={-25} y={-15} s={0.36} /></g>
        <g className="crew-float" style={{ animationDelay: '1.2s' }}><MiniGhost x={26} y={-20} s={0.28} /></g>
        <Glow u={u} id="wisp" color="#7ff5d0" cx={16.5} cy={21} r={15} className="crew-pulse" />
        <g {...S}>
          <path d="M-18 8C-20.5-12-10.5-23 0-23C4-23 8-25 10.5-30Q12.4-24 11-20.6C16-16 19.5-8 18 8L15 4.6L12 9L9 5Z" fill="#dcd4f4" />
          <Body fill="#b8aee0" />
          <path d="M-6 16L0 32L6 16Z" fill="#4a3d7e" />
          <path d="M-15 13.6Q-7 19.6 0 17.6Q7 19.6 15 13.6L17.4 20.6L13 18.6L10 24L5.6 20.6L0 25L-5.6 20.6L-10 24L-13 18.6L-17.4 20.6Z" fill="#ece6fc" />
          <path d="M-21 42L-18 33L-15 42M15 42L18 33L21 42" fill="none" strokeWidth=".9" />
          <ellipse cy="-3" rx="12.8" ry="13.8" fill="#5e4f92" />
          <Head><Face skin="#f6dccb" mouth="grin" freckles /></Head>
          <path d="M-10.4-6.4Q-9.6-14.6 0-14.6Q9.6-14.6 10.4-6.4Q8-8.6 5.6-7.6Q3.6-10.6 1-8Q-2-10.4-4.6-7.6Q-7.6-9-10.4-6.4Z" fill="#8f7ad0" />
          <circle cy="15" r="2.6" fill="#e8b04a" /><circle cy="15" r="1.2" fill="#7ff5d0" {...NO} />
          <g transform="translate(-2.5 -4)">
          <path d="M12 18.6Q18.5 13 25 18.6" fill="none" stroke="#2a2440" strokeWidth="1.4" />
          <rect x="12.6" y="18.2" width="12.8" height="2.6" rx=".8" fill="#2a2440" />
          <rect x="13.4" y="20.8" width="11.2" height="11" fill="#7ff5d0" fillOpacity=".3" stroke="#2a2440" />
          <path d="M19 20.8V31.8" stroke="#2a2440" strokeWidth=".8" />
          <g className="crew-flicker"><path d="M19 22.4C21.6 22.4 22.4 24.4 22.4 26.4V30.4L21.2 29.4L19 30.6L16.8 29.4L15.6 30.4V26.4C15.6 24.4 16.4 22.4 19 22.4Z" fill="#c9fff0" strokeWidth=".7" /><g fill={INK} stroke="none"><circle cx="17.8" cy="25.6" r=".7" /><circle cx="20.2" cy="25.6" r=".7" /></g></g>
          <rect x="12.6" y="31.6" width="12.8" height="2.4" rx=".8" fill="#2a2440" />
          </g>
        </g>
      </>
    ),
  },
  {
    id: 'cauldron', name: 'The Alchemist', role: 'Brews the crew a fix for every ailment', tie: 'Arcanum', premium: true, gem: '#5ef2b8',
    art: (u) => (
      <>
        <Sky u={u} stops={['#1a1d46', '#2a2468', '#3b2a78']} />
        <rect x="-40" y="1" width="80" height="2.4" fill="#120f2e" />
        <g opacity=".8">
          <path d="M-36 1V-6Q-36-10-33-10Q-30-10-30-6V1Z" fill="#b18cff" opacity=".55" />
          <circle cx="-25" cy="-4" r="4.6" fill="#ff8ac0" opacity=".5" /><rect x="-26" y="-11" width="2" height="3.6" fill="#ff8ac0" opacity=".5" />
          <path d="M26 1L28-8H32L34 1Z" fill="#5ef2b8" opacity=".45" /><circle cx="35" cy="-3" r="3.6" fill="#ffd27a" opacity=".45" />
        </g>
        <g className="crew-float">
          <rect x="-28" y="-26" width="3.4" height="9" fill="#f3e7cf" />
          <ellipse cx="-26.3" cy="-28.6" rx="1.5" ry="2.6" fill="#ffd27a" className="crew-flicker" />
        </g>
        <Star x={24} y={-26} r={1.5} className="crew-twinkle" /><Star x={12} y={-32} r={1.1} className="crew-twinkle" delay={.7} />
        <Glow u={u} id="brew" color="#5ef2b8" cx={12.5} cy={25} r={14} className="crew-pulse" />
        <g {...S}>
          <path d="M-12.6-2L-17-9L-12-11L-14.6-17.6L-8-15.6L-6-22L-1-17L3-22.4L6.4-16L12.4-18.4L11.4-12L17.4-10L12.8-4L15-1Z" fill="#f3e4b0" />
          <Neck skin="#edc4a4" />
          <Body fill="#5b3fa0" />
          <path d="M-12 20.6H12L14 42H-14Z" fill="#8a5a33" />
          <path d="M-12 20.6L-15 14.6M12 20.6L15 14.6" fill="none" stroke="#5a3a1e" strokeWidth="1.8" />
          <path d="M-4 14.4L0 16.4L4 14.4V19.4L0 17.4L-4 19.4Z" fill="#2f9f75" strokeWidth=".8" />
          <Head><Face skin="#edc4a4" eyes="brow" mouth="smirk" /></Head>
          <path d="M-10.4-7.8Q-6-13-1-10Q3-14 10.4-7.8Q4-9.6 0-8Q-4-10-10.4-7.8Z" fill="#f3e4b0" />
          <path d="M-11-9.6H11" stroke="#7a4e22" strokeWidth="2.2" />
          <circle cx="-4.6" cy="-10.6" r="3.6" fill="#5ef2b8" fillOpacity=".85" stroke="#c9922e" strokeWidth="1.3" />
          <circle cx="4.6" cy="-10.6" r="3.6" fill="#5ef2b8" fillOpacity=".85" stroke="#c9922e" strokeWidth="1.3" />
          <path d="M-6.2-12l1.6-1.3M3-12l1.6-1.3" stroke="#fff" strokeWidth=".9" />
          <g transform="translate(-1.5 -3)">
          <rect x="12.2" y="13" width="3.6" height="8" fill="#e6f6ff" fillOpacity=".55" />
          <circle cx="14" cy="28" r="8" fill="#e6f6ff" fillOpacity=".35" />
          <path d="M6.2 27.6Q14 30.6 21.8 27.6A8 8 0 0 1 6.2 27.6Z" fill="#5ef2b8" strokeWidth=".9" />
          <rect x="11.6" y="11.4" width="4.8" height="2.2" rx=".6" fill="#b07a35" />
          <g fill="#c9fff0" stroke="none">
            <circle cx="12.4" cy="30.4" r="1" className="crew-rise" /><circle cx="15.4" cy="31.4" r=".8" className="crew-rise" style={{ animationDelay: '.8s' }} /><circle cx="14" cy="29.2" r=".7" className="crew-rise" style={{ animationDelay: '1.6s' }} />
          </g>
          <path d="M8.4 24.6Q9.6 22.4 11.6 21.8" fill="none" stroke="#fff" strokeWidth=".9" opacity=".7" />
          </g>
        </g>
      </>
    ),
  },
  {
    id: 'grimoire', name: 'The Spellwright', role: 'Writes the charms that open sealed doors', tie: 'Arcanum', premium: true, gem: '#b18cff',
    art: (u) => (
      <>
        <defs><radialGradient id={`${u}-bg`} cy="42%"><stop offset="0" stopColor="#4a3392" /><stop offset=".7" stopColor="#21165a" /><stop offset="1" stopColor="#140d38" /></radialGradient></defs>
        <rect x="-40" y="-40" width="80" height="80" fill={`url(#${u}-bg)`} />
        <g className="crew-spin" stroke="#e8c97a" fill="none" opacity=".6">
          <circle r="27" strokeWidth=".9" strokeDasharray="1.4 2.4" /><circle r="23.4" strokeWidth=".7" />
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0-25.2l1.2 1.8h-2.4z" fill="#e8c97a" stroke="none" transform={`rotate(${i * 30})`} />)}
          <path d="M0-23.4L20.3 11.7L-20.3 11.7Z" strokeWidth=".6" /><path d="M0 23.4L20.3-11.7L-20.3-11.7Z" strokeWidth=".6" />
        </g>
        <Star x={-27} y={-22} r={1.6} className="crew-twinkle" /><Star x={28} y={4} r={1.3} className="crew-twinkle" delay={1} />
        <Glow u={u} id="page" color="#ffd98a" cx={0} cy={31} r={14} className="crew-pulse" />
        <g {...S}>
          <Neck skin="#f0cfb8" />
          <Body fill="#4a2f8a" />
          <path d="M-12.4-9Q-16 6-15 20L-8.6 17.4Q-10.4 4-9.4-5ZM12.4-9Q16 6 15 20L8.6 17.4Q10.4 4 9.4-5Z" fill="#dfe2f4" />
          <path d="M-9.6 12.6Q0 19 9.6 12.6L8.4 17Q0 22-8.4 17Z" fill="#e8b04a" />
          <path d="M0 18.4L2 20.6L0 22.8L-2 20.6Z" fill="#b18cff" strokeWidth=".7" />
          <Head><Face skin="#f0cfb8" /></Head>
          <path d="M-10.6-6.4Q-8.4-13 0-13.4Q8.4-13 10.6-6.4Q6-9.4 2-8.4Q0-10-2-8.4Q-6-9.4-10.6-6.4Z" fill="#dfe2f4" />
          <path d="M-10.4-13.2Q-6-24 0-30Q6.4-34.6 12.4-30.4Q7-28.6 5.6-26Q8.4-20 10.4-13.2Z" fill="#2a2a70" />
          <path d="M-10.2-15.6Q0-12.6 10.2-15.6" fill="none" stroke="#e8b04a" strokeWidth="2.2" />
          <ellipse cy="-12.6" rx="18" ry="3.8" fill="#2a2a70" />
          <Star x={-2} y={-22} r={1.6} fill="#ffe08a" /><Star x={4.6} y={-27.6} r={1.1} fill="#ffe08a" />
          <path d="M-15 27.4Q-7.6 24.4 0 27.4L0 37Q-7.6 34-15 37Z" fill="#f6ecd8" />
          <path d="M15 27.4Q7.6 24.4 0 27.4L0 37Q7.6 34 15 37Z" fill="#f6ecd8" />
          <path d="M-15 37Q-7.6 34 0 37Q7.6 34 15 37L15 39Q7.6 36 0 39Q-7.6 36-15 39Z" fill="#7a1f2b" />
          <path d="M-11.4 29.6Q-7.6 28.4-3.6 29.6M-11.4 32.4Q-7.6 31.2-3.6 32.4M3.6 29.6Q7.6 28.4 11.4 29.6M3.6 32.4Q7.6 31.2 11.4 32.4" fill="none" stroke="#a08a6a" strokeWidth=".6" />
        </g>
        <g className="crew-rise"><Star x={-4} y={22} r={1.4} fill="#ffe08a" /></g>
        <g className="crew-rise" style={{ animationDelay: '1.2s' }}><Star x={5} y={23} r={1.1} fill="#ffe08a" /></g>
      </>
    ),
  },
  {
    id: 'wizard-owl', name: 'The Star Navigator', role: 'Steers the crew by the old constellations', tie: 'Arcanum', premium: true, gem: '#9fd8ff',
    art: (u) => (
      <>
        <Sky u={u} stops={['#0f1c3e', '#1c2d5a', '#2c4277']} />
        <circle r="30" fill="none" stroke="#e8c97a" strokeWidth=".8" strokeDasharray="1 3" opacity=".45" />
        <path d="M-29-10L-21-22L-9-26L-3-32M21-24L29-14L25-2" fill="none" stroke="#bfe0ff" strokeWidth=".6" opacity=".5" />
        {[[-29, -10, 1.4], [-21, -22, 1.8], [-9, -26, 1.3], [-3, -32, 1.1], [21, -24, 1.6], [29, -14, 1.2], [25, -2, 1.4]].map(([x, y, r], i) => <Star key={i} x={x} y={y} r={r} className="crew-twinkle" delay={i * 0.4} />)}
        <g {...S}>
          <g fill="#2a1a14"><circle cx="-8.6" cy="-12.4" r="7" /><circle cy="-15.4" r="7.4" /><circle cx="8.6" cy="-12.4" r="7" /><circle cx="-11.6" cy="-5" r="5" /><circle cx="11.6" cy="-5" r="5" /></g>
          <Neck skin="#8a5636" />
          <Body fill="#22305e" />
          <path d="M-9 13L-2 27M9 13L2 27" fill="none" stroke="#e8b04a" strokeWidth="1.2" />
          <g fill="#e8b04a" strokeWidth=".6"><circle cx="-3" cy="31" r="1.1" /><circle cx="3" cy="31" r="1.1" /><circle cx="-3" cy="36" r="1.1" /><circle cx="3" cy="36" r="1.1" /></g>
          <ellipse cx="18.4" cy="18.6" rx="7.4" ry="3" fill="#e8b04a" transform="rotate(18 18.4 18.6)" />
          <path d="M13.6 20.4v3M16.4 21.4v3M19.2 22.2v3M22 22.8v3" fill="none" stroke="#e8b04a" strokeWidth="1" />
          <Head><Face skin="#8a5636" /></Head>
          <path d="M-10.2-6.4Q-9-14.4 0-14.6Q9-14.4 10.2-6.4Q5-9.6 0-9Q-5-9.6-10.2-6.4Z" fill="#2a1a14" />
          <Star x={-8} y={-13.4} r={2.4} fill="#ffd25a" />
          <g transform="translate(-18 11)">
            <path d="M-6-6L-5.4-10.6L-2.4-7.4ZM6-6L5.4-10.6L2.4-7.4Z" fill="#efe6d2" />
            <ellipse rx="6.4" ry="8" fill="#efe6d2" />
            <path d="M-6 0Q-8.4 6-4 8M6 0Q8.4 6 4 8" fill="#d8ccb0" />
            <g fill="#ffd25a"><circle cx="-2.6" cy="-3" r="2.3" /><circle cx="2.6" cy="-3" r="2.3" /></g>
            <g fill={INK} stroke="none"><circle cx="-2.6" cy="-3" r="1" /><circle cx="2.6" cy="-3" r="1" /></g>
            <path d="M-1-.6L0 1.4L1-.6Z" fill="#e8a23a" strokeWidth=".6" />
            <path d="M-2 3.4l1 1 1-1 1 1 1-1" fill="none" stroke="#b8a47e" strokeWidth=".6" />
          </g>
          <g transform="translate(15 33) rotate(-32)">
            <rect x="-11" y="-2.6" width="20" height="5.2" rx=".8" fill="#d8b45c" />
            <rect x="6" y="-3.6" width="5" height="7.2" rx=".8" fill="#b07a35" />
            <path d="M-4-2.6V2.6M1-2.6V2.6" fill="none" stroke="#8a5a1e" strokeWidth=".8" />
          </g>
        </g>
      </>
    ),
  },
  {
    id: 'moon', name: 'The Moon Oracle', role: 'Reads tomorrow in the eclipse', tie: 'Hollow Moon', premium: true, gem: '#d9ccff',
    art: (u) => (
      <>
        <defs>
          <radialGradient id={`${u}-bg`} cy="40%"><stop offset="0" stopColor="#3a2a6e" /><stop offset="1" stopColor="#120b26" /></radialGradient>
          <radialGradient id={`${u}-moon`} cx="40%" cy="35%"><stop offset="0" stopColor="#fbf8ff" /><stop offset="1" stopColor="#cdc2f0" /></radialGradient>
        </defs>
        <rect x="-40" y="-40" width="80" height="80" fill={`url(#${u}-bg)`} />
        <circle cy="-6" r="28" fill="#d9ccff" opacity=".16" className="crew-pulse" />
        <circle cy="-6" r="22" fill={`url(#${u}-moon)`} />
        <g fill="#b8acdf" opacity=".4"><circle cx="-13" cy="-16" r="3" /><circle cx="14" cy="-10" r="2.2" /><circle cx="-15" cy="2" r="1.8" /></g>
        {[[-27, -2], [27, 4]].map(([x, y], i) => (
          <g key={x} className="crew-float" style={{ animationDelay: `${i * 1.3}s` }}>
            <rect x={x - 1.6} y={y} width="3.2" height="8" fill="#f3e7cf" />
            <ellipse cx={x} cy={y - 2.4} rx="1.4" ry="2.4" fill="#ffd27a" className="crew-flicker" />
          </g>
        ))}
        <Star x={-22} y={-26} r={1.4} className="crew-twinkle" /><Star x={24} y={-24} r={1.2} className="crew-twinkle" delay={.8} />
        <g {...S}>
          <path d="M-12.6-6Q-16 10-19 28L-8 23Q-9.6 8-8.4-2ZM12.6-6Q16 10 19 28L8 23Q9.6 8 8.4-2Z" fill="#cdbff0" />
          <Neck skin="#efd3c4" />
          <Body fill="#2a2052" />
          <path d="M-10.4 12.4Q0 20 10.4 12.4" fill="none" stroke="#d9d4f0" strokeWidth="2" />
          <g fill="#d9d4f0" stroke="none"><circle cx="-12" cy="28" r=".9" /><circle cx="10" cy="32" r=".9" /><circle cx="-4" cy="36" r=".9" /><circle cx="16" cy="24" r=".7" /></g>
          <path d="M-8 22Q-14 10-12.6-6M8 22Q14 10 12.6-6" fill="none" stroke="#cdbff0" strokeWidth="2.2" />
          <Head><Face skin="#efd3c4" eyes="closed" /></Head>
          <path d="M-10.6-6Q-9.4-15.2 0-15.2Q9.4-15.2 10.6-6Q6-10 0-11.8Q-6-10-10.6-6Z" fill="#cdbff0" />
          <path d="M-14-6Q-12-18 0-19Q12-18 14-6Q16 6 16 20" fill="#ece5ff" fillOpacity=".28" stroke="#ece5ff" strokeOpacity=".6" strokeWidth=".8" />
          <path d="M-9.4-10.2Q0-13.8 9.4-10.2" fill="none" stroke="#e8b04a" strokeWidth="1.4" />
          <path d="M-3.4-14.6A3.8 3.8 0 1 0 3.4-14.6A3.1 3.1 0 1 1-3.4-14.6Z" fill="#ffe08a" strokeWidth=".9" />
          <circle cy="-9.8" r="1.3" fill="#9fd8ff" strokeWidth=".6" className="crew-twinkle" />
          <Star x={-10.6} y={4} r={1.5} fill="#ffe08a" /><Star x={10.6} y={4} r={1.5} fill="#ffe08a" />
        </g>
      </>
    ),
  },
];
