import { useEffect } from 'react';
import { Ghost, Pumpkin, Candy, Bat } from './cast';

/** Behind every page, only where nothing else is: a warm moon glow, bats along the strip above the heading, lanterns in the padding under the content, embers in the side gutters. */
export function Ambient() {
  return (
    <>
      <div className="ho-moonglow" />
      <svg className="ho-bats amb-loud" viewBox="0 0 200 60" aria-hidden><Bat x={30} y={30} s={0.8} /><Bat x={90} y={18} s={0.6} /><Bat x={150} y={36} s={0.7} /></svg>
      <svg className="ho-lanterns amb-loud" viewBox="-30 -46 110 50" aria-hidden><Pumpkin x={0} y={0} s={0.7} /><Pumpkin x={44} y={4} s={0.5} /></svg>
      {Array.from({ length: 16 }, (_, i) => <span key={i} className="ho-ember" style={{ left: i % 2 ? `${(i * 7) % 3 + 0.5}%` : `${96 + (i * 5) % 3}%`, animationDelay: `${(i * 1.1) % 12}s`, animationDuration: `${11 + (i % 5) * 2.5}s` }} />)}
    </>
  );
}

const CANDY = ['#ff5fa2', '#5fd3ff', '#9be15d', '#ffd25a', '#c77dff', '#ff8a1f'];

/** Revealing a problem: the jack-o'-lantern bursts into light, a ghost floats up and candy flies everywhere. */
export function RevealFx({ onDone }: { onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2200); return () => clearTimeout(t); }, []);
  return (
    <div className="ho-reveal">
      <svg viewBox="-130 -130 260 260" width="340" height="340">
        <circle r="70" fill="#ffb347" className="ho-burst" />
        {Array.from({ length: 16 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 22.5})`}><g className="ho-candy" style={{ animationDelay: `${(i % 4) * 0.05}s` }}><Candy x={0} y={-30} c={CANDY[i % CANDY.length]} r={i * 40} /></g></g>
        ))}
        <g className="ho-pop"><Pumpkin x={0} y={40} s={1.6} /></g>
        <g className="ho-rise"><Ghost x={0} y={-10} s={0.8} /></g>
      </svg>
      <p className="ho-reveal-text">The secret is out!</p>
    </div>
  );
}
