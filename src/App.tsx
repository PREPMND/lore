import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { api, useSession } from './lib';
import { THEMES } from './themes';
import type { ThemeId } from './types';
import { Loading } from './components/ui';
import { PixelIcon, Medallion, type IconName } from './components/Icons';
import Login from './pages/Login';
import Welcome from './pages/Welcome';
import Dashboard from './pages/Dashboard';
import { Select } from './components/Select';
import { PagePeek, ThemeAmbient, RailTrail, FocusSuggest } from './components/ThemeArt';
import { Avatar } from './themes/avatars';
import { FullscreenHelper } from './components/WhatsOn';
import { Jump, useJumpKey, type JumpPage } from './components/Jump';
import { STUDIOS } from './studios';
import type { LoreConfig } from './components/LoreIntro';
import { shouldPlayLore, replayLoreNextTime } from './loreGate';
import { install, isInstalled, isIOS, useCanInstall } from './install';

// Pages load on demand, so the first visit downloads only the shell, login and home page.
const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, k: K) => lazy(() => load().then((m) => ({ default: m[k] })));
const MapPage = lazy(() => import('./pages/MapPage'));
const Bank = lazy(() => import('./pages/Bank'));
const QuestionPage = lazy(() => import('./pages/QuestionPage'));
const TopicsPage = named(() => import('./pages/Topics'), 'TopicsPage');
const TopicPage = named(() => import('./pages/Topics'), 'TopicPage');
const CollectionsPage = named(() => import('./pages/Collections'), 'CollectionsPage');
const CollectionPage = named(() => import('./pages/Collections'), 'CollectionPage');
const Revision = lazy(() => import('./pages/Revision'));
const ProgressPage = lazy(() => import('./pages/ProgressPage'));
const Settings = lazy(() => import('./pages/Settings'));
const Solves = lazy(() => import('./pages/Solves'));
const StudioList = named(() => import('./pages/Studio'), 'StudioList');
const StudioTopics = named(() => import('./pages/Studio'), 'StudioTopics');
const StudioBulk = named(() => import('./pages/Studio'), 'StudioBulk');
const StudioRequested = named(() => import('./pages/Studio'), 'StudioRequested');
const StudioColleges = named(() => import('./pages/Studio'), 'StudioColleges');
const StudioPremium = named(() => import('./pages/Studio'), 'StudioPremium');
const StudioStore = named(() => import('./pages/Studio'), 'StudioStore');
const PreviewBar = named(() => import('./pages/Store'), 'PreviewBar');
const ForgotPassword = named(() => import('./pages/Account'), 'ForgotPassword');
const ResetPassword = named(() => import('./pages/Account'), 'ResetPassword');
const VerifyEmail = named(() => import('./pages/Account'), 'VerifyEmail');
const VerifyBanner = named(() => import('./pages/Account'), 'VerifyBanner');
const LoreIntro = lazy(() => import('./components/LoreIntro').then((m) => ({ default: m.LoreIntro })));
const AiScenarios = lazy(() => import('./pages/Ai'));
const DrillsPage = lazy(() => import('./pages/Drills'));
const Readiness = lazy(() => import('./pages/Readiness'));
const Contests = lazy(() => import('./pages/Contests'));
const Rooms = lazy(() => import('./pages/Rooms'));
const Room = lazy(() => import('./pages/Room'));
const Landing = lazy(() => import('./pages/Landing'));
const Legal = lazy(() => import('./pages/Legal'));
const PotionDrop = named(() => import('./pages/Ai'), 'PotionDrop');
const MocksPage = named(() => import('./pages/Practice'), 'MocksPage');
const MockRunner = named(() => import('./pages/Practice'), 'MockRunner');
const SheetsPage = named(() => import('./pages/Practice'), 'SheetsPage');
const StudioMocks = named(() => import('./pages/Studio'), 'StudioMocks');
const StudioLore = named(() => import('./pages/Studio'), 'StudioLore');
const StudioAdmins = named(() => import('./pages/Studio'), 'StudioAdmins');
const InsightsPage = named(() => import('./pages/Insights'), 'InsightsPage');
const StudioChallenges = named(() => import('./pages/Studio'), 'StudioChallenges');
const ChallengesPage = lazy(() => import('./arena/Challenges'));
const LeetCodeBoard = named(() => import('./arena/Challenges'), 'LeetCodeBoard');
const EventsPage = lazy(() => import('./arena/Events'));
const ChampionsPage = named(() => import('./arena/Events'), 'ChampionsPage');
const StudioEvents = named(() => import('./pages/Studio'), 'StudioEvents');
const StudioCosmetics = named(() => import('./pages/Studio'), 'StudioCosmetics');
const CosmeticsPage = named(() => import('./pages/Cosmetics'), 'CosmeticsPage');
const StudioEditor = named(() => import('./pages/StudioComposer'), 'StudioEditor');
const Summit = lazy(() => import('./arena/Summit'));
const Guilds = named(() => import('./arena/Guilds'), 'Guilds');
const GuildPage = named(() => import('./arena/Guilds'), 'GuildPage');
const Exhibition = named(() => import('./arena/Exhibition'), 'Exhibition');
const ProjectPage = named(() => import('./arena/Exhibition'), 'ProjectPage');
const ProjectForm = named(() => import('./arena/Exhibition'), 'ProjectForm');
const Laurels = named(() => import('./arena/Laurels'), 'Laurels');
const Certificate = named(() => import('./arena/Laurels'), 'Certificate');
const Premium = lazy(() => import('./pages/Premium'));
const Feed = lazy(() => import('./arena/Feed'));

