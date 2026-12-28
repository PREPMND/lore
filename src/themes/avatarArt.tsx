import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { COLLECTION_DECOS } from '../cosmetics/art';
import { CLASSIC_DECOS } from '../cosmetics/classics';
import type { Crest, DecoArt, DecoDraw } from '../cosmetics/kit';
import { COMMUNITY } from '../cosmetics/community';
import { CREW } from '../cosmetics/crew';

/**
 * Profile avatars: the Expedition Crew (src/cosmetics/crew.tsx) framed in a medallion, community avatars inside a
 * round frame (viewBox -40 -40 80 80), or your own picture, plus optional decorations drawn around the outside.
 * Ids match server/practice.js and the cosmetics catalogue.
 */
export interface AvatarEntry { id: string; name: string; premium?: boolean; role?: string; tie?: string; gem?: string; crew?: boolean; art: ReactNode | ((u: string) => ReactNode) }
export const AVATARS: AvatarEntry[] = CREW.map((c) => ({ ...c, crew: true }));

const at = (deg: number, r: number) => [Math.cos(((deg - 90) * Math.PI) / 180) * r, Math.sin(((deg - 90) * Math.PI) / 180) * r].map((v) => +v.toFixed(2));

/**
 * The crew's frame, covering radius 34 to 39.5 so decorations (radius 40 and out) never collide with it: a bronze
 * riveted rim for the free crew; a gold filigree rim with four set gems in the character's colour for premium.
 */
function Medallion({ u, premium, gem = '#d9ccff' }: { u: string; premium?: boolean; gem?: string }) {
  if (!premium) return (
    <g>
      <defs><linearGradient id={`${u}-rim`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ecd1a4" /><stop offset=".45" stopColor="#a87c4f" /><stop offset="1" stopColor="#6e4b2e" /></linearGradient></defs>
      <circle r="36.6" fill="none" stroke={`url(#${u}-rim)`} strokeWidth="5" />
      <circle r="34.1" fill="none" stroke="#2a1c14" strokeOpacity=".7" strokeWidth=".8" />
      <circle r="39.1" fill="none" stroke="#2a1c14" strokeOpacity=".7" strokeWidth=".8" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const [x, y] = at(d, 36.6); return <circle key={d} cx={x} cy={y} r="1.05" fill="#f6e2bd" stroke="#5a3c22" strokeWidth=".5" />; })}
    </g>
  );
  return (
    <g>
      <defs>
        <linearGradient id={`${u}-rim`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff2c2" /><stop offset=".35" stopColor="#f0c25c" /><stop offset=".7" stopColor="#b9822a" /><stop offset="1" stopColor="#f6d47e" /></linearGradient>
        <radialGradient id={`${u}-gem`} cx="35%" cy="30%"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor={gem} /><stop offset="1" stopColor={gem} /></radialGradient>
      </defs>
      <circle r="40.6" fill="none" stroke="#f0c25c" strokeOpacity=".5" strokeWidth=".8" />
      <circle r="36.7" fill="none" stroke={`url(#${u}-rim)`} strokeWidth="5.6" />
      <circle r="36.7" fill="none" stroke="#7a4f12" strokeOpacity=".55" strokeWidth=".7" strokeDasharray="1.1 2.2" />
      <circle r="33.9" fill="none" stroke="#5a3608" strokeOpacity=".85" strokeWidth=".8" />
      <circle r="39.5" fill="none" stroke="#5a3608" strokeOpacity=".85" strokeWidth=".8" />
      {[45, 135, 225, 315].map((d) => { const [x, y] = at(d, 36.7); return <path key={d} d="M0-1.7L1.7 0L0 1.7L-1.7 0Z" transform={`translate(${x} ${y})`} fill="#fff2c2" stroke="#7a4f12" strokeWidth=".5" />; })}
      {[0, 90, 180, 270].map((d) => {
        const [x, y] = at(d, 36.7);
        return (
          <g key={d} transform={`translate(${x} ${y}) rotate(${d})`}>
            <circle r="3.7" fill="#c9922e" stroke="#5a3608" strokeWidth=".6" />
            <path d="M0-2.8L2.4 0L0 2.8L-2.4 0Z" fill={`url(#${u}-gem)`} stroke="#3a2406" strokeWidth=".45" />
            <path d="M-1-1.2L0-2.1L.5-1.5" fill="none" stroke="#fff" strokeWidth=".5" opacity=".9" />
          </g>
        );
      })}
    </g>
  );
}

