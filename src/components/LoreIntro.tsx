import { useEffect, useMemo, useState } from 'react';

/**
 * The "LORE of the Algorithm" intro: the title builds out of the dark while milestones from the history of
 * algorithms drift past, then the subtitle and a way in. Admins edit the words and the fact pool in Studio → Lore;
 * every play picks a fresh set of facts, shown in date order and ending on "Today · you". Skippable.
 */
export interface LoreConfig { enabled: boolean; when: 'logged-out' | 'first'; title: string; subtitle: string; tagline: string; perPlay: number; facts: [string, string][] }

// where facts float (percent of the screen), kept clear of the title in the middle
const SPOTS = [[8, 14], [62, 10], [6, 74], [64, 80], [30, 6], [74, 62], [4, 42], [36, 88], [46, 66], [70, 28], [18, 58], [56, 92]];
import { PLAYED, SEEN } from '../loreGate';
import { loadFonts } from '../fonts';

/** Rough sort key from labels like "c. 300 BC", "499", "Today". */
const yearOf = (y: string) => { const n = parseInt(y.replace(/[^\d]/g, '')) || 0; return /BC/i.test(y) ? -n : /today/i.test(y) ? 1e5 : n; };

export function LoreIntro({ cfg, onDone }: { cfg: LoreConfig; onDone: () => void }) {
  useEffect(() => loadFonts('lore'), []);
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [leaving, setLeaving] = useState(false);
  const facts = useMemo(() => {
    const pool = [...cfg.facts];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return [...pool.slice(0, Math.max(0, Math.min(cfg.perPlay, SPOTS.length) - 1)).sort((a, b) => yearOf(a[0]) - yearOf(b[0])), ['Today', 'you'] as [string, string]];
  }, []);
  const order = useMemo(() => SPOTS.slice(0, facts.length).sort(() => Math.random() - 0.5), []);
  const finish = () => {
    try { sessionStorage.setItem(PLAYED, '1'); localStorage.setItem(SEEN, '1'); } catch { /* storage unavailable */ }
    setLeaving(true); setTimeout(onDone, reduced ? 0 : 700);
  };
  const step = 7.6 / facts.length; // facts arrive over about eight seconds, whatever the count
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') finish(); };
    window.addEventListener('keydown', onKey);
    const t = reduced ? undefined : setTimeout(finish, 17000);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t); };
  }, []);
  return (
    <div className={`lore ${reduced ? 'is-still' : ''} ${leaving ? 'is-leaving' : ''}`} role="dialog" aria-label={`Welcome to ${cfg.title} ${cfg.subtitle}`}>
      <div className="lore-stars" aria-hidden />
      <div className="lore-glow" aria-hidden />
      {facts.map(([year, line], i) => (
        <p key={year + line} className="lore-fact" style={{ left: `${order[i][0]}%`, top: `${order[i][1]}%`, animationDelay: `${2.4 + i * step}s` }}>
          <span className="lore-year">{year}</span>{line}
        </p>
      ))}
      <div className="lore-title">
        <h1 aria-label={cfg.title}>{cfg.title.split('').map((c, i) => <span key={i} style={{ animationDelay: `${1.2 + i * 0.35}s` }}>{c}</span>)}</h1>
        <p className="lore-of">{cfg.subtitle}</p>
        <p className="lore-tag">{cfg.tagline}</p>
        <button className="lore-begin" onClick={finish}>Begin the journey</button>
      </div>
      <button className="lore-skip" onClick={finish}>Skip</button>
    </div>
  );
}

/** Studio → Lore: switch the intro on or off, choose when it plays, edit its words and the fact pool. */
export function LoreSettings({ api, toast }: { api: <T>(p: string, o?: any) => Promise<T>; toast: (m: string, t?: 'ok' | 'err') => void }) {
  const [cfg, setCfg] = useState<LoreConfig | null>(null), [preview, setPreview] = useState(false);
  useEffect(() => { api<LoreConfig>('/admin/lore').then(setCfg).catch((e) => toast(e.message, 'err')); }, []);
  if (!cfg) return null;
  const save = async () => { try { setCfg(await api<LoreConfig>('/admin/lore', { method: 'PUT', body: cfg })); toast('Saved'); } catch (e: any) { toast(e.message, 'err'); } };
  const reset = async () => { if (!confirm('Restore the default words and facts?')) return; setCfg(await api<LoreConfig>('/admin/lore/reset', { method: 'POST' })); toast('Restored defaults'); };
  const setFact = (i: number, k: 0 | 1, v: string) => setCfg({ ...cfg, facts: cfg.facts.map((f, j) => (j === i ? (k ? [f[0], v] : [v, f[1]]) : f)) as [string, string][] });
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      {preview && <LoreIntro cfg={cfg} onDone={() => { setPreview(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }} />}
      <section className="journal h-fit space-y-3 p-5">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />Show the intro</label>
        <label className="block text-sm"><span className="label">When</span>
          <span className="flex gap-3"><label className="flex items-center gap-1"><input type="radio" checked={cfg.when === 'logged-out'} onChange={() => setCfg({ ...cfg, when: 'logged-out' })} />Every visit while signed out</label>
            <label className="flex items-center gap-1"><input type="radio" checked={cfg.when === 'first'} onChange={() => setCfg({ ...cfg, when: 'first' })} />First visit only</label></span></label>
        <label className="block"><span className="label">Title</span><input className="input" maxLength={16} value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} /></label>
        <label className="block"><span className="label">Subtitle</span><input className="input" maxLength={40} value={cfg.subtitle} onChange={(e) => setCfg({ ...cfg, subtitle: e.target.value })} /></label>
        <label className="block"><span className="label">Tagline</span><input className="input" maxLength={120} value={cfg.tagline} onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm">Facts per play <input className="input !w-20" type="number" min={3} max={12} value={cfg.perPlay} onChange={(e) => setCfg({ ...cfg, perPlay: +e.target.value })} /></label>
        <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={save}>Save</button><button className="btn-ghost" onClick={() => { document.documentElement.requestFullscreen?.().catch(() => {}); setPreview(true); }}>Watch the intro</button><button className="btn-ghost" onClick={reset}>Restore defaults</button></div>
      </section>
      <section className="journal space-y-2 p-5">
        <p className="label">Fact pool ({cfg.facts.length}) · each play picks {cfg.perPlay - 1} at random, in date order, then "Today · you"</p>
        {cfg.facts.map(([y, l], i) => (
          <div key={i} className="flex gap-2">
            <input className="input !w-28" maxLength={20} value={y} onChange={(e) => setFact(i, 0, e.target.value)} aria-label="Year" />
            <input className="input flex-1" maxLength={140} value={l} onChange={(e) => setFact(i, 1, e.target.value)} aria-label="Fact" />
            <button className="btn-ghost !min-h-9" onClick={() => setCfg({ ...cfg, facts: cfg.facts.filter((_, j) => j !== i) })} aria-label="Remove fact">✕</button>
          </div>
        ))}
        <button className="btn-ghost" onClick={() => setCfg({ ...cfg, facts: [...cfg.facts, ['', '']] })}>Add a fact</button>
      </section>
    </div>
  );
}
