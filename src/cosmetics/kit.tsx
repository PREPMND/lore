import type { ReactNode } from 'react';

/**
 * The drawing kit every decoration is built from, so the whole set shares one look: layered depth, soft glow, the same
 * sparkle, the same ink. Space: SVG units around (0,0); the avatar's medallion ends at radius 39.5, decorations live
 * between 40 and ~60 and never cover the middle.
 *
 * Depth: a decoration may have a `back` layer, painted *behind* the avatar, as well as its normal front layer. A body
 * that weaves (Strand) puts the stretches that cross the rim in the back layer, so dragons and vines pass behind the
 * medallion and come out in front again.
 *
 * Every gradient id is prefixed with `u` (unique per avatar on the page), so copies never borrow each other's paint.
 */
export interface Crest { a: string; b: string; m: string }
export interface DecoCtx { u: string; crest?: Crest }
export type DecoDraw = ReactNode | ((o: DecoCtx) => ReactNode);
export interface DecoArt { id: string; name: string; premium?: boolean; back?: DecoDraw; art: DecoDraw }

export const f = (n: number) => +n.toFixed(2);
export const polar = (r: number, deg: number): [number, number] => [f(Math.cos((deg * Math.PI) / 180) * r), f(Math.sin((deg * Math.PI) / 180) * r)];
export const range = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - 1));
/** Deterministic noise in [0,1), so scattered sparks land in the same place on every render. */
export const rnd = (i: number, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const delay = (s: number) => ({ animationDelay: `${f(s)}s` });
export const dur = (s: number, d = 0) => ({ animationDuration: `${s}s`, animationDelay: `${d}s` });

type Stop = [number, string, number?];
export const Lin = ({ id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1 }: { id: string; stops: Stop[]; x1?: number; y1?: number; x2?: number; y2?: number }) => (
  <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>{stops.map(([o, c, op], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />)}</linearGradient>
);
export const Rad = ({ id, stops, cx = 0.5, cy = 0.5, r = 0.5, units }: { id: string; stops: Stop[]; cx?: number; cy?: number; r?: number; units?: boolean }) => (
  <radialGradient id={id} cx={cx} cy={cy} r={r} gradientUnits={units ? 'userSpaceOnUse' : undefined}>{stops.map(([o, c, op], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />)}</radialGradient>
);

/** A soft ring of light around the avatar (or a glow at a point when cx/cy are given). */
export const Aura = ({ u, id, color, r = 60, inner = 0.6, op = 0.55, cx = 0, cy = 0, className }: { u: string; id: string; color: string; r?: number; inner?: number; op?: number; cx?: number; cy?: number; className?: string }) => (
  <>
    <defs><Rad id={`${u}-${id}`} stops={[[0, color, inner ? 0 : op], [Math.max(0, inner - 0.04), color, inner ? 0 : op * 0.8], [inner + (1 - inner) * 0.3, color, op], [1, color, 0]]} /></defs>
    <circle cx={cx} cy={cy} r={r} fill={`url(#${u}-${id})`} className={className} />
  </>
);

/** A four-point sparkle. */
export const Sparkle = ({ x, y, r = 2, fill = '#fff6d6', className = 'deco-twinkle', d = 0 }: { x: number; y: number; r?: number; fill?: string; className?: string; d?: number }) => (
  <path d={`M${f(x)} ${f(y - r)}Q${f(x + r * 0.16)} ${f(y - r * 0.16)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.16)} ${f(y + r * 0.16)} ${f(x)} ${f(y + r)}Q${f(x - r * 0.16)} ${f(y + r * 0.16)} ${f(x - r)} ${f(y)}Q${f(x - r * 0.16)} ${f(y - r * 0.16)} ${f(x)} ${f(y - r)}Z`} fill={fill} className={className} style={d ? delay(d) : undefined} />
);
/** Sparkles scattered in a band of the ring. */
export const Sparks = ({ n, r0 = 44, r1 = 58, from = 0, to = 360, color = '#fff6d6', size = 1.6, seed = 1, className = 'deco-twinkle' }: { n: number; r0?: number; r1?: number; from?: number; to?: number; color?: string; size?: number; seed?: number; className?: string }) => (
  <g>{Array.from({ length: n }, (_, i) => { const [x, y] = polar(r0 + (r1 - r0) * rnd(i, seed), from + (to - from) * ((i + rnd(i, seed + 7) * 0.8) / n)); return <Sparkle key={i} x={x} y={y} r={size * (0.6 + rnd(i, seed + 3) * 0.7)} fill={color} className={className} d={rnd(i, seed + 5) * 2.4} />; })}</g>
);
/** Glowing motes that rise and fade (embers, fireflies, foxfire sparks). */
export const Motes = ({ pts, color, r = 1.3, glow = true }: { pts: [number, number][]; color: string; r?: number; glow?: boolean }) => (
  <g>{pts.map(([x, y], i) => (
    <g key={i} className="deco-rise" style={dur(2.6 + rnd(i, 9) * 1.6, rnd(i, 4) * 2.6)}>
      {glow && <circle cx={x} cy={y} r={r * 2.6} fill={color} opacity=".25" />}
      <circle cx={x} cy={y} r={r} fill={color} />
    </g>
  ))}</g>
);

/** A five-petal blossom with notched, shaded petals. */
export const Blossom = ({ x, y, r = 4, u, tone = 'pink', rot = 0 }: { x: number; y: number; r?: number; u: string; tone?: 'pink' | 'white' | 'deep'; rot?: number }) => (
  <g transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)})`}>
    {[0, 72, 144, 216, 288].map((a) => <path key={a} d={`M0 0C${f(-r * 0.62)} ${f(-r * 0.3)} ${f(-r * 0.7)} ${f(-r * 0.95)} ${f(-r * 0.2)} ${f(-r * 1.08)}L0 ${f(-r * 0.9)}L${f(r * 0.2)} ${f(-r * 1.08)}C${f(r * 0.7)} ${f(-r * 0.95)} ${f(r * 0.62)} ${f(-r * 0.3)} 0 0Z`} fill={`url(#${u}-petal-${tone})`} stroke="#b4506e" strokeWidth=".35" strokeOpacity=".5" transform={`rotate(${a})`} />)}
    <circle r={f(r * 0.3)} fill="#e85d86" />
    {[0, 72, 144, 216, 288].map((a) => { const [px, py] = polar(r * 0.42, a - 90); return <circle key={a} cx={px} cy={py} r={f(r * 0.08)} fill="#ffe08a" />; })}
  </g>
);
export const PetalDefs = ({ u }: { u: string }) => (
  <defs>
    <Rad id={`${u}-petal-pink`} cx={0.5} cy={0.9} r={0.9} stops={[[0, '#ff8fb1'], [0.55, '#ffc6d8'], [1, '#fff1f6']]} />
    <Rad id={`${u}-petal-white`} cx={0.5} cy={0.9} r={0.9} stops={[[0, '#f7b9cc'], [0.5, '#fde8ef'], [1, '#ffffff']]} />
    <Rad id={`${u}-petal-deep`} cx={0.5} cy={0.9} r={0.9} stops={[[0, '#d9406e'], [0.6, '#ff8fb1'], [1, '#ffd0de']]} />
  </defs>
);

/** A cloud scroll with a curl, layered with a shadow underside. */
export const Cloud = ({ x, y, s = 1, fill = '#f4f1ff', shade = '#c9c4ea', line = '#8a86c0' }: { x: number; y: number; s?: number; fill?: string; shade?: string; line?: string }) => (
  <g transform={`translate(${f(x)} ${f(y)}) scale(${f(s)})`}>
    <path d="M-17 5q-7-8 2-12q2-9 12-6q5-8 14-2q10-1 10 8q7 4 1 11q-1 3-6 3h-28q-7 0-5-2z" fill={fill} stroke={line} strokeWidth="1.1" />
    <path d="M-16 6q14 4 36-1q3 0 4 2q-2 2-5 2h-30q-6 0-5-3z" fill={shade} />
    <path d="M-6 0q0-5 5-5q4 0 4 4q0 3-3 3M7-3q4-4 8 0" fill="none" stroke={line} strokeWidth="1" strokeLinecap="round" />
  </g>
);

/**
 * A body that coils around the avatar: dragons, vines, ropes. It follows the circle of radius R from angle `from` to
 * `to`, waving in and out by `amp` (`waves` times). Stretches that dip inside `split` belong to the back layer.
 * The body tapers from the tail (start) to full width at the head (end). Pass `layer` to draw one side of it.
 */
export interface StrandP { from: number; to: number; R: number; amp: number; waves: number; phase?: number; w: number; split?: number; taper?: number; n?: number }
export function strandPoints(p: StrandP) {
  const n = p.n ?? 72;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = p.from + (p.to - p.from) * t, r = p.R + p.amp * Math.sin(p.waves * Math.PI * 2 * t + (p.phase ?? 0));
    const [x, y] = polar(r, a);
    return { x, y, r, t, a };
  });
}
export interface StrandLook { edge: string; base: string; light?: string; belly?: string; scale?: string; spine?: string; spineEvery?: number }
export function Strand({ p, look, layer }: { p: StrandP; look: StrandLook; layer: 'back' | 'front' }) {
  const pts = strandPoints(p), split = p.split ?? p.R, taper = p.taper ?? 0.32;
  const segs = pts.slice(0, -1).map((a, i) => ({ a, b: pts[i + 1], back: (a.r + pts[i + 1].r) / 2 < split, w: p.w * (taper + (1 - taper) * a.t) }))
    .filter((s) => s.back === (layer === 'back'));
  const line = (s: (typeof segs)[number]) => `M${s.a.x} ${s.a.y}L${s.b.x} ${s.b.y}`;
  return (
    <g strokeLinecap="round" fill="none">
      {segs.map((s, i) => <path key={`e${i}`} d={line(s)} stroke={look.edge} strokeWidth={f(s.w + 2.2)} />)}
      {segs.map((s, i) => <path key={`b${i}`} d={line(s)} stroke={look.base} strokeWidth={f(s.w)} />)}
      {look.scale && segs.map((s, i) => i % 2 === 0 && <path key={`s${i}`} d={line(s)} stroke={look.scale} strokeWidth={f(s.w * 0.62)} strokeDasharray="1.2 1.6" />)}
      {look.light && segs.map((s, i) => { const k = 1 - 0.28 * (s.w / p.w); const [ax, ay] = [s.a.x * (1 + 0.02 * k), s.a.y * (1 + 0.02 * k)], [bx, by] = [s.b.x * (1 + 0.02 * k), s.b.y * (1 + 0.02 * k)]; return <path key={`l${i}`} d={`M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`} stroke={look.light} strokeWidth={f(s.w * 0.26)} opacity=".75" />; })}
      {look.belly && segs.map((s, i) => { const [ax, ay] = [s.a.x * 0.985, s.a.y * 0.985], [bx, by] = [s.b.x * 0.985, s.b.y * 0.985]; return <path key={`y${i}`} d={`M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}`} stroke={look.belly} strokeWidth={f(Math.max(0.8, s.w * 0.22))} strokeDasharray="1.6 .8" />; })}
      {look.spine && segs.map((s, i) => {
        if (i % (look.spineEvery ?? 4) !== 1) return null;
        const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1, nx = s.a.x / s.a.r, ny = s.a.y / s.a.r, tx = (s.b.x - s.a.x) / len, ty = (s.b.y - s.a.y) / len, h = s.w * 0.5 + 0.6;
        const bx = s.a.x + nx * h, by = s.a.y + ny * h;
        return <path key={`p${i}`} d={`M${f(bx - tx * 2)} ${f(by - ty * 2)}L${f(bx + nx * s.w * 0.55 - tx * 1.2)} ${f(by + ny * s.w * 0.55 - ty * 1.2)}L${f(bx + tx * 2)} ${f(by + ty * 2)}Z`} fill={look.spine} stroke={look.edge} strokeWidth=".5" strokeLinejoin="round" />;
      })}
    </g>
  );
}
/** Where a strand ends and which way it faces, for placing a head. */
export function strandEnd(p: StrandP) {
  const pts = strandPoints(p), a = pts[pts.length - 2], b = pts[pts.length - 1];
  return { x: b.x, y: b.y, rot: f((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) };
}

/** A dragon's head facing +x, neck at the origin. */
export const DragonHead = ({ x, y, rot, s = 1, base, edge, light, mane, horn, eye = '#ffe08a', whisker = '#f3e6c0', flip }: { x: number; y: number; rot: number; s?: number; base: string; edge: string; light: string; mane: string; horn: string; eye?: string; whisker?: string; flip?: boolean }) => (
  <g transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)} ${flip ? f(-s) : f(s)})`} strokeLinejoin="round" strokeLinecap="round">
    <path d="M-4-4Q-13-11-10-19Q-5-13-1-12Q-3-21 4-23Q4-15 7-11Q8-19 14-20Q12-12 12-8Z" fill={mane} stroke={edge} strokeWidth=".7" />
    <path d="M4-8Q2-17-5-22Q4-19 8-10ZM9-8Q10-16 4-23Q13-18 13-9Z" fill={horn} stroke={edge} strokeWidth=".6" />
    <path d="M-4-6Q5-11 13-8Q20-7 24-4Q27-1 25 1.6L17 2.6Q21 4.6 19 7.6Q11 9.2 2 7.4Q-4 5.6-4-6Z" fill={base} stroke={edge} strokeWidth="1" />
    <path d="M3-7.6Q12-9.6 22-4.6" fill="none" stroke={light} strokeWidth="1.2" opacity=".8" />
    <path d="M4 6Q11 7.4 18 6" fill="none" stroke={light} strokeWidth=".8" opacity=".7" />
    <path d="M14.6 2.6l1 2 1.2-2M18 2.4l.9 1.8 1-1.8" fill="#fffaf0" stroke="none" />
    <ellipse cx="10" cy="-3.6" rx="2.3" ry="1.7" fill={eye} stroke={edge} strokeWidth=".5" />
    <ellipse cx="10.4" cy="-3.6" rx=".6" ry="1.4" fill="#1b1305" />
    <path d="M7.4-6.2Q10-7.6 13-5.8" fill="none" stroke={edge} strokeWidth=".8" />
    <circle cx="23" cy="-2.4" r=".7" fill={edge} />
    <g className="deco-whisker"><path d="M23 0Q33-2 39-11M21 4Q31 9 38 5" fill="none" stroke={whisker} strokeWidth=".9" /></g>
  </g>
);

/** A carved pumpkin whose face glows. */
export const Pumpkin = ({ x, y, s = 1, u, lit = true }: { x: number; y: number; s?: number; u: string; lit?: boolean }) => (
  <g transform={`translate(${f(x)} ${f(y)}) scale(${f(s)})`}>
    <path d="M-1-17C-2-23 2-26 6-26" stroke="#3f6a22" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <ellipse cx="-9" rx="11" ry="15" fill="#d85f00" stroke="#5a2400" strokeWidth=".9" />
    <ellipse cx="9" rx="11" ry="15" fill="#d85f00" stroke="#5a2400" strokeWidth=".9" />
    <ellipse rx="11.6" ry="16.4" fill={`url(#${u}-pumpkin)`} stroke="#5a2400" strokeWidth=".9" />
    <path d="M-4-15Q-6 0-4 15M4-15Q6 0 4 15" fill="none" stroke="#b84a00" strokeWidth=".8" />
    {lit && <g className="deco-ember" fill="#ffe27a"><path d="M-9-4l4-5 2 6zM9-4l-4-5-2 6z" /><path d="M-9 4q9 8 18 0l-2 2-2-2-2 3-2-2-2 3-2-3-2 2-2-2z" /></g>}
  </g>
);
export const PumpkinDefs = ({ u }: { u: string }) => <defs><Rad id={`${u}-pumpkin`} cx={0.38} cy={0.3} r={0.8} stops={[[0, '#ffc35a'], [0.5, '#ff8a1f'], [1, '#c45200']]} /></defs>;
