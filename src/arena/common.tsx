import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PixelIcon, type IconName } from '../components/Icons';

export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const initials = (name: string, short?: string | null) => (short || name).replace(/[^A-Za-z ]/g, '').split(/\s+/).filter((w) => w.length > 2 || /^[A-Z]+$/.test(w)).map((w) => (/^[A-Z]+$/.test(w) ? w : w[0])).join('').slice(0, 4).toUpperCase() || name.slice(0, 2).toUpperCase();

/**
 * A guild crest generated from the college's name: shield, field colour, one of six charges, initials.
 * Every college gets a stable, distinct emblem without anyone uploading a logo.
 */
export function Crest({ name, short, size = 56 }: { name: string; short?: string | null; size?: number }) {
  const h = hash(name), hue = h % 360, hue2 = (hue + 40 + ((h >> 8) % 80)) % 360, charge = (h >> 4) % 6;
  const a = `hsl(${hue} 55% 42%)`, b = `hsl(${hue2} 60% 62%)`, ink = '#fff8ee';
  const shield = 'M6 4h52v26c0 16-12 26-26 30C18 56 6 46 6 30z';
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="crest shrink-0" aria-hidden>
      <defs><clipPath id={`cl${h}`}><path d={shield} /></clipPath></defs>
      <path d={shield} fill={a} />
      <g clipPath={`url(#cl${h})`} fill={b} opacity=".9">
        {charge === 0 && <path d="M6 4h26v60H6z" />}
        {charge === 1 && <path d="M6 22h52v12H6z" />}
        {charge === 2 && <path d="M6 44L32 22l26 22v20H6z" />}
        {charge === 3 && <path d="M6 4l52 52v8L6 12z" />}
        {charge === 4 && <circle cx="32" cy="30" r="15" />}
        {charge === 5 && <path d="M6 4h52v14H6zM6 46h52v18H6z" />}
      </g>
      <path d={shield} fill="none" stroke="#00000055" strokeWidth="2" />
      <path d="M10 8h44v21c0 13-10 22-22 25-12-3-22-12-22-25z" fill="none" stroke={ink} strokeOpacity=".35" strokeWidth="1" />
      <text x="32" y="36" textAnchor="middle" fill={ink} style={{ font: `800 ${initials(name, short).length > 3 ? 11 : 14}px var(--font-sans)`, letterSpacing: '.04em' }} stroke="#00000055" strokeWidth=".6" paintOrder="stroke">{initials(name, short)}</text>
    </svg>
  );
}

export const Avatar = ({ name, size = 40, crowned }: { name: string; size?: number; crowned?: boolean }) => (
  <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
    {name?.[0]?.toUpperCase() || '?'}
    {crowned && <span className="avatar-crown"><PixelIcon name="crown" size={Math.round(size * 0.42)} /></span>}
  </span>
);

/** Section switcher shared by every Arena page. */
export function ArenaNav({ active }: { active: 'summit' | 'feed' | 'guilds' | 'exhibition' | 'awards' | 'leetcode' | 'events' }) {
  const items: [typeof active, string, string, IconName][] = [['summit', '/arena', 'Summit', 'crown'], ['leetcode', '/arena/leetcode', 'LeetCode', 'trophy'], ['events', '/events', 'Events', 'banner'], ['feed', '/feed', 'Feed', 'flame'], ['exhibition', '/exhibition', 'Exhibition', 'spark'], ['guilds', '/guilds', 'Guilds', 'crest'], ['awards', '/awards', 'My laurels', 'trophy']];
  return (
    <nav className="arena-nav" aria-label="Arena">
      {items.map(([k, to, label, icon]) => <Link key={k} to={to} aria-current={active === k ? 'page' : undefined}><PixelIcon name={icon} size={14} />{label}</Link>)}
    </nav>
  );
}

export const ArenaHead = ({ eyebrow, title, sub, children, icon }: { eyebrow: string; title: ReactNode; sub?: ReactNode; children?: ReactNode; icon?: IconName }) => (
  <header className="arena-head">
    <div><p className="eyebrow">{eyebrow}</p><h1 className="h-display mt-1 text-4xl md:text-5xl">{title}</h1>{sub && <p className="mt-2 max-w-2xl text-sm text-muted">{sub}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
);

export const fmtRange = (r: { start: string; end: string }) => {
  const f = (s: string) => new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const end = new Date(new Date(r.end.replace(' ', 'T') + 'Z').getTime() - 864e5).toISOString();
  return `${f(r.start)} – ${f(end.slice(0, 19).replace('T', ' '))}`;
};
export const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
