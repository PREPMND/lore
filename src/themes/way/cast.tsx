// way: characters and set pieces used by the header scenes, perches, peeks and the workspace strip.

export const Crane = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} className="mascot-glide">
    <path d="M-30 4Q-4 -6 18 -2Q30 -16 40 -14Q32 -8 26 2Q10 10 -30 4Z" fill="#f4efe6" />
    <path d="M-8 -2Q-24 -30 -46 -26Q-28 -16 -16 2Z" fill="#f4efe6" stroke="#1b1915" strokeWidth=".8" />
    <path d="M-46 -26Q-40 -24 -36 -20" stroke="#1b1915" strokeWidth="3" /><circle cx="37" cy="-14" r="2.5" fill="#d9493b" />
    <path d="M40 -14L50 -12" stroke="#1b1915" strokeWidth="1.6" /><path d="M-30 4L-44 8M-30 4L-42 12" stroke="#1b1915" strokeWidth="1.4" />
  </g>
);
export const Bamboo = () => <g>{[150, 168, 186, 236, 250].map((x, i) => <g key={i} stroke="#efe7d6" strokeOpacity={0.35 + (i % 2) * 0.2}><path d={`M${x} 140V${10 + i * 6}`} strokeWidth="5" /><path d={`M${x - 3} 50h6M${x - 3} 86h6M${x - 3} 118h6`} strokeWidth="2" /><path d={`M${x} ${40 + i * 7}q14 -6 22 2`} strokeWidth="2" fill="none" /></g>)}</g>;
export const InkPeaks = () => <><path d="M0 132L50 86L80 110L120 70L170 118L210 92L260 124V140H0Z" fill="#efe7d6" opacity=".08" /><path d="M0 140L70 110L110 126L160 104L260 132V140Z" fill="#efe7d6" opacity=".14" /></>;

// ---- workspace ground strip ----
export const Seal = () => (
  <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden>
    <rect x="2" y="2" width="40" height="40" rx="3" fill="#c8352a" /><rect x="6" y="6" width="32" height="32" rx="2" fill="none" stroke="#f6efe0" strokeWidth="1.5" />
    <path d="M10 32l8-14 5 8 4-6 7 12z" fill="#f6efe0" /><circle cx="30" cy="14" r="3" fill="#f6efe0" />
  </svg>
);
