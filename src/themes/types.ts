import type { ComponentType, ReactNode } from 'react';
import type { IconName } from '../components/Icons';
import type { WorldTheme } from '../world/worldThemes';

/** Which character (0..2) and backdrop (0..2) a page's header scene uses. Set per page in components/ThemeArt.tsx. */
export interface Recipe { char: number; bg: number }

/**
 * Everything one theme contributes. Each theme lives in src/themes/<id>/ and is listed once in src/themes/index.ts.
 * Shared components (Scenery, Vignette, Perch, Peek, WorkspaceDecor, PixelIcon, World3D) read only from this.
 */
export interface ThemeDefinition {
  id: string;
  name: string;
  tagline: string;
  /** Sold in the store (a matching 'theme:<id>' item exists on the server). Premium members and buyers can use it; others can preview it. */
  premium?: boolean;
  /** Premium themes: what changes beyond colours, listed on the store card under "What changes". */
  features?: string[];
  /** Optional ambient layer fixed behind all page content (light, particles, edge scenery). Never over text; pointer-events none. */
  Ambient?: ComponentType;
  /** Optional one-shot animation played when a scenario's canonical problem is revealed. Call onDone when finished. */
  RevealFx?: ComponentType<{ onDone: () => void }>;
  /** Optional: colours of the sparkle trail left by clicks in the sidebar. */
  trail?: string[];
  /** Optional artwork under /public that replaces the SVG scenery for that slot (e.g. '/art/sakura-hero.webp'). */
  hero?: string | null; empty?: string | null; milestone?: string | null;
  /** Optional per-topic artwork, keyed by topic slug. */
  topics?: Record<string, string | null>;
  /** Theme vocabulary for headings: same meaning, different voice. */
  words: { world: string; trail: string; regions: string; solved: string; due: string; next: string };
  /** Wide hero scenery, drawn in a 1200x400 viewBox. */
  Scene: ComponentType;
  /** Header scene contents, drawn in a 260x140 viewBox. `special` is the Premium page (the whole cast). */
  vignette: (p: { icon: IconName; r: Recipe; special: boolean }) => ReactNode;
  /** A character sitting on a panel's top border, drawn in a 60x48 viewBox. Three poses. */
  perch: (kind: 0 | 1 | 2) => ReactNode;
  /** Optional: a piece half-hidden behind a panel or the page edge, drawn in an 80x80 viewBox. Any number of variants. */
  peek?: (kind: number) => ReactNode;
  /** Left and right pieces of the ground strip under the question workspace. */
  ground: () => { left: ReactNode; right: ReactNode };
  /** How pixel icons are drawn: `cell` renders one filled cell; `crisp` turns off anti-aliasing. */
  icons?: { crisp?: boolean; cell?: (x: number, y: number, i: number) => ReactNode };
  /** The 3D world's palette, lighting, landmark and extras. */
  world: WorldTheme;
}

/** Keeps the literal `id` so ThemeId stays a precise union. */
export const defineTheme = <Id extends string>(t: ThemeDefinition & { id: Id }) => t;
