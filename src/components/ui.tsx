import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { STATE_META, STATUS_META } from '../lib';
import type { Status, TopicState } from '../types';
import { Scenery } from './Scenery';
import { Peeks } from './ThemeArt';
import { Medallion, PixelIcon, type IconName } from './Icons';

/** Difficulty as pips: one, two or three filled gems. Text label kept for screen readers and hover. */
export const Diff = ({ d }: { d: string }) => {
  const n = d === 'Easy' ? 1 : d === 'Medium' ? 2 : 3;
  return (
    <span className={`pips pips-${n}`} title={d} aria-label={`Difficulty: ${d}`} role="img">
      {[1, 2, 3].map((i) => <span key={i} className={i <= n ? 'on' : ''} />)}
    </span>
  );
};

const STAMP: Record<string, string> = { attempted: 'Tried', solved_hints: 'Hinted', solved_independent: 'Solved', viewed_solution: 'Peeked', mastered: 'Mastered' };
/** Status as a small stamped seal, like a mark in a field journal. */
export const StatusPill = ({ s, imported }: { s: Status; imported?: number }) => (
  <span className="inline-flex flex-wrap items-center gap-1.5">
    {s && <span className={`stamp stamp-${s}`} title={STATUS_META[s].label}>{STAMP[s]}</span>}
    {!!imported && <span className="stamp stamp-imported" title="An accepted submission was imported from your linked account. It is not counted as solving it on your own.">Synced</span>}
  </span>
);

export const StateMark = ({ state, withLabel = true }: { state: TopicState; withLabel?: boolean }) => (
  <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: `var(--st-${state})` }} title={STATE_META[state].desc}>
    <span aria-hidden>{STATE_META[state].glyph}</span>{withLabel && <span>{STATE_META[state].label}</span>}
  </span>
);

export const PageHead = ({ eyebrow, title, children, crumbs, icon }: { eyebrow?: string; title: ReactNode; children?: ReactNode; crumbs?: [string, string?][]; icon?: IconName }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      {crumbs && (
        <nav aria-label="Breadcrumb" className="mb-2 text-xs text-muted">
          {crumbs.map(([label, to], i) => <span key={i}>{i > 0 && <span className="mx-1.5 opacity-50">/</span>}{to ? <Link className="hover:text-text" to={to}>{label}</Link> : label}</span>)}
        </nav>
      )}
      <div className="flex items-center gap-4">
        {icon && <Medallion name={icon} size={52} active />}
        <div>{eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}<h1 className="h-display text-3xl md:text-4xl">{title}</h1></div>
      </div>
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
);

export const Loading = ({ label = 'Charting the terrain…' }) => (
  <div className="flex items-center gap-3 py-10 text-sm text-muted" role="status">
    <span className="h-2 w-2 animate-pulse rounded-full bg-gold" /> {label}
  </div>
);
export const ErrorBox = ({ msg, retry }: { msg: string; retry?: () => void }) => (
  <div className="card border-danger/50 p-5 text-sm" role="alert">
    <p className="text-danger">{msg}</p>
    {retry && <button className="btn-ghost mt-3" onClick={retry}>Try again</button>}
  </div>
);

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <Peeks spots={['bottom-left', 'right']} seed={title.length}>
  <div className="card relative overflow-hidden">
    <div className="absolute inset-0 opacity-35"><Scenery slot="empty" /></div>
    <div className="relative bg-gradient-to-r from-surface via-surface/85 to-transparent p-8 md:max-w-[70%]">
      <h3 className="h-display text-xl">{title}</h3>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  </div>
  </Peeks>
);

export const Field = ({ label, error, children, hint }: { label: string; error?: string; hint?: string; children: ReactNode }) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
    {hint && !error && <span className="sr-only">{hint}</span>}
    {error && <span className="mt-1 block text-xs text-danger" role="alert">{error}</span>}
  </label>
);

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(92vw,30rem)] rounded-theme border border-line bg-surface p-0 text-text backdrop:bg-black/60">
      <div className="p-6">
        <h2 className="h-display mb-3 text-xl">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ open, title, body, confirm = 'Confirm', danger, onYes, onClose }: { open: boolean; title: string; body: ReactNode; confirm?: string; danger?: boolean; onYes: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="text-sm text-muted">{body}</div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={() => { onYes(); onClose(); }}>{confirm}</button>
      </div>
    </Modal>
  );
}

export const Bar = ({ value, max, color = 'var(--accent)' }: { value: number; max: number; color?: string }) => (
  <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/60" role="progressbar" aria-valuenow={value} aria-valuemax={max} aria-valuemin={0}>
    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} />
  </div>
);

/** A designed empty state: a ringed medallion with the section's icon, a short title, a line, and an optional action. */
export function EmptyNote({ icon, title, children, action, big, className = '' }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode; big?: boolean; className?: string }) {
  return (
    <div className={`empty ${big ? 'is-big' : ''} ${className}`}>
      <span className="empty-mark" aria-hidden><PixelIcon name={icon} size={big ? 26 : 20} /></span>
      <div className="min-w-0">
        <p className="empty-title">{title}</p>
        {children && <p className="empty-body">{children}</p>}
        {action && <div className="empty-action">{action}</div>}
      </div>
    </div>
  );
}
