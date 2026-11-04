import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { Confirm, Empty, ErrorBox, Field, Loading } from '../components/ui';
import { Prose } from '../components/Reading';
import { ArenaHead, ArenaNav, Avatar, Crest } from './common';

export interface Project {
  id: number; title: string; tagline?: string; description?: string; tech: string[]; image_url?: string; repo_url?: string; demo_url?: string;
  author: string; user_id: number; college?: string; college_short?: string; college_id?: number; sparks: number; month_sparks?: number; sparked: number; created_at: string; hidden?: number;
}

/** Cover: the uploaded image, or a generated banner from the title so every card looks finished. */
const Cover = ({ p, tall }: { p: Project; tall?: boolean }) => p.image_url
  ? <img src={p.image_url} alt="" className={`w-full object-cover ${tall ? 'max-h-[420px]' : 'aspect-[16/9]'}`} />
  : (
    <div className={`exhibit-cover ${tall ? 'h-56' : 'aspect-[16/9]'}`} aria-hidden>
      <PixelIcon name="spark" size={tall ? 64 : 40} />
      <span className="h-display mt-2 line-clamp-1 px-6 text-center text-lg">{p.title}</span>
    </div>
  );

export function SparkButton({ p, onChange, big }: { p: Project; onChange: (sparked: boolean, sparks: number) => void; big?: boolean }) {
  const { user, toast } = useSession();
  const mine = p.user_id === user?.id;
  const click = async (e: any) => {
    e.preventDefault(); e.stopPropagation();
    try { const r = await api(`/arena/projects/${p.id}/spark`, { method: 'POST' }); onChange(r.sparked, r.sparks); } catch (x: any) { toast(x.message, 'err'); }
  };
  return (
    <button onClick={click} disabled={mine} title={mine ? 'Your exhibit' : p.sparked ? 'Remove your spark' : 'Spark this project'} aria-pressed={!!p.sparked}
      className={`spark-btn ${p.sparked ? 'is-on' : ''} ${big ? 'is-big' : ''}`}>
      <PixelIcon name="spark" size={big ? 20 : 14} /><span>{p.sparks}</span>{big && <span className="text-xs opacity-80">{p.sparked ? 'Sparked' : 'Spark'}</span>}
    </button>
  );
}

export function ProjectCard({ p: initial }: { p: Project }) {
  const [p, setP] = useState(initial);
  return (
    <Link to={`/exhibition/${p.id}`} className="exhibit-card group">
      <div className="overflow-hidden"><div className="transition-transform duration-500 group-hover:scale-[1.03]"><Cover p={p} /></div></div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="h-display line-clamp-1 text-lg">{p.title}</h3>
        <p className="mt-1 line-clamp-2 min-h-[2.5em] text-sm text-muted">{p.tagline || 'No tagline yet.'}</p>
        <div className="mt-2 flex flex-wrap gap-1">{p.tech.slice(0, 4).map((t) => <span key={t} className="chip !text-[11px]">{t}</span>)}</div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="flex min-w-0 items-center gap-2 text-xs text-muted"><Avatar name={p.author} size={24} /><span className="truncate">{p.author}{p.college_short ? ` · ${p.college_short}` : ''}</span></span>
          <SparkButton p={p} onChange={(sparked, sparks) => setP({ ...p, sparked: sparked ? 1 : 0, sparks })} />
        </div>
      </div>
    </Link>
  );
}

