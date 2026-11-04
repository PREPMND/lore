import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { User } from '../types';
import { THEMES, isThemeId } from '../themes';
import { PixelIcon } from '../components/Icons';
import { Scenery } from '../components/Scenery';
import { checkout, rupees } from '../payments';
import { Avatar } from '../themes/avatars';

interface Item { id: string; kind: 'theme' | 'pack' | 'bundle' | 'pass' | 'avatar' | 'deco'; name: string; description: string; price: number; unlocked: boolean; owned: boolean; contents?: string[]; worth?: number; questions?: number; days?: number }

const themeOf = (id: string) => { const t = id.startsWith('theme:') ? id.slice(6) : ''; return isThemeId(t) ? t : null; };
const KIND = { theme: 'Theme', pack: 'Scenario pack', bundle: 'Bundle', pass: 'Pass', avatar: 'Avatar', deco: 'Decoration' } as const;
const GROUPS: [string, (i: Item) => boolean][] = [['Bundles', (i) => i.kind === 'bundle'], ['Themes', (i) => i.kind === 'theme'], ['Avatars & decorations', (i) => i.kind === 'avatar' || i.kind === 'deco'], ['Scenario packs', (i) => i.kind === 'pack']];

/** Themes, scenario packs and bundles. Premium unlocks all of it; anyone can preview a theme before buying. */
/** The store's header follows your local time (morning, afternoon, evening, night), tinted from the active theme's own
 *  colours so it suits every theme. A different pick is featured each hour. */
const PERIODS = [
  { from: 5, name: 'Morning market', line: 'Fresh stock at first light.' },
  { from: 11, name: 'Afternoon market', line: 'The stalls are busy.' },
  { from: 17, name: 'Evening market', line: 'Lanterns are coming on.' },
  { from: 20, name: 'Night market', line: 'Quiet aisles, open late.' },
];
function StoreSky({ items, premium }: { items: Item[]; premium: boolean }) {
  const now = new Date(), h = now.getHours() + now.getMinutes() / 60;
  const i = h >= 20 || h < 5 ? 3 : h >= 17 ? 2 : h >= 11 ? 1 : 0, p = PERIODS[i];
  // sun by day, moon by night, travelling across the band
  const day = i < 3, t = day ? (h - 5) / 15 : ((h + 24 - 20) % 24) / 9, x = 72 + Math.min(1, Math.max(0, t)) * 22, y = 62 - Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * 34; // kept to the right, clear of the text
  const pickable = items.filter((x) => !x.unlocked && x.kind !== 'bundle'), pick = pickable.length ? pickable[now.getHours() % pickable.length] : null;
  return (
    <div className={`store-sky is-${['dawn', 'day', 'dusk', 'night'][i]}`}>
      <span className="store-sky-orb" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden />
      {i === 3 && <span className="store-sky-stars" aria-hidden />}
      <div className="relative pr-14 sm:pr-[30%]">
        <p className="label !mb-1">{p.name}</p>
        <h2 className="h-display text-2xl">Themes, cosmetics &amp; bundles</h2>
        <p className="mt-1 text-sm text-muted">{premium ? 'Everything here is included with your Premium.' : `${p.line} Buy once, keep for life, or get it all with Premium.`}</p>
        {pick && <a href={`#item-${pick.id}`} className="store-pick"><PixelIcon name="spark" size={11} />This hour: <b>{pick.name}</b></a>}
      </div>
    </div>
  );
}

