import { useState } from 'react';
import { api, useSession, fmtDate } from '../lib';
import type { PlatformStats, User } from '../types';

/** Username fields + sync. Shared by onboarding and Settings. */
export function LinkedAccounts({ onDone, cta = 'Save & sync' }: { onDone?: (s: PlatformStats | null) => void; cta?: string }) {
  const { user, setUser, toast } = useSession();
  const [lc, setLc] = useState(user?.lc_username || '');
  const [cf, setCf] = useState(user?.cf_handle || '');
  const [busy, setBusy] = useState(false);
  const stats = user?.platform_stats;

  const save = async () => {
    setBusy(true);
    try {
      let u = await api<User>('/auth/me', { method: 'PATCH', body: { lc_username: lc, cf_handle: cf } });
      let s: PlatformStats | null = null;
      if (lc.trim() || cf.trim()) { s = await api<PlatformStats>('/me/sync', { method: 'POST' }); u = { ...u, platform_stats: s }; }
      setUser(u);
      if (s && Object.keys(s.errors).length) toast(Object.values(s.errors).join(' '), 'err');
      else if (s) toast(`Synced. ${s.matched} accepted problem${s.matched === 1 ? '' : 's'} matched to the question bank.`);
      onDone?.(s);
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">LeetCode username</span><input className="input" value={lc} onChange={(e) => setLc(e.target.value)} placeholder="e.g. neal_wu" autoComplete="off" /></label>
        <label className="block"><span className="label">Codeforces handle</span><input className="input" value={cf} onChange={(e) => setCf(e.target.value)} placeholder="e.g. tourist" autoComplete="off" /></label>
      </div>
      <p className="text-xs text-muted">Only public profile data is read. No passwords. LeetCode shares solve counts per difficulty and tag and your 50 most recent accepted problems; Codeforces shares full accepted history and rating. Matches appear as “imported”, separate from what you record yourself.</p>
      {stats && (
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          {stats.leetcode && <div className="card p-3"><span className="label">LeetCode · {stats.leetcode.username}</span>{stats.leetcode.solved.all ?? 0} solved <span className="text-muted">({stats.leetcode.solved.easy ?? 0} E · {stats.leetcode.solved.medium ?? 0} M · {stats.leetcode.solved.hard ?? 0} H)</span></div>}
          {stats.codeforces && <div className="card p-3"><span className="label">Codeforces · {stats.codeforces.handle}</span>{stats.codeforces.solved} solved{stats.codeforces.rating ? <span className="text-muted"> · {stats.codeforces.rating} {stats.codeforces.rank}</span> : ''}</div>}
          {Object.entries(stats.errors || {}).map(([k, v]) => <p key={k} className="text-danger sm:col-span-2">{k}: {v}</p>)}
          <p className="text-xs text-muted sm:col-span-2">Last synced {fmtDate(stats.synced_at)} · {stats.matched} matched in the question bank</p>
        </div>
      )}
      <button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'Reading your profiles…' : cta}</button>
    </div>
  );
}
