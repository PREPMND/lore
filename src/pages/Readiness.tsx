import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, useSession } from '../lib';
import { PixelIcon } from '../components/Icons';
import { ErrorBox, Loading, PageHead } from '../components/ui';

type Level = 'strong' | 'building' | 'weak' | 'untouched';
interface Pattern { id: string; name: string; summary: string; topic: string | null; topic_slug: string | null; solved: number; target: number; due: number; drilled: number; spotted: number; score: number; level: Level }
interface Data { score: number; patterns: Pattern[]; next: { id: number; title: string; difficulty: string; pattern: string }[]; counts: Record<Level, number> }
const LEVEL: Record<Level, { label: string; color: string }> = {
  strong: { label: 'Strong', color: 'var(--gold)' }, building: { label: 'Building', color: 'var(--accent)' },
  weak: { label: 'Weak', color: 'var(--danger)' }, untouched: { label: 'Not started', color: 'var(--muted)' },
};

/** How ready you are, pattern by pattern, what to solve next, and a card you can share. */
export default function Readiness() {
  const { data, error, loading, reload } = useApi<Data>('/readiness');
  const [show, setShow] = useState<Level | 'all'>('all');
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox msg={error || 'Could not load your report.'} retry={reload} />;
  const rows = data.patterns.filter((p) => show === 'all' || p.level === show).sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  return (
    <div className="fade-in space-y-6">
      <PageHead eyebrow="Practice" title="Interview readiness" icon="star" />
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="card p-5">
          <p className="h-display text-6xl tabular-nums">{data.score}%</p>
          <p className="mt-2 text-sm text-muted">Average across {data.patterns.length} patterns. Each needs up to 3 solved problems, and loses points when reviews are overdue.</p>
          <ShareCard data={data} />
        </section>
        <section className="card p-5">
          <h2 className="h-display text-xl">Solve these next</h2>
          {data.next.length ? (
            <ol className="mt-3 divide-y divide-line/50">{data.next.map((q) => <li key={q.id}><Link to={`/questions/${q.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:text-accent"><span className="min-w-0 flex-1 font-medium">{q.title}</span><span className="chip">{q.difficulty}</span></Link></li>)}</ol>
          ) : <p className="mt-2 text-sm text-muted">Every pattern is in good shape. Keep up with your reviews.</p>}
          <p className="mt-3 text-sm text-muted">Picked from your weakest patterns. The pattern names are hidden so you can spot them yourself.</p>
        </section>
      </div>

      <section>
        <div className="quest-tabs mb-4 flex-wrap" role="tablist">
          {(['all', 'weak', 'untouched', 'building', 'strong'] as const).map((l) => <button key={l} role="tab" aria-selected={show === l} onClick={() => setShow(l)}>{l === 'all' ? 'All' : `${LEVEL[l].label} ${data.counts[l]}`}</button>)}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => (
            <li key={p.id} className="card p-4">
              <div className="flex items-baseline justify-between gap-2"><h3 className="font-semibold">{p.name}</h3><span className="text-sm font-semibold" style={{ color: LEVEL[p.level].color }}>{LEVEL[p.level].label}</span></div>
              <div className="my-2 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full" style={{ width: `${p.score}%`, background: LEVEL[p.level].color }} /></div>
              <p className="text-sm text-muted">{Math.min(p.solved, p.target)} of {p.target} solved{p.due ? `, ${p.due} due for review` : ''}{p.drilled ? `, spotted ${p.spotted} of ${p.drilled} in drills` : ''}</p>
            </li>
          ))}
          {!rows.length && <li className="text-sm text-muted">Nothing here.</li>}
        </ul>
      </section>
      <InviteCard />
    </div>
  );
}

/** Draws the card in the browser, so nothing about you is uploaded. */
async function drawCard(name: string, d: Data): Promise<Blob> {
  const css = getComputedStyle(document.documentElement), v = (k: string, f: string) => css.getPropertyValue(k).trim() || f;
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
  const g = c.getContext('2d')!; await document.fonts?.ready;
  const display = v('--font-display', 'Georgia, serif'), body = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const bg = g.createLinearGradient(0, 0, 1200, 630); bg.addColorStop(0, v('--bg', '#181326')); bg.addColorStop(1, v('--surface', '#2a2142'));
  g.fillStyle = bg; g.fillRect(0, 0, 1200, 630);
  g.strokeStyle = v('--gold', '#f2c46b'); g.lineWidth = 4; g.strokeRect(28, 28, 1144, 574);
  g.fillStyle = v('--muted', '#b5a9cc'); g.font = `600 30px ${body}`; g.fillText('DSA Expedition · Interview readiness', 80, 110);
  g.fillStyle = v('--text', '#fff'); g.font = `700 62px ${display}`; g.fillText(name.slice(0, 26), 80, 190, 560);
  g.fillStyle = v('--gold', '#f2c46b'); g.font = `700 230px ${display}`; g.fillText(`${d.score}%`, 70, 430, 580);
  g.fillStyle = v('--muted', '#b5a9cc'); g.font = `500 28px ${body}`; g.fillText(location.host, 80, 550);
  (['strong', 'building', 'weak', 'untouched'] as Level[]).forEach((l, i) => {
    const y = 210 + i * 88;
    g.fillStyle = v('--text', '#fff'); g.font = `600 32px ${body}`; g.fillText(LEVEL[l].label, 700, y);
    g.textAlign = 'right'; g.fillText(String(d.counts[l]), 1110, y); g.textAlign = 'left';
    g.fillStyle = v('--line', '#443a60'); g.fillRect(700, y + 14, 410, 10);
    g.fillStyle = v(LEVEL[l].color.slice(4, -1), '#ffb3cb'); g.fillRect(700, y + 14, 410 * (d.counts[l] / Math.max(1, d.patterns.length)), 10);
  });
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not make the image.'))), 'image/png'));
}

function ShareCard({ data }: { data: Data }) {
  const { user, toast } = useSession();
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    try {
      const file = new File([await drawCard(user?.name?.split(' ')[0] || 'Explorer', data)], 'dsa-readiness.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `My DSA interview readiness is ${data.score}%. Check yours: ${location.origin}` });
      else { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); toast('Card downloaded.'); }
    } catch (e: any) { if (e.name !== 'AbortError') toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return <><button className="btn-primary mt-4 w-full" onClick={share} disabled={busy}>{busy ? 'Drawing…' : 'Share my card'}</button><p className="mt-2 text-xs text-muted">Shows your first name, score and counts. Nothing else.</p></>;
}

export function InviteCard() {
  const { user, toast } = useSession();
  const { data } = useApi<{ url: string; days: number; cap: number; joined: number; confirmed: number; earned: number }>('/referral');
  if (!data) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(data.url); toast('Invite link copied.'); } catch { toast('Select the link and copy it.', 'err'); } };
  return (
    <section className="card p-5">
      <h2 className="h-display flex items-center gap-2 text-xl"><PixelIcon name="spark" size={16} className="text-gold" />Invite a friend</h2>
      <p className="mt-1 text-sm text-muted">You both get {data.days} days of Premium once they confirm their email. Rewards for up to {data.cap} friends.{user?.role === 'admin' ? ' Admins always have Premium, so this is for trying it out.' : ''}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row"><input className="input flex-1" readOnly value={data.url} aria-label="Your invite link" onFocus={(e) => e.target.select()} /><button className="btn-primary" onClick={copy}>Copy link</button></div>
      {data.joined > 0 && <p className="mt-3 text-sm">{data.joined} joined, {data.confirmed} confirmed, {data.earned} days earned.</p>}
    </section>
  );
}