export function Exhibition() {
  const [sort, setSort] = useState<'top' | 'month' | 'new'>('month');
  const [q, setQ] = useState('');
  const qs = `sort=${sort}&q=${encodeURIComponent(q)}`;
  const { data, error, loading, reload } = useApi<Project[]>(`/arena/projects?${qs}`, [qs]);
  return (
    <div className="arena fade-in">
      <ArenaNav active="exhibition" />
      <ArenaHead icon="spark" eyebrow="The Arena · Exhibition" title="The inter-college exhibition" sub="Projects from every guild, side by side. Spark the ones that impress you: Sparks are this hall's applause, and the month's most-sparked exhibits lead the hall.">
        <Link to="/exhibition/new" className="btn-primary"><PixelIcon name="spark" size={14} /> Exhibit a project</Link>
      </ArenaHead>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="quest-tabs" role="tablist">
          {([['month', 'Rising this month', 'flame'], ['top', 'Most sparked', 'spark'], ['new', 'Newest', 'compass']] as const).map(([k, l, ic]) => <button key={k} role="tab" aria-selected={sort === k} onClick={() => setSort(k)}><PixelIcon name={ic} size={13} className="mr-1.5" />{l}</button>)}
        </div>
        <div className="quest-search flex flex-1 items-center gap-2 px-3"><PixelIcon name="lens" size={15} className="text-gold" /><input className="h-10 flex-1 bg-transparent text-sm outline-none" placeholder="Search by title or tech…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exhibits" /></div>
      </div>
      {error ? <ErrorBox msg={error} retry={reload} /> : !data ? <Loading /> : !data.length ? (
        <Empty title="The hall is waiting for its first exhibit" action={<Link to="/exhibition/new" className="btn-primary">Exhibit a project</Link>}>Show what you've built: a hackathon project, an open-source tool, a side project. Add a screenshot, links and the tech you used.</Empty>
      ) : <div className={`grid auto-rows-fr gap-5 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-70' : ''}`}>{data.map((p) => <ProjectCard key={p.id} p={p} />)}</div>}
    </div>
  );
}

