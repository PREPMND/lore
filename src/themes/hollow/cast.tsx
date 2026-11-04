// hollow: characters and set pieces used by the header scenes, perches, peeks and the workspace strip.

export const Ghost = ({ x, y, s = 1, hat }: { x: number; y: number; s?: number; hat?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} className="mascot-bob">
    <path d="M0 -42C23 -42 35 -24 35 -2V32Q29 26 23 32T11 32T-1 32T-13 32T-25 32Q-30 27 -35 32V-2C-35 -24 -23 -42 0 -42Z" fill="#fbf8ff" />
    <path d="M30 -2Q46 -10 44 4Q38 0 32 8Z" fill="#fbf8ff" /><path d="M-30 -2Q-46 -12 -44 2Q-38 -2 -32 6Z" fill="#fbf8ff" />
    <ellipse cx="-11" cy="-12" rx="4.5" ry="6" fill="#241634" /><ellipse cx="11" cy="-12" rx="4.5" ry="6" fill="#241634" />
    <circle cx="-9.5" cy="-14" r="1.6" fill="#fff" /><circle cx="12.5" cy="-14" r="1.6" fill="#fff" />
    <ellipse cx="-19" cy="-2" rx="5" ry="3" fill="#ffb3c7" opacity=".8" /><ellipse cx="19" cy="-2" rx="5" ry="3" fill="#ffb3c7" opacity=".8" />
    <path d="M-6 -2Q0 5 6 -2Q0 1 -6 -2Z" fill="#241634" />
    {hat && <g transform="translate(0 -40)"><path d="M-30 4H30Q20 -2 0 -2T-30 4Z" fill="#5b2a8a" /><path d="M-16 0L4 -38Q8 -42 10 -36L16 0Z" fill="#6b33a3" /><rect x="-15" y="-7" width="31" height="6" rx="2" fill="#ffb347" /></g>}
  </g>
);
export const Cat = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M14 18C34 18 40 2 30 -6" stroke="#15101c" strokeWidth="6" fill="none" strokeLinecap="round" className="mascot-tail" />
    <ellipse cx="0" cy="10" rx="17" ry="16" fill="#15101c" />
    <circle cx="0" cy="-14" r="15" fill="#15101c" /><path d="M-14 -20L-12 -36L-2 -27ZM14 -20L12 -36L2 -27Z" fill="#15101c" />
    <ellipse cx="-6" cy="-15" rx="4.5" ry="5.5" fill="#ffd34a" /><ellipse cx="6" cy="-15" rx="4.5" ry="5.5" fill="#ffd34a" />
    <ellipse cx="-6" cy="-15" rx="1.4" ry="4" fill="#15101c" /><ellipse cx="6" cy="-15" rx="1.4" ry="4" fill="#15101c" />
    <path d="M-2 -8Q0 -6 2 -8" stroke="#ff8fb1" strokeWidth="1.5" fill="none" />
    <path d="M-11 0Q0 6 11 0" stroke="#7a3cb0" strokeWidth="3.5" fill="none" /><circle cx="0" cy="4" r="2.6" fill="#ffb347" />
  </g>
);
export const Pumpkin = ({ x, y, s = 1, face = true }: { x: number; y: number; s?: number; face?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-1 -20C-2 -27 2 -31 7 -31" stroke="#4f7a2a" strokeWidth="4" fill="none" strokeLinecap="round" />
    <ellipse cx="-11" cy="0" rx="13" ry="18" fill="#e06a00" /><ellipse cx="11" cy="0" rx="13" ry="18" fill="#e06a00" /><ellipse cx="0" cy="0" rx="14" ry="20" fill="#ff8a1f" />
    {face && <><path d="M-12 -6l6 -6 3 8zM12 -6l-6 -6 -3 8z" fill="#ffd25a" /><path d="M-12 5q12 10 24 0l-4 2-3-3-3 4-3-3-3 3-3-3z" fill="#ffd25a" /></>}
  </g>
);
export const Candy = ({ x, y, c = '#ff5fa2', r = 0 }: { x: number; y: number; c?: string; r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}><path d="M-11 -4L-6 0L-11 4ZM11 -4L6 0L11 4Z" fill={c} /><ellipse rx="6.5" ry="4.5" fill={c} /><path d="M-3 -4L-1 4M1 -4L3 4" stroke="#fff" strokeOpacity=".6" /></g>
);
export const Bat = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} className="mascot-flap" d="M0 0C-4-6-10-6-16-2C-12-2-11 1-9 4C-7 1-4 2 0 5C4 2 7 1 9 4C11 1 12-2 16-2C10-6 4-6 0 0Z" fill="#1b1030" />
);
export const Castle = () => (
  <g fill="#1b1030"><path d="M150 118V78h8v-8h6v8h10V60l8-16 8 16v18h10V66l6-12 6 12v12h8v40Z" /><rect x="183" y="66" width="4" height="7" fill="#ffd34a" className="mascot-twinkle" /><rect x="209" y="72" width="3" height="6" fill="#ffd34a" className="mascot-twinkle" /><path d="M190 44v-10l10 4-10 4" fill="#ff8a1f" /></g>
);
export const Graveyard = () => (
  <g fill="#3a2a5c">{[[150, 112, 1], [176, 116, 0.8], [204, 110, 1.1], [232, 117, 0.75]].map(([x, y, s], i) => <path key={i} transform={`translate(${x} ${y}) scale(${s})`} d={i % 2 ? 'M-9 14V-6Q-9-16 0-16Q9-16 9-6V14Z' : 'M-2 14V-4H-9V-9H-2V-18H2V-9H9V-4H2V14Z'} />)}<path d="M140 118H252M146 118V104M162 118V104M178 118V104M194 118V104M210 118V104M226 118V104M242 118V104M140 108H252" stroke="#3a2a5c" strokeWidth="2" /></g>
);

// ---- workspace ground strip ----
export const GroundPumpkin = ({ s = 1, glow = true }: { s?: number; glow?: boolean }) => (
  <svg viewBox="0 0 64 60" width={64 * s} height={60 * s} aria-hidden>
    {glow && <ellipse cx="32" cy="38" rx="30" ry="20" fill="#ff9a2e" opacity=".25" className="ember" />}
    <path d="M31 12c-1-6 2-10 7-11" stroke="#4f7a2a" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M38 6c6-2 10 0 12 4-5 1-9 0-12-4z" fill="#6aa33a" />
    <ellipse cx="20" cy="36" rx="15" ry="20" fill="#e06a00" /><ellipse cx="44" cy="36" rx="15" ry="20" fill="#e06a00" />
    <ellipse cx="32" cy="36" rx="16" ry="22" fill="#ff8a1f" />
    <path d="M19 30l7-6 3 9zM45 30l-7-6-3 9z" fill="#ffd25a" />
    <path d="M18 42q14 12 28 0l-4 2-3-3-4 4-3-3-4 3-3-3-4 3z" fill="#ffd25a" />
  </svg>
);
export const Candle = () => (
  <svg viewBox="0 0 30 60" width="30" height="60" aria-hidden>
    <ellipse cx="15" cy="14" rx="14" ry="16" fill="#ffd25a" opacity=".22" className="ember" />
    <path d="M15 4c4 6 4 10 0 13-4-3-4-7 0-13z" fill="#ffd25a" className="ember" /><rect x="9" y="18" width="12" height="38" rx="3" fill="#f3e6ff" /><path d="M9 26q3 4 0 8" stroke="#d8c8ff" strokeWidth="2" fill="none" />
  </svg>
);
