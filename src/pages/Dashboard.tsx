import { WhatsOn } from '../components/WhatsOn';
import { Avatar as ProfileAvatar } from '../themes/avatars';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useSession, relDays, fmtDate } from '../lib';
import { QuestBox, type QuestPick } from '../components/QuestBox';
import { THEMES } from '../themes';
import type { Activity, Topic, TopicLink } from '../types';
import { WorldExplorer, Legend } from '../world/WorldExplorer';
import { Trail } from '../components/Trail';
import { Bar, Diff, ErrorBox, Loading } from '../components/ui';
import { PixelIcon, Medallion, type IconName } from '../components/Icons';
import { Scenery } from '../components/Scenery';
import { Avatar, Crest } from '../arena/common';

export const ACT_LABEL: Record<string, string> = {
  status: 'Updated status', revision: 'Revised', flagged: 'Flagged for revision', collected: 'Added to collection',
  topic_visit: 'Visited region', collection_created: 'Created collection', import: 'Synced accounts',
};

export function ActivityList({ items }: { items: Activity[] }) {
  if (!items.length) return <p className="text-sm text-muted">Nothing recorded yet. Your log fills in as you mark progress, revise and organise.</p>;
  return (
    <ul className="divide-y divide-line/40">
      {items.map((a) => (
        <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
          <span className="min-w-0">
            <span className="text-muted">{ACT_LABEL[a.kind] || a.kind} · </span>
            {a.question_id ? <Link className="hover:text-accent" to={`/questions/${a.question_id}`}>{a.title}</Link> : a.topic_slug ? <Link className="hover:text-accent" to={`/topics/${a.topic_slug}`}>{a.topic_name}</Link> : null}
            {a.detail && <span className="text-muted"> · {a.detail.replace(/_/g, ' ')}</span>}
          </span>
          <span className="shrink-0 text-xs text-muted">{fmtDate(a.at)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Stat plaque: one number, one label, one glyph. Styled per theme. */
export const Plaque = ({ glyph, n, of, label, title, tone }: { glyph: IconName; n: number | string; of?: number; label: string; title: string; tone?: string }) => (
  <div className="plaque" title={title}>
    <span className="plaque-glyph" style={tone ? { color: tone } : undefined} aria-hidden><PixelIcon name={glyph} size={18} /></span>
    <span><span className="h-display text-2xl leading-none">{n}</span>{of !== undefined && <span className="text-sm text-muted"> / {of}</span>}<span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-muted">{label}</span></span>
  </div>
);

interface Summary {
  college: { id: number; name: string; short?: string } | null;
  week: { rank: number | null; points: number; climbers: number; top: { id: number; name: string; college_short?: string; points: number; premium: boolean }[] };
  month: { rank: number | null; points: number };
  projects: { id: number; title: string; image_url?: string; sparks: number }[];
  sparks: number; laurels: number; claimable: number;
}

/** One big shortcut: icon medallion, title, one line of context. */
const Tile = ({ to, icon, title, sub, hot }: { to: string; icon: IconName; title: string; sub: string; hot?: boolean }) => (
  <Link to={to} className={`home-tile ${hot ? 'is-hot' : ''}`}>
    <Medallion name={icon} size={46} active={hot} />
    <span className="min-w-0"><span className="h-display block truncate text-lg leading-tight">{title}</span><span className="tile-sub block truncate text-sm text-muted">{sub}</span></span>
    <span className="tile-go" aria-hidden><PixelIcon name="chevronR" size={11} /></span>
  </Link>
);

export default function Dashboard() {
  const { user, theme } = useSession();
  const words = THEMES[theme].words;
  const { data, error, loading, reload } = useApi<any>('/dashboard');
  const sum = useApi<Summary>('/arena/me/summary').data;
  const [sel, setSel] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const [trailOpen, setTrailOpen] = useState(() => { try { return localStorage.getItem('dsa-home-trail') === '1'; } catch { return false; } });
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { counts: c, topics, links, continueQs, route } = data as { counts: Record<string, number>; topics: Topic[]; links: TopicLink[]; continueQs: any[]; route: string[] };
  const n = (k: string) => c[k] ?? 0;
  const solved = n('independent') + n('hints');
  const premium = user?.plan === 'premium';
  const cont = continueQs[0];

  return (
    <div className="fade-in space-y-8">
      {/* profile */}
      <section className="home-profile">
        <div className="home-id relative z-10 flex min-w-0 flex-1 items-center gap-5 max-sm:flex-wrap">
          <span className="home-avatar"><ProfileAvatar id={user?.avatar} deco={user?.avatar_deco} name={user?.name} size={84} />{premium && <span className="home-avatar-gem" title="Premium"><PixelIcon name="gem" size={14} /></span>}</span>
          <div className="min-w-0">
            <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h1 className="h-display mt-1 truncate text-3xl md:text-4xl">{user?.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              {sum?.college ? <Link to={`/guilds/${sum.college.id}`} className="home-chip"><Crest name={sum.college.name} short={sum.college.short} size={20} />{sum.college.short || sum.college.name}</Link>
                : <Link to="/guilds" className="home-chip">Join your guild →</Link>}
              <Link to="/arena" className="home-chip"><PixelIcon name="crown" size={13} />{sum?.week.rank ? `#${sum.week.rank} this week · ${sum.week.points} pts` : 'Not ranked this week'}</Link>
              <Link to="/exhibition" className="home-chip"><PixelIcon name="spark" size={13} />{sum?.sparks ?? 0} Sparks received</Link>
              <Link to="/awards" className="home-chip"><PixelIcon name="trophy" size={13} />{sum?.laurels ?? 0} laurels{sum?.claimable ? <span className="text-gold"> · claim a certificate</span> : ''}</Link>
              {premium ? <Link to="/premium" className="member-tag foil"><PixelIcon name="gem" size={13} />Premium member</Link> : <Link to="/premium" className="home-chip !text-gold"><PixelIcon name="gem" size={13} />Premium</Link>}
            </div>
          </div>
        </div>
        <div className="home-scene" aria-hidden><Scenery /></div>
      </section>

      {/* the four things people do most */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile to={cont ? `/questions/${cont.id}` : '/questions?mine=unsolved'} icon="tome" title={cont ? 'Continue' : 'Start a quest'} sub={cont ? (cont.revealed_at ? cont.title : 'Your unrevealed scenario') : `${n('published')} quests waiting`} hot={!!cont} />
        <Tile to="/revision" icon="hourglass" title="Revision" sub={n('due') ? `${n('due')} due today` : 'Nothing due today'} hot={n('due') > 0} />
        <Tile to="/questions" icon="lens" title="Quest log" sub={`${solved} of ${n('published')} solved`} />
        <Tile to="/arena" icon="crown" title={words.world === 'Pumpkin Hollow' ? 'Spooky summit' : 'Summit'} sub={sum?.week.rank ? `You're #${sum.week.rank} of ${sum.week.climbers}` : 'Climb the weekly board'} />
      </section>

      <NextForYou />

      <ContestStrip />

      <WhatsOn />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="journal p-5">
          <div className="flex items-center justify-between"><h2 className="banner"><PixelIcon name="crown" size={13} className="mr-2 inline -mt-0.5" />This week's summit</h2><Link to="/arena" className="text-xs text-muted hover:text-text">Full board →</Link></div>
          {sum?.week.top.length ? (
            <ol className="mt-1 divide-y divide-line/40">
              {sum.week.top.map((u, i) => (
                <li key={u.id} className={`flex items-center gap-3 py-2.5 text-sm ${u.id === user?.id ? 'text-gold' : ''}`}>
                  <span className={`summit-rank ${i < 3 ? `text-[var(--gold)]` : ''}`}>{i + 1}</span>
                  <Avatar name={u.name} size={30} crowned={i === 0} />
                  <span className="min-w-0 flex-1 truncate">{u.name}{u.premium && <span className="ml-1.5 inline-block align-middle text-gold"><PixelIcon name="gem" size={10} /></span>}<span className="text-xs text-muted"> · {u.college_short || 'no guild'}</span></span>
                  <span className="font-semibold">{u.points}</span>
                </li>
              ))}
            </ol>
          ) : <p className="py-3 text-sm text-muted">No one has climbed yet this week. Solve a quest to plant the first flag.</p>}
          {sum?.week.rank && sum.week.rank > 5 && <p className="mt-2 border-t border-line/40 pt-2 text-sm">You: <b>#{sum.week.rank}</b> with {sum.week.points} pts</p>}
        </section>

        <section className="journal p-5">
          <div className="flex items-center justify-between"><h2 className="banner"><PixelIcon name="spark" size={13} className="mr-2 inline -mt-0.5" />Your exhibits</h2><Link to="/feed" className="text-xs text-muted hover:text-text">Open the feed →</Link></div>
          {sum?.projects.length ? (
            <ul className="mt-2 grid grid-cols-2 gap-3">
              {sum.projects.map((p) => (
                <li key={p.id}><Link to={`/exhibition/${p.id}`} className="home-exhibit">
                  {p.image_url ? <img src={p.image_url} alt="" className="aspect-[16/9] w-full object-cover" /> : <span className="exhibit-cover aspect-[16/9]"><PixelIcon name="spark" size={24} /></span>}
                  <span className="flex items-center justify-between gap-2 px-3 py-2 text-sm"><span className="truncate">{p.title}</span><span className="flex shrink-0 items-center gap-1 font-bold text-gold"><PixelIcon name="spark" size={11} />{p.sparks}</span></span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="py-3 text-sm text-muted">Show something you've built: it appears in the exhibition and in everyone's feed.</p>}
          <Link to="/exhibition/new" className="btn-ghost mt-4 w-full"><PixelIcon name="spark" size={13} />Exhibit a project</Link>
        </section>
      </div>

      <div ref={mapRef} className="scroll-mt-6">
        <div className="mb-3 flex items-end justify-between"><h2 className="banner !text-lg"><PixelIcon name="map" size={15} className="mr-2 inline -mt-1" />{words.world}</h2><Link to="/map" className="text-xs text-muted hover:text-text">Full map →</Link></div>
        <WorldExplorer topics={topics} links={links} route={route} selected={sel} onSelect={setSel}>
          <h2 className="banner">Regions</h2>
          <p className="mt-2 text-sm text-muted">Select a landmark on the map, or a stop on the trail below, to see its questions.</p>
          <div className="mt-3"><Legend /></div>
          <div className="ornament my-6" />
          <p className="text-sm text-muted">{n('explored')} of {n('topics')} regions started · {solved} solved alone or with hints.</p>
        </WorldExplorer>
      </div>

      <details className="journal home-trail" open={trailOpen} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; setTrailOpen(o); try { localStorage.setItem('dsa-home-trail', o ? '1' : '0'); } catch { /* private mode */ } }}>
        <summary><span className="banner !text-lg"><PixelIcon name="map" size={15} className="mr-2 inline -mt-1" />{words.trail}</span><span className="home-trail-hint">{trailOpen ? 'Hide' : `Show all ${topics.filter((t) => t.on_map && !t.archived).length} stops in order`}<PixelIcon name="chevronR" size={11} /></span></summary>
        <div className="px-6 pb-6"><Trail topics={topics} selected={sel} onSelect={(s) => { setSel(s); mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} /></div>
      </details>
    </div>
  );
}

/** One line about contests: the next one, upsolves waiting, and weak tags. Opens the contest companion. */
function ContestStrip() {
  const { data } = useApi<{ next: { site: string; name: string; start_at: number } | null; upsolves: number; weak: number }>('/contests/summary');
  if (!data) return null;
  const h = data.next ? Math.max(0, Math.round((data.next.start_at - Date.now() / 1000) / 3600)) : 0;
  const bits = [data.next && (h < 48 ? `${data.next.name} in ${h}h` : `${data.next.name} in ${Math.round(h / 24)} days`), data.upsolves ? `${data.upsolves} upsolve${data.upsolves > 1 ? 's' : ''}` : '', data.weak ? `${data.weak} weak topic${data.weak > 1 ? 's' : ''}` : ''].filter(Boolean);
  return (
    <Link to="/contests" className="card ct-strip">
      <Medallion name="trophy" size={34} />
      <span className="min-w-0 flex-1"><span className="h-display block text-base">Contests</span><span className="block truncate text-sm text-muted">{bits.join(' · ') || 'See what is coming up'}</span></span>
      <PixelIcon name="chevronR" size={12} className="text-muted" />
    </Link>
  );
}

function NextForYou() {
  const { data, loading } = useApi<{ items: QuestPick[]; level: string }>('/next');
  return <QuestBox title="Next for you" icon="compass" rows={3} items={data?.items} loading={loading} empty="You have solved everything we would suggest. Try a drill or a mock." action={<Link to="/readiness" className="text-sm font-semibold text-muted hover:text-text max-sm:hidden">Readiness</Link>} />;
}
