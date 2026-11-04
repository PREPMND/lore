import { useId, type ReactNode } from 'react';
import { Fox, Snowman } from './frontier/cast';
import { Owl as ArchiveOwl } from './archive/cast';
import { Cat, Ghost, Pumpkin } from './hollow/cast';
import { LuckyCat } from './sakura/cast';
import { Cauldron, Grimoire, Owl as WizardOwl } from './arcane/cast';
import { COLLECTION_DECOS, type Crest } from '../cosmetics/art';
import { COMMUNITY } from '../cosmetics/community';

/**
 * Profile avatars: the themes' own characters inside a round frame (viewBox -40 -40 80 80), or your own picture,
 * plus optional decorations drawn around the outside (Discord-style). Ids match server/practice.js.
 */
export const AVATARS: { id: string; name: string; premium?: boolean; art: ReactNode }[] = [
  { id: 'fox', name: 'Snow fox', art: <Fox x={0} y={8} s={0.9} /> },
  { id: 'owl', name: 'Archivist owl', art: <ArchiveOwl x={0} y={0} s={0.85} /> },
  { id: 'cat', name: 'Black cat', art: <Cat x={0} y={6} s={1} /> },
  // a still crane (the theme's one glides across scenes), centred in the frame
  { id: 'crane', name: 'Crane', art: <g transform="translate(-2 10) scale(.66)"><path d="M-30 4Q-4 -6 18 -2Q30 -16 40 -14Q32 -8 26 2Q10 10 -30 4Z" fill="#f4efe6" /><path d="M-8 -2Q-24 -30 -46 -26Q-28 -16 -16 2Z" fill="#f4efe6" stroke="#1b1915" strokeWidth=".8" /><path d="M-46 -26Q-40 -24 -36 -20" stroke="#1b1915" strokeWidth="3" /><circle cx="37" cy="-14" r="2.5" fill="#d9493b" /><path d="M40 -14L50 -12" stroke="#1b1915" strokeWidth="1.6" /><path d="M-30 4L-44 8M-30 4L-42 12" stroke="#1b1915" strokeWidth="1.4" /></g> },
  { id: 'snowman', name: 'Snowman', art: <Snowman x={0} y={8} s={0.8} /> },
  { id: 'lucky-cat', name: 'Lucky cat', art: <LuckyCat x={0} y={16} s={0.75} /> },
  { id: 'ghost', name: 'Friendly ghost', premium: true, art: <Ghost x={0} y={10} s={0.62} hat /> },
  { id: 'pumpkin', name: "Jack-o'-lantern", premium: true, art: <Pumpkin x={0} y={12} s={1.1} /> },
  { id: 'cauldron', name: 'Cauldron', premium: true, art: <Cauldron x={0} y={18} s={0.95} /> },
  { id: 'grimoire', name: 'Grimoire', premium: true, art: <Grimoire x={0} y={0} s={0.85} r={-8} /> },
  { id: 'wizard-owl', name: 'Owl familiar', premium: true, art: <WizardOwl x={0} y={0} s={0.85} /> },
  // community avatars (src/cosmetics/community) are appended below
  { id: 'moon', name: 'Moon', premium: true, art: <><circle r="26" fill="#f1ecff" /><circle cx="-8" cy="-6" r="5" fill="#d9d2f2" /><circle cx="9" cy="8" r="4" fill="#d9d2f2" /><circle cx="5" cy="-12" r="2.5" fill="#d9d2f2" /></> },
];

/**
 * Measured bounds of each character's drawing [centre x, centre y, width, height], so every one sits centred in the
 * circle at the same visual size. Re-measure with getBBox() if you redraw one.
 */
const FIT: Record<string, [number, number, number, number]> = {
  fox: [8.6, 4.9, 46, 51.3], owl: [-3.7, -1.9, 41.8, 56.1], cat: [8.9, 1, 51.8, 62], crane: [-0.7, 5.2, 63.4, 25.4],
  snowman: [-6.8, -5.2, 54.4, 53.6], 'lucky-cat': [1.1, 14.1, 32.3, 48.8], ghost: [-16.8, -34.1, 54.8, 71.1],
  pumpkin: [0, 5.9, 52.8, 56.1], cauldron: [0, -1, 64.6, 53.2], grimoire: [0, 0, 47.5, 56.2], 'wizard-owl': [-3.7, -1.9, 41.8, 56.1],
};
/** Centre a character and scale it so its larger side is about 54 units (the circle is 76 across). */
const fitted = (id: string, art: ReactNode) => {
  const f = FIT[id]; if (!f) return art;
  const s = Math.min(1.25, 54 / Math.max(f[2], f[3]));
  return <g transform={`translate(${(-f[0] * s).toFixed(2)} ${(2 - f[1] * s).toFixed(2)}) scale(${s.toFixed(3)})`}>{art}</g>;
};

