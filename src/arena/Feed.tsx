import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../lib';
import { PixelIcon } from '../components/Icons';
import { Loading } from '../components/ui';
import { ArenaHead, ArenaNav, Avatar } from './common';
import { SparkButton, type Project } from './Exhibition';

const TICK = 30; // seconds of visible time reported per heartbeat

function FeedCard({ p: initial }: { p: Project }) {
  const [p, setP] = useState(initial);
  return (
    <article className="feed-card">
      <header className="flex items-center gap-3 px-4 py-3">
        <Avatar name={p.author} size={34} />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.author}</span>
          {p.college_id ? <Link to={`/guilds/${p.college_id}`} className="block truncate text-xs text-muted hover:text-accent">{p.college}</Link> : <span className="text-xs text-muted">No guild</span>}</span>
        <SparkButton p={p} onChange={(sparked, sparks) => setP({ ...p, sparked: sparked ? 1 : 0, sparks })} />
      </header>
      <Link to={`/exhibition/${p.id}`} className="block">
        {p.image_url ? <img src={p.image_url} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
          : <div className="exhibit-cover aspect-[16/9]"><PixelIcon name="spark" size={44} /><span className="h-display mt-2 px-6 text-center text-lg">{p.title}</span></div>}
      </Link>
      <div className="space-y-2 px-4 py-4">
        <Link to={`/exhibition/${p.id}`} className="h-display block text-xl hover:text-accent">{p.title}</Link>
        {p.tagline && <p className="text-sm text-muted">{p.tagline}</p>}
        <div className="flex flex-wrap gap-1">{p.tech.slice(0, 6).map((t) => <span key={t} className="chip !text-[11px]">{t}</span>)}</div>
        <div className="flex gap-2 pt-1">
          {p.demo_url && <a className="btn-ghost !min-h-8 !text-xs" href={p.demo_url} target="_blank" rel="noreferrer">Demo ↗</a>}
          {p.repo_url && <a className="btn-ghost !min-h-8 !text-xs" href={p.repo_url} target="_blank" rel="noreferrer">Code ↗</a>}
        </div>
      </div>
    </article>
  );
}

/** Personalised exhibition feed. Free accounts get 30 minutes a day; Premium is unlimited. */
export default function Feed() {
  const [items, setItems] = useState<Project[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [premium, setPremium] = useState(false);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = async () => {
    if (busy || next === null || locked) return;
    setBusy(true);
    try {
      const r = await api(`/arena/feed?offset=${next}`);
      setItems((x) => [...x, ...r.items]); setNext(r.next); setRemaining(r.remaining); setPremium(r.premium);
    } catch (e) { if ((e as ApiError).status === 429) setLocked(true); } finally { setBusy(false); }
  };
  useEffect(() => { load(); }, []);
  // infinite scroll
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((es) => es[0].isIntersecting && load(), { rootMargin: '600px' });
    io.observe(el); return () => io.disconnect();
  });
  // only time spent actually looking at the feed counts
  useEffect(() => {
    if (premium || locked) return;
    const id = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try { const r = await api('/arena/feed/tick', { body: { seconds: TICK } }); setRemaining(r.remaining); if (r.remaining === 0) setLocked(true); } catch { /* ignore */ }
    }, TICK * 1000);
    return () => clearInterval(id);
  }, [premium, locked]);

  const mins = remaining == null ? null : Math.ceil(remaining / 60);
  return (
    <div className="arena fade-in">
      <ArenaNav active="feed" />
      <ArenaHead icon="flame" eyebrow="The Arena · Feed" title="The exhibition feed" sub="Projects picked for you: similar tech to what you've sparked, your guild, and what's rising right now.">
        <span className="feed-timer">{premium ? <><PixelIcon name="gem" size={13} /> Unlimited · Premium</> : mins != null ? <><PixelIcon name="hourglass" size={13} /> {mins} min left today</> : null}</span>
      </ArenaHead>
      <div className="mx-auto max-w-xl space-y-6">
        {locked ? (
          <div className="journal p-8 text-center">
            <span className="premium-gem mx-auto"><PixelIcon name="hourglass" size={36} /></span>
            <h2 className="h-display mt-5 text-2xl">That's today's 30 minutes</h2>
            <p className="mt-2 text-sm text-muted">The feed refills tomorrow. Meanwhile your quests are waiting, or go Premium for an unlimited feed.</p>
            <div className="mt-5 flex justify-center gap-2"><Link to="/questions" className="btn-ghost">Back to questions</Link><Link to="/premium" className="btn-primary">See Premium</Link></div>
          </div>
        ) : (
          <>
            {items.map((p) => <FeedCard key={p.id} p={p} />)}
            {busy && <Loading label="Finding exhibits for you…" />}
            {!busy && !items.length && <div className="journal p-8 text-center"><p className="h-display text-xl">The feed is quiet</p><p className="mt-1 text-sm text-muted">No exhibits from other climbers yet. Be the first to show something.</p><Link to="/exhibition/new" className="btn-primary mt-4">Exhibit a project</Link></div>}
            {next === null && items.length > 0 && <p className="py-6 text-center text-xs text-muted">You've seen everything for now. Spark what you liked: it shapes what shows up first.</p>}
            <div ref={sentinel} />
          </>
        )}
      </div>
    </div>
  );
}
