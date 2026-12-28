import { AvatarPicker } from './Practice';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib';
import { install, isInstalled, isIOS, useCanInstall } from '../install';
import { api, useSession } from '../lib';
import { THEMES } from '../themes';
import type { ThemeId, User } from '../types';
import { PixelIcon } from '../components/Icons';
import { Scenery } from '../components/Scenery';
import { PageHead } from '../components/ui';
import { LinkedAccounts } from '../components/LinkedAccounts';
import { loadAllThemeFonts } from '../fonts';

export default function Settings() {
  const { user, setUser, toast, lite, setLite } = useSession();
  useEffect(loadAllThemeFonts, []);
  const [reveal, setReveal] = useState(user!.reveal_minutes);
  const [name, setName] = useState(user!.name);
  const save = async (body: Partial<User>) => {
    try { setUser(await api<User>('/auth/me', { method: 'PATCH', body })); toast('Settings saved'); } catch (e: any) { toast(e.message, 'err'); }
  };

  return (
    <div className="fade-in space-y-10">
      <PageHead eyebrow="Camp" title="Settings" icon="lantern" />
      <ThemePicker />

      <AppCard />
      <DeleteAccount />

      <AvatarPicker />

      <section className="journal max-w-3xl p-6">
        <h2 className="h-display mb-3 text-xl">Keyboard shortcuts</h2>
        <ul className="space-y-1 text-sm">
          {[['Ctrl/⌘ + Shift + F', 'Full screen on or off, on any page'], ['Esc', 'Leave full screen'], ['↑ ↓ then Enter', 'Move through the Quest Log and open a quest'], ['Ctrl-click a title', 'Open a quest in a new tab']].map(([k, v]) => <li key={k} className="flex gap-3"><kbd className="chip !py-0 font-mono text-xs">{k}</kbd><span className="text-muted">{v}</span></li>)}
        </ul>
      </section>

      <section className="journal max-w-3xl p-6">
        <h2 className="h-display mb-1 text-xl">Linked accounts</h2>
        <p className="mb-4 text-sm text-muted">Shows your platform history on the map and marks matching questions as imported.</p>
        <LinkedAccounts />
      </section>

      <section className="card max-w-2xl space-y-6 p-6">
        <div>
          <label className="label" htmlFor="reveal">Discovery reveal delay</label>
          <p className="mb-2 text-sm text-muted">How long a question stays in scenario mode before the canonical title, source link and pattern are revealed. You can always reveal early. 0 shows them immediately.</p>
          <div className="flex items-center gap-3">
            <input id="reveal" type="number" min={0} max={120} className="input !w-28" value={reveal} onChange={(e) => setReveal(+e.target.value)} /><span className="text-sm text-muted">minutes</span>
            <button className="btn-ghost" disabled={reveal === user!.reveal_minutes} onClick={() => save({ reveal_minutes: reveal })}>Save</button>
          </div>
        </div>
        <label className="flex items-center justify-between gap-4">
          <span><span className="label">Focus mode</span><span className="text-sm text-muted">Hides decorations and effects and uses plain theme colours. Good for slow devices and deep work. A link ending in ?mode=lite turns it on too.</span></span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={lite} onChange={(e) => setLite(e.target.checked)} />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span><span className="label">Reduced motion</span><span className="text-sm text-muted">Turns off transitions and animations. Your system setting is respected either way.</span></span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={!!user!.reduced_motion} onChange={(e) => save({ reduced_motion: e.target.checked ? 1 : 0 })} />
        </label>
        <div>
          <label className="label" htmlFor="name">Display name</label>
          <div className="flex gap-3"><input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn-ghost" disabled={!name.trim() || name === user!.name} onClick={() => save({ name })}>Save</button></div>
        </div>
      </section>
    </div>
  );
}

