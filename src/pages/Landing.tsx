import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi } from '../lib';
import { PixelIcon, type IconName } from '../components/Icons';
import { Reading } from '../components/Reading';
import { rupees } from '../payments';
import { VERDICT, type Verdict } from './Drills';

export interface Site { owner: string; email: string; phone: string; address: string; questions: number; scenarios: number; patterns: number; plans: { id: string; label: string; days: number; amount: number }[] }
interface Item { token: string; title: string; scenario: string; statement: string }
interface Answer { verdict: Verdict; pattern: string; summary: string; topic: string | null }

export const SiteFooter = () => (
  <footer className="mx-auto mt-16 flex max-w-6xl flex-wrap justify-center gap-x-5 gap-y-2 border-t border-line/50 px-5 py-8 text-sm text-muted">
    {[['/terms', 'Terms'], ['/privacy', 'Privacy'], ['/refunds', 'Refunds'], ['/contact', 'Contact']].map(([to, l]) => <Link key={to} to={to} className="hover:text-text">{l}</Link>)}
    <a href="/practice" className="hover:text-text">Practice scenarios</a>
    <p className="w-full text-center text-xs">Original practice material. Not affiliated with LeetCode, Codeforces or any company.</p>
  </footer>
);
export const SiteHeader = () => (
  <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5">
    <Link to="/" className="flex items-center gap-2"><PixelIcon name="peaks" size={24} className="text-accent" /><span className="h-display text-lg">DSA Expedition</span></Link>
    <nav className="flex items-center gap-2"><Link to="/login" className="btn-ghost !min-h-9 !py-1 text-sm">Sign in</Link><Link to="/login?new=1" className="btn-primary !min-h-9 !py-1 text-sm max-sm:hidden">Start free</Link></nav>
  </header>
);

const WHY: [IconName, string, string][] = [
  ['target', 'Spot the pattern', 'Assessments hide a familiar idea inside a long story. Practise finding it before you write code.'],
  ['tome', 'Scenarios, not titles', 'Realistic context, an exact signature and strict limits. The original problem stays hidden until you reveal it.'],
  ['hourglass', 'Remember what you solved', 'Solved problems come back for review before you forget them.'],
  ['banner', 'Know where you stand', 'A readiness report by pattern shows what is strong, what is weak and what to solve next.'],
];

