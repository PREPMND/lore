import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from '../lib';
import { THEMES, type Recipe } from '../themes';
import type { IconName } from './Icons';

/*
 * Frames for each theme's decoration. The art itself lives in src/themes/<id>/; these components only place it.
 * Every piece is additive: it sits in its own space or behind content, never over text, and never moves layout.
 */

// icon → which character (0..2) and backdrop (0..2) that page uses, so neighbouring pages look different
const RECIPES: Partial<Record<IconName, Recipe>> = {
  camp: { char: 0, bg: 0 }, tome: { char: 1, bg: 2 }, hourglass: { char: 0, bg: 2 }, ledger: { char: 1, bg: 1 }, satchel: { char: 2, bg: 0 },
  peaks: { char: 0, bg: 1 }, banner: { char: 2, bg: 2 }, crown: { char: 2, bg: 1 }, crest: { char: 1, bg: 1 }, spark: { char: 0, bg: 0 },
  flame: { char: 1, bg: 0 }, trophy: { char: 2, bg: 2 }, lantern: { char: 1, bg: 2 }, quill: { char: 0, bg: 1 },
};

/** Small scene for a page header. Sits in its own space next to the title, never behind text. */
export function Vignette({ icon, big }: { icon: IconName; big?: boolean }) {
  const { theme, lite } = useSession();
  if (lite) return null;
  const scene = THEMES[theme].vignette({ icon, r: RECIPES[icon] || { char: 0, bg: 0 }, special: icon === 'gem' });
  return <svg viewBox="0 0 260 140" className={`vignette ${big ? 'is-big' : ''}`} aria-hidden>{scene}</svg>;
}

/** A small character perched on the top edge of a panel. `kind` picks the pose so each page perches something different. */
export function Perch({ kind = 0, side = 'right' }: { kind?: 0 | 1 | 2; side?: 'left' | 'right' }) {
  const { theme, lite } = useSession();
  if (lite) return null;
  return <svg viewBox="0 0 60 48" className={`perch perch-${side}`} aria-hidden>{THEMES[theme].perch(kind)}</svg>;
}

export type PeekSpot = 'bottom-left' | 'right' | 'top-right';

/**
 * Wraps a panel and tucks the theme's peek pieces half behind it (a tilted pumpkin under a corner, a ghost
 * past the right edge). Peeks paint before the panel, so the panel covers them; layout is unchanged.
 * Themes without `peek` render just the children.
 */
export function Peeks({ spots, seed = 0, className = '', children }: { spots: PeekSpot[]; seed?: number; className?: string; children: ReactNode }) {
  const { theme, lite } = useSession();
  const peek = THEMES[theme].peek;
  if (!peek || lite) return <>{children}</>;
  return (
    <div className={`peek-host ${className}`}>
      {spots.map((s, i) => <svg key={s} viewBox="0 0 80 80" className={`peek peek-${s}`} aria-hidden>{peek(seed + i)}</svg>)}
      <div className="peek-body">{children}</div>
    </div>
  );
}

/** One peek fixed at the bottom-right of the window, behind page content. Varies by page. */
export function PagePeek({ seed }: { seed: number }) {
  const { theme, lite } = useSession();
  const peek = THEMES[theme].peek;
  return peek && !lite ? <svg viewBox="0 0 80 80" className="peek peek-page" aria-hidden>{peek(seed)}</svg> : null;
}

/** A thin "ground" strip under the workspace: the scene sits here, below the panes, never over text. */
export function WorkspaceDecor() {
  const { theme, lite } = useSession();
  if (lite) return null;
  const { left, right } = THEMES[theme].ground();
  return <div className="ws-ground" aria-hidden><div className="flex items-end gap-2">{left}</div><div className="ws-ground-line" /><div className="flex items-end gap-2">{right}</div></div>;
}

/** The theme's ambient layer (premium themes): fixed behind all page content, never interactive. */
export function ThemeAmbient({ quiet }: { quiet?: boolean }) {
  const { theme, user, lite } = useSession();
  const Ambient = THEMES[theme].Ambient;
  if (lite) return null;
  // quiet on the coding workspace: only the faintest pieces stay, so nothing competes with the editor
  return Ambient && !user?.reduced_motion ? <div className={`theme-ambient ${quiet ? 'is-quiet' : ''}`} aria-hidden><Ambient /></div> : null;
}

/** Plays the theme's reveal animation once, if it has one; otherwise finishes immediately. */
export function RevealFx({ onDone }: { onDone: () => void }) {
  const { theme, user, lite } = useSession();
  const Fx = lite ? undefined : THEMES[theme].RevealFx;
  useEffect(() => { if (!Fx || user?.reduced_motion || matchMedia('(prefers-reduced-motion: reduce)').matches) onDone(); }, [Fx]);
  return Fx && !user?.reduced_motion ? <div className="reveal-fx" aria-hidden onClick={onDone}><Fx onDone={onDone} /></div> : null;
}

/** Premium themes: clicks in the sidebar leave a short trail of sparkles in the theme's colours. */
export function RailTrail() {
  const { theme, user, lite } = useSession();
  const colors = lite ? undefined : THEMES[theme].trail;
  useEffect(() => {
    if (!colors || user?.reduced_motion) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element)?.closest?.('.rail')) return;
      for (let i = 0; i < 12; i++) {
        const s = document.createElement('span');
        const a = (i / 12) * Math.PI * 2, d = 18 + Math.random() * 26;
        s.className = 'rail-spark';
        s.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 10}px`;
        document.body.appendChild(s);
        setTimeout(() => s.remove(), 900);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [colors, user?.reduced_motion]);
  return null;
}

/** Suggests Focus mode once on devices that ask for less motion or have a slow or data-saving connection. */
export function FocusSuggest() {
  const { lite, setLite } = useSession();
  const [show, setShow] = useState(false);
  useEffect(() => {
    let asked = '1'; try { asked = localStorage.getItem('dsa-lite-asked') || ''; } catch { /* storage unavailable */ }
    const net = (navigator as any).connection;
    const slow = !!net && (net.saveData || /(^|-)(2g|3g)$/.test(net.effectiveType || ''));
    if (!lite && !asked && (slow || matchMedia('(prefers-reduced-motion: reduce)').matches)) setShow(true);
  }, []);
  if (!show || lite) return null;
  const done = (on: boolean) => { try { localStorage.setItem('dsa-lite-asked', '1'); } catch { /* storage unavailable */ } setShow(false); if (on) setLite(true); };
  return (
    <div className="focus-suggest" role="status">
      <span>Your device asks for less motion or data. Switch on <b>Focus mode</b>? It hides decorations and effects.</span>
      <span className="flex gap-2"><button className="btn-primary !min-h-9 !py-1 text-sm" onClick={() => done(true)}>Turn on</button><button className="btn-ghost !min-h-9 !py-1 text-sm" onClick={() => done(false)}>No thanks</button></span>
    </div>
  );
}
