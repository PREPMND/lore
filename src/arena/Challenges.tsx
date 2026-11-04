import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi, useSession } from '../lib';
import type { User } from '../types';
import { PixelIcon, type IconName } from '../components/Icons';
import { ErrorBox, Loading } from '../components/ui';
import { Select } from '../components/Select';
import { ArenaHead, ArenaNav } from './common';

interface Rewards { premium_days: number; items: string[]; badge: { label: string; icon: IconName; days: number } | null; institution_change: boolean }
interface Win { id: number; place: number; status: 'awaiting_proof' | 'in_review' | 'verified' | 'rejected'; note: string | null; title: string; description: string; rewards: Rewards }

const STATUS = { awaiting_proof: ['Verify to claim', 'text-gold'], in_review: ['In review', 'text-muted'], verified: ['Verified · rewards granted', 'text-gold'], rejected: ['Please upload again', 'text-danger'] } as const;
const rewardText = (r: Rewards) => [r.badge && `“${r.badge.label}” badge for ${r.badge.days} days`, r.premium_days && `${r.premium_days} days of Premium`, r.items.length && `${r.items.length} store item${r.items.length === 1 ? '' : 's'}`, r.institution_change && 'change your institution'].filter(Boolean).join(' · ');

/** Winners claim their rewards: upload proof of identity (seen only by admins, deleted after review). */
export default function ChallengesPage() {
  const { data, error, loading, reload } = useApi<Win[]>('/challenges/me');
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  return (
    <div className="arena fade-in">
      <ArenaNav active="summit" />
      <ArenaHead eyebrow="Challenges" icon="trophy" title="Your wins" sub="Verify once to claim your rewards. Your document is private and deleted after review." />
      {data!.length ? <div className="mt-6 space-y-4">{data!.map((w) => <WinCard key={w.id} w={w} onDone={reload} />)}</div>
        : <p className="journal mt-6 p-6 text-sm text-muted">No wins yet. Challenges are announced on your <Link to="/" className="text-accent">home page</Link> and in your guild.</p>}
    </div>
  );
}

function WinCard({ w, onDone }: { w: Win; onDone: () => void }) {
  const { toast } = useSession();
  const file = useRef<HTMLInputElement>(null);
  const colleges = useApi<{ id: number; name: string; short: string }[]>(w.rewards.institution_change ? '/arena/colleges' : null).data || [];
  const [college, setCollege] = useState(''), [busy, setBusy] = useState(false);
  const send = (f?: File) => {
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) return toast('Files must be under 3 MB.', 'err');
    const rd = new FileReader();
    rd.onload = async () => {
      setBusy(true);
      try { await api(`/challenges/me/${w.id}/proof`, { body: { dataUrl: rd.result, college_id: college ? +college : undefined } }); toast('Sent for review. We will email you.'); onDone(); }
      catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
    };
    rd.readAsDataURL(f);
  };
  const [label, cls] = STATUS[w.status];
  return (
    <article className="guild-card">
      <div className="flex flex-wrap items-start gap-3">
        <span className="plaque-glyph" style={{ color: 'var(--gold)' }}><PixelIcon name="trophy" size={18} /></span>
        <div className="min-w-0 flex-1"><h2 className="h-display text-xl">#{w.place} · {w.title}</h2><p className="text-sm text-muted">{rewardText(w.rewards) || 'Bragging rights'}</p></div>
        <span className={`text-sm font-semibold ${cls}`}>{label}</span>
      </div>
      {w.note && w.status === 'rejected' && <p className="mt-3 text-sm text-danger">{w.note}</p>}
      {(w.status === 'awaiting_proof' || w.status === 'rejected') && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          {w.rewards.institution_change && (
            <label className="min-w-[14rem] flex-1"><span className="label">Change institution to (optional)</span>
              <Select className="input" value={college} onChange={(e) => setCollege(e.target.value)}><option value="">Keep my current one</option>{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
          )}
          <button className="btn-primary" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Uploading…' : 'Upload ID proof (PDF or image)'}</button>
          <input ref={file} type="file" accept="application/pdf,image/png,image/jpeg" className="hidden" onChange={(e) => send(e.target.files?.[0])} />
        </div>
      )}
    </article>
  );
}

/** Opt-in board of LeetCode contest ratings: everyone, or just your guild. */
export function LeetCodeBoard() {
  const { user, setUser, toast } = useSession();
  const [scope, setScope] = useState<'all' | 'guild'>('all');
  const { data, reload } = useApi<{ rows: { place: number; name: string; guild: string | null; rating: number; global_rank: number; contests: number; solved: number; badge: string | null; me: boolean }[]; optedIn: boolean; hasRating: boolean }>(`/arena/leetcode?scope=${scope}`, [scope]);
  const toggle = async () => { try { setUser(await api<User>('/auth/me', { method: 'PATCH', body: { lc_public: !data?.optedIn } })); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="arena fade-in">
      <ArenaNav active="leetcode" />
      <ArenaHead eyebrow="LeetCode board" icon="crown" title="Contest ratings" sub="Contest ratings of members who joined. Updates when you sync.">
        <button className={data?.optedIn ? 'btn-ghost' : 'btn-primary'} onClick={toggle}>{data?.optedIn ? 'Leave the board' : 'Join the board'}</button>
      </ArenaHead>
      {!user?.lc_username && <p className="journal mt-4 p-4 text-sm">Link your LeetCode username in <Link to="/settings" className="text-accent">Settings</Link> and sync to get a rating here.</p>}
      {data && !data.hasRating && user?.lc_username && <p className="mt-4 text-sm text-muted">No contest rating yet: take part in a LeetCode contest, then sync from your <Link to="/solves" className="text-accent">solved log</Link>.</p>}
      <div className="quest-tabs mt-5" role="tablist">{(['all', 'guild'] as const).map((s) => <button key={s} role="tab" aria-selected={scope === s} onClick={() => setScope(s)}>{s === 'all' ? 'Everyone' : 'My guild'}</button>)}</div>
      <ol className="card mt-4 divide-y divide-line/50">
        {(data?.rows || []).map((r) => (
          <li key={r.place} className={`flex items-center gap-3 px-4 py-3 ${r.me ? 'bg-surface-2' : ''}`}>
            <span className="w-8 text-right font-mono text-muted">{r.place}</span>
            <span className="min-w-0 flex-1 truncate">{r.name}{r.guild && <span className="text-xs text-muted"> · {r.guild}</span>}{r.badge && <span className="chip ml-2 border-gold/50 !py-0 text-xs text-gold">{r.badge}</span>}</span>
            <span className="hidden text-xs text-muted sm:inline">{r.contests} contests · {r.solved ?? '—'} solved</span>
            <span className="w-16 text-right font-semibold text-gold">{r.rating}</span>
          </li>
        ))}
        {data && !data.rows.length && <li className="p-5 text-sm text-muted">Nobody on this board yet{scope === 'guild' ? ' in your guild' : ''}.</li>}
      </ol>
    </div>
  );
}