type NavItem = [string, string, IconName];
// Rail sections: grouped so the rail reads as a few short lists instead of one long column
const SECTIONS: [string, NavItem[]][] = [
  ['Journey', [['/', 'Expedition', 'camp'], ['/map', 'World map', 'map'], ['/questions', 'Quest log', 'tome'], ['/revision', 'Revision', 'hourglass'], ['/solves', 'Solved log', 'ledger']]],
  ['Library', [['/collections', 'Collections', 'satchel'], ['/topics', 'Regions', 'peaks'], ['/progress', 'Field report', 'banner']]],
  ['Practice', [['/readiness', 'Readiness', 'star'], ['/drills', 'Pattern drills', 'target'], ['/mocks', 'Mock OAs', 'stopwatch'], ['/contests', 'Contests', 'trophy'], ['/rooms', 'Rooms', 'chat'], ['/ai', 'AI scenarios', 'potion']]],
  ['Arena', [['/arena', 'Summit', 'crown'], ['/events', 'Events', 'calendar'], ['/feed', 'Feed', 'flame'], ['/exhibition', 'Exhibition', 'spark'], ['/guilds', 'Guilds', 'crest']]],
  ['You', [['/cosmetics', 'Cosmetics', 'mask'], ['/premium', 'Premium', 'gem']]],
];
const NAV: NavItem[] = SECTIONS.flatMap(([, items]) => items);
/** What each page is for, in plain words, plus words people might type for it: shown in rail tooltips and the jump box. */
const DESC: Record<string, [string, string?]> = {
  '/': ['Home: what to do next', 'dashboard start home'],
  '/map': ['Topics drawn as a map you explore', 'world'],
  '/questions': ['Every question, with search and filters', 'problems bank list browse all'],
  '/revision': ['What to review today, spaced over time', 'review spaced repetition due'],
  '/solves': ['Problems you solved on LeetCode or Codeforces', 'sync history synced'],
  '/collections': ['Curated question lists', 'lists sheets'],
  '/topics': ['Topics and how far you have got in each', 'topics categories'],
  '/progress': ['Your progress and stats', 'stats report analytics'],
  '/readiness': ['How ready you are for online assessments', 'score oa ready'],
  '/drills': ['Quick rounds to spot the pattern', 'pattern recognition practice'],
  '/mocks': ['Timed online-assessment practice', 'test exam timed oa mock'],
  '/contests': ['Upcoming contests and upsolving', 'codeforces leetcode contest calendar'],
  '/rooms': ['Voice study rooms and 1-on-1 mock interviews', 'call voice pair interview partner'],
  '/ai': ['Fresh scenarios written from your solves', 'generate ai'],
  '/arena': ['Weekly and monthly leaderboard', 'leaderboard ranking rank board'],
  '/events': ['Hackathons and college competitions', 'hackathon competition'],
  '/feed': ['Projects people have shared', 'social posts'],
  '/exhibition': ['Show a project you built', 'projects portfolio share'],
  '/guilds': ['Your college team', 'college team'],
  '/cosmetics': ['Avatars, decorations and titles', 'avatar profile picture customise'],
  '/premium': ['Plans and the store', 'store buy subscription upgrade price'],
  '/settings': ['Account, theme and linked handles', 'account password email profile theme logout'],
  '/champions': ["Room for this month's guild champions", 'champions'],
};
const descOf = (to: string) => DESC[to]?.[0] || 'Admin tool';
const SETTINGS: NavItem = ['/settings', 'Settings', 'lantern'];
const IMMERSIVE: string[] = []; // routes that render edge-to-edge (none at the moment)

