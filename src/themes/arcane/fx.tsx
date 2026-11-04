import { useEffect } from 'react';
import { FloatCandle, Potion, RuneCircle, Grimoire } from './cast';

/** Behind every page, only where nothing else is: floating candles in the strip above the heading, potions in the
 *  padding under the content, motes of light rising in the side gutters. */
export function Ambient() {
  return (
    <>
      <div className="an-moon" />
      <svg className="an-candles amb-loud" viewBox="0 -40 1000 56" preserveAspectRatio="xMinYMid meet" aria-hidden>
        {[30, 140, 250, 360, 470, 580, 690, 800, 910].map((x, i) => <FloatCandle key={x} x={x} y={i % 2 ? 4 : -4} s={0.8} d={i * 0.45} />)}
      </svg>
      <svg className="an-potions amb-loud" viewBox="-24 -48 120 52" aria-hidden><Potion x={0} y={0} c="#5ef2b8" /><Potion x={34} y={0} s={0.8} c="#b18cff" shape={1} /><Potion x={64} y={0} s={0.62} c="#ff8ac0" /></svg>
      {Array.from({ length: 16 }, (_, i) => <span key={i} className={`an-mote ${i % 3 ? '' : 'is-gold'}`} style={{ left: i % 2 ? `${(i * 7) % 3 + 0.5}%` : `${96 + (i * 5) % 3}%`, animationDelay: `${(i * 1.3) % 16}s`, animationDuration: `${13 + (i % 6) * 2.5}s` }} />)}
    </>
  );
}

/** Revealing a trial: the grimoire's seal shatters inside a blazing rune circle, sparks burst, then light fades. */
export function RevealFx({ onDone }: { onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2200); return () => clearTimeout(t); }, []);
  return (
    <div className="an-reveal">
      <svg viewBox="-130 -130 260 260" width="340" height="340">
        <g className="an-reveal-ring"><RuneCircle x={0} y={0} r={110} c="#d8c3ff" /></g>
        {Array.from({ length: 18 }, (_, i) => <line key={i} x1="0" y1="0" x2="0" y2="-70" stroke={i % 3 ? '#ffd27a' : '#b18cff'} strokeWidth="3" strokeLinecap="round" transform={`rotate(${i * 20})`} className="an-spark" />)}
        <g className="an-reveal-book"><Grimoire x={0} y={0} s={1.5} /></g>
        <circle r="18" fill="#fff6dc" className="an-flash" />
      </svg>
      <p className="an-reveal-text">The trial is revealed</p>
    </div>
  );
}
