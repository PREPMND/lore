import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, useApi, useSession, ApiError } from '../lib';
import type { Example, Pub, Question, Topic, Variant } from '../types';
import { Reading } from '../components/Reading';
import { Confirm, ErrorBox, Field, Loading, PageHead } from '../components/ui';
import { PubBadge, StudioTabs } from './Studio';
import { PixelIcon } from '../components/Icons';
import { CodeEditor } from '../components/CodeEditor';
import { LANGS, parseSignature, stub, type Lang } from '../stubs';
import { Select } from '../components/Select';

/** Starter code per language, written in a real code editor. Learners start from this instead of a blank page. */
function TemplatesField({ value, onChange, signature, leetcodeSlug }: { value?: Record<string, string>; onChange: (v: Record<string, string>) => void; signature?: string; leetcodeSlug?: string }) {
  const { toast } = useSession();
  const fetchLc = async () => {
    try { const t = await api<Record<string, string>>('/admin/templates/leetcode', { body: { slug: leetcodeSlug } }); onChange({ ...value, ...t }); setGen((g) => g + 1); toast(`Loaded LeetCode's starter code for ${Object.keys(t).length} languages`); }
    catch (e: any) { toast(e.message, 'err'); }
  };
  const [lang, setLang] = useState<Lang>((Object.keys(value || {})[0] as Lang) || 'Python');
  const [gen, setGen] = useState(0); // remount the editor when the text is replaced from outside
  const t = value || {};
  const sig = parseSignature(signature);
  const set = (code: string) => onChange({ ...t, [lang]: code });
  return (
    <div className="rounded-theme border border-line/60">
      <div className="flex flex-wrap items-center gap-1 border-b border-line/60 px-2 pt-2">
        <span className="label !mb-0 mr-2 pl-1">Starter code</span>
        {LANGS.map((l) => (
          <button key={l} type="button" onClick={() => setLang(l)} className={`-mb-px border-b-2 px-2.5 py-1.5 text-xs ${lang === l ? 'border-gold text-text' : 'border-transparent text-muted hover:text-text'}`}>
            {l}{t[l]?.trim() ? <span className="ml-1 text-gold">●</span> : ''}
          </button>
        ))}
        <span className="ml-auto flex gap-2 pb-1">
          {leetcodeSlug && <button type="button" className="text-xs text-accent hover:underline" onClick={fetchLc}>Fetch from LeetCode</button>}
          {sig && <button type="button" className="text-xs text-accent hover:underline" onClick={() => { set(stub(lang, sig).replace('¦', '')); setGen(gen + 1); }}>Generate from signature</button>}
          {t[lang] && <button type="button" className="text-xs text-muted hover:text-danger" onClick={() => { const n = { ...t }; delete n[lang]; onChange(n); setGen(gen + 1); }}>Clear</button>}
        </span>
      </div>
      <CodeEditor key={lang + gen} value={t[lang] || ''} lang={lang} onChange={set} className="h-48" label={`${lang} starter code`}
        placeholder={`Optional. The ${lang} code learners start with, e.g. a class and the empty function to fill in.`} />
      <p className="px-3 py-2 text-xs text-muted">LeetCode questions get LeetCode's own starter code. Scenarios reuse it with the function renamed to the scenario's, so the name doesn't give the problem away. Edit here to override, or write one for Codeforces/original questions.</p>
    </div>
  );
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
type VDraft = Variant & { hintsText: string };
const blankV = (): VDraft => ({ title: '', scenario: '', statement: '', io_desc: '', examples: [{ input: '', output: '', explain: '' }], constraints: '', hints: [], hintsText: '', status: 'draft' });
const blankQ: Partial<Question> = { title: '', source: 'leetcode', source_id: '', source_url: '', difficulty: 'Medium', related_topics: [], tags: [], statement: '', examples: [], constraints: '', io_desc: '', hints: [], approach: '', time_c: '', space_c: '', image_place: 'after', status: 'draft' };
const isBlank = (v: VDraft) => !(v.title + v.scenario + v.statement + v.io_desc).trim();

// ---------------- shared field editors ----------------
export function ExamplesEditor({ value, onChange, error }: { value: Example[]; onChange: (v: Example[]) => void; error?: string }) {
  const upd = (i: number, k: keyof Example, v: string) => onChange(value.map((e, j) => (j === i ? { ...e, [k]: v } : e)));
  return (
    <div>
      <span className="label">Examples</span>
      <div className="space-y-2">
        {value.map((e, i) => (
          <div key={i} className="grid gap-2 rounded-theme border border-line/60 bg-bg-2/40 p-3">
            <div className="grid gap-2 md:grid-cols-2">
              <input className="input font-mono" placeholder="Input" value={e.input} onChange={(x) => upd(i, 'input', x.target.value)} aria-label={`Example ${i + 1} input`} />
              <input className="input font-mono" placeholder="Output" value={e.output} onChange={(x) => upd(i, 'output', x.target.value)} aria-label={`Example ${i + 1} output`} />
            </div>
            <div className="flex gap-2">
              <input className="input" placeholder="Explanation: walk through why (OA samples usually include one)" value={e.explain || ''} onChange={(x) => upd(i, 'explain', x.target.value)} aria-label={`Example ${i + 1} explanation`} />
              <button type="button" className="btn-ghost !px-3" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove example ${i + 1}`}>✕</button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="mt-2 text-sm text-accent hover:underline" onClick={() => onChange([...value, { input: '', output: '', explain: '' }])}>+ Add example</button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ImageField({ url, alt, onChange }: { url?: string | null; alt?: string; onChange: (u: { image_url?: string | null; image_alt?: string }) => void }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const upload = (f?: File) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast('Images must be under 5 MB.', 'err');
    const rd = new FileReader();
    rd.onload = async () => {
      setBusy(true);
      try { const r = await api('/admin/upload', { body: { dataUrl: rd.result } }); onChange({ image_url: r.url }); toast('Image uploaded'); }
      catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
    };
    rd.readAsDataURL(f);
  };
  return (
    <div className="rounded-theme border border-dashed border-line p-4">
      <span className="label">Diagram</span>
      {url ? (
        <div className="flex flex-wrap items-start gap-4">
          <img src={url} alt={alt || ''} className="max-h-36 rounded border border-line" />
          <div className="min-w-[12rem] flex-1 space-y-2">
            <input className="input" placeholder="Alt text: what the diagram shows" value={alt || ''} onChange={(e) => onChange({ image_alt: e.target.value })} />
            <div className="flex gap-2"><label className="btn-ghost cursor-pointer">Replace<input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} /></label><button type="button" className="btn-danger" onClick={() => onChange({ image_url: null, image_alt: '' })}>Remove</button></div>
          </div>
        </div>
      ) : <label className="btn-ghost cursor-pointer">{busy ? 'Uploading…' : 'Upload diagram'}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} /></label>}
    </div>
  );
}

// ---------------- OA-style checklist: live, advisory checks on a scenario ----------------
function oaChecks(v: VDraft, canonical: string) {
  const text = `${v.title} ${v.scenario} ${v.statement}`.toLowerCase();
  const ex = v.examples.filter((e) => e.input && e.output);
  return [
    { ok: !canonical || !text.includes(canonical.toLowerCase()), label: 'Does not name the canonical problem', hard: true },
    { ok: v.scenario.trim().length >= 180, label: 'Context-heavy story (≥ 180 chars). Real OAs bury the pattern in domain detail' },
    { ok: /\(.*\)/.test(v.io_desc) || /function|implement/i.test(v.statement + v.io_desc), label: 'Exact function signature or input format' },
    { ok: /10[⁰¹²³⁴⁵⁶⁷⁸⁹]|10\^|\d{5,}|·/.test(v.constraints), label: 'Constraints large enough to rule out brute force' },
    { ok: ex.length >= 2, label: 'At least two samples, one an edge case' },
    { ok: ex.some((e) => e.explain?.trim()), label: 'A sample with an explanation' },
    { ok: !/\b(google|amazon|meta|microsoft|apple|asked at|asked by)\b/i.test(text), label: 'No unverified company provenance', hard: true },
  ];
}

function ScenarioEditor({ v, set, errors, canonical }: { v: VDraft; set: (v: VDraft) => void; errors: Record<string, string>; canonical: string }) {
  const f = (k: keyof VDraft) => (e: any) => set({ ...v, [k]: e.target.value });
  return (
    <div className="space-y-4">
      <Field label="Scenario title" error={errors.title} hint="What the candidate sees as the problem name."><input className="input" value={v.title} onChange={f('title')} placeholder="e.g. Reconciling Settlement Batches" /></Field>
      <Field label="Context" error={errors.scenario} hint="The domain story. Include realistic but irrelevant detail, as OAs do."><textarea className="input min-h-28 resize-y" value={v.scenario} onChange={f('scenario')} /></Field>
      <Field label="Task" error={errors.statement} hint="Precise requirements. Use `backticks` for identifiers."><textarea className="input min-h-36 resize-y" value={v.statement} onChange={f('statement')} /></Field>
      <Field label="Function signature & input format" error={errors.io_desc}><textarea className="input font-mono text-xs" rows={3} value={v.io_desc} onChange={f('io_desc')} placeholder={'Function: `int[] solve(int[] a, int k)`\nInput format: first line n; …'} /></Field>
      <ExamplesEditor value={v.examples} onChange={(examples) => set({ ...v, examples })} error={errors.examples} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Constraints"><textarea className="input font-mono text-xs" rows={3} value={v.constraints} onChange={f('constraints')} placeholder={'1 ≤ n ≤ 2·10⁵\n−10⁹ ≤ a[i] ≤ 10⁹'} /></Field>
        <Field label="Hints" hint="One per line, revealed one at a time."><textarea className="input" rows={3} value={v.hintsText} onChange={f('hintsText')} /></Field>
      </div>
      <ImageField url={v.image_url} alt={v.image_alt} onChange={(u) => set({ ...v, ...u } as VDraft)} />
      <div className="rounded-theme border border-line/60 p-4">
        <span className="label">OA realism check</span>
        <ul className="space-y-1 text-sm">
          {oaChecks(v, canonical).map((c) => <li key={c.label} className={c.ok ? 'text-muted' : c.hard ? 'text-danger' : 'text-gold'}>{c.ok ? '✓' : c.hard ? '✕' : '○'} {c.label}</li>)}
        </ul>
      </div>
    </div>
  );
}

const Section = ({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) => (
  <section className="space-y-4 border-t border-line/50 pt-6 first:border-0 first:pt-0">
    <div className="flex items-center justify-between"><h3 className="banner">{title}</h3>{aside}</div>
    {children}
  </section>
);

// ---------------- composer ----------------
export function StudioEditor() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const topics = useApi<{ topics: Topic[] }>('/topics').data?.topics || [];
  const loaded = useApi<{ question: Question; variants: Variant[] }>(id ? `/admin/questions/${id}` : null, [id]);
  const [q, setQ] = useState<Partial<Question>>(blankQ);
  const [qText, setQText] = useState({ tags: '', hints: '' });
  const [vs, setVs] = useState<VDraft[]>([blankV(), blankV(), blankV()]);
  const [tab, setTab] = useState(0);
  const [errs, setErrs] = useState<{ question: Record<string, string>; variants: Record<string, string>[] }>({ question: {}, variants: [] });
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | 'archive' | 'delete'>(null);

  useEffect(() => {
    if (!id) {
      // "Add to bank" from a learner's solved log / the Requested list pre-fills the source fields
      const pre = { source: search.get('source') || 'leetcode', source_id: search.get('source_id') || '', title: search.get('title') || '', source_url: search.get('url') || '' };
      setQ({ ...blankQ, ...pre }); setQText({ tags: '', hints: '' }); setVs([blankV(), blankV(), blankV()]); return;
    }
    const d = loaded.data; if (!d) return;
    setQ(d.question); setQText({ tags: (d.question.tags || []).join(', '), hints: (d.question.hints || []).join('\n') });
    const loadedVs = d.variants.map((v) => ({ ...v, hintsText: (v.hints || []).join('\n') }));
    setVs([...loadedVs, ...Array.from({ length: Math.max(0, 3 - loadedVs.length) }, blankV)]);
  }, [loaded.data, id]);
  const filled = useMemo(() => vs.filter((v) => !isBlank(v)).length, [vs]);
  if (id && loaded.loading && !loaded.data) return <Loading />;
  if (loaded.error) return <ErrorBox msg={loaded.error} retry={loaded.reload} />;

  const setQf = (k: keyof Question) => (e: any) => setQ({ ...q, [k]: e.target.value });
  const save = async (status: Pub) => {
    setBusy(true); setErrs({ question: {}, variants: [] });
    const body = {
      question: { ...q, status, topic_id: q.topic_id ? +q.topic_id : null, tags: qText.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean), hints: lines(qText.hints) },
      variants: vs.map(({ hintsText, ...v }) => ({ ...v, hints: lines(hintsText), examples: v.examples.filter((e) => e.input || e.output), status: status === 'archived' ? 'draft' : status })),
    };
    try {
      const r = id ? await api(`/admin/compose/${id}`, { method: 'PUT', body }) : await api('/admin/compose', { body });
      toast(status === 'published' ? `Published with ${filled} scenario${filled === 1 ? '' : 's'}` : status === 'archived' ? 'Archived' : 'Saved as draft');
      if (!id) nav(`/studio/q/${r.id}`, { replace: true }); else loaded.reload();
    } catch (e: any) {
      const er = (e as ApiError).errors as any;
      if (er) { setErrs({ question: er.question || {}, variants: er.variants || [] }); const bad = (er.variants || []).findIndex((x: any) => x && Object.keys(x).length); if (bad >= 0 && !Object.keys(er.question || {}).length) setTab(bad); }
      toast(e.message, 'err');
    } finally { setBusy(false); }
  };
  const related = new Set(q.related_topics || []);
  const qe = errs.question;
  const cur = vs[tab];

  return (
    <div className="fade-in">
      <PageHead eyebrow="Question Studio" title={id ? q.title || 'Untitled' : 'Compose a question'}>
        {id && <PubBadge s={q.status as Pub} />}
        {id && q.status === 'published' && <Link to={`/questions/${id}`} className="btn-ghost">View as learner</Link>}
      </PageHead>
      <StudioTabs />

      <div className="journal sticky top-2 z-20 mb-6 flex flex-wrap items-center gap-2 px-4 py-3">
        <span className="mr-auto text-sm text-muted">{filled} scenario{filled === 1 ? '' : 's'} · everything below is saved together</span>
        <button className="btn-ghost" onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Learner preview'}</button>
        <button className="btn-ghost" disabled={busy} onClick={() => save('draft')}>{q.status === 'published' ? 'Unpublish' : 'Save draft'}</button>
        <button className="btn-primary" disabled={busy} onClick={() => save('published')}>{q.status === 'published' ? 'Save & keep published' : 'Publish'}</button>
      </div>

      {preview ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <div><p className="label">What the learner sees first: scenario {ROMAN[tab]}</p>{isBlank(cur) ? <p className="card p-6 text-muted">This scenario is empty.</p> : <article className="paper p-8"><h2 className="h-display mb-4 text-2xl">{cur.title}</h2><Reading doc={{ ...cur, hints: lines(cur.hintsText) }} /></article>}</div>
          <div><p className="label">After reveal: canonical</p><article className="paper p-8"><h2 className="h-display mb-4 text-2xl">{q.title}</h2><Reading doc={{ ...(q as Question), hints: lines(qText.hints) }} /></article></div>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* canonical */}
          <div className="journal space-y-6 p-6">
            <Section title="Canonical problem" aside={<label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[var(--gold)]" checked={!!q.premium} onChange={(e) => setQ({ ...q, premium: e.target.checked ? 1 : 0 })} /><PixelIcon name="gem" size={13} className="text-gold" />Premium exclusive</label>}>
              <Field label="Title" error={qe.title}><input className="input" value={q.title} onChange={setQf('title')} placeholder="e.g. Two Sum" /></Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Source"><Select className="input" value={q.source} onChange={setQf('source')}><option value="leetcode">LeetCode</option><option value="codeforces">Codeforces</option><option value="original">Original · company / descriptive</option></Select></Field>
                <Field label="Identifier" error={qe.source_id} hint="slug / 1352C"><input className="input" value={q.source_id || ''} onChange={setQf('source_id')} /></Field>
                <Field label="Difficulty" error={qe.difficulty}><Select className="input" value={q.difficulty} onChange={setQf('difficulty')}><option>Easy</option><option>Medium</option><option>Hard</option></Select></Field>
              </div>
              <Field label="Link to solve it" error={qe.source_url}><input className="input" value={q.source_url || ''} onChange={setQf('source_url')} placeholder="https://leetcode.com/problems/…" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Region (primary topic)" error={qe.topic_id}><Select className="input" value={q.topic_id || ''} onChange={setQf('topic_id')}><option value="">Choose…</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
                <Field label="Tags" hint="Comma separated"><input className="input" value={qText.tags} onChange={(e) => setQText({ ...qText, tags: e.target.value })} placeholder="hash map, prefix sum" /></Field>
              </div>
              <div><span className="label">Also touches</span><div className="flex flex-wrap gap-1.5">{topics.filter((t) => String(t.id) !== String(q.topic_id)).map((t) => (
                <button type="button" key={t.slug} aria-pressed={related.has(t.slug)} className={`chip ${related.has(t.slug) ? '!border-accent !text-accent' : 'hover:text-text'}`}
                  onClick={() => { const n = new Set(related); n.has(t.slug) ? n.delete(t.slug) : n.add(t.slug); setQ({ ...q, related_topics: [...n] }); }}>{t.name}</button>
              ))}</div></div>
            </Section>
            {q.source === 'original' && (
              <p className="rounded-theme border border-gold/40 p-3 text-sm text-muted">
                <span className="text-text">Descriptive question.</span> Write the complete problem in <em>Statement</em> below, including context, input/output and constraints. It needs no source link.
                Learners see it directly, or see your scenarios first if you add any. Use the identifier for your own reference (e.g. <code>acme-oa-2025-q2</code>).
              </p>
            )}
            <Section title={q.source === 'original' ? 'Full problem' : 'Summary (shown after reveal)'}>
              <Field label="Statement" error={qe.statement} hint="Your own summary. Link to the source rather than pasting it."><textarea className="input min-h-28 resize-y" value={q.statement} onChange={setQf('statement')} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Constraints"><textarea className="input" rows={2} value={q.constraints} onChange={setQf('constraints')} /></Field>
                <Field label="Hints" hint="One per line"><textarea className="input" rows={2} value={qText.hints} onChange={(e) => setQText({ ...qText, hints: e.target.value })} /></Field>
              </div>
              <ExamplesEditor value={q.examples || []} onChange={(examples) => setQ({ ...q, examples })} />
              <Field label="Signature (optional)" hint="e.g. Function: `List<List<String>> groupAnagrams(String[] strs)`. Used to generate starter code."><input className="input font-mono text-xs" value={q.io_desc || ''} onChange={setQf('io_desc')} /></Field>
              <TemplatesField value={q.templates} signature={q.io_desc} leetcodeSlug={q.source === 'leetcode' && q.source_id ? q.source_id : undefined} onChange={(templates) => setQ({ ...q, templates })} />
            </Section>
            <Section title="Approach (spoiler)">
              <Field label="Editorial notes"><textarea className="input" rows={4} value={q.approach} onChange={setQf('approach')} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Time"><input className="input font-mono" value={q.time_c} onChange={setQf('time_c')} placeholder="O(n log n)" /></Field>
                <Field label="Space"><input className="input font-mono" value={q.space_c} onChange={setQf('space_c')} placeholder="O(n)" /></Field>
              </div>
              <ImageField url={q.image_url} alt={q.image_alt} onChange={(u) => setQ({ ...q, ...u } as any)} />
            </Section>
            {id && (
              <div className="flex flex-wrap gap-2 border-t border-line/50 pt-5">
                <button className="btn-ghost" onClick={async () => { const r = await api(`/admin/questions/${id}/duplicate`, { method: 'POST' }); toast('Duplicated as draft'); nav(`/studio/q/${r.id}`); }}>Duplicate</button>
                {q.status !== 'archived' && <button className="btn-ghost" onClick={() => setConfirm('archive')}>Archive</button>}
                {q.status === 'draft' && <button className="btn-danger" onClick={() => setConfirm('delete')}>Delete draft</button>}
              </div>
            )}
          </div>

          {/* scenarios */}
          <div className="journal p-6">
            <div className="mb-5 flex flex-wrap items-center gap-1 border-b border-line/50" role="tablist" aria-label="Scenarios">
              {vs.map((v, i) => {
                const bad = errs.variants[i] && Object.keys(errs.variants[i]).length;
                return <button key={i} role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
                  className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === i ? 'border-gold text-text' : 'border-transparent text-muted hover:text-text'}`}>
                  Scenario {ROMAN[i]}{isBlank(v) ? <span className="text-muted"> · empty</span> : ''}{bad ? <span className="ml-1 text-danger">●</span> : ''}
                </button>;
              })}
              {vs.length < 5 && <button className="px-3 py-2 text-sm text-accent" onClick={() => { setVs([...vs, blankV()]); setTab(vs.length); }}>+ Add</button>}
              {!isBlank(cur) && <button className="ml-auto px-2 py-2 text-xs text-muted hover:text-danger" onClick={() => { setVs(vs.map((v, i) => (i === tab ? blankV() : v))); }}>Clear scenario</button>}
            </div>
            <p className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted"><button disabled className="btn-ghost !min-h-8 !text-xs" title="Planned premium feature: AI drafts a scenario for you to review">✦ Draft scenario with AI · Premium, coming soon</button></p>
            <p className="mb-5 text-sm text-muted">Each scenario must test exactly the same algorithm as the canonical problem, but read like a real OA prompt: a domain story with noise, strict I/O, and constraints that force the intended complexity. Empty scenarios are ignored.</p>
            <ScenarioEditor key={tab + (cur.id || 0)} v={cur} canonical={q.title || ''} errors={errs.variants[tab] || {}} set={(nv) => setVs(vs.map((x, i) => (i === tab ? nv : x)))} />
          </div>
        </div>
      )}
      <Confirm open={confirm === 'archive'} onClose={() => setConfirm(null)} title="Archive this question?" confirm="Archive" body="It leaves the learner bank. Progress is kept and you can republish later." onYes={() => save('archived')} />
      <Confirm open={confirm === 'delete'} danger onClose={() => setConfirm(null)} title="Delete this draft?" confirm="Delete" body="Permanently removes the draft and its scenarios."
        onYes={async () => { try { await api(`/admin/questions/${id}`, { method: 'DELETE' }); toast('Deleted'); nav('/studio'); } catch (e: any) { toast(e.message, 'err'); } }} />
    </div>
  );
}