const Icon = ({ d, className }: { d: IconName; className?: string }) => <PixelIcon name={d} size={className?.includes('h-4') ? 14 : 18} />;

function ThemeSwitch({ compact }: { compact?: boolean }) {
  const { theme, setTheme, canUse } = useSession();
  return (
    <label className="block">
      <span className="sr-only">Theme</span>
      <Select className={`input !w-auto !py-1.5 text-xs ${compact ? '!bg-surface/80 backdrop-blur' : ''}`} value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)}>
        {(Object.keys(THEMES) as ThemeId[]).map((t) => <option key={t} value={t}>{THEMES[t].name}{canUse(t) ? '' : ' · Premium'}</option>)}
      </Select>
    </label>
  );
}

/** Icon rail. Compact by default with tooltips; the pin button expands it with labels and remembers the choice. */
const CHAMPIONS_ROOM: NavItem = ['/champions', "Champions' room", 'chat'];
/** Whether this user is one of this month's guild champions (the room and the crown are shown only to them). */
function useChampion(user: { id: number } | null) {
  const [champ, setChamp] = useState(false);
  useEffect(() => { if (!user) return setChamp(false); api<{ isChampion: boolean }>('/champions').then((r) => setChamp(!!r.isChampion)).catch(() => {}); }, [user?.id]);
  return champ;
}

