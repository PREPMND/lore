import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, useApi, useSession, relDays } from '../lib';
import type { Collection } from '../types';
import { Bar, Confirm, Diff, Empty, ErrorBox, Loading, Modal, PageHead, StatusPill } from '../components/ui';

function CollectionForm({ initial, onSave, onClose }: { initial?: Partial<Collection>; onSave: (v: { name: string; description: string }) => Promise<void>; onClose: () => void }) {
  const [v, setV] = useState({ name: initial?.name || '', description: initial?.description || '' });
  const [err, setErr] = useState('');
  return (
    <form onSubmit={async (e) => { e.preventDefault(); try { await onSave(v); onClose(); } catch (x: any) { setErr(x.message); } }} className="space-y-3">
      <label className="block"><span className="label">Name</span><input autoFocus className="input" required maxLength={80} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="e.g. Weak areas" /></label>
      <label className="block"><span className="label">Description</span><textarea className="input" rows={2} maxLength={300} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></label>
      {err && <p className="text-sm text-danger">{err}</p>}
      <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary">Save</button></div>
    </form>
  );
}

export function CollectionsPage() {
  const { toast } = useSession();
  const nav = useNavigate();
  const { data, error, loading, reload } = useApi<Collection[]>('/collections');
  const [open, setOpen] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const active = data!.filter((c) => !c.archived), archived = data!.filter((c) => c.archived);
  const Card = ({ c }: { c: Collection }) => (
    <Link to={`/collections/${c.id}`} className="card group p-5 hover:border-accent/50 hover:bg-surface-2">
      <div className="flex justify-between gap-2"><h2 className="h-display text-xl group-hover:text-accent">{c.name}</h2>{c.total! > 0 && c.solved === c.total && <span className="chip border-gold/50 text-gold">Complete</span>}</div>
      {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p>}
      <div className="mt-4 flex items-center gap-3 text-xs text-muted"><Bar value={c.solved!} max={c.total!} /><span className="shrink-0">{c.solved}/{c.total}</span></div>
    </Link>
  );
  return (
    <div className="fade-in">
      <PageHead eyebrow="Field kits" title="Collections" icon="satchel"><button className="btn-primary" onClick={() => setOpen(true)}>New collection</button></PageHead>
      {active.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{active.map((c) => <Card key={c.id} c={c} />)}</div>
        : <Empty title="No collections yet" action={<button className="btn-primary" onClick={() => setOpen(true)}>Create your first</button>}>Build study lists such as “Binary tree revision”, “OA practice” or “Problems to reattempt”. A question can live in many collections.</Empty>}
      {archived.length > 0 && <><h2 className="label mb-3 mt-10">Archived</h2><div className="grid gap-3 opacity-70 sm:grid-cols-2 lg:grid-cols-3">{archived.map((c) => <Card key={c.id} c={c} />)}</div></>}
      <Modal open={open} onClose={() => setOpen(false)} title="New collection">
        {open && <CollectionForm onClose={() => setOpen(false)} onSave={async (v) => { const r = await api('/collections', { body: v }); toast('Collection created'); nav(`/collections/${r.id}`); }} />}
      </Modal>
    </div>
  );
}

export function CollectionPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const { data, error, loading, reload, setData } = useApi<{ collection: Collection; items: any[] }>(`/collections/${id}`, [id]);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { collection: c, items } = data!;
  const solved = items.filter((i) => ['solved_independent', 'solved_hints', 'mastered'].includes(i.status)).length;
  const patch = async (body: any, msg: string) => { try { await api(`/collections/${id}`, { method: 'PATCH', body }); toast(msg); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const move = (i: number, d: number) => {
    const next = [...items]; [next[i], next[i + d]] = [next[i + d], next[i]];
    setData({ ...data!, items: next });
    api(`/collections/${id}`, { method: 'PATCH', body: { order: next.map((x) => x.id) } }).catch((e) => toast(e.message, 'err'));
  };
  const remove = async (qid: number) => { await api(`/collections/${id}/questions/${qid}`, { method: 'DELETE' }); setData({ ...data!, items: items.filter((x) => x.id !== qid) }); toast('Removed'); };

  return (
    <div className="fade-in">
      <PageHead crumbs={[['Collections', '/collections'], [c.name]]} title={c.name}>
        <button className="btn-ghost" onClick={() => setEdit(true)}>Rename</button>
        <button className="btn-ghost" onClick={() => patch({ archived: c.archived ? 0 : 1 }, c.archived ? 'Restored' : 'Archived')}>{c.archived ? 'Unarchive' : 'Archive'}</button>
        <button className="btn-danger" onClick={() => setDel(true)}>Delete</button>
      </PageHead>
      {c.description && <p className="-mt-3 mb-5 text-muted">{c.description}</p>}
      <div className="mb-6 flex max-w-md items-center gap-3 text-sm"><Bar value={solved} max={items.length} /><span className="shrink-0 text-muted">{solved}/{items.length} solved</span></div>
      {items.length ? (
        <ol className="card divide-y divide-line/50">
          {items.map((q, i) => (
            <li key={q.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="w-6 text-right text-xs text-muted">{i + 1}</span>
              <Link to={`/questions/${q.id}`} className="min-w-0 flex-1 truncate hover:text-accent">{q.title}<span className="text-xs text-muted"> · {q.topic}</span></Link>
              <Diff d={q.difficulty} /><StatusPill s={q.status} />
              {q.revision_due && <span className="text-xs text-muted">{relDays(q.revision_due)}</span>}
              <span className="flex gap-1">
                <button className="btn-ghost !min-h-8 !px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button className="btn-ghost !min-h-8 !px-2" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                <button className="btn-ghost !min-h-8 !px-2" onClick={() => remove(q.id)} aria-label={`Remove ${q.title}`}>✕</button>
              </span>
            </li>
          ))}
        </ol>
      ) : <Empty title="This kit is empty" action={<Link className="btn-primary" to="/questions">Browse the question bank</Link>}>Add questions from any question page using the Collections panel.</Empty>}
      <Modal open={edit} onClose={() => setEdit(false)} title="Edit collection">
        {edit && <CollectionForm initial={c} onClose={() => setEdit(false)} onSave={async (v) => { await api(`/collections/${id}`, { method: 'PATCH', body: v }); toast('Saved'); reload(); }} />}
      </Modal>
      <Confirm open={del} onClose={() => setDel(false)} danger title="Delete this collection?" confirm="Delete" body="The collection is removed. Questions and your progress on them are not affected."
        onYes={async () => { await api(`/collections/${id}`, { method: 'DELETE' }); toast('Collection deleted'); nav('/collections'); }} />
    </div>
  );
}
