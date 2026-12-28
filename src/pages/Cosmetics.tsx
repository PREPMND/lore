import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { User } from '../types';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead } from '../components/ui';
import { Select } from '../components/Select';
import { Avatar } from '../themes/avatars';
import { COMMUNITY } from '../cosmetics/community';

type Kind = 'avatar' | 'decoration' | 'title';
interface Item { id: string; type: Kind; name: string; collection: string; rarity: string; description: string; unlock: string; price: number; published: boolean; unlocked: boolean; lock: string | null; store: string | null }
interface Crest { a: string; b: string; m: string }
interface Catalogue { equipped: Record<Kind, string | null>; crest: Crest; achievements: Record<string, { label: string; done: boolean }>; items: Item[] }

export const COLLECTIONS: Record<string, string> = {
  'dragon-dynasty': 'Dragon Dynasty', 'japan-after-dark': 'Japan After Dark', 'epics-heritage': 'India: Epics & Heritage',
  'expedition-crew': 'The Expedition Crew', 'cosmic-fantasy': 'Cosmic & Fantasy', 'dev-competitive': 'Developer & Competitive', 'campus-legends': 'Campus Legends', titles: 'Titles', classic: 'Classics', community: 'Community',
};
const collectionName = (c: string) => COLLECTIONS[c] || c.replace(/-/g, ' ');
const RARITY: Record<string, string> = { common: 'text-muted', rare: 'text-accent', epic: 'text-[#b18cff]', legendary: 'text-gold' };
const rupees = (p: number) => `₹${(p / 100).toLocaleString('en-IN')}`;