const leaf = (a: number, r: number, c: string, k: number) => <ellipse key={k} cx={Math.cos(a) * r} cy={Math.sin(a) * r} rx="4" ry="8" fill={c} transform={`rotate(${(a * 180) / Math.PI + 90} ${Math.cos(a) * r} ${Math.sin(a) * r})`} />;
const arc = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

/** Decorations drawn around the avatar (outside radius 40, inside radius 54). */
type DecoEntry = { id: string; name: string; premium?: boolean; art: ReactNode | ((o: { crest?: Crest }) => ReactNode) };
export const DECOS: DecoEntry[] = [
  { id: 'laurel', name: 'Laurel wreath', art: <g>{arc(Math.PI * 0.55, Math.PI * 1.45, 9).map((a, i) => leaf(a, 45, i % 2 ? '#9fb07a' : '#7d9a5a', i))}{arc(Math.PI * -0.45, Math.PI * 0.45, 9).map((a, i) => leaf(a, 45, i % 2 ? '#9fb07a' : '#7d9a5a', i + 20))}</g> },
  {
    id: 'dragon', name: 'Dragon', premium: true, art: (
      <g className="deco-float">
        {/* body coiling around the avatar, scales, a head at the top-right and a tail tip bottom-left */}
        <path d="M-34 34Q-56 4-40-28Q-20-56 14-52Q40-48 46-24" fill="none" stroke="#2f8f5b" strokeWidth="9" strokeLinecap="round" />
        <path d="M-34 34Q-56 4-40-28Q-20-56 14-52Q40-48 46-24" fill="none" stroke="#7fe0a8" strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />
        <path d="M-40-28l-6-7 9 1zM-20-46l-3-9 7 5zM2-53l1-9 5 7zM24-49l5-8 2 9z" fill="#f2c46b" />
        <g transform="translate(46 -24) rotate(70)">
          <path d="M-7-4q10-12 22-2q-4 6-12 8q-6 2-10-6z" fill="#2f8f5b" /><circle cx="6" cy="-6" r="2" fill="#ffe08a" /><circle cx="6.4" cy="-6" r=".9" fill="#1b2a1f" />
          <path d="M14-2q8 2 12-4M14 0q8 4 13 2" stroke="#f2c46b" strokeWidth="1.2" fill="none" /><path d="M-2-10l-4-8M2-11l1-9" stroke="#f2c46b" strokeWidth="2" strokeLinecap="round" />
        </g>
        <path d="M-34 34l-10 8 4-11z" fill="#2f8f5b" /><circle cx="44" cy="-6" r="2.4" fill="#ffb347" className="deco-ember" />
      </g>
    ),
  },
  { id: 'pumpkin-vine', name: 'Pumpkin vine', premium: true, art: <g><path d="M-46 10Q-50-30-14-48Q26-56 46-20" fill="none" stroke="#4f7a2a" strokeWidth="3" />{[[-44, -6], [-26, -40], [10, -50], [40, -30]].map(([x, y], i) => <path key={i} d={`M${x} ${y}q6-8 12-2q-6 6-12 2z`} fill="#6aa33a" />)}<Pumpkin x={-40} y={34} s={0.42} /><Pumpkin x={42} y={-10} s={0.3} /></g> },
  { id: 'sakura-wreath', name: 'Sakura wreath', premium: true, art: <g>{arc(0, Math.PI * 2, 14).slice(0, 13).map((a, i) => <g key={i} transform={`translate(${Math.cos(a) * 46} ${Math.sin(a) * 46}) rotate(${i * 40})`}>{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cy="-4" rx="2.6" ry="4" fill={i % 3 ? '#ffc4d4' : '#ff93b5'} transform={`rotate(${r})`} />)}<circle r="1.4" fill="#e0567f" /></g>)}</g> },
  { id: 'frost', name: 'Frost', premium: true, art: <g stroke="#cfe6ff" strokeWidth="1.6" strokeLinecap="round" className="deco-twinkle">{arc(-Math.PI * 0.95, -Math.PI * 0.05, 7).map((a, i) => { const x = Math.cos(a) * 47, y = Math.sin(a) * 47, r = i % 2 ? 4 : 6; return <g key={i} transform={`translate(${x} ${y})`}>{[0, 60, 120].map((d) => <path key={d} d={`M${-r} 0H${r}`} transform={`rotate(${d})`} />)}</g>; })}</g> },
  { id: 'rune-ring', name: 'Rune ring', premium: true, art: <g className="deco-spin"><circle r="47" fill="none" stroke="#b18cff" strokeWidth="1.6" strokeDasharray="4 4" />{['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ'].map((g, i) => <text key={g} x={Math.cos((i * Math.PI) / 4) * 47} y={Math.sin((i * Math.PI) / 4) * 47 + 3} fontSize="9" fill="#d8c3ff" textAnchor="middle">{g}</text>)}</g> },

  {
    id: 'phoenix', name: 'Phoenix', premium: true, art: (
      <g className="deco-float">
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M30 ${-6 + i * 6}Q${52 + i * 3} ${-26 + i * 9} ${44 + i * 2} ${-46 + i * 12}Q${40} ${-24 + i * 9} 34 ${-2 + i * 6}Z`} fill={['#ffd25a', '#ffb347', '#ff8a1f', '#ff5a3c', '#e0362a'][i]} opacity={0.92 - i * 0.08} className="deco-flame" style={{ animationDelay: `${i * 0.15}s` }} />)}
          </g>
        ))}
        <path d="M-10 36q10 14 20 0q-4 8-10 14q-6-6-10-14z" fill="#ff8a1f" className="deco-flame" />
        <path d="M-6-44q6-10 12 0q-6-3-12 0z" fill="#ffd25a" /><circle cx="0" cy="-47" r="2" fill="#fff4cf" className="deco-ember" />
      </g>
    ),
  },
  {
    id: 'storm-dragon', name: 'Storm dragon', premium: true, art: (
      <g className="deco-float">
        <path d="M38 30Q56 0 40-30Q20-56-12-52Q-40-48-46-22" fill="none" stroke="#2b4a8f" strokeWidth="9" strokeLinecap="round" />
        <path d="M38 30Q56 0 40-30Q20-56-12-52Q-40-48-46-22" fill="none" stroke="#9fd8ff" strokeWidth="2.6" strokeDasharray="2 5" strokeLinecap="round" />
        <path d="M44-16l7-5-1 8zM30-42l6-7 0 9zM6-54l3-9 4 8zM-24-50l-1-9 6 6z" fill="#e8f6ff" />
        <g transform="translate(-46 -22) rotate(-110)"><path d="M-7-4q10-12 22-2q-4 6-12 8q-6 2-10-6z" fill="#2b4a8f" /><circle cx="6" cy="-6" r="2" fill="#bff0ff" className="deco-ember" /><path d="M14-2q8 2 12-4" stroke="#bff0ff" strokeWidth="1.2" fill="none" /></g>
        <path d="M52 8l-6 8h5l-5 9" stroke="#e8f6ff" strokeWidth="2" fill="none" className="deco-bolt" /><path d="M-54 10l5 7h-4l5 8" stroke="#e8f6ff" strokeWidth="2" fill="none" className="deco-bolt" style={{ animationDelay: '.7s' }} />
      </g>
    ),
  },
  {
    id: 'galaxy', name: 'Galaxy', premium: true, art: (
      <g>
        <circle r="48" fill="none" stroke="url(#deco-galaxy)" strokeWidth="5" opacity=".75" />
        <defs><linearGradient id="deco-galaxy"><stop offset="0" stopColor="#b18cff" /><stop offset=".5" stopColor="#5ef2b8" /><stop offset="1" stopColor="#ff8ac0" /></linearGradient></defs>
        <g className="deco-spin">{[[48, 0, 4, '#ffd27a'], [-34, 34, 3, '#9fd0ff'], [10, -47, 2.4, '#ff8ac0']].map(([x, y, r, c], i) => <circle key={i} cx={x} cy={y} r={r} fill={c as string} />)}</g>
        {[[30, 40], [-44, -18], [-20, 46], [44, -26], [-6, -50]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.2" fill="#fff" className="deco-twinkle" style={{ animationDelay: `${i * 0.4}s` }} />)}
      </g>
    ),
  },
  {
    id: 'koi', name: 'Koi', premium: true, art: (
      <g className="deco-spin-slow">
        {[0, 180].map((r, i) => (
          <g key={r} transform={`rotate(${r}) translate(0 -47)`}>
            <path d="M-12 0q12-9 24 0q-12 9-24 0z" fill={i ? '#fff4ea' : '#ff8a4a'} /><path d="M12 0l8-6v12z" fill={i ? '#ff8a4a' : '#fff4ea'} />
            <circle cx="-7" cy="-1" r="1.2" fill="#2a1d1d" /><path d="M-2-3q3 3 0 6" stroke={i ? '#ff8a4a' : '#d94a2a'} strokeWidth="2" fill="none" />
          </g>
        ))}
        <circle r="47" fill="none" stroke="#9fd0ff" strokeOpacity=".25" strokeWidth="1" strokeDasharray="2 6" />
      </g>
    ),
  },
  {
    id: 'kitsune', name: 'Kitsune tails', premium: true, art: (
      <g>
        {Array.from({ length: 9 }, (_, i) => -64 + i * 16).map((a, i) => (
          <g key={a} transform={`rotate(${a + 180})`} className="deco-sway" style={{ animationDelay: `${i * 0.12}s` }}>
            <path d="M0 36q-9 10-4 22q4 6 8 0q5-12-4-22z" fill="#ffb347" /><path d="M0 52q-3 5 0 8q3-3 0-8z" fill="#fff4ea" />
          </g>
        ))}
        <circle r="44" fill="none" stroke="#ff8a1f" strokeOpacity=".3" strokeWidth="6" className="deco-twinkle" />
      </g>
    ),
  },
  { id: 'crown', name: 'Crown', premium: true, art: <g transform="translate(0 -46)"><path d="M-18 8l-4-16 11 8 11-14 11 14 11-8-4 16z" fill="#f2c46b" stroke="#a8862f" strokeWidth="1.4" /><circle cx="0" cy="-2" r="2.6" fill="#ff7a8a" /><circle cx="-11" cy="2" r="2" fill="#7ab8ff" /><circle cx="11" cy="2" r="2" fill="#5ef2b8" /></g> },
  // the collections (src/cosmetics/art.tsx); which are premium is decided by the server catalogue
  ...COLLECTION_DECOS,
  ...COMMUNITY.filter((c) => c.type === 'decoration'),
];

AVATARS.push(...COMMUNITY.filter((c) => c.type === 'avatar'));

/** A round avatar: a character, your own picture ("img:/uploads/…"), or the name's initial, with an optional decoration. */

/** Decorations only move on large avatars (64px and up); small ones stay still. Reduced motion stops them everywhere. */
export function Avatar({ id, deco, name, size = 40, className = '', crest }: { id?: string | null; deco?: string | null; name?: string | null; size?: number; className?: string; crest?: Crest | null }) {
  const clip = `av${useId().replace(/[^a-zA-Z0-9]/g, '')}`; // React ids contain colons, which break url(#…) references
  const a = AVATARS.find((x) => x.id === id), img = id?.startsWith('img:') ? id.slice(4) : null, d = DECOS.find((x) => x.id === deco);
  if (!a && !img && !d && size < 48) return <>{name?.[0]?.toUpperCase()}</>; // small spots style the plain initial themselves
  return (
    <svg viewBox="-40 -40 80 80" width={size} height={size} className={`avatar-art ${a?.premium || d?.premium ? 'is-premium' : ''} ${size < 64 ? 'is-still' : ''} ${className}`} aria-label={a?.name || (img ? 'Profile picture' : name || 'Avatar')} role="img" style={{ overflow: 'visible', width: size, height: size, flex: 'none', margin: 'auto' }}>
      <defs><clipPath id={clip}><circle r="38" /></clipPath></defs>
      <circle r="39" fill="var(--surface-2)" />
      <g clipPath={`url(#${clip})`}>
        {img ? <image href={img} x="-39" y="-39" width="78" height="78" preserveAspectRatio="xMidYMid slice" />
          : a ? fitted(a.id, a.art) : <text y="12" textAnchor="middle" fontSize="34" fontWeight="700" fill="var(--text)">{name?.[0]?.toUpperCase()}</text>}
      </g>
      <circle r="38" fill="none" stroke={a?.premium ? 'var(--gold)' : 'var(--line)'} strokeWidth={a?.premium ? 3 : 2} />
      {d && <g className="avatar-deco">{typeof d.art === 'function' ? d.art({ crest: crest || undefined }) : d.art}</g>}
    </svg>
  );
}
