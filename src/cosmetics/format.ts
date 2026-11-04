import type { ReactElement } from 'react';

/**
 * The format every community cosmetic follows. One file per item in src/cosmetics/community/<id>.tsx, default-exporting
 * one of these. Files are picked up automatically; `npm run check:cosmetics` (also run in CI) checks the rules below.
 *
 * Drawing space: SVG units, centre (0,0), the avatar circle has radius 38.
 *  - avatar: drawn inside the circle (it is clipped to radius 38).
 *  - decoration: drawn around it, between radius 36 and 58. Never cover the middle (radius < 30).
 * Allowed: plain SVG shapes, paths, text, gradients, and the .deco-float/.deco-spin/.deco-spin-slow/.deco-twinkle/.deco-ember
 * animation classes. Not allowed: images, links, scripts, foreignObject, event handlers, external URLs, imports other than
 * React types and this file. Gradient and filter ids must start with the item's id (e.g. "snow-leopard-fur").
 */
export interface CommunityCosmetic {
  id: string; // lowercase-with-dashes, same as the file name
  type: 'avatar' | 'decoration';
  name: string; // shown in the gallery, up to 30 characters
  author: string; // your GitHub handle, shown as credit
  license: 'MIT' | 'CC-BY-4.0' | 'CC0-1.0'; // you must own the art; nothing copied from games, films or brands
  collection?: string; // suggestion only; the admin decides
  rarity?: 'common' | 'rare' | 'epic' | 'legendary'; // suggestion only
  art: ReactElement;
}

export const COMMUNITY_RULES = { idPattern: /^[a-z0-9][a-z0-9-]{1,40}$/, maxBytes: 12_000, licenses: ['MIT', 'CC-BY-4.0', 'CC0-1.0'] } as const;
