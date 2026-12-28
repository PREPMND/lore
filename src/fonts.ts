/**
 * Theme fonts load on demand: the page itself only links the four shared families (Inter, Fraunces,
 * JetBrains Mono, Pixelify Sans). Each theme's own families are fetched the first time that theme is shown,
 * so a phone on Sakura never downloads Arcanum's or Hollow Moon's fonts.
 */
const FAMILIES: Record<string, string> = {
  sakura: 'family=Zen+Kaku+Gothic+New:wght@400;500;700;900&family=Kaisei+Decol:wght@500;700',
  way: 'family=Shippori+Mincho:wght@500;600;700;800&family=Zen+Kaku+Gothic+New:wght@400;500;700;900',
  frontier: 'family=Manrope:wght@400..800',
  archive: 'family=EB+Garamond:ital,wght@0,500..800;1,500..600',
  hollow: 'family=Mystery+Quest&family=Cinzel:wght@500..800&family=Nunito:wght@400..900&family=Manrope:wght@400..800',
  arcane: 'family=Cinzel:wght@500..800&family=EB+Garamond:ital,wght@0,500..800;1,500..600',
  lore: 'family=Cinzel:wght@500..800&family=EB+Garamond:ital,wght@0,500..800;1,500..600',
};
const loaded = new Set<string>();

export function loadFonts(key: string) {
  const q = FAMILIES[key];
  if (!q || loaded.has(q) || typeof document === 'undefined') return;
  loaded.add(q);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?${q}&display=swap`;
  document.head.appendChild(l);
}

/** theme pickers show every theme's name in its own type */
export const loadAllThemeFonts = () => Object.keys(FAMILIES).forEach(loadFonts);
