import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead } from '../components/ui';
import { Reading } from '../components/Reading';

export type Verdict = 'spot_on' | 'close' | 'partial' | 'off' | 'timeout';
interface Item { index: number; title: string; scenario: string; statement: string }
interface Reveal { question_id: number; title: string; difficulty: string; source_url: string; topic: { slug: string; name: string } | null; pattern: { id: string; name: string; summary: string; aliases: string[] }; approach: string }
interface Result { verdict: Verdict; why: string; judged_by: string; seconds: number; done: boolean; reveal: Reveal }
interface Summary { stats: { id: string; name: string; n: number; spot: number; near: number }[]; total: { n: number; spot: number | null; secs: number | null }; pool: number; ai: boolean; seconds: number }

export const VERDICT: Record<Verdict, { label: string; tone: string; icon: 'star' | 'spark' | 'lens' | 'flame' | 'hourglass' }> = {
  spot_on: { label: 'Spot on', tone: 'text-gold border-gold/60', icon: 'star' },
  close: { label: 'Close', tone: 'text-accent border-accent/60', icon: 'spark' },
  partial: { label: 'Partly there', tone: 'text-text border-line', icon: 'lens' },
  off: { label: 'Not quite', tone: 'text-danger border-danger/60', icon: 'flame' },
  timeout: { label: "Time's up", tone: 'text-muted border-line', icon: 'hourglass' },
};

