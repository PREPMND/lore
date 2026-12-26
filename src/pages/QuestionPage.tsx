import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, useApi, useSession, STATUS_META, relDays, fmtDate } from '../lib';
import type { Notes, Progress, Question, Status, Variant } from '../types';
import { Reading } from '../components/Reading';
import { Confirm, Diff, ErrorBox, Loading, StatusPill } from '../components/ui';
import { PixelIcon, type IconName } from '../components/Icons';
import { Scratchpad } from '../components/Scratchpad';
import { WorkspaceDecor, RevealFx } from '../components/ThemeArt';
import { Split } from '../components/Split';
import { ScratchNotes } from '../components/ScratchNotes';

const SOURCE_NAME: Record<string, string> = { leetcode: 'LeetCode', codeforces: 'Codeforces', original: 'Original' };
const NOTE_FIELDS: [keyof Notes, string, string][] = [
  ['observation', 'Key observation', 'The insight that unlocked it'],
  ['pattern', 'Pattern used', 'e.g. monotonic stack, two-pass DP'],
  ['mistakes', 'What I got wrong', 'Off-by-one, wrong invariant, missed edge case…'],
  ['learned', 'What I learned', ''],
  ['remember', 'Remember next time', 'One line for future you'],
];

function useCountdown(target: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!target) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [target]);
  return target ? Math.max(0, target - now) : null;
}

