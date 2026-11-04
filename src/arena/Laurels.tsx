import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import { THEMES } from '../themes';
import { PixelIcon } from '../components/Icons';
import { Empty, ErrorBox, Loading } from '../components/ui';
import { ArenaHead, ArenaNav, Crest, fmtRange, ordinal } from './common';

interface Award {
  id: number; period: 'week' | 'month'; scope: 'global' | 'guild'; rank: number; points: number; period_start: string; period_end: string; code: string;
  college?: string; college_short?: string; name?: string; certificate?: number; claim_until?: string; claimed_at?: string | null; serial?: string;
}
interface Rules { WEEK_MIN: number; MONTH_MIN: number; GUILD_MIN_CLIMBERS: number; CLAIM_DAYS: number }
const title = (a: Award) => (a.scope === 'guild' ? `Best climber of ${a.college_short || a.college || 'the guild'}` : `${ordinal(a.rank)} place, all climbers`);
const day = (s?: string | null) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');

function ClaimForm({ a, onClaimed }: { a: Award; onClaimed: (code: string) => void }) {
  const { user, toast } = useSession();
  const [name, setName] = useState(user?.name || '');
  const [busy, setBusy] = useState(false);
  const claim = async () => {
    setBusy(true);
    try { const r = await api(`/arena/me/awards/${a.id}/claim`, { body: { name } }); toast('Certificate issued'); onClaimed(r.code); }
    catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <div className="mt-4 w-full">
      <label className="label" htmlFor={`cn${a.id}`}>Name as it should appear</label>
      <input id={`cn${a.id}`} className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn-primary mt-3 w-full" disabled={busy || name.trim().length < 2} onClick={claim}>Claim certificate</button>
      <p className="mt-2 text-xs text-muted">Open until {day(a.claim_until)}. The name can't be changed after issue.</p>
    </div>
  );
}

export function Laurels() {
  const nav = useNavigate();
  const { data, error, loading, reload } = useApi<{ rules: Rules; now: string; awards: Award[] }>('/arena/me/awards');
  const R = data?.rules;
  return (
    <div className="arena fade-in">
      <ArenaNav active="awards" />
      <ArenaHead icon="trophy" eyebrow="The Arena · Laurels" title="Your laurels"
        sub="Laurels are awarded when a week or month closes. Certificates are rare on purpose: claim yours within the window and it gets a serial number anyone can verify." />
      {R && (
        <section className="journal mb-6 grid gap-4 p-5 text-sm md:grid-cols-3">
          <div><p className="label">Weekly summit</p><p className="text-muted">Laurels for the top 3 with at least {R.WEEK_MIN} points. A certificate for <b className="text-text">#1 only</b>.</p></div>
          <div><p className="label">Monthly summit</p><p className="text-muted">Laurels and certificates for the <b className="text-text">top 3</b> with at least {R.MONTH_MIN} points.</p></div>
          <div><p className="label">Guild best</p><p className="text-muted">A laurel for each guild's best climber. A certificate only if the guild had {R.GUILD_MIN_CLIMBERS}+ active climbers that period.</p></div>
        </section>
      )}
      {error ? <ErrorBox msg={error} retry={reload} /> : loading && !data ? <Loading /> : !data?.awards.length ? (
        <Empty title="No laurels yet" action={<Link to="/arena" className="btn-primary">See this week's summit</Link>}>Climb the weekly or monthly summit. Laurels are written into your record when the period closes (Monday for weeks, the 1st for months).</Empty>
      ) : (
        <div className="grid auto-rows-fr gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.awards.map((a) => {
            const open = !!a.certificate && !a.claimed_at && (a.claim_until || '') >= data.now;
            return (
              <div key={a.id} className={`laurel-card r${a.scope === 'guild' ? 'g' : a.rank}`}>
                <span className="laurel-medal"><PixelIcon name={a.rank === 1 ? 'crown' : 'trophy'} size={30} /></span>
                <p className="eyebrow mt-3">{a.period === 'week' ? 'Weekly summit' : 'Monthly summit'}</p>
                <h3 className="h-display mt-1 text-xl">{title(a)}</h3>
                <p className="mt-1 text-sm text-muted">{fmtRange({ start: a.period_start, end: a.period_end })} · {a.points} points</p>
                <div className="mt-auto w-full">
                  {a.claimed_at ? <button className="btn-primary mt-4 w-full" onClick={() => nav(`/certificate/${a.code}`)}>View certificate</button>
                    : open ? <ClaimForm a={a} onClaimed={(code) => nav(`/certificate/${code}`)} />
                    : a.certificate ? <p className="mt-4 text-xs text-muted">The claim window closed on {day(a.claim_until)}. The laurel stays on your record.</p>
                    : <p className="mt-4 text-xs text-muted">Laurel on your record. This placing doesn't carry a certificate.</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Printable certificate. Public by code once claimed, so anyone can verify it; Print saves it as PDF. */
export function Certificate() {
  const { code } = useParams();
  const { theme } = useSession();
  const { data: a, error, loading } = useApi<Award & { serial: string }>(`/arena/certificate/${code}`, [code]);
  if (loading && !a) return <div className="p-10"><Loading /></div>;
  if (error || !a) return <div className="p-10"><ErrorBox msg={error || 'Certificate not found.'} /></div>;
  const summit = a.rank === 1 || a.scope === 'guild';
  return (
    <div className="certificate-page">
      <div className="no-print mb-4 flex justify-center gap-2"><button className="btn-primary" onClick={() => window.print()}>Print or save as PDF</button><Link to="/arena" className="btn-ghost">Back to the Arena</Link></div>
      <article className="certificate" data-cert-theme={theme}>
        <div className="certificate-border">
          <p className="certificate-kicker">DSA Expedition · {THEMES[theme]?.name || 'The Arena'}</p>
          <h1 className="certificate-title">Certificate of {summit ? 'Summit' : 'Distinction'}</h1>
          <p className="certificate-line">This certifies that</p>
          <p className="certificate-name">{a.name}</p>
          <p className="certificate-line">{a.college ? <>of <b>{a.college}</b> </> : ''}finished as</p>
          <p className="certificate-award">{title(a)}</p>
          <p className="certificate-line">on the {a.period === 'week' ? 'weekly' : 'monthly'} summit of {fmtRange({ start: a.period_start, end: a.period_end })}, with {a.points} points earned through solved questions, clean revisions and verified solves.</p>
          <div className="certificate-foot">
            <span className="certificate-seal"><PixelIcon name={summit ? 'crown' : 'trophy'} size={34} /></span>
            {a.college && <Crest name={a.college} size={64} />}
            <span className="certificate-code">Issued {day(a.claimed_at)}<br />Serial <b>{a.serial}</b><br /><span className="text-[10px]">Verify at /certificate/{a.code}</span></span>
          </div>
        </div>
      </article>
    </div>
  );
}