function Rail({ extra, logout, pinned, setPinned, champion, onJump }: { extra: NavItem[]; logout: () => void; pinned: boolean; setPinned: (p: boolean) => void; champion: boolean; onJump: () => void }) {
  const { user } = useSession();
  const sections = SECTIONS.map(([n, items]) => [n, n === 'Arena' && (champion || user?.role === 'admin') ? [...items, CHAMPIONS_ROOM] : items] as [string, NavItem[]]);
  const show = pinned ? '' : 'sr-only';
  const item = ([to, label, d]: NavItem) => (
    <NavLink key={to} to={to} end={to === '/' || to === '/studio'} className={({ isActive }) => `rail-item relative flex h-11 shrink-0 items-center gap-3 rounded-theme px-[10px] text-sm transition-colors ${isActive ? '' : 'text-muted hover:bg-surface hover:text-text'}`}>
      <Medallion name={d} size={34} /><span className={`whitespace-nowrap ${show}`}>{label}</span>{to === '/champions' && <span className="rail-champ" aria-label="Champions only"><PixelIcon name="crown" size={9} /></span>}{!pinned && <span className="rail-tip" aria-hidden>{label}<small>{descOf(to)}</small></span>}
    </NavLink>
  );
  return (
    <aside className={`rail fixed inset-y-0 left-0 z-40 hidden flex-col py-4 transition-[width] duration-300 lg:flex ${pinned ? 'w-60' : 'w-[68px]'}`}>
      <NavLink to="/" className="mb-4 flex shrink-0 items-center gap-3 px-[17px]" aria-label="DSA Expedition home">
        <span className="brand-mark"><PixelIcon name="peaks" size={26} /></span>
        <span className={`h-display whitespace-nowrap text-lg ${show}`}>DSA Expedition</span>
      </NavLink>
      <div className="mb-2 shrink-0 px-3">
        <button type="button" onClick={onJump} className={`rail-item rail-search relative flex h-10 w-full items-center gap-3 rounded-theme text-sm ${pinned ? 'px-3' : 'justify-center'}`} aria-label="Jump to a page or question (Ctrl+K)">
          <PixelIcon name="lens" size={16} />{pinned && <><span className="flex-1 text-left">Jump to…</span><kbd className="jump-kbd">Ctrl K</kbd></>}{!pinned && <span className="rail-tip" aria-hidden>Jump to…<small>Find any page or question · Ctrl K</small></span>}
        </button>
      </div>
      <nav className="rail-scroll flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-3" aria-label="Main">
        {[...sections, ...(extra.length ? [['Admin', extra] as [string, NavItem[]]] : [])].map(([name, items], i) => (
          <div key={name} className="flex flex-col gap-0.5">
            {i > 0 && (pinned ? <p className="rail-section">{name}</p> : <span className="rail-divider" aria-hidden />)}
            {items.map(item)}
          </div>
        ))}
      </nav>
      <div className="mt-2 flex shrink-0 flex-col gap-1 border-t border-line/40 px-3 pt-3">
        {item(SETTINGS)}
        <button onClick={() => setPinned(!pinned)} className="rail-item relative flex h-10 w-full items-center gap-3 rounded-theme px-[16px] text-sm text-muted hover:bg-surface hover:text-text" aria-pressed={pinned}>
          <Icon d={pinned ? 'chevronL' : 'chevronR'} /><span className={show}>Collapse menu</span>{!pinned && <span className="rail-tip" aria-hidden>Expand menu</span>}
        </button>
        <div className={`flex items-center gap-3 px-[9px] pt-1 text-xs text-muted ${pinned ? '' : 'flex-col'}`}>
          <span className={`rail-avatar ${champion ? 'is-champion' : ''}`} title={champion ? `${user?.email} · Guild champion` : user?.email}>{champion && <span className="rail-avatar-crown" aria-label="Guild champion"><PixelIcon name="crown" size={10} /></span>}<Avatar id={user?.avatar} deco={user?.avatar_deco} name={user?.name} size={32} crest={user?.crest} />{user?.plan === 'premium' && <span className="rail-avatar-badge" aria-label="Premium"><PixelIcon name="gem" size={9} /></span>}</span>
          {pinned ? <span className="min-w-0"><span className="block truncate text-text">{user?.name}{user?.role === 'admin' && ' · admin'}</span><button onClick={logout} className="hover:text-text hover:underline">Sign out</button></span>
            : <button onClick={logout} className="rail-item relative grid h-8 w-8 place-items-center rounded-theme hover:bg-surface hover:text-text" aria-label="Sign out"><Icon d="door" className="h-4 w-4" /><span className="rail-tip" aria-hidden>Sign out</span></button>}
        </div>
      </div>
    </aside>
  );
}