export function ProjectPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user, toast } = useSession();
  const { data, error, loading, reload, setData } = useApi<Project>(`/arena/projects/${id}`, [id]);
  const [del, setDel] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const p = data!;
  const own = p.user_id === user?.id || user?.role === 'admin';
  return (
    <div className="arena fade-in">
      <ArenaNav active="exhibition" />
      <article className="mx-auto max-w-4xl">
        <div className="exhibit-card overflow-hidden !cursor-default"><Cover p={p} tall /></div>
        <header className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><p className="eyebrow">Exhibit</p><h1 className="h-display mt-1 text-4xl">{p.title}</h1>{p.tagline && <p className="mt-2 text-lg text-muted">{p.tagline}</p>}</div>
          <SparkButton big p={p} onChange={(sparked, sparks) => setData({ ...p, sparked: sparked ? 1 : 0, sparks })} />
        </header>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-2 text-sm"><Avatar name={p.author} size={34} /><span><span className="block font-medium">{p.author}</span>{p.college_id ? <Link to={`/guilds/${p.college_id}`} className="text-xs text-muted hover:text-accent">{p.college}</Link> : <span className="text-xs text-muted">No guild</span>}</span></span>
          {p.college && <Crest name={p.college} short={p.college_short} size={40} />}
          <span className="ml-auto flex flex-wrap gap-2">
            {p.demo_url && <a className="btn-primary" href={p.demo_url} target="_blank" rel="noreferrer">Live demo ↗</a>}
            {p.repo_url && <a className="btn-ghost" href={p.repo_url} target="_blank" rel="noreferrer">Source code ↗</a>}
          </span>
        </div>
        {p.tech.length > 0 && <div className="mt-5 flex flex-wrap gap-1.5">{p.tech.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
        <section className="journal mt-6 p-6 md:p-8">{p.description ? <Prose text={p.description} /> : <p className="text-muted">No description yet.</p>}</section>
        {own && <div className="mt-5 flex gap-2"><Link to={`/exhibition/${p.id}/edit`} className="btn-ghost">Edit exhibit</Link><button className="btn-danger" onClick={() => setDel(true)}>Remove</button></div>}
      </article>
      <Confirm open={del} danger onClose={() => setDel(false)} title="Remove this exhibit?" confirm="Remove" body="It leaves the exhibition along with its Sparks."
        onYes={async () => { await api(`/arena/projects/${p.id}`, { method: 'DELETE' }); toast('Exhibit removed'); nav('/exhibition'); }} />
    </div>
  );
}

export function ProjectForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const existing = useApi<Project>(id ? `/arena/projects/${id}` : null, [id]);
  const [v, setV] = useState({ title: '', tagline: '', description: '', tech: '', repo_url: '', demo_url: '', image_url: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const p = existing.data; if (p) setV({ title: p.title, tagline: p.tagline || '', description: p.description || '', tech: p.tech.join(', '), repo_url: p.repo_url || '', demo_url: p.demo_url || '', image_url: p.image_url || '' }); }, [existing.data]);
  const set = (k: keyof typeof v) => (e: any) => setV({ ...v, [k]: e.target.value });
  const upload = (f?: File) => {
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) return toast('Images must be under 3 MB.', 'err');
    const rd = new FileReader();
    rd.onload = async () => { setBusy(true); try { const r = await api('/arena/upload', { body: { dataUrl: rd.result } }); setV((x) => ({ ...x, image_url: r.url })); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); } };
    rd.readAsDataURL(f);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try {
      const r = id ? await api(`/arena/projects/${id}`, { method: 'PUT', body: v }) : await api('/arena/projects', { body: v });
      toast(id ? 'Exhibit updated' : 'Your project is on display!'); nav(`/exhibition/${id || r.id}`);
    } catch (x: any) { setErr(x.message); }
  };
  if (id && existing.loading && !existing.data) return <Loading />;
  return (
    <div className="arena fade-in">
      <ArenaNav active="exhibition" />
      <ArenaHead eyebrow="The Arena · Exhibition" title={id ? 'Edit your exhibit' : 'Exhibit a project'} sub="Exhibits are shown under your guild. Keep it honest: your own work, with links people can open." />
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="journal space-y-4 p-6">
          <Field label="Title"><input className="input" required minLength={3} maxLength={90} value={v.title} onChange={set('title')} placeholder="e.g. Campus Ride Share" /></Field>
          <Field label="Tagline" hint="One line: what it does, for whom"><input className="input" maxLength={140} value={v.tagline} onChange={set('tagline')} /></Field>
          <Field label="Description" hint="What problem it solves, how it works, what you learned. Blank lines start new paragraphs."><textarea className="input min-h-48 resize-y" maxLength={6000} value={v.description} onChange={set('description')} /></Field>
          <Field label="Tech" hint="Comma separated, up to 12"><input className="input" value={v.tech} onChange={set('tech')} placeholder="React, Go, PostgreSQL" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Live demo link"><input className="input" value={v.demo_url} onChange={set('demo_url')} placeholder="https://…" /></Field>
            <Field label="Source code link"><input className="input" value={v.repo_url} onChange={set('repo_url')} placeholder="https://github.com/…" /></Field>
          </div>
          {err && <p className="text-sm text-danger" role="alert">{err}</p>}
          <button className="btn-primary" disabled={busy}>{id ? 'Save changes' : 'Put it on display'}</button>
        </section>
        <aside className="journal h-fit p-5">
          <p className="label">Cover image</p>
          {v.image_url ? <img src={v.image_url} alt="" className="aspect-[16/9] w-full rounded-theme object-cover" /> : <div className="exhibit-cover aspect-[16/9] rounded-theme"><PixelIcon name="spark" size={36} /><span className="mt-1 text-xs">Generated cover</span></div>}
          <div className="mt-3 flex gap-2">
            <label className="btn-ghost flex-1 cursor-pointer">{busy ? 'Uploading…' : v.image_url ? 'Replace' : 'Upload screenshot'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} /></label>
            {v.image_url && <button type="button" className="btn-ghost" onClick={() => setV({ ...v, image_url: '' })}>Remove</button>}
          </div>
          <p className="mt-2 text-xs text-muted">PNG, JPEG, WebP or GIF up to 3 MB. A 16:9 screenshot looks best.</p>
        </aside>
      </form>
    </div>
  );
}
