import { THEMES, type ThemeId } from '../themes';
import { useSession } from '../lib';

/** Theme scenery. Uses the theme's configured artwork for the slot when present, otherwise its SVG Scene. */
export function Scenery({ theme, slot = 'hero', className = '' }: { theme?: ThemeId; slot?: 'hero' | 'empty' | 'milestone'; className?: string }) {
  const { theme: current } = useSession();
  const t = THEMES[theme || current], img = t[slot];
  if (img) return <img src={img} alt="" className={`h-full w-full object-cover ${className}`} />;
  return (
    <svg viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" className={`h-full w-full ${className}`} aria-hidden="true">
      <t.Scene />
    </svg>
  );
}
