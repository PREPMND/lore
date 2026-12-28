import { lazy, Suspense } from 'react';
import type { Crest } from '../cosmetics/kit';

/**
 * The avatar shell. The crew and decoration art (src/themes/avatarArt.tsx) is large, so it lives in its own chunk:
 * the first paint shows the name's initial, and the art streams in right after (it is fetched as soon as the
 * browser is idle, so in practice it is ready before anyone looks).
 */
const load = () => import('./avatarArt');
const Art = lazy(() => load().then((m) => ({ default: m.AvatarArt })));
if (typeof window !== 'undefined') {
  const idle = (window as any).requestIdleCallback || ((f: () => void) => setTimeout(f, 200));
  idle(() => { load(); });
}

type Props = { id?: string | null; deco?: string | null; name?: string | null; size?: number; className?: string; crest?: Crest | null };

function Initial({ name, size = 40, className = '' }: Props) {
  const ch = name?.[0]?.toUpperCase() || '';
  if (size < 48) return <>{ch}</>;
  return (
    <svg viewBox="-40 -40 80 80" width={size} height={size} className={`avatar-art is-still ${className}`} role="img" aria-label={name || 'Avatar'} style={{ width: size, height: size, flex: 'none', margin: 'auto' }}>
      <circle r="36" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
      <text y="1" textAnchor="middle" dominantBaseline="middle" fontSize="30" fontWeight="700" fill="var(--text)" fontFamily="var(--font-display)">{ch}</text>
    </svg>
  );
}

export function Avatar(p: Props) {
  return <Suspense fallback={<Initial {...p} />}><Art {...p} /></Suspense>;
}
