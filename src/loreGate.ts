import type { LoreConfig } from './components/LoreIntro';

// When the LORE intro plays. Kept apart from the intro itself so the main bundle doesn't carry the animation code.
export const PLAYED = 'lore-played', SEEN = 'lore-intro-seen';

/** Whether the intro should play now: never when signed in; per the admin's "when" setting otherwise. */
export function shouldPlayLore(cfg: LoreConfig | null, signedIn: boolean) {
  if (!cfg?.enabled || signedIn) return false;
  try {
    if (localStorage.getItem('dsa-lite') === '1' || new URLSearchParams(location.search).get('mode') === 'lite') return false;
    if (cfg.when === 'first') return localStorage.getItem(SEEN) !== '1';
    return sessionStorage.getItem(PLAYED) !== '1';
  } catch { return false; }
}
/** Call on logout so the intro plays again for the next visitor on this browser. */
export const replayLoreNextTime = () => { try { sessionStorage.removeItem(PLAYED); } catch { /* storage unavailable */ } };

