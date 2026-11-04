import type { IconName } from './components/Icons';

/** Admin studios: each is a sidebar entry with its own tabs. Kept separate so the sidebar doesn't load Studio pages. */
export const STUDIOS: { to: string; name: string; icon: IconName; tabs: [string, string][] }[] = [
  { to: '/studio/insights', name: 'Insights', icon: 'banner', tabs: [['/studio/insights', 'Insights']] },
  { to: '/studio', name: 'Question Studio', icon: 'quill', tabs: [['/studio', 'Questions'], ['/studio/new', 'Compose'], ['/studio/requested', 'Requested'], ['/studio/topics', 'Topics & map'], ['/studio/bulk', 'Bulk JSON']] },
  { to: '/studio/store', name: 'Store Studio', icon: 'gem', tabs: [['/studio/store', 'Store'], ['/studio/cosmetics', 'Cosmetics'], ['/studio/premium', 'Premium']] },
  { to: '/studio/colleges', name: 'Arena Studio', icon: 'crest', tabs: [['/studio/colleges', 'Colleges'], ['/studio/events', 'Events & champions']] },
  { to: '/studio/mocks', name: 'Experience Studio', icon: 'lantern', tabs: [['/studio/challenges', 'Challenges'], ['/studio/mocks', 'Mock OAs'], ['/studio/lore', 'Lore intro'], ['/studio/admins', 'Admins']] },
];

/** The studio a Studio path belongs to (compose and question pages count as Question Studio). */
export const studioOf = (path: string) => STUDIOS.find((s) => s.tabs.some(([to]) => to === path)) || STUDIOS.find((s) => s.to === '/studio')!;
