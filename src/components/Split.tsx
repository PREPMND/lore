import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent, type PointerEvent } from 'react';

const read = (key: string, fallback: number) => {
  try { const v = parseFloat(localStorage.getItem(key) || ''); return v > 0 && v < 1 ? v : fallback; } catch { return fallback; }
};

/**
 * Two panes with a draggable divider. `dir="x"` puts them side by side, `dir="y"` stacks them. The share of the first
 * pane is saved under `storageKey`, so each device keeps its own layout. Mouse, touch and arrow keys all move it.
 */
export function Split({ dir, storageKey, initial = 0.5, min = 0.2, max = 0.8, label, first, second, className = '' }: {
  dir: 'x' | 'y'; storageKey: string; initial?: number; min?: number; max?: number; label: string; first: ReactNode; second: ReactNode; className?: string;
}) {
  const [share, setShare] = useState(() => read(storageKey, initial));
  const box = useRef<HTMLDivElement>(null), dragging = useRef(false);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  useEffect(() => { try { localStorage.setItem(storageKey, share.toFixed(3)); } catch { /* storage unavailable */ } }, [share]);

  const move = (e: PointerEvent) => {
    if (!dragging.current || !box.current) return;
    const r = box.current.getBoundingClientRect();
    setShare(clamp(dir === 'x' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02, less = dir === 'x' ? 'ArrowLeft' : 'ArrowUp', more = dir === 'x' ? 'ArrowRight' : 'ArrowDown';
    if (e.key === less || e.key === more) { e.preventDefault(); setShare((s) => clamp(s + (e.key === more ? step : -step))); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setShare(e.key === 'Home' ? min : max); }
  };

  return (
    <div ref={box} className={`split split-${dir} ${className}`} style={{ ['--share' as string]: share }}>
      <div className="split-pane">{first}</div>
      <div role="separator" tabIndex={0} aria-orientation={dir === 'x' ? 'vertical' : 'horizontal'} aria-label={label}
        aria-valuenow={Math.round(share * 100)} aria-valuemin={Math.round(min * 100)} aria-valuemax={Math.round(max * 100)}
        className="split-bar" onKeyDown={key} onDoubleClick={() => setShare(initial)}
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); document.body.classList.add('is-splitting'); }}
        onPointerMove={move}
        onPointerUp={(e) => { dragging.current = false; e.currentTarget.releasePointerCapture(e.pointerId); document.body.classList.remove('is-splitting'); }} />
      <div className="split-pane">{second}</div>
    </div>
  );
}
