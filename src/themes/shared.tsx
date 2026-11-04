import { PixelIcon, type IconName } from '../components/Icons';

// Art shared by more than one theme. Theme-specific pieces live in each theme's cast.tsx.

export const Sparkle = ({ x, y, s = 1, c = '#ffd34a' }: { x: number; y: number; s?: number; c?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-7Q1-1 7 0Q1 1 0 7Q-1 1-7 0Q-1-1 0-7Z" fill={c} className="mascot-twinkle" />
);
export const Sign = ({ x, y, icon }: { x: number; y: number; icon: IconName }) => (
  <g transform={`translate(${x} ${y})`} className="mascot-sign">
    <rect x="-17" y="-17" width="34" height="34" rx="9" fill="var(--surface-2)" stroke="var(--gold)" strokeWidth="1.5" />
    <g transform="translate(-10 -10)" style={{ color: 'var(--gold)' }}><PixelIcon name={icon} size={20} /></g>
  </g>
);
export const Torii = ({ x = 196, y = 120 }) => (
  <g transform={`translate(${x} ${y})`}><g fill="#e8483a"><rect x="-26" y="-58" width="6" height="58" /><rect x="20" y="-58" width="6" height="58" /><rect x="-30" y="-48" width="60" height="5" /></g><path d="M-38 -60Q0 -52 38 -60V-53Q0 -46 -38 -53Z" fill="#2b2326" /><path d="M-60 2H60" stroke="#ffb3c9" strokeOpacity=".5" strokeWidth="3" strokeDasharray="6 6" /></g>
);
export const BlossomBranch = () => (
  <svg viewBox="0 0 160 90" width="160" height="90" aria-hidden>
    <path d="M160 6C120 10 96 22 70 44 52 58 30 64 4 66" stroke="#1b1915" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M104 22c-4 12-2 22 6 30M70 44c6 10 6 20 0 28" stroke="#1b1915" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    {[[118, 14], [96, 30], [82, 40], [60, 52], [40, 60], [110, 50], [72, 70], [132, 10]].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${i * 37})`}>
        {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-4.5" rx="3" ry="4.5" fill={i % 3 ? '#f2b8c6' : '#e8879d'} transform={`rotate(${a})`} />)}
        <circle r="1.6" fill="#c8352a" />
      </g>
    ))}
  </svg>
);
