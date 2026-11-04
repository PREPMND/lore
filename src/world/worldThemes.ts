import type { ElementType } from 'react';

/** Props passed to a theme's own 3D set dressing (WorldTheme.Extras). */
export interface WorldExtrasProps { height: (x: number, z: number) => number; W: number; D: number; reduced: boolean; orb?: [number, number, number] }

/** Everything that makes each theme's 3D world look different. Geometry is shared; each theme sets this in its index.tsx. */
export interface WorldTheme {
  bg: string; fog: [string, number, number];
  /** height stops: [normalised height, colour] from sea floor to peaks */
  palette: [number, string][];
  /** per-region biome tints, assigned to topics in map order */
  biomes: string[];
  water: { color: string; opacity: number; waves?: string };
  forest: { color: string; density: number; thin?: boolean };
  contour: { color: string; strength: number; spacing: number };
  material: 'standard' | 'toon'; flat: boolean;
  light: { sky: string; ground: string; hemi: number; key: string; keyIntensity: number; keyPos: [number, number, number] };
  sky: { stars: boolean; orb?: { color: string; size: number; pos: [number, number, number]; halo: string }; aurora?: boolean };
  particles: { color: string; count: number; size: number; speed: number; opacity: number };
  cloud: { color: string; opacity: number };
  /** a built-in landmark shape, or the theme's own model with the height of the glowing beacon above it */
  landmark: 'obelisk' | 'pagoda' | 'spire' | 'lantern' | 'torii' | { Model: ElementType<{ unexplored: boolean }>; beaconY: number }; stone: string;
  /** the theme's own extra set dressing in the world (e.g. Hollow Moon's pumpkin patch, ghosts and bats) */
  Extras?: ElementType<WorldExtrasProps>;
  /** road and current-route colours on the map */
  road?: string; route?: string;
  post: { bloom: number; threshold: number; pixel: number; vignette: number; noise: number };
}
