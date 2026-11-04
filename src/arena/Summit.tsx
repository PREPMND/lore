import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/ui';
import { ArenaHead, ArenaNav, Avatar, Crest, fmtRange, ordinal } from './common';
import { Perch } from '../components/ThemeArt';

interface Climber { id: number; name: string; college?: string; college_short?: string; college_id?: number; points: number; awards: number; premium?: boolean }
interface Guild { id: number; name: string; short?: string; points: number; climbers: number; top: string }

/** Three peaks; the winner stands on the tallest. Names sit below the range, never over it. */
function Podium({ top }: { top: (Climber | undefined)[] }) {
  const spots = [{ i: 1, x: 22, y: 42, h: 'peak-2' }, { i: 0, x: 50, y: 12, h: 'peak-1' }, { i: 2, x: 78, y: 54, h: 'peak-3' }];
  return (
    <div className="podium">
      <div className="podium-stage">
        <svg viewBox="0 0 900 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <path d="M0 300 L120 210 L198 126 L270 196 L330 150 L450 36 L560 150 L620 118 L702 162 L800 220 L900 190 L900 300Z" className="podium-far" />
          <path d="M40 300 L198 126 L356 300Z" className="podium-peak" /><path d="M198 126 L176 150 L190 146 L204 158 L220 146Z" className="podium-snow" />
          <path d="M290 300 L450 36 L610 300Z" className="podium-peak podium-peak-1" /><path d="M450 36 L420 72 L440 66 L456 82 L476 64 L490 74Z" className="podium-snow" />
          <path d="M556 300 L702 162 L850 300Z" className="podium-peak" /><path d="M702 162 L684 182 L698 178 L710 190 L722 178Z" className="podium-snow" />
        </svg>
        {spots.map((s) => {
          const c = top[s.i];
          return (
            <div key={s.i} className="podium-spot" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
              {c ? <>
                {s.i === 0 && <span className="podium-crown"><PixelIcon name="crown" size={26} /></span>}
                <Avatar name={c.name} size={s.i === 0 ? 64 : 50} />
                <span className={`podium-rank r${s.i + 1}`}>{s.i + 1}</span>
              </> : <span className="podium-empty">{s.i + 1}</span>}
            </div>
          );
        })}
      </div>
      <div className="podium-names">
        {spots.map((s) => {
          const c = top[s.i];
          return (
            <div key={s.i} style={{ order: s.i === 0 ? 2 : s.i === 1 ? 1 : 3 }} className={s.i === 0 ? 'is-first' : ''}>
              {c ? <><p className="h-display truncate text-lg">{c.name}</p><p className="truncate text-xs text-muted">{c.college_short || c.college || 'No guild yet'}</p><p className="podium-pts">{c.points} pts</p></>
                : <p className="text-sm text-muted">Unclaimed</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Summit() {
  const { user } = useSession();
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [offset, setOffset] = useState<0 | -1>(0);
  const [scope, setScope] = useState<'global' | 'guild' | 'guilds'>('global');
  const qs = `period=${period}&offset=${offset}&scope=${scope}`;
  const { data, error, loading, reload } = useApi<any>(`/arena/leaderboard?${qs}`, [qs]);
  const hall = useApi<any[]>('/arena/hall').data || [];
  const rows: any[] = data?.rows || [];
  const word = period === 'week' ? 'week' : 'month';

  return (
    <div className="arena fade-in">
      <ArenaNav active="summit" />
      <ChampionBanner />
      <ArenaHead icon="crown" eyebrow="The Arena · Summit" title={`The ${offset ? 'last' : 'current'} ${word}'s climb`}
        sub={data ? `${fmtRange(data.range)} · Points come from questions you solve and revise. When a period closes, its winners earn laurels; the very top earn a certificate.` : undefined} />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="quest-tabs" role="tablist" aria-label="Period">
          {(['week', 'month'] as const).map((p) => <button key={p} role="tab" aria-selected={period === p} onClick={() => setPeriod(p)}>{p === 'week' ? 'Weekly' : 'Monthly'}</button>)}
        </div>
        <div className="quest-tabs" role="tablist" aria-label="Which period">
          <button role="tab" aria-selected={offset === 0} onClick={() => setOffset(0)}>This {word}</button>
          <button role="tab" aria-selected={offset === -1} onClick={() => setOffset(-1)}>Last {word}</button>
        </div>
        <div className="quest-tabs" role="tablist" aria-label="Board">
          <button role="tab" aria-selected={scope === 'global'} onClick={() => setScope('global')}><PixelIcon name="peaks" size={13} className="mr-1.5" />All climbers</button>
          <button role="tab" aria-selected={scope === 'guild'} onClick={() => setScope('guild')}><PixelIcon name="crest" size={13} className="mr-1.5" />My guild</button>
          <button role="tab" aria-selected={scope === 'guilds'} onClick={() => setScope('guilds')}><PixelIcon name="banner" size={13} className="mr-1.5" />Guild vs guild</button>
        </div>
      </div>

      {error ? <ErrorBox msg={error} retry={reload} /> : !data ? <Loading label="Reading the summit register…" /> : (
        <div className={`grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] ${loading ? 'opacity-70' : ''}`}>
          <section className="perch-host"><Perch kind={1} side="left" /><div className="journal overflow-hidden p-0">
            {scope === 'guild' && !data.hasGuild ? (
              <div className="p-10 text-center"><Crest name="Your guild" size={72} /><p className="h-display mt-4 text-xl">You haven't joined a guild yet</p><p className="mt-1 text-sm text-muted">Join your college to climb with your classmates.</p><Link to="/guilds" className="btn-primary mt-5">Find your guild</Link></div>
            ) : !rows.length ? (
              <div className="p-10 text-center"><PixelIcon name="peaks" size={56} className="mx-auto text-muted" /><p className="h-display mt-4 text-xl">No one has climbed yet this {word}</p><p className="mt-1 text-sm text-muted">Solve a question to plant the first flag.</p><Link to="/questions" className="btn-primary mt-5">Open the quest log</Link></div>
            ) : scope === 'guilds' ? (
              <ol className="divide-y divide-line/40">
                {(rows as Guild[]).map((g, i) => (
                  <li key={g.id}><Link to={`/guilds/${g.id}`} className={`summit-row ${i < 3 ? `top${i + 1}` : ''}`}>
                    <span className="summit-rank">{i + 1}</span><Crest name={g.name} short={g.short} size={42} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{g.short || g.name}</span><span className="block truncate text-xs text-muted">{g.climbers} climber{g.climbers === 1 ? '' : 's'} · led by {g.top}</span></span>
                    <span className="summit-pts">{g.points}<small> pts</small></span>
                  </Link></li>
                ))}
              </ol>
            ) : (
              <>
                <Podium top={[rows[0], rows[1], rows[2]]} />
                <ol className="divide-y divide-line/40 border-t border-line/50">
                  {(rows as Climber[]).slice(3).map((c, i) => (
                    <li key={c.id} className={`summit-row ${c.id === user?.id ? 'is-me' : ''}`}>
                      <span className="summit-rank">{i + 4}</span><Avatar name={c.name} size={36} crowned={c.awards > 0} />
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.name}{c.premium && <span className="ml-1.5 inline-block align-middle text-gold" title="Premium member"><PixelIcon name="gem" size={11} /></span>}{c.awards > 0 && <span className="ml-2 text-xs text-gold" title="Laurels earned">✦ {c.awards}</span>}</span>
                        <span className="block truncate text-xs text-muted">{c.college_short || c.college || 'No guild'}</span></span>
                      <span className="summit-pts">{c.points}<small> pts</small></span>
                    </li>
                  ))}
                  {rows.length <= 3 && <li className="p-5 text-center text-sm text-muted">Places 4 and below are still open.</li>}
                </ol>
              </>
            )}
          </div></section>

          <aside className="space-y-5">
            {scope !== 'guilds' && (
              <section className="journal p-5">
                <h2 className="banner"><PixelIcon name="flame" size={13} className="mr-2 inline -mt-0.5" />Your climb</h2>
                {data.me ? (
                  <div className="mt-2 flex items-center gap-4"><span className="summit-me-rank">{ordinal(data.me.rank)}</span>
                    <span className="text-sm"><span className="h-display text-2xl">{data.me.points}</span> pts this {word}</span></div>
                ) : <p className="mt-2 text-sm text-muted">No points yet this {word}. Solve or revise something to get on the board.</p>}
              </section>
            )}
            <section className="journal p-5 text-sm">
              <h2 className="banner"><PixelIcon name="tome" size={13} className="mr-2 inline -mt-0.5" />How points work</h2>
              <ul className="mt-2 space-y-1.5 text-muted">
                <li><b className="text-text">3</b> for a question solved on your own, <b className="text-text">2</b> with hints, counted once per question per period</li>
                <li><b className="text-text">1</b> per question revised cleanly</li>
                <li>Verified solves from your linked accounts also count</li>
              </ul>
              <p className="mt-3 text-xs text-muted">Periods reset Monday 00:00 UTC (weekly) and on the 1st (monthly).</p>
            </section>
            <section className="journal p-5">
              <div className="flex items-center justify-between"><h2 className="banner"><PixelIcon name="trophy" size={13} className="mr-2 inline -mt-0.5" />Hall of laurels</h2><Link to="/awards" className="text-xs text-muted hover:text-text">Mine →</Link></div>
              {hall.length ? (
                <ul className="mt-1 divide-y divide-line/40">
                  {hall.slice(0, 8).map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className={`laurel r${a.scope === 'guild' ? 'g' : a.rank}`}><PixelIcon name={a.rank === 1 ? 'crown' : 'trophy'} size={14} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.name}</span><span className="block truncate text-xs text-muted">{a.scope === 'guild' ? `Best of ${a.college_short || a.college}` : `${ordinal(a.rank)} overall`} · {a.period === 'week' ? 'week' : 'month'} of {fmtRange({ start: a.period_start, end: a.period_end })}</span></span>
                      {a.code && <Link to={`/certificate/${a.code}`} className="text-xs text-accent hover:underline">Certificate</Link>}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-muted">The first laurels are awarded when this week ends.</p>}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

/** Shown only to this month's guild champions: a clear mark and the way into their room. */
function ChampionBanner() {
  const champ = useApi<{ isChampion: boolean }>('/champions').data;
  if (!champ?.isChampion) return null;
  return (
    <Link to="/champions" className="home-tile is-hot mb-5"><span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name="crown" size={18} /></span>
      <span className="min-w-0"><span className="h-display block text-lg leading-tight">You're a guild champion this month</span><span className="block truncate text-xs text-muted">Open the champions' room</span></span></Link>
  );
}