/** Themes: free ones apply at once; locked premium ones show what they add, a price and a 90-second preview. */
function ThemePicker() {
  const { theme, setTheme, canUse, preview, setPreview } = useSession();
  const { data } = useApi<{ items: { id: string; price: number }[] }>('/store');
  const price = (t: ThemeId) => { const p = data?.items.find((i) => i.id === `theme:${t}`)?.price; return p ? `₹${(p / 100).toLocaleString('en-IN')}` : null; };
  const ids = Object.keys(THEMES) as ThemeId[];
  const card = (t: ThemeId) => {
    const locked = !canUse(t), on = theme === t, trying = preview === t;
    return (
      <div key={t} data-theme={t} className={`theme-card ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`}>
        <button onClick={() => setTheme(t)} className="block w-full text-left" aria-pressed={on} aria-label={locked ? `Preview ${THEMES[t].name}` : `Use ${THEMES[t].name}`}>
          <div className="relative aspect-[16/7] overflow-hidden"><Scenery theme={t} />{locked && <span className="theme-lock"><PixelIcon name="lock" size={11} />Premium</span>}</div>
        </button>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2"><span className="font-display text-lg font-semibold">{THEMES[t].name}</span>{on && <span className="chip border-gold/50 text-gold">Active</span>}{trying && <span className="chip border-accent/50 text-accent">Previewing</span>}</div>
          <p className="text-sm text-muted">{THEMES[t].tagline}</p>
          {locked && THEMES[t].features?.length ? <ul className="space-y-1 text-sm">{THEMES[t].features!.slice(0, 3).map((f) => <li key={f} className="flex gap-2"><PixelIcon name="spark" size={11} className="mt-1 shrink-0 text-gold" />{f}</li>)}</ul> : null}
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
            {locked ? <>
              <Link to="/premium#store" className="btn-primary !min-h-9 !py-1 text-sm"><PixelIcon name="gem" size={12} />{price(t) ? `Unlock · ${price(t)}` : 'Unlock'}</Link>
              <button className="btn-ghost !min-h-9 !py-1 text-sm" onClick={() => setPreview(trying ? null : t)}>{trying ? 'End preview' : 'Preview'}</button>
            </> : !on && <button className="btn-ghost !min-h-9 !py-1 text-sm" onClick={() => setTheme(t)}>Use theme</button>}
          </div>
        </div>
      </div>
    );
  };
  return (
    <section className="space-y-6">
      <div>
        <h2 className="h-display mb-1 text-xl">Theme</h2>
        <p className="mb-4 text-sm text-muted">Changes apply at once and are saved to your account.</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{ids.filter((t) => !THEMES[t].premium).map(card)}</div>
      </div>
      <div>
        <h3 className="h-display mb-1 text-lg">Premium themes</h3>
        <p className="mb-4 text-sm text-muted">Yours for life once bought, or included with Premium. Preview any of them for 90 seconds.</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{ids.filter((t) => THEMES[t].premium).map(card)}</div>
      </div>
    </section>
  );
}

/** Install the web app (the browser's own install, nothing to download from us) and full screen. */
function AppCard() {
  const { toast } = useSession();
  const canInstall = useCanInstall(), installed = isInstalled();
  return (
    <section className="journal max-w-3xl p-6">
      <h2 className="h-display mb-1 text-xl">App</h2>
      <p className="mb-4 text-sm text-muted">{installed ? 'You are using the installed app.' : 'Install DSA Expedition to open it from your home screen or dock, without browser bars. It is the same site, so your account and progress stay as they are.'}</p>
      <div className="flex flex-wrap gap-2">
        {!installed && (canInstall ? <button className="btn-primary" onClick={async () => { if (await install()) toast('Installed. Open it from your home screen.'); }}><PixelIcon name="satchel" size={14} />Install the app</button>
          : isIOS() ? <span className="chip !py-1.5 text-sm">On iPhone: Share, then "Add to Home Screen"</span>
          : <span className="chip !py-1.5 text-sm">Use your browser menu: "Install app" or "Add to Home screen"</span>)}
        {document.fullscreenEnabled && <button className="btn-ghost" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}><PixelIcon name="lens" size={14} />Full screen</button>}
      </div>
    </section>
  );
}

/** Delete the account and everything tied to it. Payment records stay, because tax law requires them. */
function DeleteAccount() {
  const { setUser, toast } = useSession();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('/auth/delete', { body: { password: pw } }); setUser(null); toast('Your account was deleted.'); location.assign('/'); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <section className="journal max-w-3xl p-6">
      <h2 className="h-display mb-1 text-xl">Delete account</h2>
      <p className="mb-4 text-sm text-muted">Removes your profile, progress, solved log, code, collections, rooms, projects and everything else tied to you. Payment receipts are kept, as the law requires. This can't be undone.</p>
      {!open ? <button className="btn-ghost !border-danger !text-danger" onClick={() => setOpen(true)}>Delete my account…</button> : (
        <form onSubmit={go} className="flex flex-wrap items-end gap-2">
          <label className="block min-w-60 flex-1"><span className="label">Type your password to confirm</span>
            <input className="input" type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
          <button className="btn-primary !bg-danger !border-danger" disabled={busy || !pw}>{busy ? 'Deleting…' : 'Delete forever'}</button>
          <button type="button" className="btn-ghost" onClick={() => { setOpen(false); setPw(''); setErr(''); }}>Cancel</button>
          {err && <p className="w-full text-sm text-danger">{err}</p>}
        </form>
      )}
    </section>
  );
}
