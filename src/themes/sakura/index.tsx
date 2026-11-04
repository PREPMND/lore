import './theme.css';
import { defineTheme } from '../types';
import { Sparkle, Sign, Torii, BlossomBranch } from '../shared';
import { Lantern, LuckyCat, Pagoda, Fuji, Lights, Blossoms, Petals, ToriiStrip, StoneLantern } from './cast';
import Scene from './Scene';

export default defineTheme({
  id: 'sakura',
  name: 'Sakura', tagline: 'Spring Japan at dusk: cherry blossom, torii gates and lantern light. Soft on the eyes.', hero: null, empty: null, milestone: null, topics: {},
  words: { world: 'The Sakura Isles', trail: 'The Pilgrim Road', regions: 'Villages visited', solved: 'Blossoms gathered', due: 'Petals to revisit', next: 'Next torii' },
  Scene,
  vignette: ({ icon, r, special }) => {
      const bg = [<><Fuji /><Pagoda /></>, <><Fuji /><Torii /></>, <><Lights /><Pagoda x={232} /></>][special ? 0 : r.bg];
      return <>
        <defs><linearGradient id="sk-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9fbf" stopOpacity=".55" /><stop offset="1" stopColor="#ff9fbf" stopOpacity="0" /></linearGradient></defs>
        <rect width="260" height="110" fill="url(#sk-dusk)" />{bg}
        <path d="M0 140V122Q60 112 130 120T260 118V140Z" fill="#3a2a5c" />
        <Blossoms spots={r.bg === 2 && !special ? [[22, 96, 26], [70, 104, 20], [150, 100, 22]] : [[22, 96, 26], [52, 106, 20], [6, 112, 18]]} />
        {special ? <><Lantern x={160} y={40} s={0.8} /><LuckyCat x={150} y={106} s={0.7} /></> : r.char === 1 ? <Lantern x={150} y={48} s={0.9} /> : <LuckyCat x={150} y={106} s={0.62} />}
        <Sign x={108} y={r.char === 1 ? 92 : 84} icon={icon} /><Petals />
      </>;
  },
  perch: (kind) => [<g key="l"><Lantern x={22} y={30} s={0.8} /><Lantern x={44} y={36} s={0.6} /></g>, <LuckyCat key="c" x={30} y={34} s={0.62} />,
      <g key="b"><path d="M2 40Q24 20 58 18" stroke="#4a2f3a" strokeWidth="3" fill="none" strokeLinecap="round" />{[[18, 30, 7], [34, 22, 8], [50, 18, 6], [26, 22, 5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#ffd0de' : '#ff93b5'} />)}</g>][kind],
  peek: (kind) => [<LuckyCat key="c" x={40} y={52} s={0.78} />, <g key="l"><Lantern x={30} y={36} s={0.9} /><Lantern x={56} y={44} s={0.7} /></g>, <g key="b">{[[24, 40, 14], [46, 30, 16], [60, 50, 12], [34, 58, 10]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#ffd0de' : '#ff93b5'} />)}</g>][kind % 3],
  ground: () => ({ left: <><ToriiStrip /><StoneLantern /></>, right: <><StoneLantern /><div className="scale-[.55] origin-bottom-right"><BlossomBranch /></div></> }),
  icons: { cell: (x, y, i) => <rect key={i} x={x + 0.06} y={y + 0.06} width={0.88} height={0.88} rx={0.42} /> }, // soft round "petal" cells
  world: {
    bg: '#f2c6cf', fog: ['#f4cfd4', 190, 460],
    palette: [[-0.3, '#3f6a82'], [-0.02, '#5f8fa8'], [0.01, '#e6d6b8'], [0.08, '#9cbf84'], [0.3, '#7fa66a'], [0.55, '#6d8a5c'], [0.75, '#9a948a'], [0.92, '#f4f1ee']],
    biomes: ['#f2a7bb', '#f6c9d5', '#e8b86a', '#c9e2a8', '#f2a7bb', '#d9a3c9', '#f6c9d5', '#e5c59a'],
    water: { color: '#5e93b8', opacity: 0.92 }, forest: { color: '#ff9fbd', density: 1.15 },
    contour: { color: '#3a3240', strength: 0.14, spacing: 2.4 }, material: 'standard', flat: false,
    light: { sky: '#fff0f3', ground: '#6d5a62', hemi: 1.35, key: '#ffe2c4', keyIntensity: 1.9, keyPos: [-120, 130, 80] },
    sky: { stars: false, orb: { color: '#ffd9a8', size: 18, pos: [-150, 70, -300], halo: '#ffb9c9' } },
    particles: { color: '#ffc4d4', count: 160, size: 5, speed: 0.35, opacity: 0.95 }, cloud: { color: '#fff4f6', opacity: 0.35 },
    landmark: 'torii', stone: '#d9533c',
    post: { bloom: 0.55, threshold: 0.78, pixel: 0, vignette: 0.3, noise: 0.02 },
  },
});
