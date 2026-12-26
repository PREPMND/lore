import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { ThemeId, User } from '../types';
import { PixelIcon } from '../components/Icons';
import { Scenery } from '../components/Scenery';
import { ErrorBox, Loading } from '../components/ui';
import { THEMES } from '../themes';
import { Avatar } from '../themes/avatars';
import { checkout, rupees } from '../payments';
import { StoreSection } from './Store';

interface Plan { id: string; label: string; days: number; amount: number }
interface Status { configured: boolean; keyId: string | null; mode: 'test' | 'live'; plans: Plan[]; me: { premium: boolean; premium_until: string | null; used: string[] } }
const day = (s?: string | null) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const LENGTH: Record<string, string> = { placement: '90 days, once per account', monthly: '30 days', yearly: '365 days' };
const ORDER = ['placement', 'monthly', 'yearly'];

export default function Premium() {
  const { user, setUser, toast, setPreview } = useSession();
  const { data, error, loading, reload } = useApi<Status>('/premium/status');
  const [busy, setBusy] = useState(false), [picked, setPicked] = useState('');
  const [code, setCode] = useState(''), [off, setOff] = useState<{ code: string; value: number } | null>(null);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load Premium.'} retry={reload} />;
  const s = data, member = s.me.premium;
  const plans = [...s.plans].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const used = (p: Plan) => !!s.me.used?.includes(p.id);
  const plan = plans.find((p) => p.id === picked && !used(p)) || plans.find((p) => !used(p))!;
  const priced = (paise: number) => (off ? Math.max(100, Math.round((paise * (100 - off.value)) / 100)) : paise);
  const locked = (Object.keys(THEMES) as ThemeId[]).filter((t) => THEMES[t].premium);

  const buy = async () => {
    setBusy(true);
    try {
      const r = await checkout('/premium/order', { plan: plan.id, ...(off ? { coupon: off.code } : {}) });
      if (r) { setUser({ ...(user as User), plan: 'premium', premium_until: r.premium_until, unlocked: r.unlocked }); setOff(null); setCode(''); toast('Welcome to Premium!'); reload(); }
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  const applyCode = async () => {
    try {
      const r = await api<{ code: string; kind: string; value: number; premium_until?: string; unlocked?: string[] }>('/premium/coupon', { body: { code } });
      if (r.kind === 'percent') { setOff(r); toast(`${r.value}% off applied.`); }
      else { setUser({ ...(user as User), plan: 'premium', premium_until: r.premium_until, unlocked: r.unlocked }); setCode(''); toast(`${r.value} days of Premium added.`); reload(); }
    } catch (e: any) { setOff(null); toast(e.message, 'err'); }
  };

  return (
    <div className="fade-in">
      <div className="grid items-center gap-10 pt-2 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
        <section>
          <h1 className="h-display text-4xl leading-tight md:text-5xl">{member ? 'Your Premium pass' : 'Get ready for the real thing'}</h1>
          <p className="mb-7 mt-3 max-w-lg text-lg">{member ? 'Everything below is open to you.' : 'Timed drills, mock assessments and scenarios built from problems you have already solved.'}</p>
          <div className="pass foil">
            <span className="pass-shine" aria-hidden />
            <div className="pass-row !items-start"><span className="text-lg">DSA Expedition<br />Premium</span><span className="pass-seal"><PixelIcon name="gem" size={26} /></span></div>
            <div><p className="pass-name">{user?.name}</p><p className="pass-row mt-2"><span>{member ? (s.me.premium_until ? `Valid until ${day(s.me.premium_until)}` : 'Always open') : 'Waiting for you'}</span><span>No. {String(user?.id ?? 0).padStart(5, '0')}</span></p></div>
          </div>
        </section>

        <section className="card p-5 md:p-7" aria-label="Choose a plan">
          <h2 className="h-display mb-4 text-2xl">{member ? 'Add more time' : 'Choose your time'}</h2>
          <div className="plans" role="radiogroup" aria-label="Plan">
            {plans.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={plan.id === p.id} disabled={used(p)} onClick={() => setPicked(p.id)} className="plan-row">
                <span className="plan-dot" aria-hidden />
                <span><span className="block text-lg font-bold">{p.label}</span><span className="text-sm text-muted">{used(p) ? 'Already used' : LENGTH[p.id] || `${p.days} days`}</span></span>
                <span><span className="plan-price block">{rupees(priced(p.amount))}</span><span className="mt-1 block text-right text-sm text-muted">{rupees(Math.round(priced(p.amount) / p.days / 100 * 30) * 100)} a month</span></span>
              </button>
            ))}
          </div>
          <button className="btn-foil foil mt-5" disabled={!s.configured || busy} onClick={buy}>{busy ? 'Opening payment…' : `Pay ${rupees(priced(plan.amount))}`}</button>
          <p className="mt-3 text-sm text-muted">One payment. It never renews by itself. Refunds within 7 days, see the <Link to="/refunds" className="underline">policy</Link>.</p>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); applyCode(); }}>
            <input className="input min-w-0 flex-1 uppercase placeholder:normal-case" placeholder="Have a code?" aria-label="Discount or free-days code" value={code} onChange={(e) => { setCode(e.target.value); setOff(null); }} /><button className="btn-ghost" disabled={!code.trim()}>Apply</button>
          </form>
          {off && <p className="mt-2 text-sm font-bold text-gold">{off.value}% off is applied to the prices above.</p>}
          {!s.configured && <p className="mt-4 text-sm">{user?.role === 'admin' ? <>Payments are off. Add the <code>RAZORPAY_…</code> keys to the server settings, or give Premium by hand in <Link to="/studio/premium" className="text-accent underline">Store Studio</Link>.</> : 'Payments open soon. Codes already work.'}</p>}
          {s.configured && s.mode === 'test' && <p className="mt-3 text-sm text-muted">Test mode: no real money moves.</p>}
        </section>
      </div>

      <h2 className="h-display mb-6 mt-16 text-3xl">What opens up</h2>
      <div className="grid gap-x-6 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
        <Perk title="Pattern drills" body="Four scenarios, a minute each. Name the pattern and see how close you were." to="/drills" open={member}
          view={<div className="w-full max-w-[260px] space-y-3 px-4"><div className="flex items-center justify-between font-bold"><span>Scenario 2 of 4</span><span className="font-mono text-xl text-gold">37s</span></div><div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="foil h-full w-3/5" /></div><p className="rounded-lg border-2 border-gold px-3 py-2 font-semibold">sliding window</p><p className="font-bold text-gold">Spot on</p></div>} />
        <Perk title="Mock assessments" body="Pick the topics and the clock. The real problems stay hidden until you finish." to="/mocks" open={member}
          view={<div className="text-center"><p className="font-mono text-6xl font-bold tabular-nums">90:00</p><div className="mt-4 flex justify-center gap-2">{[1, 2, 3].map((n) => <span key={n} className={`grid h-10 w-10 place-items-center rounded-lg border-2 font-bold ${n === 1 ? 'border-gold text-gold' : 'border-line'}`}>{n}</span>)}</div></div>} />
        <Perk title="New scenarios from your solved problems" body="Turn a problem you know into a fresh story and solve the idea again. Five a day." to="/ai" open={member}
          view={<div className="flex items-center gap-4"><span className="grid h-20 w-20 place-items-center rounded-2xl border-2 border-line"><PixelIcon name="check" size={34} /></span><PixelIcon name="arrow" size={24} className="text-gold" /><span className="foil grid h-20 w-20 place-items-center rounded-2xl text-[#241804]"><PixelIcon name="quill" size={36} /></span></div>} />
        {locked.map((t) => (
          <Perk key={t} title={THEMES[t].name} body={THEMES[t].tagline} view={<div className="h-full w-full [&_svg]:h-full [&_svg]:w-full" data-theme={t}><Scenery theme={t} /></div>}
            action={<button className="btn-ghost justify-self-start" onClick={() => { setPreview(t); window.scrollTo(0, 0); }}>{member ? 'Try it on' : 'Preview for 90 seconds'}</button>} />
        ))}
        <Perk title="Every avatar and decoration" body="Dragons, peacock feathers, eclipses and the rest, for as long as you are a member." to="/cosmetics" open
          view={<div className="flex gap-16"><Avatar id={user?.avatar || 'owl'} deco="imperial-coil" name={user?.name} size={70} /><Avatar id="fox" deco="eclipse" size={70} /></div>} />
      </div>
      <p className="mt-10 max-w-3xl">You also get the exclusive scenario pack, printable <Link to="/sheets" className="text-accent underline">revision sheets</Link> and an exhibition feed with no daily limit. The map, all standard scenarios, the editor, revision and the Arena stay free.</p>

      <StoreSection configured={s.configured} />
      <p className="mt-8 text-sm text-muted">Razorpay handles payments, so we never see your card or UPI details. Scenarios are original practice material, not any company's actual questions. <Link to="/terms" className="underline">Terms</Link></p>
    </div>
  );
}

const Perk = ({ title, body, view, to, open, action }: { title: string; body: string; view: ReactNode; to?: string; open?: boolean; action?: ReactNode }) => (
  <article className="perk">
    <div className="perk-view">{view}</div>
    <div><h3 className="h-display text-xl">{title}</h3><p className="mt-1 text-muted">{body}</p></div>
    {action || (to && open && <Link to={to} className="btn-ghost justify-self-start">Open</Link>)}
  </article>
);
