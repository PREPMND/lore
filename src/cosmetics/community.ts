import type { CommunityCosmetic } from './format';

/** Every community cosmetic in src/cosmetics/community (files starting with "_" are templates and skipped). */
const files = import.meta.glob<{ default: CommunityCosmetic }>(['./community/*.tsx', '!./community/_*.tsx'], { eager: true });
export const COMMUNITY: CommunityCosmetic[] = Object.values(files).map((m) => m.default);