/** The phone's "More" sheet: the same sections as the desktop rail, as tidy tiles, with your account (and sign out) set apart at the bottom. */
function MoreSheet({ close, logout, champion, extra, skip }: { close: () => void; logout: () => void; champion: boolean; extra: NavItem[]; skip: string[] }) {
  const { user, toast } = useSession();
  // phones have no keyboard shortcut, so full screen lives here. iPhone Safari doesn't allow it for web pages:
  // there, adding the site to the home screen opens it without the browser bars (see public/manifest.webmanifest).
  const standalone = isInstalled(), canInstall = useCanInstall();
  const fullscreen = () => {
    if (document.fullscreenEnabled) { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); close(); }
    else toast('On iPhone: tap Share, then "Add to Home Screen". It opens full screen from there.');
  };
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [close]);
  const sections = [...SECTIONS.map(([n, list]) => [n, n === 'Arena' && (champion || user?.role === 'admin') ? [...list, CHAMPIONS_ROOM] : list] as [string, NavItem[]]), ...(extra.length ? [['Admin', extra] as [string, NavItem[]]] : [])]
    .map(([n, list]) => [n, list.filter(([to]) => !skip.includes(to))] as [string, NavItem[]]).filter(([, list]) => list.length);
  return (
    <>
      <button className="more-backdrop" aria-label="Close menu" onClick={close} />
      <div className="more-sheet" role="dialog" aria-label="More">
        <div className="more-scroll">
          {!standalone && (canInstall || isIOS()) && <button className="more-full" onClick={async () => { if (canInstall) { if (await install()) close(); } else toast('On iPhone: tap Share, then "Add to Home Screen".'); }}><PixelIcon name="satchel" size={14} />Install the app<span className="ml-auto text-xs text-muted">Free, from your browser</span></button>}
          {!standalone && <button className="more-full" onClick={fullscreen}><PixelIcon name="lens" size={14} />{document.fullscreenElement ? 'Leave full screen' : 'Full screen'}<span className="ml-auto text-xs text-muted">{document.fullscreenEnabled ? 'Hides the browser bars' : 'Add to Home Screen'}</span></button>}
          {sections.map(([name, list]) => (
            <section key={name}>
              <p className="more-label">{name}</p>
              <div className="more-grid">
                {list.map(([to, label, d]) => (
                  <NavLink key={to} to={to} end={to === '/studio'} onClick={close} className={({ isActive }) => `more-tile ${isActive ? 'is-active' : ''}`}>
                    <Medallion name={d} size={30} /><span className="more-name">{label}</span>{to === '/champions' && <span className="rail-champ" aria-label="Champions only"><PixelIcon name="crown" size={9} /></span>}
                  </NavLink>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="more-account">
          <span className="rail-avatar"><Avatar id={user?.avatar} deco={user?.avatar_deco} name={user?.name} size={32} crest={user?.crest} /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-text">{user?.name}</span><span className="block truncate text-xs text-muted">{user?.plan === 'premium' ? 'Premium' : 'Free'}{user?.role === 'admin' ? ' · admin' : ''}</span></span>
          <NavLink to={SETTINGS[0]} onClick={close} className="btn-ghost !min-h-9 !px-3 !py-1 text-sm"><Icon d={SETTINGS[2]} className="h-4 w-4" />Settings</NavLink>
          <button onClick={logout} className="more-signout"><Icon d="door" className="h-4 w-4" />Sign out</button>
        </div>
      </div>
    </>
  );
}

/** New pages open at the top. Going back (or forward) returns to where you were, e.g. from a question to the Quest Log. */
const SCROLLS = new Map<string, number>();
function ScrollManager() {
  const loc = useLocation(), kind = useNavigationType();
  useEffect(() => { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; }, []);
  useEffect(() => {
    const key = loc.key;
    if (kind !== 'POP') window.scrollTo(0, 0);
    else {
      // lists load their data after the page mounts, so retry until the page is tall enough (up to ~1.5s)
      const y = SCROLLS.get(key) || 0; let tries = 0;
      const go = () => { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 2 && tries++ < 25) setTimeout(go, 60); };
      go();
    }
    // remember the position while you scroll (by the time the page changes, the old height is already gone)
    const save = () => SCROLLS.set(key, window.scrollY);
    const t = setTimeout(() => addEventListener('scroll', save, { passive: true }), 300);
    return () => { clearTimeout(t); removeEventListener('scroll', save); };
  }, [loc.key]);
  return null;
}

function Layout() {
  const { user, setUser } = useSession();
  const [more, setMore] = useState(false);
  // labels on by default on wide screens, so a first visit shows names instead of a column of icons; the choice is remembered
  const [pinned, setPinnedState] = useState(() => { try { const v = localStorage.getItem('dsa-rail'); return v ? v === 'pinned' : window.innerWidth >= 1280; } catch { return false; } });
  const [jump, setJump] = useState(false);
  const openJump = useCallback(() => setJump(true), []);
  useJumpKey(openJump);
  const setPinned = (p: boolean) => { setPinnedState(p); try { localStorage.setItem('dsa-rail', p ? 'pinned' : 'compact'); } catch { /* ignore */ } };
  document.documentElement.dataset.rail = pinned ? 'pinned' : 'compact';
  const [params] = useSearchParams();
  const loc = useLocation();
  const focus = params.get('focus') === '1';
  const immersive = IMMERSIVE.includes(loc.pathname);
  const wide = /^\/(questions\/\d+|mocks\/a\/)/.test(loc.pathname); // the question and mock OA workspaces use the full width
  const champion = useChampion(user);
  const items = [...NAV, ...(champion || user?.role === 'admin' ? [CHAMPIONS_ROOM] : []), ...(user?.role === 'admin' ? STUDIOS.map((s) => [s.to, s.name, s.icon] as NavItem) : []), SETTINGS];
  const extra: NavItem[] = user?.role === 'admin' ? STUDIOS.map((s) => [s.to, s.name, s.icon] as NavItem) : [];
  const logout = async () => { await api('/auth/logout', { method: 'POST' }); replayLoreNextTime(); setUser(null); };
  const sectionOf = (to: string) => SECTIONS.find(([, xs]) => xs.some(([t]) => t === to))?.[0] || (to === '/settings' ? 'You' : 'Admin');
  const jumpPages = useMemo<JumpPage[]>(() => items.map(([to, label, icon]) => ({ to, label, icon, desc: descOf(to), group: sectionOf(to), words: DESC[to]?.[1] })), [items.length]);

  if (user && !user.onboarded && loc.pathname !== '/welcome') return <Navigate to="/welcome" replace />;
  return (
    <div className="min-h-screen">
      {!focus && <Rail extra={extra} logout={logout} pinned={pinned} setPinned={setPinned} champion={champion} onJump={openJump} />}
      {jump && <Jump pages={jumpPages} close={() => setJump(false)} />}
      <div className={`relative min-h-screen transition-[padding] duration-300 ${focus ? '' : pinned ? 'lg:pl-60' : 'lg:pl-[68px]'}`}>
        <div className={`${wide ? 'hidden ' : ''}${immersive ? 'pointer-events-none fixed right-0 top-0 z-30' : 'flex justify-end'} flex items-center gap-2 px-4 pt-4 md:px-8`}>
          <div className="pointer-events-auto flex items-center gap-2">
            {focus && !wide && <NavLink to={loc.pathname} className="btn-ghost !min-h-8 !py-1 text-xs">Exit focus mode</NavLink>}
            <button type="button" className="top-search" onClick={openJump} aria-label="Jump to a page or question"><PixelIcon name="lens" size={15} /><span>Search</span></button>
            <ThemeSwitch compact={immersive} />
          </div>
        </div>
        <ThemeAmbient quiet={wide} />
        {!immersive && !wide && !/^\/(map|world)/.test(loc.pathname) && <PagePeek seed={[...loc.pathname.split('/')[1] || 'home'].reduce((n, c) => n + c.charCodeAt(0), 0)} />}
        <Suspense fallback={null}><PreviewBar />{!immersive && !wide && <VerifyBanner />}<PotionDrop /></Suspense>
        <RailTrail />
        <FocusSuggest />
        <FullscreenHelper />
        <ScrollManager />
        <Suspense fallback={<Loading />}>{immersive ? <Outlet /> : <main className={`relative mx-auto px-4 pt-2 ${wide ? 'max-w-[1900px] pb-24 md:px-6 lg:pb-4' : 'max-w-7xl pb-28 md:px-10 lg:pb-16'}`}><Outlet /></main>}</Suspense>
      </div>
      {!focus && more && <MoreSheet close={() => setMore(false)} logout={logout} champion={champion} extra={extra} skip={items.slice(0, 4).map(([to]) => to)} />}
      {!focus && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur lg:hidden" aria-label="Mobile">
          <div className="grid grid-cols-5">
            {items.slice(0, 4).map(([to, label, d]) => (
              <NavLink key={to} to={to} end={to === '/'} onClick={() => setMore(false)} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${isActive ? 'text-gold' : 'text-muted'}`}>
                <Icon d={d} />{label.split(' ')[0]}
              </NavLink>
            ))}
            <button onClick={() => setMore(!more)} aria-expanded={more} className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] text-muted"><Icon d="compass" />More</button>
          </div>
        </nav>
      )}
    </div>
  );
}

function Guard({ admin }: { admin?: boolean }) {
  const { user, loading } = useSession();
  if (loading) return <div className="p-8"><Loading label="Opening your journal…" /></div>;
  if (!user) return location.pathname === '/' ? <Suspense fallback={null}><Landing /></Suspense> : <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  // the LORE intro plays for signed-out visitors (settings from Studio → Lore); links from emails and certificates skip it
  const { user, loading } = useSession();
  const [lore, setLore] = useState<LoreConfig | null>(null), [played, setPlayed] = useState(false);
  const deepLink = /^\/(certificate|verify|reset|forgot|terms|privacy|refunds|contact)/.test(location.pathname) || location.hash === '#drill';
  // an invite link (?ref=CODE) is remembered until this visitor signs up
  useEffect(() => { const ref = new URLSearchParams(location.search).get('ref'); if (ref) try { localStorage.setItem('dsa-ref', ref.slice(0, 12)); } catch { /* storage unavailable */ } }, []);
  useEffect(() => { if (!loading && !user && !deepLink) api<LoreConfig>('/lore').then(setLore).catch(() => {}); }, [loading, user]);
  if (!played && !deepLink && !loading && shouldPlayLore(lore, !!user)) return <Suspense fallback={<div className="lore" />}><LoreIntro cfg={lore!} onDone={() => setPlayed(true)} /></Suspense>;
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot" element={<Suspense fallback={null}><ForgotPassword /></Suspense>} />
        <Route path="/reset" element={<Suspense fallback={null}><ResetPassword /></Suspense>} />
        <Route path="/verify" element={<Suspense fallback={null}><VerifyEmail /></Suspense>} />
        <Route path="/certificate/:code" element={<Certificate />} />
        {['/terms', '/privacy', '/refunds', '/contact'].map((p) => <Route key={p} path={p} element={<Suspense fallback={null}><Legal /></Suspense>} />)}
        <Route element={<Guard />}>
          <Route path="/welcome" element={<Welcome />} />
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="map" element={<MapPage />} />
            <Route path="questions" element={<Bank />} />
            <Route path="questions/:id" element={<QuestionPage />} />
            <Route path="topics" element={<TopicsPage />} />
            <Route path="topics/:slug" element={<TopicPage />} />
            <Route path="collections" element={<CollectionsPage />} />
            <Route path="collections/:id" element={<CollectionPage />} />
            <Route path="revision" element={<Revision />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="solves" element={<Solves />} />
            <Route path="arena" element={<Summit />} />
            <Route path="guilds" element={<Guilds />} />
            <Route path="guilds/:id" element={<GuildPage />} />
            <Route path="exhibition" element={<Exhibition />} />
            <Route path="exhibition/new" element={<ProjectForm />} />
            <Route path="exhibition/:id" element={<ProjectPage />} />
            <Route path="exhibition/:id/edit" element={<ProjectForm />} />
            <Route path="awards" element={<Laurels />} />
            <Route path="premium" element={<Premium />} />
            <Route path="ai" element={<AiScenarios />} />
            <Route path="drills" element={<DrillsPage />} />
            <Route path="readiness" element={<Readiness />} />
            <Route path="contests" element={<Contests />} />
            <Route path="rooms" element={<Rooms />} />
            <Route path="rooms/:id" element={<Room />} />
            <Route path="mocks" element={<MocksPage />} />
            <Route path="mocks/a/:aid" element={<MockRunner />} />
            <Route path="sheets" element={<SheetsPage />} />
            <Route path="cosmetics" element={<CosmeticsPage />} />
            <Route path="challenges" element={<ChallengesPage />} />
            <Route path="arena/leetcode" element={<LeetCodeBoard />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="champions" element={<ChampionsPage />} />
            <Route path="feed" element={<Feed />} />
            <Route element={<Guard admin />}>
              <Route path="studio" element={<StudioList />} />
              <Route path="studio/new" element={<StudioEditor />} />
              <Route path="studio/q/:id" element={<StudioEditor />} />
              <Route path="studio/topics" element={<StudioTopics />} />
              <Route path="studio/bulk" element={<StudioBulk />} />
              <Route path="studio/requested" element={<StudioRequested />} />
              <Route path="studio/colleges" element={<StudioColleges />} />
              <Route path="studio/premium" element={<StudioPremium />} />
              <Route path="studio/store" element={<StudioStore />} />
              <Route path="studio/mocks" element={<StudioMocks />} />
              <Route path="studio/lore" element={<StudioLore />} />
              <Route path="studio/admins" element={<StudioAdmins />} />
              <Route path="studio/insights" element={<InsightsPage />} />
              <Route path="studio/challenges" element={<StudioChallenges />} />
              <Route path="studio/events" element={<StudioEvents />} />
              <Route path="studio/cosmetics" element={<StudioCosmetics />} />
            </Route>
            <Route path="*" element={<p className="py-20 text-center text-muted">This trail leads nowhere. <NavLink className="text-accent" to="/">Return to camp</NavLink></p>} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
