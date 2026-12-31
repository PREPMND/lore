import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib';
import { PixelIcon, type IconName } from './Icons';
import type { QuestionRow } from '../types';

export type JumpPage = { to: string; label: string; icon: IconName; desc: string; group: string; words?: string };
type Hit = { key: string; to: string; label: string; desc: string; icon: IconName; kind: 'page' | 'question' };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ');

/** Opens the jump box from anywhere: Ctrl/⌘+K, or "/" when you aren't typing in a field. */
export function useJumpKey(open: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"], .cm-editor');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
}

/**
 * "Jump to…": one box that finds any page by its plain meaning ("leaderboard", "mock interview", "settings") and any
 * question by title, so nobody has to learn the map of the sidebar first. Arrow keys move, Enter opens, Esc closes.
 */
export function Jump({ pages, close }: { pages: JumpPage[]; close: () => void }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [qs, setQs] = useState<QuestionRow[]>([]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setQs([]); return; }
    const t = setTimeout(() => {
      api<{ items: QuestionRow[] }>(`/questions?${new URLSearchParams({ q: term, limit: '6' })}`).then((r) => setQs(r.items.slice(0, 6))).catch(() => setQs([]));
    }, 180);
    return () => clearTimeout(t);
  }, [q]);
  const hits = useMemo<Hit[]>(() => {
    const words = norm(q).split(' ').filter(Boolean);
    const page = pages
      .map((p) => {
        const hay = norm(`${p.label} ${p.desc} ${p.group} ${p.words || ''}`);
        const score = !words.length ? 1 : words.every((w) => hay.includes(w)) ? (norm(p.label).startsWith(words[0]) ? 3 : 2) : 0;
        return { p, score };
      })
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score)
      .slice(0, words.length ? 7 : pages.length)
      .map(({ p }): Hit => ({ key: p.to, to: p.to, label: p.label, desc: p.desc, icon: p.icon, kind: 'page' }));
    const ques = qs.map((x): Hit => {
      const hidden = !!x.variant_title && !x.revealed_at;
      return { key: `q${x.id}`, to: `/questions/${x.id}`, label: hidden ? x.variant_title! : x.title, desc: `${x.difficulty}${x.topic ? ` · ${x.topic}` : ''}`, icon: 'tome', kind: 'question' };
    });
    return [...page, ...ques];
  }, [q, qs, pages]);
  useEffect(() => { setSel(0); }, [q]);
  const go = (h?: Hit) => { if (!h) return; close(); nav(h.to); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(hits.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(hits[sel]); }
  };
  useEffect(() => { document.getElementById(`jump-${sel}`)?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  const firstQuestion = hits.findIndex((h) => h.kind === 'question');
  return createPortal(
    <div className="jump-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="jump card" role="dialog" aria-modal="true" aria-label="Jump to a page or question" onKeyDown={onKey}>
        <label className="jump-field">
          <PixelIcon name="lens" size={16} className="text-muted" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Jump to a page or question…" aria-label="Search pages and questions" aria-controls="jump-list" aria-activedescendant={hits.length ? `jump-${sel}` : undefined} role="combobox" aria-expanded />
          <kbd className="jump-kbd">Esc</kbd>
        </label>
        <ul id="jump-list" className="jump-list" role="listbox">
          {!q.trim() && <li className="jump-group" role="presentation">All pages</li>}
          {hits.map((h, i) => (
            <li key={h.key} role="presentation">
              {i === firstQuestion && <p className="jump-group">Questions</p>}
              {i === 0 && q.trim() && h.kind === 'page' && <p className="jump-group">Pages</p>}
              <button type="button" id={`jump-${i}`} role="option" aria-selected={i === sel} className={`jump-hit ${i === sel ? 'is-on' : ''}`} onMouseMove={() => setSel(i)} onClick={() => go(h)}>
                <span className="jump-icon"><PixelIcon name={h.icon} size={15} /></span>
                <span className="min-w-0 flex-1"><span className="jump-label">{h.label}</span><span className="jump-desc">{h.desc}</span></span>
                {i === sel && <span className="jump-enter" aria-hidden>↵</span>}
              </button>
            </li>
          ))}
          {!hits.length && <li className="jump-none">Nothing matches “{q}”. Try a topic, a page name, or part of a question title.</li>}
        </ul>
        <p className="jump-foot"><span><kbd className="jump-kbd">↑</kbd><kbd className="jump-kbd">↓</kbd> move</span><span><kbd className="jump-kbd">↵</kbd> open</span><span className="max-sm:hidden"><kbd className="jump-kbd">Ctrl</kbd><kbd className="jump-kbd">K</kbd> or <kbd className="jump-kbd">/</kbd> anywhere</span></p>
      </div>
    </div>,
    document.body,
  );
}
