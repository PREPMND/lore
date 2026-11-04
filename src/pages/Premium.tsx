import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { User } from '../types';
import { PixelIcon, type IconName } from '../components/Icons';
import { ErrorBox, Loading } from '../components/ui';
import { Vignette } from '../components/ThemeArt';
import { checkout, rupees } from '../payments';
import { StoreSection } from './Store';

interface Status { configured: boolean; keyId: string | null; mode: 'test' | 'live'; plans: { id: string; label: string; days: number; amount: number }[]; me: { premium: boolean; premium_until: string | null } }

const FEATURES: { icon: IconName; title: string; body: string; soon?: boolean }[] = [
  { icon: 'gem', title: 'Exclusive OA scenario pack', body: 'Detailed, original scenarios for the patterns that come up again and again in interviews and online assessments: caches, intervals, top-k, dependency graphs and more, with new ones added regularly.' },
  { icon: 'flame', title: 'Unlimited exhibition feed', body: 'Free accounts browse the feed for 30 minutes a day; Premium has no limit.' },
  { icon: 'crown', title: 'Premium flair', body: 'A gem beside your name on the summit and in the sidebar.' },
  { icon: 'satchel', title: 'Every premium theme and bundle', body: 'All store themes, scenario packs and bundles are included while you are a member.' },
  { icon: 'quill', title: 'AI scenarios for your solved problems', body: 'Turn problems from your solved log into fresh OA-style scenarios to practise the pattern again: 5 a day.' },
  { icon: 'hourglass', title: 'Timed mock OA sets', body: 'A curated set of scenarios on a clock, with the canonical problems revealed only at the end.' },
  { icon: 'ledger', title: 'Printable revision sheets', body: 'Your journal notes, patterns and mistakes per region as a clean PDF before an interview.' },
  { icon: 'crest', title: 'Premium avatars', body: 'A glowing ghost, jack-o\'-lantern, cauldron, grimoire, owl familiar and moon for your profile.' },
];
const day = (s?: string | null) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');

export default function Premium() {
  const { user, setUser, toast } = useSession();
  const { data, error, loading, reload } = useApi<Status>('/premium/status');
  const [busy, setBusy] = useState<string | null>(null);

  const buy = async (plan: string) => {
    setBusy(plan);
    try {
      const r = await checkout('/premium/order', { plan });
      if (r) { setUser({ ...(user as User), plan: 'premium', premium_until: r.premium_until, unlocked: r.unlocked }); toast('Welcome to Premium!'); reload(); }
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(null); }
  };

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const s = data!;
  const monthly = s.plans.find((p) => p.id === 'monthly'), yearly = s.plans.find((p) => p.id === 'yearly');
  const saving = monthly && yearly ? Math.round(100 - (yearly.amount / (monthly.amount * 12)) * 100) : 0;

  return (
    <div className="arena fade-in">
      <section className="premium-hero">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">DSA Expedition Premium</p>
          <h1 className="h-display mt-1 text-4xl md:text-5xl">Practise what actually gets asked.</h1>
          <p className="mt-3 max-w-2xl text-muted">The core of DSA Expedition stays free: the map, the quest log, scenarios, the editor, revision and the Arena. Premium adds an exclusive pack of detailed OA scenarios and supports building the rest.</p>
          {s.me.premium && <p className="premium-active mt-4"><PixelIcon name="crown" size={14} /> You're a member{s.me.premium_until ? ` until ${day(s.me.premium_until)}` : ''}. Thank you!</p>}
        </div>
        <span className="premium-scene"><Vignette icon="gem" big /></span>
      </section>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {[monthly, yearly].filter(Boolean).map((p) => (
          <div key={p!.id} className={`premium-plan ${p!.id === 'yearly' ? 'is-best' : ''}`}>
            {p!.id === 'yearly' && saving > 0 && <span className="premium-ribbon">Save {saving}%</span>}
            <p className="label">{p!.label}</p>
            <p className="mt-1"><span className="h-display text-5xl">{rupees(p!.amount)}</span><span className="text-muted"> / {p!.id === 'yearly' ? 'year' : 'month'}</span></p>
            <p className="mt-2 text-sm text-muted">{p!.days} days of Premium. One-time payment, no auto-renewal. Renewing adds time on top of what's left.</p>
            <button className="btn-primary mt-5 w-full" disabled={!s.configured || !!busy} onClick={() => buy(p!.id)}>
              {busy === p!.id ? 'Opening payment…' : s.me.premium ? 'Extend Premium' : `Get ${p!.label.toLowerCase()} Premium`}
            </button>
          </div>
        ))}
      </div>
      {!s.configured && (
        <p className="journal mt-4 p-4 text-sm text-muted">
          Payments aren't switched on yet. {user?.role === 'admin'
            ? <>Add <code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code> and <code>RAZORPAY_WEBHOOK_SECRET</code> to <code>.env</code> (test keys are free) and restart the server. You can grant Premium by hand in <Link to="/studio/premium" className="text-accent">Studio → Premium</Link>.</>
            : 'Check back soon.'}
        </p>
      )}
      {s.configured && s.mode === 'test' && <p className="mt-3 text-center text-xs text-muted">Test mode: use Razorpay's test cards or UPI. No real money moves.</p>}

      {s.me.premium && (
        <section className="mt-10">
          <h2 className="banner !text-lg"><PixelIcon name="crown" size={15} className="mr-2 inline -mt-1" />Your Premium tools</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            {[['/ai', 'quill', 'AI scenarios', 'Fresh scenarios from your solved problems'], ['/mocks', 'hourglass', 'Mock OAs', 'Timed sets, revealed at the end'], ['/sheets', 'ledger', 'Revision sheets', 'Your notes, ready to print']].map(([to, icon, t, sub]) => (
              <Link key={to} to={to} className="home-tile"><span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name={icon as IconName} size={18} /></span><span className="min-w-0"><span className="h-display block text-lg leading-tight">{t}</span><span className="block truncate text-xs text-muted">{sub}</span></span></Link>
            ))}
          </div>
        </section>
      )}

      <StoreSection configured={s.configured} />

      <h2 className="banner mt-10 !text-lg"><PixelIcon name="gem" size={15} className="mr-2 inline -mt-1" />What's in Premium</h2>
      <div className="mt-3 grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="guild-card">
            <div className="flex items-center gap-3"><span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name={f.icon} size={18} /></span><span className="h-display text-lg leading-tight">{f.title}</span></div>
            <p className="mt-3 text-sm text-muted">{f.body}</p>
            <span className={`mt-auto pt-3 text-xs font-semibold ${f.soon ? 'text-muted' : 'text-gold'}`}>{f.soon ? 'Coming soon' : 'Included now'}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted">Payments are processed by Razorpay; DSA Expedition never sees your card or UPI details. Premium scenarios are original practice material and don't claim to be any company's actual questions.</p>
    </div>
  );
}