export function StoreSection({ configured }: { configured: boolean }) {
  const { user, setUser, toast, setPreview, setTheme } = useSession();
  const { data, reload } = useApi<{ premium: boolean; items: Item[] }>('/store');
  const [busy, setBusy] = useState<string | null>(null);
  const items = (data?.items || []).filter((i) => i.kind !== 'pass');
  if (!items.length) return null;

  const buy = async (i: Item) => {
    setBusy(i.id);
    try {
      const r = await checkout('/premium/order-item', { item: i.id });
      if (r) { setUser({ ...(user as User), unlocked: r.unlocked }); toast(`${i.name} is yours. Enjoy!`); reload(); }
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(null); }
  };

  return (
    <section id="store" className="mt-10 scroll-mt-6">
      <StoreSky items={items} premium={!!data?.premium} />
      {GROUPS.map(([title, match]) => items.some(match) && (
      <div key={title}>
      <h3 className="label mt-6">{title}</h3>
      <div className="mt-2 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {items.filter(match).map((i) => {
          const t = themeOf(i.id);
          return (
            <article key={i.id} id={`item-${i.id}`} className={`store-card ${i.kind === 'bundle' ? 'is-bundle' : ''}`}>
              {t ? <div data-theme={t} className="store-art"><Scenery theme={t} /></div>
                : i.kind === 'avatar' || i.kind === 'deco' ? <div className="store-art store-art-plain"><Avatar id={i.kind === 'avatar' ? i.id.slice(7) : (user?.avatar || 'fox')} deco={i.kind === 'deco' ? i.id.slice(5) : null} name={user?.name} size={i.kind === 'deco' ? 76 : 96} /></div>
                : <div className="store-art store-art-plain"><PixelIcon name={i.kind === 'bundle' ? 'crown' : 'gem'} size={42} /></div>}
              <div className="flex flex-1 flex-col p-5">
                <p className="label">{KIND[i.kind]}</p>
                <h3 className="h-display mt-1 text-xl leading-tight">{i.name}</h3>
                <p className="mt-2 text-sm text-muted">{i.description}</p>
                {t && THEMES[t].features?.length ? <><p className="label mt-3">What changes</p><ul className="mt-1 space-y-1 text-sm">{THEMES[t].features!.map((f) => <li key={f} className="flex gap-2"><PixelIcon name="spark" size={11} className="mt-1 shrink-0 text-gold" />{f}</li>)}</ul></> : null}
                {i.contents && <ul className="mt-3 space-y-1 text-sm">{i.contents.map((c) => <li key={c} className="flex items-center gap-2"><PixelIcon name="star" size={11} className="text-gold" />{c}</li>)}</ul>}
                {i.questions ? <p className="mt-3 text-sm text-muted">{i.questions} exclusive scenario{i.questions === 1 ? '' : 's'}</p> : null}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                  {i.unlocked ? (
                    t ? <button className="btn-primary" onClick={() => setTheme(t)}>Use this theme</button>
                      : i.kind === 'avatar' || i.kind === 'deco' ? <Link to="/settings" className="btn-ghost">{i.owned ? 'Owned · use it' : 'Included · use it'}</Link>
                      : <span className="chip border-gold/50 text-gold">{i.owned ? 'Owned' : 'Included with Premium'}</span>
                  ) : <>
                    <span className="mr-auto">
                      <span className="h-display text-2xl">{rupees(i.price)}</span>
                      {i.worth && i.worth > i.price ? <span className="ml-2 text-sm text-muted line-through">{rupees(i.worth)}</span> : null}
                    </span>
                    {t && <button className="btn-ghost" onClick={() => setPreview(t)}>Preview</button>}
                    <button className="btn-primary" disabled={!configured || !!busy} onClick={() => buy(i)}>{busy === i.id ? 'Opening…' : 'Buy'}</button>
                  </>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      </div>
      ))}
    </section>
  );
}

/** Shown while a locked theme is being previewed: unlock it or go back. */
export function PreviewBar() {
  const { preview, setPreview } = useSession();
  if (!preview) return null;
  return (
    <div className="preview-bar" role="status">
      <PixelIcon name="lens" size={14} />
      <span>Previewing <b>{THEMES[preview].name}</b></span>
      <Link to="/premium#store" className="btn-primary !min-h-8 !py-1 text-sm">Unlock</Link>
      <button className="btn-ghost !min-h-8 !py-1 text-sm" onClick={() => setPreview(null)}>Exit preview</button>
    </div>
  );
}

/** Studio → Store: prices, availability, bundles and packs, and manual grants. */
export function StudioStoreManager() {
  const { toast } = useSession();
  const { data, reload } = useApi<{ items: (Item & { includes: (string | number)[]; active: boolean; sold: number; ord: number })[]; questions: { id: number; title: string }[] }>('/admin/store');
  const [draft, setDraft] = useState({ id: 'bundle:', name: '', description: '', price_rupees: '49', includes: [] as (string | number)[] });
  const [grant, setGrant] = useState({ email: '', item: '' });
  const save = async (id: string, body: object) => { try { await api(`/admin/store/${encodeURIComponent(id)}`, { method: 'PUT', body }); toast('Saved'); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const create = async () => { try { await api('/admin/store', { body: draft }); toast('Item created'); setDraft({ ...draft, id: 'bundle:', name: '', description: '', includes: [] }); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const doGrant = async (remove = false) => { try { await api('/admin/store/grant', { body: { ...grant, remove } }); toast(remove ? 'Removed' : 'Granted'); } catch (e: any) { toast(e.message, 'err'); } };
  if (!data) return null;
  const kind = draft.id.split(':')[0];
  const toggle = (v: string | number) => setDraft({ ...draft, includes: draft.includes.includes(v) ? draft.includes.filter((x) => x !== v) : [...draft.includes, v] });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="space-y-3">
        {data.items.map((i) => (
          <div key={i.id} className="card grid items-center gap-x-4 gap-y-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="truncate font-semibold">{i.name}</p>
              <p className="truncate text-xs text-muted"><code>{i.id}</code> · {i.sold} sold</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{i.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-sm">₹<input className="input !w-24" type="number" min={0} defaultValue={i.price / 100} onBlur={(e) => +e.target.value !== i.price / 100 && save(i.id, { price_rupees: +e.target.value })} aria-label={`Price of ${i.name}`} /></label>
              <button className={`btn-ghost !min-h-9 w-24 justify-center ${i.active ? '' : 'opacity-60'}`} onClick={() => save(i.id, { active: !i.active })}>{i.active ? 'On sale' : 'Hidden'}</button>
            </div>
          </div>
        ))}
        <p className="text-xs text-muted">Prices save when you leave the field. Premium members get everything here for free. Theme items must match a theme marked <code>premium</code> in its folder.</p>
      </section>
      <aside className="space-y-5">
        <div className="journal space-y-3 p-5">
          <p className="label">New bundle or pack</p>
          <input className="input" value={draft.id} onChange={(e) => setDraft({ ...draft, id: e.target.value, includes: [] })} aria-label="Item id" placeholder="bundle:placement-season or pack:graphs" />
          <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Name" aria-label="Name" />
          <textarea className="input min-h-16" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="One or two lines for the store card" aria-label="Description" />
          <label className="flex items-center gap-2 text-sm">Price ₹<input className="input !w-28" type="number" min={0} value={draft.price_rupees} onChange={(e) => setDraft({ ...draft, price_rupees: e.target.value })} /></label>
          <div className="max-h-48 space-y-1 overflow-y-auto text-sm">
            {kind === 'bundle' && data.items.filter((i) => i.kind !== 'bundle').map((i) => <label key={i.id} className="flex items-center gap-2"><input type="checkbox" checked={draft.includes.includes(i.id)} onChange={() => toggle(i.id)} />{i.name}</label>)}
            {kind === 'pack' && (data.questions.length ? data.questions.map((q) => <label key={q.id} className="flex items-center gap-2"><input type="checkbox" checked={draft.includes.includes(q.id)} onChange={() => toggle(q.id)} />{q.title}</label>)
              : <p className="text-muted">Mark questions Premium in Compose first.</p>)}
          </div>
          <button className="btn-primary w-full" onClick={create}>Create</button>
        </div>
        <div className="journal space-y-3 p-5">
          <p className="label">Grant an item</p>
          <input className="input" placeholder="learner@email.com" value={grant.email} onChange={(e) => setGrant({ ...grant, email: e.target.value })} />
          <input className="input" placeholder="theme:archive" value={grant.item} onChange={(e) => setGrant({ ...grant, item: e.target.value })} />
          <div className="flex gap-2"><button className="btn-primary flex-1" disabled={!grant.email || !grant.item} onClick={() => doGrant()}>Grant</button><button className="btn-ghost" disabled={!grant.email || !grant.item} onClick={() => doGrant(true)}>Remove</button></div>
        </div>
      </aside>
    </div>
  );
}