/**
 * Decorations drawn around the avatar: the classics (src/cosmetics/classics.tsx), the collections
 * (src/cosmetics/art.tsx; which are premium is decided by the server catalogue) and community pieces. A decoration may
 * carry a `back` layer, painted behind the avatar so it can wrap around the medallion.
 */
export const DECOS: DecoArt[] = [
  ...CLASSIC_DECOS,
  ...COLLECTION_DECOS,
  ...COMMUNITY.filter((c) => c.type === 'decoration'),
];
const draw = (art: DecoDraw | undefined, u: string, crest?: Crest | null) => (typeof art === 'function' ? art({ u, crest: crest || undefined }) : art);

AVATARS.push(...COMMUNITY.filter((c) => c.type === 'avatar'));

/** A round avatar: a character, your own picture ("img:/uploads/…"), or the name's initial, with an optional decoration. */

/** Decorations only move on large avatars (64px and up); small ones stay still. Reduced motion stops them everywhere. */
export function AvatarArt({ id, deco, name, size = 40, className = '', crest }: { id?: string | null; deco?: string | null; name?: string | null; size?: number; className?: string; crest?: Crest | null }) {
  const clip = `av${useId().replace(/[^a-zA-Z0-9]/g, '')}`; // React ids contain colons, which break url(#…) references
  // animated art only runs while it is on screen: off screen it would still repaint every frame
  const svg = useRef<SVGSVGElement>(null);
  const [off, setOff] = useState(false);
  useEffect(() => {
    const el = svg.current;
    if (!el || size < 64 || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOff(!e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, [size]);
  const a = AVATARS.find((x) => x.id === id), img = id?.startsWith('img:') ? id.slice(4) : null, d = DECOS.find((x) => x.id === deco);
  if (!a && !img && !d && size < 48) return <>{name?.[0]?.toUpperCase()}</>; // small spots style the plain initial themselves
  return (
    <svg ref={svg} viewBox="-40 -40 80 80" width={size} height={size} className={`avatar-art ${a?.premium || d?.premium ? 'is-premium' : ''} ${size < 64 || off ? 'is-still' : ''} ${className}`} aria-label={a?.name || (img ? 'Profile picture' : name || 'Avatar')} role="img" style={{ overflow: 'visible', width: size, height: size, flex: 'none', margin: 'auto' }}>
      <defs><clipPath id={clip}><circle r={a?.crew ? 34.4 : 38} /></clipPath></defs>
      {d?.back && <g className="avatar-deco">{draw(d.back, `${clip}d`, crest)}</g>}
      <circle r="39" fill="var(--surface-2)" />
      <g clipPath={`url(#${clip})`} className={a?.crew ? 'avatar-crew' : undefined}>
        {img ? <image href={img} x="-39" y="-39" width="78" height="78" preserveAspectRatio="xMidYMid slice" />
          : a ? (typeof a.art === 'function' ? a.art(clip) : a.art) : <text y="12" textAnchor="middle" fontSize="34" fontWeight="700" fill="var(--text)">{name?.[0]?.toUpperCase()}</text>}
      </g>
      {a?.crew ? <Medallion u={clip} premium={a.premium} gem={a.gem} />
        : <circle r="38" fill="none" stroke={a?.premium ? 'var(--gold)' : 'var(--line)'} strokeWidth={a?.premium ? 3 : 2} />}
      {d && <g className="avatar-deco">{draw(d.art, `${clip}d`, crest)}</g>}
    </svg>
  );
}