/** The cosmetics gallery: browse every collection, try anything on your own avatar, equip what you've unlocked. */
export function CosmeticsPage() {
  const { user, setUser, toast } = useSession();
  const { data, error, loading, reload } = useApi<Catalogue>('/cosmetics');
  const [kind, setKind] = useState<Kind>('decoration');
  const [coll, setColl] = useState('all');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [trying, setTrying] = useState<Item | null>(null);
  const [crest, setCrest] = useState<Crest | null>(null);

  const list = useMemo(() => (data?.items || []).filter((i) => i.type === kind && (coll === 'all' || i.collection === coll) && (!mine || i.unlocked)
    && (!q || `${i.name} ${collectionName(i.collection)} ${i.description}`.toLowerCase().includes(q.toLowerCase()))), [data, kind, coll, mine, q]);
  const groups = useMemo(() => { const m = new Map<string, Item[]>(); for (const i of list) m.set(i.collection, [...(m.get(i.collection) || []), i]); return [...m]; }, [list]);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load cosmetics.'} retry={reload} />;

  const eq = data.equipped, myCrest = crest || data.crest;
  const titleName = (id: string | null) => data.items.find((i) => i.id === id)?.name;
  // what the preview shows: the equipped look, with the item being tried on swapped in
  const look = { avatar: trying?.type === 'avatar' ? trying.id : eq.avatar, deco: trying?.type === 'decoration' ? trying.id : eq.decoration, title: trying?.type === 'title' ? trying.id : eq.title };
  const equip = async (type: Kind, id: string | null) => {
    try {
      await api('/cosmetics/equip', { method: 'PUT', body: { type, id, ...(id === 'collegiate-crest' ? { crest: myCrest } : {}) } });
      setUser({ ...(user as User), ...(type === 'avatar' ? { avatar: id } : type === 'decoration' ? { avatar_deco: id } : { avatar_title: id }), ...(id === 'collegiate-crest' ? { crest: myCrest } : {}) });
      toast(id ? 'Equipped.' : 'Removed.'); setTrying(null); reload();
    } catch (e: any) { toast(e.message, 'err'); }
  };
  const lockText = (i: Item) => i.lock === 'premium' ? `${rupees(i.price)} in the store, or with Premium` : i.lock?.startsWith('achievement:') ? data.achievements[i.lock.slice(12)]?.label || 'Earned through an achievement' : '';
  const collections = [...new Set(data.items.filter((i) => i.type === kind).map((i) => i.collection))];

  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Cosmetics" title="Your look" icon="mask" />

      {/* preview: the equipped look, or the item you're trying on */}
      <section className="card flex flex-col items-center gap-5 p-5 sm:flex-row sm:items-center sm:gap-8">
        <div className="grid h-40 w-40 shrink-0 place-items-center"><Avatar id={look.avatar} deco={look.deco} name={user?.name} size={104} crest={myCrest} /></div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <div className="h-display text-xl">{user?.name}</div>
          {look.title && <div className="mt-1 inline-block rounded-full border border-gold/50 px-3 py-0.5 text-sm font-semibold text-gold">{titleName(look.title)}</div>}
          {trying ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm"><span className="text-muted">Trying on</span> <b>{trying.name}</b> <span className={`text-xs capitalize ${RARITY[trying.rarity]}`}>· {trying.rarity}</span></p>
              {trying.description && <p className="text-sm text-muted">{trying.description}</p>}
              {trying.id === 'collegiate-crest' && <CrestEditor value={myCrest} onChange={setCrest} />}
              <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                {trying.unlocked ? <button className="btn-primary" onClick={() => equip(trying.type, trying.id)}>Equip</button>
                  : trying.lock === 'premium' ? <Link to="/premium#store" className="btn-primary"><PixelIcon name="gem" size={14} /> {rupees(trying.price)} in the store</Link>
                  : <span className="chip text-sm"><PixelIcon name="lock" size={12} /> {lockText(trying)}</span>}
                <button className="btn-ghost" onClick={() => { setTrying(null); setCrest(null); }}>Back to my look</button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm sm:justify-start">
              {eq.decoration && <button className="btn-ghost !min-h-8 !py-1" onClick={() => equip('decoration', null)}>Remove decoration</button>}
              {eq.title && <button className="btn-ghost !min-h-8 !py-1" onClick={() => equip('title', null)}>Remove title</button>}
              {eq.decoration === 'collegiate-crest' && <button className="btn-ghost !min-h-8 !py-1" onClick={() => setTrying(data.items.find((i) => i.id === 'collegiate-crest') || null)}>Edit crest</button>}
              <Link to="/settings" className="btn-ghost !min-h-8 !py-1">Upload a picture</Link>
            </div>
          )}
        </div>
      </section>

      {/* filters */}
      <div className="space-y-3">
        <div className="quest-tabs" role="tablist">
          {(['decoration', 'avatar', 'title'] as Kind[]).map((k) => <button key={k} role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setColl('all'); }}>{k === 'decoration' ? 'Decorations' : k === 'avatar' ? 'Avatars' : 'Titles'}</button>)}
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_220px_auto]">
          <input className="input" placeholder="Search cosmetics" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cosmetics" />
          <Select value={coll} onChange={(e) => setColl(e.target.value)} aria-label="Collection"><option value="all">All collections</option>{collections.map((c) => <option key={c} value={c}>{collectionName(c)}</option>)}</Select>
          <label className="chip cursor-pointer justify-center"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="accent-[var(--accent)]" /> Unlocked only</label>
        </div>
      </div>

      {!groups.length && <p className="text-sm text-muted">Nothing matches.</p>}
      {groups.map(([c, items]) => (
        <section key={c}>
          <h2 className="h-display mb-3 text-lg">{collectionName(c)}</h2>
          {kind === 'title' ? (
            <div className="flex flex-wrap gap-2">
              {items.map((i) => (
                <button key={i.id} onClick={() => setTrying(i)} aria-pressed={eq.title === i.id} title={i.unlocked ? i.description : lockText(i)}
                  className={`chip !py-1.5 ${eq.title === i.id ? 'border-gold text-gold' : ''} ${i.unlocked ? '' : 'opacity-60'}`}>
                  {!i.unlocked && <PixelIcon name="lock" size={11} />}{i.name}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
              {items.map((i) => {
                const on = (kind === 'avatar' ? eq.avatar : eq.decoration) === i.id;
                return (
                  <button key={i.id} onClick={() => setTrying(i)} className={`cosmetic-card ${on ? 'is-on' : ''} ${trying?.id === i.id ? 'is-trying' : ''}`}>
                    <span className={`cosmetic-art ${i.unlocked ? '' : 'is-locked'}`}>
                      <Avatar id={kind === 'avatar' ? i.id : user?.avatar || 'fox'} deco={kind === 'decoration' ? i.id : null} name={user?.name} size={62} crest={myCrest} />
                    </span>
                    <span className="block truncate text-sm font-semibold">{i.name}</span>
                    <span className="flex items-center justify-center gap-1 text-xs">
                      {on ? <span className="text-gold">Equipped</span>
                        : i.unlocked ? <span className={`capitalize ${RARITY[i.rarity]}`}>{i.rarity}</span>
                        : i.lock === 'premium' ? <span className="text-muted"><PixelIcon name="gem" size={10} className="inline text-gold" /> {rupees(i.price)}</span>
                        : <span className="text-muted"><PixelIcon name="lock" size={10} className="inline" /> Earned</span>}
                    </span>
                    {!i.published && <span className="absolute left-2 top-2 rounded bg-surface-2 px-1.5 text-[10px] text-muted">Draft</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}

      <section className="card p-4">
        <h2 className="h-display mb-2 text-lg">Achievements</h2>
        <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
          {Object.entries(data.achievements).map(([k, a]) => <li key={k} className="flex items-center gap-2"><PixelIcon name={a.done ? 'check' : 'lock'} size={12} className={a.done ? 'text-accent' : 'text-muted'} /><span className={a.done ? '' : 'text-muted'}>{a.label}</span></li>)}
        </ul>
      </section>
    </div>
  );
}

function CrestEditor({ value, onChange }: { value: Crest; onChange: (c: Crest) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 text-sm sm:justify-start">
      <label className="flex items-center gap-1.5">Shield <input type="color" value={value.a} onChange={(e) => onChange({ ...value, a: e.target.value })} className="h-8 w-10 rounded border border-line bg-transparent" /></label>
      <label className="flex items-center gap-1.5">Trim <input type="color" value={value.b} onChange={(e) => onChange({ ...value, b: e.target.value })} className="h-8 w-10 rounded border border-line bg-transparent" /></label>
      <label className="flex items-center gap-1.5">Monogram <input className="input !w-20 uppercase" maxLength={4} value={value.m} onChange={(e) => onChange({ ...value, m: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} /></label>
    </div>
  );
}

// ---------------------------------------------------------------- Studio → Store Studio → Cosmetics
interface AdminItem { id: string; type: Kind; name: string; collection: string; rarity: string; unlock: string; price: number; published: number }
/** Admins decide each item's unlock rule (free, premium with a price, or an achievement) and publish it. Community art arrives as a draft. */
export function StudioCosmeticsManager() {
  const { toast } = useSession();
  const { data, reload } = useApi<{ items: AdminItem[]; achievements: Record<string, string> }>('/admin/cosmetics');
  const [show, setShow] = useState<string | null>(null);
  const [add, setAdd] = useState({ id: '', type: 'decoration', name: '', collection: 'community' });
  if (!data) return <Loading />;
  const save = async (id: string, body: Record<string, unknown>) => { try { await api(`/admin/cosmetics/${id}`, { method: 'PUT', body }); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const register = async () => { try { await api('/admin/cosmetics', { body: add }); setAdd({ ...add, id: '', name: '' }); toast('Added as a draft.'); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const rules = (t: Kind) => [{ value: 'free', label: 'Free' }, ...(t === 'title' ? [] : [{ value: 'premium', label: 'Premium / store' }]), ...Object.entries(data.achievements).map(([k, l]) => ({ value: `achievement:${k}`, label: l }))];
  const shown = data.items.find((i) => i.id === show);
  const waiting = COMMUNITY.filter((c) => !data.items.some((i) => i.id === c.id));
  const registerFile = async (c: (typeof COMMUNITY)[number]) => { try { await api('/admin/cosmetics', { body: { id: c.id, type: c.type, name: c.name, collection: c.collection || 'community', rarity: c.rarity, description: `By @${c.author} (${c.license})` } }); toast('Added as a draft.'); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="space-y-6">
      {shown && shown.type !== 'title' && (
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Showcase: {shown.name}</h3><button className="btn-ghost !min-h-8 !py-1 text-sm" onClick={() => setShow(null)}>Close</button></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {['#f6f1e7', '#14121c'].map((bg) => (
              <div key={bg} className="flex flex-wrap items-end justify-center gap-6 rounded-xl p-6" style={{ background: bg }}>
                {[32, 64, 128].map((s) => <Avatar key={s} id={shown.type === 'avatar' ? shown.id : 'owl'} deco={shown.type === 'decoration' ? shown.id : null} size={s} name="Q" />)}
                {shown.type === 'decoration' && ['fox', 'cat', null].map((a) => <Avatar key={String(a)} id={a} deco={shown.id} size={64} name="Asha" />)}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card divide-y divide-line/50">
        {data.items.map((i) => (
          <div key={i.id} className="grid items-center gap-3 p-3 sm:grid-cols-[48px_1fr_200px_110px_auto]">
            <span className="grid h-12 w-12 place-items-center">{i.type === 'title' ? <PixelIcon name="crown" size={18} className="text-gold" /> : <Avatar id={i.type === 'avatar' ? i.id : 'owl'} deco={i.type === 'decoration' ? i.id : null} size={34} name="Q" />}</span>
            <span className="min-w-0"><span className="block truncate font-semibold">{i.name}</span><span className="text-xs text-muted">{collectionName(i.collection)} · {i.type} · {i.rarity}</span></span>
            <Select value={i.unlock} onChange={(e) => save(i.id, { unlock: e.target.value })} aria-label="Unlock rule">{rules(i.type).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
            <label className="flex items-center gap-1 text-sm">₹<input className="input !py-1" type="number" min={0} disabled={i.unlock !== 'premium'} defaultValue={i.price / 100} onBlur={(e) => +e.target.value !== i.price / 100 && save(i.id, { price_rupees: +e.target.value })} aria-label="Price in rupees" /></label>
            <span className="flex gap-2">
              {i.type !== 'title' && <button className="btn-ghost !min-h-8 !py-1 text-sm" onClick={() => setShow(i.id)}>Showcase</button>}
              <button className={`${i.published ? 'btn-ghost' : 'btn-primary'} !min-h-8 !py-1 text-sm`} onClick={() => save(i.id, { published: !i.published })}>{i.published ? 'Unpublish' : 'Publish'}</button>
            </span>
          </div>
        ))}
      </section>

      {waiting.length > 0 && (
        <section className="card space-y-3 p-4">
          <h3 className="font-semibold">New community art</h3>
          <p className="text-sm text-muted">Merged into the code but not in the catalogue yet. Add it as a draft, choose free or premium, then publish.</p>
          <div className="flex flex-wrap gap-3">
            {waiting.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line p-2 pr-3">
                <Avatar id={c.type === 'avatar' ? c.id : 'owl'} deco={c.type === 'decoration' ? c.id : null} size={40} name="Q" />
                <span className="text-sm"><b className="block">{c.name}</b><span className="text-xs text-muted">@{c.author} · {c.license}</span></span>
                <button className="btn-primary !min-h-8 !py-1 text-sm" onClick={() => registerFile(c)}>Add draft</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card space-y-3 p-4">
        <h3 className="font-semibold">Add community art by id</h3>
        <p className="text-sm text-muted">After merging an artist's PR, register the id here. It starts as a draft: set the unlock rule and price, check the showcase, then publish.</p>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_160px_160px_auto]">
          <input className="input" placeholder="id (as in the code)" value={add.id} onChange={(e) => setAdd({ ...add, id: e.target.value })} />
          <input className="input" placeholder="Name" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
          <Select value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value })} aria-label="Type"><option value="decoration">Decoration</option><option value="avatar">Avatar</option></Select>
          <Select value={add.collection} onChange={(e) => setAdd({ ...add, collection: e.target.value })} aria-label="Collection">{Object.entries(COLLECTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
          <button className="btn-primary" onClick={register} disabled={!add.id}>Add draft</button>
        </div>
      </section>
    </div>
  );
}
