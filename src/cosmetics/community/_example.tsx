import type { CommunityCosmetic } from '../format';

// A template to copy: rename the file to your id (e.g. snow-leopard.tsx) and replace the art.
// Files starting with "_" are ignored, so this one never ships.
export default {
  id: 'example-ring',
  type: 'decoration',
  name: 'Example ring',
  author: 'your-github-handle',
  license: 'CC-BY-4.0',
  rarity: 'rare',
  art: (
    <g>
      <defs><linearGradient id="example-ring-gold"><stop offset="0" stopColor="#fff0b8" /><stop offset="1" stopColor="#c99a2e" /></linearGradient></defs>
      <circle r="44" fill="none" stroke="url(#example-ring-gold)" strokeWidth="4" />
      <circle cx="0" cy="-44" r="4" fill="#c0392b" className="deco-twinkle" />
    </g>
  ),
} satisfies CommunityCosmetic;