/** Pattern drills: four scenarios, a minute each, name the pattern in your own words. Premium. */
export default function DrillsPage() {
  const { user } = useSession();
  const { data, error, loading, reload } = useApi<Summary>('/drills');
  const [set, setSet] = useState<{ id: number; seconds: number; items: Item[] } | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const { toast } = useSession();

  if (error?.includes('Premium') || (user && user.plan !== 'premium' && !data && !loading)) return <Locked />;
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load drills.'} retry={reload} />;

  const start = async () => {
    setBusy(true);
    try { setSet(await api('/drills/start', { method: 'POST' })); setResults([]); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  const finish = () => { setSet(null); setResults([]); reload(); };

  if (set) return <DrillRun set={set} results={results} setResults={setResults} onFinish={finish} onAgain={start} />;

  const t = data.total, acc = t.n ? Math.round(((t.spot || 0) / t.n) * 100) : 0;
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Practice" title="Pattern drills" icon="target" />
      <section className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-lg font-semibold">Four scenarios. A minute each. Name the pattern.</p>
          <p className="text-sm text-muted">Spotting the pattern under a long story is the first thing an OA tests. Type it in your own words; you'll see how close you were, then what it is and why.</p>
        </div>
        <button className="btn-primary !min-h-11 !px-6" onClick={start} disabled={busy || data.pool < 4}>{busy ? 'Shuffling…' : 'Start a drill'}</button>
      </section>
      {data.pool < 4 && <p className="text-sm text-muted">Drills need at least four questions with scenarios.</p>}

      {t.n > 0 && (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <section className="card grid grid-cols-3 gap-2 p-4 text-center">
            <div><p className="label !mb-1">Answered</p><p className="h-display text-2xl tabular-nums">{t.n}</p></div>
            <div><p className="label !mb-1">Spot on</p><p className="h-display text-2xl tabular-nums">{acc}%</p></div>
            <div><p className="label !mb-1">Avg time</p><p className="h-display text-2xl tabular-nums">{t.secs ? `${Math.round(t.secs)}s` : '—'}</p></div>
          </section>
          <section className="card p-4">
            <h2 className="mb-3 text-sm font-semibold">By pattern (weakest first)</h2>
            <ul className="space-y-2 text-sm">
              {data.stats.slice(0, 8).map((s) => (
                <li key={s.id} className="space-y-1">
                  <div className="flex justify-between gap-2"><span className="min-w-0 truncate">{s.name}</span><span className="tabular-nums text-muted">{s.spot}/{s.n}</span></div>
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="bg-gold" style={{ width: `${(s.spot / s.n) * 100}%` }} /><div className="bg-accent/60" style={{ width: `${(s.near / s.n) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

function Locked() {
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Practice" title="Pattern drills" icon="target" />
      <section className="card space-y-3 p-6 text-center">
        <PixelIcon name="gem" size={22} className="mx-auto text-gold" />
        <p className="text-lg font-semibold">Pattern drills come with Premium</p>
        <p className="mx-auto max-w-md text-sm text-muted">Four OA-style scenarios, a minute each: name the pattern, see how close you were, and learn the idea in plain words.</p>
        <Link to="/premium" className="btn-primary inline-flex">See Premium</Link>
      </section>
    </div>
  );
}

function DrillRun({ set, results, setResults, onFinish, onAgain }: { set: { id: number; seconds: number; items: Item[] }; results: Result[]; setResults: (r: Result[]) => void; onFinish: () => void; onAgain: () => void }) {
  const { toast } = useSession();
  const i = results.length, item = set.items[Math.min(i, set.items.length - 1)];
  const [guess, setGuess] = useState('');
  const [left, setLeft] = useState(set.seconds);
  const [showing, setShowing] = useState<Result | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const done = results.length === set.items.length && !showing;

  const submit = async (g: string) => {
    if (sending || showing) return;
    setSending(true);
    try {
      const r = await api<Result>(`/drills/${set.id}/answer`, { body: { index: i, guess: g } });
      setShowing(r);
    } catch (e: any) { toast(e.message, 'err'); } finally { setSending(false); }
  };
  useEffect(() => {
    if (showing || done) return;
    setLeft(set.seconds); setGuess(''); input.current?.focus();
    const end = Date.now() + set.seconds * 1000;
    const t = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s) { clearInterval(t); submit(''); } }, 250);
    return () => clearInterval(t);
  }, [i, showing === null]);
  const next = () => { if (showing) { setResults([...results, showing]); setShowing(null); } };

  if (done) {
    const spot = results.filter((r) => r.verdict === 'spot_on').length;
    return (
      <div className="fade-in mx-auto max-w-3xl space-y-5">
        <PageHead eyebrow="Pattern drills" title={`${spot} of ${results.length} spot on`} icon="target" />
        <section className="card divide-y divide-line/50">
          {results.map((r, k) => (
            <div key={k} className="flex flex-wrap items-center gap-3 p-4">
              <span className={`chip !py-1 ${VERDICT[r.verdict].tone}`}><PixelIcon name={VERDICT[r.verdict].icon} size={11} />{VERDICT[r.verdict].label}</span>
              <span className="min-w-0 flex-1"><Link to={`/questions/${r.reveal.question_id}`} className="font-semibold hover:text-accent">{r.reveal.title}</Link><span className="block text-xs text-muted">{r.reveal.pattern.name}{r.reveal.topic ? ` · ${r.reveal.topic.name}` : ''}</span></span>
            </div>
          ))}
        </section>
        <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={onAgain}>Another drill</button><button className="btn-ghost" onClick={onFinish}>Done</button></div>
      </div>
    );
  }

  const pct = (left / set.seconds) * 100;
  return (
    <div className="fade-in mx-auto max-w-3xl space-y-4">
      <div className="workspace-bar flex flex-wrap items-center gap-3 px-4 py-3">
        <button className="text-sm text-muted hover:text-text" onClick={onFinish}>← Drills</button>
        <span className="flex flex-1 justify-center gap-1.5" aria-label={`Question ${i + 1} of ${set.items.length}`}>
          {set.items.map((_, k) => <span key={k} className={`h-2 w-8 rounded-full ${k < i ? 'bg-gold' : k === i ? 'bg-accent' : 'bg-surface-2'}`} />)}
        </span>
        {!showing && <span className={`font-mono text-lg tabular-nums ${left <= 10 ? 'text-danger' : 'text-gold'}`} aria-live="polite">{left}s</span>}
      </div>
      {!showing && <div className="h-1 overflow-hidden rounded-full bg-surface-2"><div className={`h-full transition-[width] duration-300 ${left <= 10 ? 'bg-danger' : 'bg-gold'}`} style={{ width: `${pct}%` }} /></div>}

      <article className="paper p-5 text-ink sm:p-6">
        <h2 className="h-display mb-3 text-xl">{item.title}</h2>
        <Reading doc={{ scenario: item.scenario, statement: item.statement, examples: [], hints: [] }} />
      </article>

      {!showing ? (
        <form className="card flex flex-col gap-2 p-4 sm:flex-row" onSubmit={(e) => { e.preventDefault(); submit(guess); }}>
          <input ref={input} className="input flex-1" placeholder="Which pattern? e.g. sliding window, binary search on the answer…" value={guess} maxLength={200} onChange={(e) => setGuess(e.target.value)} aria-label="Your guess" />
          <button className="btn-primary" disabled={sending || !guess.trim()}>{sending ? 'Checking…' : 'Check'}</button>
        </form>
      ) : (
        <section className="card space-y-3 p-5" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip !px-3 !py-1 text-sm font-semibold ${VERDICT[showing.verdict].tone}`}><PixelIcon name={VERDICT[showing.verdict].icon} size={12} />{VERDICT[showing.verdict].label}</span>
            {showing.why && <span className="text-sm text-muted">{showing.why}</span>}
          </div>
          <div>
            <p className="label !mb-1">The pattern</p>
            <p className="h-display text-xl">{showing.reveal.pattern.name}</p>
            <p className="mt-1 text-sm">{showing.reveal.pattern.summary}</p>
            {showing.reveal.pattern.aliases.length > 0 && <p className="mt-1 text-xs text-muted">Also called: {showing.reveal.pattern.aliases.join(', ')}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">The problem:</span>
            <Link to={`/questions/${showing.reveal.question_id}`} className="font-semibold hover:text-accent">{showing.reveal.title}</Link>
            {showing.reveal.topic && <Link to={`/topics/${showing.reveal.topic.slug}`} className="chip hover:text-text">{showing.reveal.topic.name}</Link>}
            <span className="chip">{showing.reveal.difficulty}</span>
          </div>
          {showing.reveal.approach && <p className="text-sm text-muted">{showing.reveal.approach}</p>}
          <button className="btn-primary" onClick={next} autoFocus>{i + 1 < set.items.length ? 'Next scenario →' : 'See results'}</button>
        </section>
      )}
    </div>
  );
}
