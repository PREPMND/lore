import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, useSession } from '../lib';
import type { User } from '../types';
import { Scenery } from '../components/Scenery';

/** A centred card over the theme's scenery, used by the account pages. */
const Shell = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="relative min-h-screen overflow-hidden">
    <div className="absolute inset-0 opacity-50"><Scenery /></div>
    <div className="relative grid min-h-screen place-items-center p-6">
      <div className="journal fade-in w-full max-w-sm p-7"><h1 className="h-display text-3xl">{title}</h1><div className="ornament my-5" />{children}</div>
    </div>
  </div>
);

export function ForgotPassword() {
  const [email, setEmail] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { setMsg((await api<{ message: string }>('/auth/forgot', { body: { email } })).message); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Forgot your password?">
      {msg ? <p className="text-sm">{msg} Check your inbox (and spam folder); the link works for one hour.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted">Enter your email and we'll send a link to choose a new password.</p>
          <label className="block"><span className="label">Email</span><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          {err && <p className="text-sm text-danger">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <p className="mt-5 text-sm"><Link to="/login" className="text-accent hover:underline">Back to sign in</Link></p>
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams(), nav = useNavigate(), { setUser, toast } = useSession();
  const [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return setErr("The passwords don't match.");
    setBusy(true); setErr('');
    try { setUser(await api<User>('/auth/reset', { body: { token: params.get('token'), password: pw } })); toast('Password changed. Other devices have been signed out.'); nav('/', { replace: true }); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Choose a new password">
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="label">New password</span><input className="input" type="password" required minLength={8} maxLength={200} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
        <label className="block"><span className="label">Repeat it</span><input className="input" type="password" required minLength={8} maxLength={200} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></label>
        {err && <p className="text-sm text-danger">{err} {/expired|used/.test(err) && <Link to="/forgot" className="text-accent">Get a new link</Link>}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
      </form>
    </Shell>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams(), { user, setUser } = useSession();
  const [state, setState] = useState<'working' | 'done' | 'error'>('working'), [err, setErr] = useState('');
  useEffect(() => {
    api('/auth/verify', { body: { token: params.get('token') } })
      .then(() => { setState('done'); if (user) setUser({ ...user, email_verified: 1 } as User); })
      .catch((x) => { setErr(x.message); setState('error'); });
  }, []);
  return (
    <Shell title={state === 'done' ? 'Email confirmed' : state === 'error' ? 'Link not valid' : 'Confirming…'}>
      <p className="text-sm">{state === 'done' ? 'Thanks! Your email is confirmed.' : state === 'error' ? err : 'One moment…'}</p>
      {state !== 'working' && <Link to="/" className="btn-primary mt-5 inline-flex">Continue</Link>}
    </Shell>
  );
}

/** A slim, dismissible reminder for accounts that haven't confirmed their email yet. */
export function VerifyBanner() {
  const { user, toast } = useSession();
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem('verify-banner') === 'hidden'; } catch { return false; } });
  if (!user || user.email_verified || hidden) return null;
  const resend = async () => { try { await api('/auth/verify/send', { method: 'POST' }); toast(`Confirmation link sent to ${user.email}.`); } catch (x: any) { toast(x.message, 'err'); } };
  return (
    <div className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-theme border border-gold/40 bg-surface px-4 py-2 text-sm md:mx-8">
      <span className="flex-1">Confirm your email to unlock AI scenarios and keep your account recoverable.</span>
      <button className="btn-ghost !min-h-8 !py-1 text-xs" onClick={resend}>Resend link</button>
      <button className="text-xs text-muted hover:text-text" onClick={() => { setHidden(true); try { sessionStorage.setItem('verify-banner', 'hidden'); } catch { /* storage unavailable */ } }}>Later</button>
    </div>
  );
}
