import { useState } from 'react';
import { api, useSession } from '../lib';
import { Select } from '../components/Select';

export interface Coupon { code: string; kind: 'percent' | 'days'; value: number; max_uses: number; expires_on: string | null; active: number; uses: number; note: string }
const EMPTY = { code: '', kind: 'percent', value: '20', max_uses: '50', expires_on: '', note: '' };

/** Studio → Premium: discount codes and free-day codes for clubs and campaigns. */
export function CouponManager({ coupons, reload }: { coupons: Coupon[]; reload: () => void }) {
  const { toast } = useSession();
  const [f, setF] = useState(EMPTY);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const run = async (fn: () => Promise<unknown>, msg: string) => { try { await fn(); toast(msg); reload(); return true; } catch (e: any) { toast(e.message, 'err'); return false; } };
  return (
    <div className="journal space-y-4 p-5">
      <p className="label">Codes</p>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api('/admin/premium/coupons', { body: f }), 'Code created.')) setF(EMPTY); }}>
        <label className="text-sm">Code<input className="input mt-1 uppercase" required placeholder="CSECLUB20" value={f.code} onChange={set('code')} /></label>
        <label className="text-sm">Gives<Select value={f.kind} onChange={set('kind')} aria-label="What the code gives"><option value="percent">Percent off a plan</option><option value="days">Free Premium days</option></Select></label>
        <label className="text-sm">{f.kind === 'percent' ? 'Percent off' : 'Days'}<input className="input mt-1" type="number" min={1} max={90} required value={f.value} onChange={set('value')} /></label>
        <label className="text-sm">Total uses (0 = no limit)<input className="input mt-1" type="number" min={0} value={f.max_uses} onChange={set('max_uses')} /></label>
        <label className="text-sm">Last day (optional)<input className="input mt-1" type="date" value={f.expires_on} onChange={set('expires_on')} /></label>
        <button className="btn-primary self-end">Create code</button>
      </form>
      <ul className="divide-y divide-line/40 text-sm">
        {coupons.map((c) => <li key={c.code} className="flex flex-wrap items-center gap-3 py-2"><code className="font-semibold">{c.code}</code><span className="min-w-0 flex-1 text-muted">{c.kind === 'percent' ? `${c.value}% off` : `${c.value} free days`}, used {c.uses}{c.max_uses ? ` of ${c.max_uses}` : ''}{c.expires_on ? `, until ${c.expires_on}` : ''}</span><button className="btn-ghost !min-h-8 !py-1 text-xs" onClick={() => run(() => api(`/admin/premium/coupons/${c.code}`, { method: 'PATCH', body: { active: !c.active } }), c.active ? 'Code stopped.' : 'Code active again.')}>{c.active ? 'Stop' : 'Start again'}</button></li>)}
        {!coupons.length && <li className="text-muted">No codes yet.</li>}
      </ul>
    </div>
  );
}
