import sakura from './sakura';
import way from './way';
import frontier from './frontier';
import hollow from './hollow';
import archive from './archive';
import arcane from './arcane';
import type { ThemeDefinition } from './types';

/**
 * The theme registry: the only list of themes in the app. To add one, create src/themes/<id>/
 * (see CONTRIBUTING.md) and add it here. Order is the order of the theme pickers.
 */
export const THEME_LIST = [sakura, way, frontier, archive, hollow, arcane];

export type ThemeId = (typeof THEME_LIST)[number]['id'];
export const THEMES = Object.fromEntries(THEME_LIST.map((t) => [t.id, t])) as Record<ThemeId, ThemeDefinition>;
export const DEFAULT_THEME: ThemeId = 'sakura';
export const isThemeId = (v: unknown): v is ThemeId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(THEMES, v);

export type { ThemeDefinition, Recipe } from './types';
