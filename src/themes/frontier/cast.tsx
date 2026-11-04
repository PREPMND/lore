// frontier: characters and set pieces used by the header scenes, perches, peeks and the workspace strip.

export const Fox = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M14 14Q40 18 34 -6Q30 8 18 6Z" fill="#eef5fb" className="mascot-tail" />
    <ellipse cx="0" cy="10" rx="16" ry="15" fill="#eef5fb" /><path d="M-15 -14L-12 -32L-3 -20ZM15 -14L12 -32L3 -20Z" fill="#eef5fb" />
    <path d="M-16 -12Q0 -26 16 -12Q12 2 0 4Q-12 2 -16 -12Z" fill="#eef5fb" /><path d="M-11 -17L-10 -27L-5 -20ZM11 -17L10 -27L5 -20Z" fill="#9cc9ea" />
    <ellipse cx="-6" cy="-10" rx="2.6" ry="3.2" fill="#13202e" /><ellipse cx="6" cy="-10" rx="2.6" ry="3.2" fill="#13202e" /><circle cx="0" cy="-3" r="2" fill="#13202e" />
  </g>
);
export const SnowPine = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0-46l12 18h-6l13 16h-8l14 16h-50l14-16h-8l13-16h-6z" fill="#1f4a52" />
    <path d="M0-46l6 9-6-2-6 2zM-6-28q6 4 12 0l5 6q-11 5-22 0zM-9-12q9 5 18 0l6 7q-15 6-30 0z" fill="#f1f1ff" />
    <rect x="-3" y="4" width="6" height="7" fill="#4a3428" />
  </g>
);
export const Cottage = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M10-46q-6-8 0-14q-6-6 2-12" stroke="#d9d6ff" strokeOpacity=".55" strokeWidth="2.5" fill="none" className="mascot-twinkle" />
    <rect x="6" y="-44" width="7" height="12" fill="#5a3c2c" />
    <rect x="-24" y="-20" width="48" height="22" fill="#7a5038" /><path d="M-24-14h48M-24-7h48" stroke="#5a3c2c" strokeWidth="1.2" />
    <path d="M-32-18L0-40 32-18Q0-24 -32-18Z" fill="#f6f5ff" /><path d="M-30-18Q-18-12 -6-17Q6-11 18-16Q26-12 30-18" stroke="#f6f5ff" strokeWidth="3" fill="none" />
    <rect x="-17" y="-14" width="10" height="9" rx="1" fill="#ffd27a" className="mascot-twinkle" /><rect x="7" y="-14" width="10" height="9" rx="1" fill="#ffd27a" />
    <circle cx="-12" cy="-10" r="14" fill="#ffd27a" opacity=".14" /><circle cx="12" cy="-10" r="14" fill="#ffd27a" opacity=".14" />
    <rect x="-4" y="-12" width="8" height="14" fill="#4a2f22" />
  </g>
);
export const Snowman = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} className="mascot-bob">
    <circle cx="0" cy="10" r="17" fill="#f6f5ff" /><circle cx="0" cy="-14" r="12" fill="#f6f5ff" />
    <path d="M-16 4Q-28 -4 -34 -12M16 4Q28 -4 34 -12" stroke="#5a3c2c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M-11 -4Q0 2 11 -4L13 2Q0 8 -13 2Z" fill="#e8483a" /><path d="M8 0l4 12h-6z" fill="#e8483a" />
    <circle cx="-4" cy="-16" r="1.8" fill="#23244a" /><circle cx="4" cy="-16" r="1.8" fill="#23244a" /><path d="M0-13l8 2-8 2z" fill="#ff9d4d" />
    <path d="M-4-9q4 3 8 0" stroke="#23244a" strokeWidth="1.2" fill="none" />
    <circle cx="0" cy="6" r="1.8" fill="#23244a" /><circle cx="0" cy="14" r="1.8" fill="#23244a" />
    <g transform="translate(0 -26)"><rect x="-10" y="-3" width="20" height="4" rx="1" fill="#23244a" /><rect x="-7" y="-14" width="14" height="12" rx="2" fill="#23244a" /><rect x="-7" y="-6" width="14" height="3" fill="#ffd27a" /></g>
  </g>
);
export const Snowfall = () => <>{[[20, 30], [60, 14], [96, 40], [140, 20], [180, 46], [224, 18], [248, 52], [40, 70], [120, 74], [206, 86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.6 : 2.2} fill="#ffffff" opacity={0.55 + (i % 3) * 0.15} className="mascot-twinkle" />)}</>;

// ---- workspace ground strip ----
export const GroundPines = () => (
  <svg viewBox="0 0 120 70" width="120" height="70" aria-hidden>
    {[[16, 0.8], [40, 1.1], [66, 0.9], [92, 1.25], [110, 0.7]].map(([x, s], i) => <SnowPine key={i} x={x} y={62} s={s} />)}
  </svg>
);
export const GroundSnowman = () => <svg viewBox="-40 -48 80 76" width="46" height="44" aria-hidden><Snowman x={0} y={0} /></svg>;