/** What signed-out visitors see first: one idea, a drill they can try without an account, then plans. */
export default function Landing() {
  const { data: site } = useApi<Site>('/public/site');
  return (
    <div className="site-page fade-in min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5">
        <section className="grid items-start gap-8 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12 lg:pt-12">
          <div>
            <h1 className="h-display text-4xl leading-[1.08] md:text-6xl">Know the pattern before you write the code.</h1>
            <p className="mt-5 max-w-lg text-lg text-muted">DSA practice written the way online assessments ask it: long stories, hidden ideas, strict limits.</p>
            <div className="mt-7 flex flex-wrap gap-3"><Link to="/login?new=1" className="btn-primary">Create a free account</Link><a href="/practice" className="btn-ghost">Read some scenarios</a></div>
            {site && <p className="mt-6 text-sm text-muted">{site.questions} problems, {site.scenarios} scenarios, {site.patterns} patterns. The core is free.</p>}
          </div>
          <FreeDrill />
        </section>

        <section className="mt-16 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {WHY.map(([icon, t, b]) => <div key={t} className="flex gap-4"><PixelIcon name={icon} size={22} className="mt-1 shrink-0 text-accent" /><div><h2 className="h-display text-xl">{t}</h2><p className="mt-1 text-muted">{b}</p></div></div>)}
        </section>

        {site && (
          <section className="mt-16">
            <h2 className="h-display text-3xl">Free to use. Premium when you are close to interviews.</h2>
            <p className="mt-2 max-w-2xl text-muted">The map, every standard scenario, the editor, revision and the Arena stay free. Premium adds timed pattern drills, mock assessments, AI scenarios, exclusive packs and every theme.</p>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {site.plans.map((p) => <div key={p.id} className={`card p-5 ${p.id === 'placement' ? '!border-gold/60' : ''}`}><p className="font-semibold">{p.label}</p><p className="h-display mt-1 text-4xl">{rupees(p.amount)}</p><p className="mt-1 text-sm text-muted">{p.days} days. One payment, no auto-renewal.</p></div>)}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

/** Three scenarios, a minute each, no account needed. */
function FreeDrill() {
  const [set, setSet] = useState<{ seconds: number; items: Item[] } | null>(null);
  const [i, setI] = useState(0), [left, setLeft] = useState(60), [guess, setGuess] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null), [done, setDone] = useState<Answer[]>([]);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const sending = useRef(false);
  const item = set?.items[i];

  const start = async () => {
    setBusy(true); setErr('');
    try { const s = await api('/public/drill', { method: 'POST' }); setSet(s); setI(0); setDone([]); setAnswer(null); setGuess(''); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const submit = async (g: string) => {
    if (!item || answer || sending.current) return;
    sending.current = true; setErr('');
    try { const a = await api<Answer>('/public/drill/answer', { body: { token: item.token, guess: g } }); setAnswer(a); setDone((d) => [...d, a]); }
    catch (e: any) { setErr(e.message); } finally { sending.current = false; }
  };
  useEffect(() => {
    if (!set || answer || i >= set.items.length) return;
    const end = Date.now() + set.seconds * 1000; setLeft(set.seconds);
    const t = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s) { clearInterval(t); submit(''); } }, 250);
    return () => clearInterval(t);
  }, [set, i, !!answer]);

  if (!set) return (
    <section id="drill" className="card p-6 md:p-8">
      <PixelIcon name="target" size={30} className="text-gold" />
      <h2 className="h-display mt-3 text-2xl">Try it now, no account</h2>
      <p className="mt-2 text-muted">Three scenarios. One minute each. Type the pattern you would use.</p>
      <button className="btn-primary mt-5" onClick={start} disabled={busy}>{busy ? 'Getting scenarios…' : 'Start the free drill'}</button>
      {err && <p className="mt-3 text-sm text-danger" role="alert">{err}</p>}
    </section>
  );
  if (i >= set.items.length) {
    const spot = done.filter((d) => d.verdict === 'spot_on').length;
    return (
      <section id="drill" className="card p-6 md:p-8">
        <h2 className="h-display text-2xl">{spot} of {done.length} spot on</h2>
        <ul className="mt-4 space-y-2 text-sm">{done.map((d, k) => <li key={k} className="flex flex-wrap items-center gap-2"><span className={`chip ${VERDICT[d.verdict].tone}`}>{VERDICT[d.verdict].label}</span>{d.pattern}</li>)}</ul>
        <p className="mt-4 text-muted">A free account gives you every standard scenario and a report of the patterns you are weak in.</p>
        <div className="mt-5 flex flex-wrap gap-2"><Link to="/login?new=1" className="btn-primary">Create a free account</Link><button className="btn-ghost" onClick={start} disabled={busy}>Try again</button></div>
      </section>
    );
  }
  return (
    <section id="drill" className="card p-5 md:p-6">
      <div className="mb-3 flex items-center justify-between text-sm text-muted"><span>Scenario {i + 1} of {set.items.length}</span>{!answer && <span className={`font-mono text-lg ${left <= 10 ? 'text-danger' : 'text-gold'}`}>{left}s</span>}</div>
      <article className="paper max-h-[46vh] overflow-y-auto p-5 text-ink"><h2 className="h-display mb-3 text-xl">{item!.title}</h2><Reading doc={{ scenario: item!.scenario, statement: item!.statement, examples: [], hints: [] }} /></article>
      {!answer ? (
        <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); submit(guess); }}>
          <input className="input flex-1" aria-label="Your guess" placeholder="For example: sliding window" maxLength={200} value={guess} onChange={(e) => setGuess(e.target.value)} />
          <button className="btn-primary" disabled={!guess.trim()}>Check</button>
        </form>
      ) : (
        <div className="mt-4" aria-live="polite">
          <span className={`chip !px-3 !py-1 text-sm font-semibold ${VERDICT[answer.verdict].tone}`}>{VERDICT[answer.verdict].label}</span>
          <p className="h-display mt-2 text-xl">{answer.pattern}</p><p className="mt-1 text-sm">{answer.summary}</p>
          <button className="btn-primary mt-4" onClick={() => { setAnswer(null); setGuess(''); setI(i + 1); }}>{i + 1 < set.items.length ? 'Next scenario' : 'See my result'}</button>
        </div>
      )}
      {err && <p className="mt-3 text-sm text-danger" role="alert">{err} {!answer && left === 0 && <button className="underline" onClick={start}>Start again</button>}</p>}
    </section>
  );
}
