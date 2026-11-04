import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useSession } from '../lib';
import { PixelIcon, type IconName } from './Icons';

/**
 * Home page "What's on": anything waiting for you first (a reward to claim, your champions' room), then one-click tiles to
 * everything the Arena and Premium offer.
 */
export function WhatsOn() {
  const wins = useApi<{ id: number; status: string; title: string; place: number }[]>('/challenges/me').data || [];
  const champs = useApi<{ isChampion: boolean }>('/champions').data;
  const events = useApi<{ events: { id: number; title: string; starts_on: string | null }[] }>('/events').data?.events || [];
  const claim = wins.find((w) => w.status === 'awaiting_proof' || w.status === 'rejected');
  const next = events.find((e) => !e.starts_on || e.starts_on >= new Date().toISOString().slice(0, 10));
  const tiles: [string, IconName, string, string][] = [
    ['/events', 'banner', 'Events', next ? next.title : 'Hackathons & college competitions'],
    ['/arena/leetcode', 'trophy', 'LeetCode board', 'Contest ratings, opt-in'],
    ['/champions', 'crown', 'Guild champions', champs?.isChampion ? 'You are a champion!' : 'Top four of each guild'],
    ['/mocks', 'hourglass', 'Mock OAs', 'Timed sets, your choice of topic'],
    ['/ai', 'quill', 'AI scenarios', 'Fresh stories from your solves'],
    ['/premium#store', 'satchel', 'Store', 'Themes, avatars, decorations'],
  ];
  return (
    <section className="space-y-3">
      <h2 className="banner !text-lg"><PixelIcon name="spark" size={15} className="mr-2 inline -mt-1" />What's on</h2>
      {claim && (
        <Link to="/challenges" className="home-tile is-hot"><span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name="trophy" size={18} /></span>
          <span className="min-w-0"><span className="h-display block text-lg leading-tight">You placed #{claim.place} in {claim.title}!</span><span className="block truncate text-xs text-muted">{claim.status === 'rejected' ? 'Please upload your proof again' : 'Verify your ID to claim your rewards'}</span></span></Link>
      )}
      {champs?.isChampion && (
        <Link to="/champions" className="home-tile is-hot"><span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name="crown" size={18} /></span>
          <span className="min-w-0"><span className="h-display block text-lg leading-tight">You're a guild champion this month</span><span className="block truncate text-xs text-muted">Open the champions' room</span></span></Link>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map(([to, icon, title, sub]) => (
          <Link key={to} to={to} className="home-tile"><span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name={icon} size={18} /></span>
            <span className="min-w-0"><span className="h-display block truncate text-lg leading-tight">{title}</span><span className="block truncate text-xs text-muted">{sub}</span></span></Link>
        ))}
      </div>
    </section>
  );
}

/**
 * Full screen anywhere: Ctrl/⌘+Shift+F toggles it, Esc leaves it (the browser's own key). While it's on, a short notice
 * explains how to leave, and a small button stays in the corner.
 */
export function FullscreenHelper() {
  const { toast } = useSession();
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const change = () => { const f = !!document.fullscreenElement; setOn(f); if (f) toast('Full screen · press Esc (or Ctrl+Shift+F) to leave'); };
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
      }
    };
    document.addEventListener('fullscreenchange', change); window.addEventListener('keydown', key);
    return () => { document.removeEventListener('fullscreenchange', change); window.removeEventListener('keydown', key); };
  }, []);
  return on ? <button className="fullscreen-exit" onClick={() => document.exitFullscreen().catch(() => {})} title="Leave full screen (Esc)"><PixelIcon name="door" size={13} /> Exit full screen</button> : null;
}
