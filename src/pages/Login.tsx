import { useState, type FormEvent, useEffect } from 'react';
import { Navigate, Link, useSearchParams } from 'react-router-dom';
import { api, useSession } from '../lib';
import { THEMES } from '../themes';
import type { ThemeId, User } from '../types';
import { AmbientWorld } from '../world/WorldExplorer';
import { loadAllThemeFonts } from '../fonts';

export default function Login() {
  const { user, setUser, setTheme, theme } = useSession();
  useEffect(loadAllThemeFonts, []);
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>(params.get('new') ? 'register' : 'login');
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      let ref = ''; try { ref = localStorage.getItem('dsa-ref') || ''; } catch { /* storage unavailable */ }
      let u = await api<User>(`/auth/${mode}`, { body: mode === 'register' && ref ? { ...form, ref } : form });
      if (mode === 'register') try { localStorage.removeItem('dsa-ref'); } catch { /* storage unavailable */ }
      if (mode === 'register') u = await api<User>('/auth/me', { method: 'PATCH', body: { theme } });
      else setTheme(u.theme);
      setUser(u);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0"><AmbientWorld /></div>
      <div className="world-shade pointer-events-none absolute inset-0" />
      <div className="relative grid min-h-screen content-center items-end gap-5 p-5 md:gap-10 md:p-12 lg:content-normal lg:grid-cols-[1.3fr_1fr] lg:items-center">
        <div className="rise max-w-xl">
          <p className="eyebrow">DSA Expedition</p>
          <h1 className="h-display mt-2 text-3xl leading-[1.05] md:mt-3 md:text-7xl">Every problem is a landmark.</h1>
          <p className="mt-5 hidden max-w-md text-muted md:block md:text-lg">Every topic is a region of one continent. Map your preparation, return to what fades, and see the route you have actually walked.</p>
          <div className="mt-6 hidden flex-wrap gap-2 md:flex" role="radiogroup" aria-label="Theme">
            {(Object.keys(THEMES) as ThemeId[]).filter((t) => !THEMES[t].premium).map((t) => (
              <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} className={`chip !px-3 !py-1 backdrop-blur ${theme === t ? '!border-gold !text-gold' : 'bg-bg/40 hover:text-text'}`}>{THEMES[t].name}</button>
            ))}
          </div>
        </div>
        <form onSubmit={submit} className="journal fade-in w-full max-w-sm justify-self-center p-5 md:p-7 lg:justify-self-end">
          <h2 className="h-display text-3xl">{mode === 'login' ? 'Return to camp' : 'Begin the expedition'}</h2>
          <div className="ornament my-5" />
          <div className="space-y-4">
            {mode === 'register' && <label className="block"><span className="label">Name</span><input className="input" value={form.name} onChange={set('name')} autoComplete="name" /></label>}
            <label className="block"><span className="label">Email</span><input className="input" type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></label>
            <label className="block"><span className="label">Password</span><input className="input" type="password" required minLength={8} value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
          </div>
          {err && <p className="mt-4 text-sm text-danger" role="alert">{err}</p>}
          {mode === 'login' && <p className="mt-2 text-right text-xs"><Link to="/forgot" className="text-muted hover:text-accent">Forgot password?</Link></p>}
          <button className="btn-primary mt-6 w-full" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
          {mode === 'register' && <p className="mt-3 text-center text-xs text-muted">By joining you agree to the <Link to="/terms" className="underline">terms</Link> and <Link to="/privacy" className="underline">privacy policy</Link>.</p>}
          <p className="mt-4 text-center text-sm text-muted">
            {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
            <button type="button" className="text-accent hover:underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button>
          </p>
        </form>
        <div className="flex flex-wrap justify-center gap-2 md:hidden" role="radiogroup" aria-label="Theme">{(Object.keys(THEMES) as ThemeId[]).filter((t) => !THEMES[t].premium).map((t) => (
              <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} className={`chip !px-3 !py-1 backdrop-blur ${theme === t ? '!border-gold !text-gold' : 'bg-bg/40 hover:text-text'}`}>{THEMES[t].name}</button>
            ))}</div>
      </div>
    </div>
  );
}
