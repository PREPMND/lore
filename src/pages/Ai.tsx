import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, useApi, useSession, fmtDate } from '../lib';
import type { User } from '../types';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead } from '../components/ui';
import { checkout, rupees } from '../payments';

interface Quota { limit: number; used: number; left: number; bonus: number; plus: boolean; plus_until: string | null; configured: boolean }
interface Scenario { id: number; title: string; source?: string; slug?: string; question_id?: number; created_at: string; body: { title: string; story: string; signature: string; input: string; output: string; constraints: string; examples: { input: string; output: string; explain: string }[] } }

/** "Make a scenario" for a solved-log problem or a bank question: drafts one with AI and opens it. */
export function AiScenarioButton({ source, slug, questionId, className = 'btn-ghost !min-h-8 !py-1 text-xs' }: { source?: string; slug?: string; questionId?: number; className?: string }) {
  const nav = useNavigate(), { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const r = await api<{ id: number }>('/ai/scenario', { body: questionId ? { question_id: questionId } : { source, slug } }); nav(`/ai?id=${r.id}`); }
    catch (e: any) { e.status === 429 || e.status === 403 ? nav(`/ai?limit=1`) : toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return <button className={className} disabled={busy} onClick={go} title="Turn this into a fresh OA-style scenario"><PixelIcon name="quill" size={12} className="mr-1" />{busy ? 'Drafting…' : 'Make a scenario'}</button>;
}

/** Your AI-drafted scenarios (private to you) and today's allowance. */
export default function AiScenarios() {
  const [params] = useSearchParams(), { user, setUser, toast } = useSession();
  const quota = useApi<Quota>('/ai/quota'), list = useApi<Scenario[]>('/ai/scenarios');
  const plus = useApi<{ addons: { id: string; label: string; days: number; amount: number }[]; configured: boolean }>('/premium/status');
  const [open, setOpen] = useState<number | null>(params.get('id') ? +params.get('id')! : null);
  useEffect(() => { if (!open && list.data?.length) setOpen(list.data[0].id); }, [list.data]);
  if ((quota.loading && !quota.data) || (list.loading && !list.data)) return <Loading />;
  if (quota.error) return <ErrorBox msg={quota.error} retry={quota.reload} />;
  const q = quota.data!, items = list.data || [], cur = items.find((s) => s.id === open);
  const addon = plus.data?.addons?.find((a) => a.id === 'ai_plus');
  const hitLimit = params.get('limit') && q.left === 0 && q.bonus === 0;
  const buyPlus = async () => { try { const r = await checkout('/premium/order', { plan: 'ai_plus' }); if (r) { toast('AI Plus is on: 10 scenarios a day.'); quota.reload(); setUser({ ...(user as User) }); } } catch (e: any) { toast(e.message, 'err'); } };

  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="AI scenarios" title="Practise the pattern again" icon="quill" />
      <p className="-mt-3 max-w-2xl text-sm text-muted">Pick a problem from your <Link to="/solves" className="text-accent">solved log</Link> and choose "Make a scenario": you get a fresh OA-style story that tests the same pattern without naming it. Scenarios are private to you.</p>
      <div className="journal flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
        {!q.configured ? <span className="text-muted">AI scenarios aren't switched on yet.</span> : <>
          <span><b className="text-gold">{q.left}</b> of {q.limit} left today{q.plus && <span className="text-muted"> · AI Plus</span>}</span>
          {q.bonus > 0 && <span><b className="text-gold">{q.bonus}</b> bonus credit{q.bonus === 1 ? '' : 's'} from potions</span>}
          {!q.limit && !q.bonus && <span className="text-muted">Included with <Link to="/premium" className="text-accent">Premium</Link> (5 a day).</span>}
        </>}
      </div>
      {hitLimit && q.limit > 0 && !q.plus && addon && plus.data?.configured && (
        <p className="text-xs text-muted">That's today's five. Need more? <button className="text-accent hover:underline" onClick={buyPlus}>AI Plus</button> gives 10 a day for {addon.days} days ({rupees(addon.amount)}).</p>
      )}
      {items.length ? (
        <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <ul className="journal h-fit divide-y divide-line/50 overflow-hidden">{items.map((s) => (
            <li key={s.id}><button onClick={() => setOpen(s.id)} className={`w-full px-4 py-3 text-left hover:bg-surface-2 ${open === s.id ? 'bg-surface-2' : ''}`}>
              <span className="block truncate font-medium">{s.title}</span><span className="text-xs text-muted">{fmtDate(s.created_at)}</span>
            </button></li>
          ))}</ul>
          {cur && (
            <article className="paper p-6 text-ink">
              <p className="text-xs uppercase tracking-widest text-ink-muted">AI-drafted scenario</p>
              <h2 className="h-display mt-1 text-2xl">{cur.body.title}</h2>
              <div className="reading mt-4 space-y-3">{cur.body.story.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
              <p className="mt-4 font-mono text-sm">{cur.body.signature}</p>
              <h3 className="mt-5 font-semibold">Input</h3><p className="text-sm">{cur.body.input}</p>
              <h3 className="mt-3 font-semibold">Output</h3><p className="text-sm">{cur.body.output}</p>
              <h3 className="mt-3 font-semibold">Constraints</h3><p className="whitespace-pre-line text-sm">{cur.body.constraints}</p>
              {cur.body.examples.map((e, i) => <div key={i} className="example mt-4 border-l-2 pl-3 text-sm"><p className="font-semibold">Example {i + 1}</p><p className="font-mono">Input: {e.input}</p><p className="font-mono">Output: {e.output}</p>{e.explain && <p className="text-ink-muted">{e.explain}</p>}</div>)}
              <p className="mt-6 text-xs text-ink-muted">AI-drafted: check the constraints before trusting the examples. Original problem: {cur.question_id ? <Link to={`/questions/${cur.question_id}`} className="underline">open it</Link> : cur.slug}</p>
            </article>
          )}
        </div>
      ) : <p className="journal p-6 text-sm text-muted">No AI scenarios yet. Open your <Link to="/solves" className="text-accent">solved log</Link> and choose "Make a scenario" on any problem.</p>}
    </div>
  );
}

/**
 * The rare potion. The server decides (secure randomness, one roll per 10 minutes, at most one a week, verified
 * accounts only); the browser only asks occasionally and shows whatever token it gets.
 */
export function PotionDrop() {
  const { user, setUser, toast } = useSession(), loc = useLocation();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    if (!user?.email_verified) return;
    let last = 0; try { last = +(localStorage.getItem('potion-roll') || 0); } catch { /* storage unavailable */ }
    if (Date.now() - last < 10 * 60e3) return;
    try { localStorage.setItem('potion-roll', String(Date.now())); } catch { /* storage unavailable */ }
    api<{ token?: string }>('/ai/potion/roll', { method: 'POST' }).then((r) => r.token && setToken(r.token)).catch(() => {});
  }, [loc.pathname, user?.email_verified]);
  useEffect(() => { if (!token) return; const t = setTimeout(() => setToken(null), 110e3); return () => clearTimeout(t); }, [token]);
  if (!token) return null;
  const claim = async () => {
    const t = token; setToken(null);
    try { const r = await api<{ bonus: number }>('/ai/potion/claim', { body: { token: t } }); setUser({ ...(user as User), ai_bonus: r.bonus }); toast('You caught a rare potion! +1 free AI scenario.'); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  return (
    <button className="potion-drop" onClick={claim} aria-label="A rare potion appeared: catch it for a free AI scenario" title="A rare potion! Catch it">
      <svg viewBox="-20 -40 40 46" width="40" height="46" aria-hidden>
        <ellipse cx="0" cy="-12" rx="18" ry="16" fill="#5ef2b8" opacity=".3" />
        <rect x="-4" y="-32" width="8" height="9" fill="#2a2140" stroke="#cdbfe8" /><circle cx="0" cy="-12" r="12" fill="#2a2140" stroke="#cdbfe8" />
        <path d="M-11.5-10a12 12 0 0 0 23 0z" fill="#5ef2b8" /><rect x="-5" y="-36" width="10" height="5" rx="1.5" fill="#8a5a2b" />
        <circle cx="-3" cy="-6" r="1.4" fill="#fff" /><circle cx="3" cy="-9" r="1.2" fill="#fff" />
      </svg>
    </button>
  );
}