export default function QuestionPage() {
  const { id } = useParams();
  const { toast, user, lite, setLite } = useSession();
  const [wideScreen, setWideScreen] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'), on = () => setWideScreen(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  const [tab, setTab] = useState<'desc' | 'approach' | 'journal' | 'revision' | 'code'>('desc');
  const [params] = useSearchParams();
  const navTo = useNavigate();
  const focus = params.get('focus') === '1'; // wide layout: rail hidden, editor centre stage, problem in a drawer
  const [drawer, setDrawer] = useState(true);
  // true full screen: browser chrome gone, workspace in focus mode
  const [isFull, setIsFull] = useState(!!document.fullscreenElement);
  useEffect(() => { const on = () => setIsFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', on); return () => document.removeEventListener('fullscreenchange', on); }, []);
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await document.documentElement.requestFullscreen(); if (!focus) navTo(`/questions/${id}?focus=1`); }
    } catch { toast('Full screen is not available in this browser.', 'err'); }
  };
  useEffect(() => {
    if (!focus) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement)?.closest?.('.cm-editor')) navTo(`/questions/${id}`); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [focus, id]);
  const { data, error, status: errStatus, loading, reload, setData } = useApi<{ question: Question; variants: Variant[]; progress: Progress; attempts: any[]; collections: any[]; reveal_minutes: number }>(`/questions/${id}`, [id]);
  const [vi, setVi] = useState(0);
  const [view, setView] = useState<'scenario' | 'canonical'>('scenario');
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [revealFx, setRevealFx] = useState(false);
  const [showApproach, setShowApproach] = useState(false);
  const [notes, setNotes] = useState<Notes>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => { if (data) { setNotes(data.progress.notes || {}); setDirty(false); } }, [data?.question.id]);
  const p = data?.progress, hasVariants = !!data?.variants.length;
  const revealed = !hasVariants || !!p?.revealed_at;
  const started = p?.started_at ? new Date(p.started_at.replace(' ', 'T') + 'Z').getTime() : null;
  const remaining = useCountdown(!revealed && started != null ? started + (data?.reveal_minutes ?? 10) * 60000 : null);

  const update = async (body: any, msg?: string) => {
    try {
      const prog = await api<Progress>(`/questions/${id}/progress`, { body });
      setData({ ...data!, progress: prog });
      if (msg) toast(msg);
    } catch (e: any) { toast(e.message, 'err'); }
  };
  useEffect(() => { if (remaining === 0 && !revealed) update({ reveal: true }, 'Timer reached — canonical problem revealed.'); }, [remaining === 0]);

  if (loading && !data) return <Loading />;
  if (errStatus === 402) return (
    <div className="mx-auto max-w-xl py-16 text-center fade-in">
      <span className="premium-gem mx-auto"><PixelIcon name="gem" size={40} /></span>
      <p className="eyebrow mt-6">Premium exclusive</p>
      <h1 className="h-display mt-2 text-3xl">This quest is part of the exclusive OA pack</h1>
      <p className="mt-3 text-muted">Detailed, original scenarios for patterns that come up often in interviews and online assessments. Premium is ₹200 a month, and everything else stays free.</p>
      <div className="mt-6 flex justify-center gap-2"><Link to="/premium" className="btn-primary">See Premium</Link><Link to="/questions" className="btn-ghost">Back to the quest log</Link></div>
    </div>
  );
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { question: q, variants, attempts, collections } = data!;
  const v = variants[vi];
  const showScenario = hasVariants && (!revealed || view === 'scenario');
  const mmss = remaining != null ? `${Math.floor(remaining / 60000)}:${String(Math.floor(remaining / 1000) % 60).padStart(2, '0')}` : '';

  const revise = async (outcome: string) => {
    try { const r = await api(`/questions/${id}/revise`, { body: { outcome } }); toast(`Revision logged. Next review in ${r.next_in_days} day${r.next_in_days > 1 ? 's' : ''}.`); reload(); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  const toggleCol = async (c: any) => {
    try {
      if (c.has) await api(`/collections/${c.id}/questions/${q.id}`, { method: 'DELETE' });
      else await api(`/collections/${c.id}/questions`, { body: { question_id: q.id } });
      setData({ ...data!, collections: collections.map((x) => (x.id === c.id ? { ...x, has: c.has ? 0 : 1 } : x)) });
      toast(c.has ? `Removed from ${c.name}` : `Added to ${c.name}`);
    } catch (e: any) { toast(e.message, 'err'); }
  };

  const TABS: [typeof tab, string][] = [['desc', 'Description'], ['approach', 'Hints & approach'], ['journal', 'Journal'], ['revision', 'Revision']];
  // the stub comes from the first scenario's signature, falling back to the canonical one
  // starter code comes from what is being read: the scenario's admin template / signature, else the canonical one
  const src = showScenario ? v : q;
  const signature = src?.io_desc || variants.find((x) => /\(/.test(x.io_desc || ''))?.io_desc || q.io_desc;
  const templates = (src?.templates && Object.keys(src.templates).length ? src.templates : q.templates) || {};
  const TAB_ICON: Record<string, IconName> = { desc: 'tome', approach: 'lens', journal: 'quill', revision: 'hourglass', code: 'compass' };
  const RESULT_ICON: Record<string, IconName> = { solved_independent: 'star', solved_hints: 'lantern', viewed_solution: 'lens', attempted: 'flame' };
  const solvedish = p?.status === 'solved_independent' || p?.status === 'solved_hints' || p?.status === 'mastered';

  return (
    <div className={`workspace fade-in ${focus ? 'is-focus' : ''}`}>
      {/* top bar: where you are, what this is, the few actions that matter */}
      <header className="workspace-bar">
        <Link to="/questions" className="btn-ghost !min-h-8 !px-2.5 !text-xs" title="Back to the quest log"><PixelIcon name="chevronL" size={12} /> Quest log</Link>
        <div className="ws-title min-w-0 flex-1">
          <p className="truncate text-[11px] uppercase tracking-[0.2em] text-muted">{showScenario ? `Scenario ${vi + 1} of ${variants.length} · pattern ${revealed ? 'revealed' : 'hidden'}` : `${q.topic || 'Unassigned'} · ${SOURCE_NAME[q.source] || q.source}`}</p>
          <h1 className="h-display truncate text-xl leading-tight md:text-2xl">{showScenario ? v.title : q.title}</h1>
        </div>
        <Diff d={q.difficulty} />
        <StatusPill s={p?.status ?? null} imported={p?.imported_accepted} />
        {!revealed ? (
          <button className="reveal-btn btn-ghost !min-h-8 !text-xs" onClick={() => setConfirmReveal(true)} title="Show the canonical problem, source and pattern">
            Reveal{remaining != null && remaining > 0 && <span className="font-mono text-muted"> · {mmss}</span>}
          </button>
        ) : q.source_url && <a href={q.source_url} target="_blank" rel="noreferrer" className="btn-primary !min-h-8 !text-xs">Solve on {SOURCE_NAME[q.source] || 'source'} ↗</a>}
        {focus && <button className="btn-ghost !min-h-8 !text-xs max-lg:!hidden" onClick={() => setDrawer(!drawer)} aria-pressed={drawer}>{drawer ? 'Hide problem' : 'Show problem'}</button>}
        <button className="btn-ghost !min-h-8 !px-2.5 !text-xs" onClick={toggleFull} title={isFull ? 'Exit full screen' : 'Full screen'} aria-pressed={isFull}>{isFull ? '⤡ Exit full screen' : '⤢ Full screen'}</button>
        <Link to={focus ? `/questions/${id}` : `/questions/${id}?focus=1`} className={`ws-focus ${focus ? 'btn-primary !min-h-8 !text-xs' : 'btn-ghost !min-h-8 !text-xs'}`} title={focus ? 'Back to the normal layout (Esc)' : 'Hide the sidebar: editor centre stage'}>{focus ? 'Exit wide' : 'Wide'}</Link>
        <button className={`btn-ghost !min-h-8 !px-2.5 !text-xs ${lite ? '!border-gold !text-gold' : ''}`} aria-pressed={lite} onClick={() => setLite(!lite)} title="Focus mode: no decorations or effects, plain colours">Focus</button>
        {user?.role === 'admin' && <Link to={`/studio/q/${id}`} className="btn-ghost !min-h-8 !px-2.5 !text-xs" title="Edit in Studio"><PixelIcon name="quill" size={12} /></Link>}
      </header>

      <WorkspaceSplit wide={wideScreen} focus={focus} drawer={drawer} reading={
        <section className={`workspace-pane h-full ${focus && !drawer ? 'lg:invisible' : ''}`}>
          <nav className="workspace-tabs" role="tablist">
            {TABS.map(([k, l], i) => [
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><PixelIcon name={TAB_ICON[k]} size={13} className="mr-1.5 inline -mt-0.5" />{l}{k === 'revision' && p?.revision_due ? <span className="ml-1.5 text-danger">●</span> : null}</button>,
              i === 0 && <button key="code" role="tab" aria-selected={tab === 'code'} onClick={() => setTab('code')} className="lg:!hidden"><PixelIcon name="quill" size={13} className="mr-1.5 inline -mt-0.5" />Code</button>,
            ])}
          </nav>
          <div className="scroll-theme min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
            {tab === 'desc' && (
              <>
                {(hasVariants) && (
                  <div className="mb-4 flex flex-wrap items-center gap-1.5">
                    {variants.map((x, i) => <button key={x.id} onClick={() => { setVi(i); setView('scenario'); }} className={`chip ${showScenario && vi === i ? '!border-gold !text-text' : 'hover:text-text'}`}>Scenario {i + 1}</button>)}
                    {revealed && <button onClick={() => setView('canonical')} className={`chip ${!showScenario ? '!border-gold !text-text' : 'hover:text-text'}`}>Canonical</button>}
                    {!revealed && <span className="ml-1 text-xs text-muted">Canonical unlocks on reveal{remaining != null && remaining > 0 ? ` (${mmss})` : ''}</span>}
                  </div>
                )}
                <article className="paper p-6 md:p-8">
                  {showScenario ? <Reading doc={v} key={v.id} /> : (q as any).text_removed
                    ? <div><h2 className="h-display text-2xl">{q.title}</h2><p className="reading mt-3">The original statement belongs to {SOURCE_NAME[q.source] || 'its source'}, so read it there. The scenarios here are our own version of the same idea.</p>{q.source_url && <a className="btn-primary mt-5 inline-flex" href={q.source_url} target="_blank" rel="noreferrer">Read it on {SOURCE_NAME[q.source] || 'the source'} ↗</a>}</div>
                    : <Reading doc={q} key={q.id} />}
                  {!q.source_url && revealed && <p className="mt-8 text-xs text-ink-muted">This question has no external link. Solve it in the editor, then record your result.</p>}
                </article>
                {revealed && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {q.topic_slug && <Link to={`/topics/${q.topic_slug}`} className="chip hover:text-text">{q.topic}</Link>}
                    {q.related?.map((r) => <Link key={r.slug} to={`/topics/${r.slug}`} className="chip hover:text-text">{r.name}</Link>)}
                    {q.tags.map((t) => <Link key={t} to={`/questions?q=${encodeURIComponent(t)}`} className="chip hover:text-text">#{t}</Link>)}
                  </div>
                )}
              </>
            )}

            {tab === 'approach' && (
              <div className="space-y-5">
                {!revealed ? <p className="card p-5 text-sm text-muted">Approach notes unlock after you reveal the canonical problem. Hints for the scenario are at the bottom of its description.</p>
                  : !(q.approach || q.time_c) ? <p className="card p-5 text-sm text-muted">No approach notes have been written for this question yet.</p>
                  : !showApproach ? (
                    <div className="card p-6 text-center">
                      <p className="h-display text-lg">Spoiler ahead</p>
                      <p className="mt-1 text-sm text-muted">Try the hints first. Opening the approach is recorded only if you choose to mark it.</p>
                      <button className="btn-primary mt-4" onClick={() => setShowApproach(true)}>Show approach</button>
                    </div>
                  ) : (
                    <article className="paper fade-in p-6 md:p-8">
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">Approach</h3>
                      <p className="reading whitespace-pre-line">{q.approach}</p>
                      {(q.time_c || q.space_c) && <p className="mt-4 text-sm"><span className="text-ink-muted">Time</span> <code className="code">{q.time_c || '—'}</code> <span className="ml-4 text-ink-muted">Space</span> <code className="code">{q.space_c || '—'}</code></p>}
                      {!solvedish && p?.status !== 'viewed_solution' && <button className="mt-5 text-xs text-ink-muted underline" onClick={() => update({ status: 'viewed_solution' }, 'Marked as “peeked”.')}>Mark that I looked at the solution</button>}
                    </article>
                  )}
                {q.hints?.length > 0 && revealed && <article className="paper p-6"><Reading doc={{ statement: '', examples: [], hints: q.hints }} /></article>}
              </div>
            )}

            {tab === 'journal' && (
              <div className="space-y-4">
                {NOTE_FIELDS.map(([k, label, ph]) => (
                  <label key={k} className="block"><span className="label">{label}</span>
                    <textarea rows={3} className="input resize-y" placeholder={ph} value={notes[k] || ''} onChange={(e) => { setNotes({ ...notes, [k]: e.target.value }); setDirty(true); }} />
                  </label>
                ))}
                <button className="btn-primary" disabled={!dirty} onClick={async () => { await update({ notes }, 'Journal saved'); setDirty(false); }}>{dirty ? 'Save journal' : 'Saved'}</button>
              </div>
            )}

            {tab === 'revision' && (
              <div className="space-y-5">
                <section className="card p-5">
                  <p className="label">Revision</p>
                  <p className="text-sm">{p?.revision_due ? <>Next review <span className="text-gold">{relDays(p.revision_due)}</span> ({fmtDate(p.revision_due)}) · interval {p.revision_interval} days</> : <span className="text-muted">Not scheduled. Marking it solved schedules the first review in 3 days.</span>}</p>
                  <p className="mt-4 text-xs text-muted">How did this revision go?</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[['clean', 'Clean'], ['struggled', 'Struggled'], ['failed', 'Failed']].map(([k, l]) => <button key={k} className="btn-ghost" onClick={() => revise(k)}>{l}</button>)}
                  </div>
                  <button className="mt-4 text-xs text-muted hover:text-text" onClick={() => update({ flag: !p?.revision_due }, p?.revision_due ? 'Removed from the revision queue' : 'Due for revision today')}>{p?.revision_due ? 'Remove from revision queue' : 'Add to revision today'}</button>
                  {attempts.length > 0 && <ul className="mt-4 space-y-1 border-t border-line/50 pt-3 text-xs text-muted">{attempts.slice(0, 8).map((a) => <li key={a.id} className="flex justify-between"><span className="capitalize">{a.outcome}</span><span>{fmtDate(a.at)}</span></li>)}</ul>}
                </section>
                <section className="card p-5">
                  <p className="label">Collections</p>
                  {collections.length ? collections.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm"><input type="checkbox" className="accent-[var(--accent)]" checked={!!c.has} onChange={() => toggleCol(c)} />{c.name}</label>
                  )) : <p className="text-sm text-muted"><Link className="text-accent" to="/collections">Create a collection</Link> to group questions.</p>}
                </section>
                {!!p?.imported_accepted && <p className="text-xs text-muted">An accepted submission was synced from your linked account. It is shown separately and doesn't count as solving it on your own.</p>}
              </div>
            )}

            {tab === 'code' && !wideScreen && createPortal(
              <div className="editor-sheet" role="dialog" aria-label="Code editor">
                <div className="editor-sheet-bar"><span className="min-w-0 flex-1 truncate font-semibold">{showScenario ? v.title : q.title}</span><button className="btn-primary !min-h-9 !py-1 text-sm" onClick={() => setTab('desc')}>Done</button></div>
                <div className="min-h-0 flex-1"><Scratchpad key={q.id} fill questionId={q.id} initial={p?.code} initialLang={p?.code_lang} sourceUrl={revealed ? q.source_url : undefined} signature={signature} templates={templates} hideName={showScenario} /></div>
              </div>, document.body)}
          </div>
        </section>
      } coding={wideScreen &&
        <section className="workspace-pane h-full">
          <Split dir="y" storageKey="dsa-split-editor-v2" initial={0.86} min={0.35} max={0.95} label="Resize the editor and the notes" className="min-h-0 flex-1"
            first={<Scratchpad key={q.id} fill questionId={q.id} initial={p?.code} initialLang={p?.code_lang} sourceUrl={revealed ? q.source_url : undefined} signature={signature} templates={templates} hideName={showScenario} />}
            second={<ScratchNotes key={q.id} id={q.id} />} />
          <div className="workspace-result">
            <span className="text-xs text-muted">How did it go?</span>
            {([['solved_independent', 'Solved alone'], ['solved_hints', 'With hints'], ['viewed_solution', 'Peeked'], ['attempted', 'Not yet']] as [Exclude<Status, null>, string][]).map(([s, l]) => (
              <button key={s} aria-pressed={p?.status === s} onClick={() => update({ status: p?.status === s ? null : s }, p?.status === s ? 'Status cleared' : `Recorded: ${STATUS_META[s].label}`)}
                className={`result-btn ${p?.status === s ? 'is-on' : ''}`}><PixelIcon name={RESULT_ICON[s]} size={12} className="mr-1.5 inline -mt-0.5" />{l}</button>
            ))}
          </div>
        </section>
      } />

      <WorkspaceDecor />
      <Confirm open={confirmReveal} onClose={() => setConfirmReveal(false)} title="Reveal the canonical problem?" confirm="Reveal"
        body="You'll see the original title, source link, topic and tags. Stay with the scenario longer if you want to practise recognising the pattern yourself." onYes={() => { setRevealFx(true); update({ reveal: true }); }} />
      {revealFx && <RevealFx onDone={() => setRevealFx(false)} />}
    </div>
  );
}

/** Desktop: statement and editor side by side with a draggable divider (the wide layout keeps its drawer). Phones: one column. */
function WorkspaceSplit({ wide, focus, drawer, reading, coding }: { wide: boolean; focus: boolean; drawer: boolean; reading: ReactNode; coding: ReactNode }) {
  if (!wide) return <div className="workspace-split relative">{reading}</div>;
  if (focus) return <div className={`workspace-split relative ${drawer ? 'is-drawer' : 'no-drawer'}`}>{reading}{coding}</div>;
  return <Split dir="x" storageKey="dsa-split-workspace" initial={0.5} min={0.28} max={0.72} label="Resize the statement and the editor" className="workspace-split relative" first={reading} second={coding} />;
}
