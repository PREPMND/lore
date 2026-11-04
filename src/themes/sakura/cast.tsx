// sakura: characters and set pieces used by the header scenes, perches, peeks and the workspace strip.

export const Lantern = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} className="mascot-sway">
    <path d="M0 -30V-18" stroke="#3a2a30" strokeWidth="1.5" /><rect x="-6" y="-19" width="12" height="4" rx="1" fill="#3a2a30" />
    <ellipse cx="0" cy="0" rx="13" ry="16" fill="#e8483a" /><path d="M-13 0H13M-12 -7H12M-12 7H12" stroke="#b52f24" strokeWidth="1" /><ellipse cx="0" cy="0" rx="13" ry="16" fill="#ffd9a8" opacity=".25" />
    <rect x="-6" y="15" width="12" height="4" rx="1" fill="#3a2a30" /><path d="M0 19V26" stroke="#e8b86a" strokeWidth="2" />
  </g>
);
export const LuckyCat = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="12" rx="20" ry="18" fill="#fbf6f0" /><circle cx="0" cy="-12" r="17" fill="#fbf6f0" />
    <path d="M-15 -18L-13 -35L-3 -26ZM15 -18L13 -35L3 -26Z" fill="#fbf6f0" /><path d="M-12 -21L-11 -30L-6 -25ZM12 -21L11 -30L6 -25Z" fill="#ff93b5" />
    <path d="M-9 -13Q-6 -10 -3 -13M3 -13Q6 -10 9 -13" stroke="#3a2632" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M-2 -6Q0 -4 2 -6" stroke="#3a2632" strokeWidth="1.4" fill="none" /><ellipse cx="-11" cy="-6" rx="3.5" ry="2" fill="#ff93b5" opacity=".7" /><ellipse cx="11" cy="-6" rx="3.5" ry="2" fill="#ff93b5" opacity=".7" />
    <path d="M14 4Q26 -6 22 -22" stroke="#fbf6f0" strokeWidth="9" strokeLinecap="round" fill="none" className="mascot-wave" />
    <path d="M-12 0Q0 5 12 0" stroke="#e8483a" strokeWidth="3.5" fill="none" /><circle cx="0" cy="4" r="3.6" fill="#e8b86a" />
  </g>
);
export const Pagoda = ({ x = 214, y = 118 }) => (
  <g transform={`translate(${x} ${y})`}><path d="M0 -112V-96" stroke="#3a2a30" strokeWidth="2" />{[0, 1, 2, 3, 4].map((k) => (
    <g key={k} transform={`translate(0 ${-k * 19})`}><rect x={-13 + k * 1.6} y="-14" width={26 - k * 3.2} height="12" fill="#e8483a" /><path d={`M${-24 + k * 2.6} -12Q0 -24 ${24 - k * 2.6} -12L${20 - k * 2.6} -16Q0 -26 ${-20 + k * 2.6} -16Z`} fill="#2f6f6a" /></g>
  ))}</g>
);
export const Fuji = () => <><path d="M70 118L128 54L186 118Z" fill="#7d6f9e" /><path d="M128 54L116 68L124 65L130 72L138 64L146 70Z" fill="#fff6fa" /></>;
export const Lights = () => <><path d="M4 30Q70 56 140 30T256 34" stroke="#3a2a30" strokeWidth="1" fill="none" />{[[22, 38], [46, 44], [72, 46], [98, 42], [124, 34], [160, 34], [190, 42], [222, 42]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="5" fill="#ffd9a8" opacity=".35" className="mascot-twinkle" /><circle cx={x} cy={y} r="2.2" fill="#fff0c8" /></g>)}</>;
export const Blossoms = ({ spots }: { spots: number[][] }) => <>{spots.map(([x, y, r], i) => <g key={i}><path d={`M${x} ${y + r * 0.4}V${y + r * 1.4}`} stroke="#4a2f3a" strokeWidth="3" /><circle cx={x - r * 0.45} cy={y} r={r * 0.7} fill="#ff93b5" /><circle cx={x + r * 0.45} cy={y + 2} r={r * 0.65} fill="#ffb3c9" /><circle cx={x} cy={y - r * 0.4} r={r * 0.7} fill="#ffc4d6" /></g>)}</>;
export const Petals = () => <>{[[30, 30, 20], [100, 24, 60], [176, 30, -30], [240, 64, 45], [90, 128, 10], [60, 80, -50]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx="2.6" ry="4.4" fill="#ffb3c9" transform={`rotate(${r} ${x} ${y})`} className="mascot-twinkle" />)}</>;

// ---- workspace ground strip ----
export const ToriiStrip = () => (
  <svg viewBox="0 0 60 44" width="60" height="44" aria-hidden><g fill="#d9533c"><rect x="12" y="10" width="4" height="34" /><rect x="44" y="10" width="4" height="34" /><rect x="8" y="16" width="44" height="3" /></g><path d="M2 6q28 6 56 0v5q-28 5-56 0z" fill="#2b2326" /></svg>
);
export const StoneLantern = () => (
  <svg viewBox="0 0 30 44" width="30" height="44" aria-hidden><g fill="#8a7f90"><rect x="11" y="28" width="8" height="12" /><rect x="6" y="40" width="18" height="4" rx="1" /><rect x="7" y="16" width="16" height="12" rx="2" /><path d="M3 16 15 6l12 10z" /></g><rect x="11" y="19" width="8" height="6" fill="#ffd9a8" className="ember" /></svg>
);
