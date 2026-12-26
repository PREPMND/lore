import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

interface Opt { value: string; label: ReactNode; text: string }
const textOf = (n: ReactNode): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join('') : isValidElement(n) ? textOf((n.props as any).children) : '');

/**
 * Drop-in replacement for <select> with <option> children, so the app never shows the browser's native
 * picker. Desktop: a themed list under the field. Phones: a bottom sheet with large touch targets.
 * onChange receives a select-like event ({ target: { value } }) so existing handlers keep working.
 */
export function Select({ value, onChange, children, className = 'input', required, title, 'aria-label': ariaLabel, disabled }: {
  value: string | number | undefined | null; onChange: (e: { target: { value: string } }) => void; children: ReactNode;
  className?: string; required?: boolean; title?: string; 'aria-label'?: string; disabled?: boolean;
}) {
  const opts: Opt[] = Children.toArray(children).filter(isValidElement).map((el: any) => ({
    value: String(el.props.value ?? textOf(el.props.children)), label: el.props.children, text: textOf(el.props.children),
  }));
  const val = String(value ?? '');
  const current = opts.find((o) => o.value === val) || opts[0];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null), typed = useRef({ s: '', t: 0 });
  const id = useId();
  const sheet = typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

  const place = () => {
    const r = btn.current!.getBoundingClientRect(), below = window.innerHeight - r.bottom;
    const up = below < 260 && r.top > below;
    // keep the list fully on screen: fields near the right edge (e.g. the theme picker) open leftwards
    const width = Math.min(Math.max(r.width, 200), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left, width, up });
  };
  const show = () => { if (disabled) return; setActive(Math.max(0, opts.findIndex((o) => o.value === val))); if (!sheet) place(); setOpen(true); };
  const pick = (o: Opt) => { setOpen(false); if (o.value !== val) onChange({ target: { value: o.value } }); btn.current?.focus(); };

  useLayoutEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [open, active]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    // the list is fixed-positioned, so it closes when the page scrolls away, but never for scrolling inside the list itself
    const off = (e: Event) => { if (!sheet && !(e.target instanceof Node && list.current?.contains(e.target))) setOpen(false); };
    document.addEventListener('mousedown', away); window.addEventListener('resize', off); window.addEventListener('scroll', off, true);
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('resize', off); window.removeEventListener('scroll', off, true); };
  }, [open]);

  const key = (e: KeyboardEvent) => {
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); } return; }
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btn.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(opts.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setActive(e.key === 'Home' ? 0 : opts.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (opts[active]) pick(opts[active]); }
    else if (e.key === 'Tab') setOpen(false);
    else if (e.key.length === 1) { // type-to-find
      const now = Date.now(), t = typed.current; t.s = (now - t.t < 700 ? t.s : '') + e.key.toLowerCase(); t.t = now;
      const i = opts.findIndex((o) => o.text.toLowerCase().startsWith(t.s)); if (i >= 0) setActive(i);
    }
  };

  const items = (
    <ul ref={list} id={id} role="listbox" aria-label={ariaLabel || title} tabIndex={-1} onKeyDown={key} className="ui-select-list scroll-theme">
      {opts.map((o, i) => (
        <li key={o.value + i} data-i={i} role="option" aria-selected={o.value === val} onMouseMove={() => i !== active && setActive(i)} onClick={() => pick(o)}
          className={`ui-select-opt ${i === active ? 'is-active' : ''} ${o.value === val ? 'is-chosen' : ''}`}>
          <span className="truncate">{o.label}</span>{o.value === val && <span aria-hidden>✓</span>}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <button ref={btn} type="button" className={`ui-select ${className}`} onClick={() => (open ? setOpen(false) : show())} onKeyDown={key} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={ariaLabel} title={title}>
        <span className="truncate">{current?.label ?? ''}</span>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden className={`shrink-0 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
      {/* keeps native form validation for required fields */}
      {required && <input tabIndex={-1} aria-hidden className="pointer-events-none absolute h-px w-px opacity-0" required value={val} onChange={() => {}} />}
      {open && createPortal(sheet ? (
        <div className="ui-sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="ui-sheet" role="dialog" aria-label={ariaLabel || title || 'Choose an option'}>
            <div className="ui-sheet-handle" /><p className="label px-2">{ariaLabel || title || 'Choose'}</p>{items}
          </div>
        </div>
      ) : (
        <div className="ui-select-pop" style={{ left: pos!.left, width: pos!.width, ...(pos!.up ? { bottom: window.innerHeight - pos!.top } : { top: pos!.top }) }}>{items}</div>
      ), document.body)}
    </>
  );
}
