import './theme.css';
import { defineTheme } from '../types';
import { Sign, Torii, BlossomBranch } from '../shared';
import { Crane, Bamboo, InkPeaks, Seal } from './cast';
import Scene from './Scene';

const rand = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

export default defineTheme({
  id: 'way',
  name: 'The Way of the Algorithm', tagline: 'Ink-wash ridges, mist, and a long quiet trail.', hero: null, empty: null, milestone: null, topics: {},
  words: { world: 'The Scroll', trail: 'The Path', regions: 'Provinces walked', solved: 'Shrines visited', due: 'Return to', next: 'Next shrine' },
  Scene,
  vignette: ({ icon, r, special }) => {
      const bg = [<><circle cx="196" cy="44" r="26" fill="#c8352a" /><InkPeaks /></>, <><Bamboo /><circle cx="60" cy="34" r="16" fill="#c8352a" /></>, <><InkPeaks /><g opacity=".85"><Torii x={200} y={124} /></g></>][special ? 0 : r.bg];
      return <>{bg}<Crane x={special ? 90 : r.char === 2 ? 80 : 110} y={r.char === 1 ? 70 : 54} s={0.95} />{special && <Crane x={190} y={90} s={0.5} />}<Sign x={r.bg === 1 ? 110 : 210} y={108} icon={icon} /></>;
  },
  perch: (kind) => [<Crane key="c" x={30} y={30} s={0.6} />, <g key="s"><rect x="18" y="12" width="26" height="26" rx="3" fill="#c8352a" /><path d="M23 33l6-11 4 6 3-4 5 9z" fill="#f6efe0" /></g>,
    <g key="b" stroke="#efe7d6" strokeOpacity=".6"><path d="M26 44V6M38 44V12" strokeWidth="4" /><path d="M26 18q12-6 18 2M38 26q10-4 16 2" strokeWidth="2" fill="none" /></g>][kind],
  ground: () => ({ left: <Seal />, right: <div className="scale-[.6] origin-bottom-right"><BlossomBranch /></div> }),
  icons: { cell: (x, y, i) => { const r = rand(i + x * 7 + y * 13); return <rect key={i} x={x + 0.04 + r * 0.08} y={y + 0.04} width={0.92 - r * 0.12} height={0.92 - rand(i + 3) * 0.14} rx={0.18} opacity={0.72 + r * 0.28} />; } }, // irregular ink stamp
  world: {
    bg: '#e9e3d6', fog: ['#e9e3d6', 170, 420],
    palette: [[-0.3, '#b9c2bc'], [-0.02, '#c9cfc6'], [0.01, '#e9e1cd'], [0.08, '#d8cfb8'], [0.3, '#b3ab98'], [0.55, '#7f7a70'], [0.8, '#4a4845'], [0.97, '#f4efe4']],
    biomes: ['#7f9a6a', '#a35a48', '#5d7a86', '#9a8a5a', '#6d6a8a', '#b07a5a', '#5a7a5e', '#8a5a6a'],
    water: { color: '#cddcda', opacity: 1, waves: '#5d8e9a' }, forest: { color: '#2e2d2b', density: 1.1 },
    contour: { color: '#2a2724', strength: 0.55, spacing: 1.8 }, material: 'toon', flat: false,
    light: { sky: '#fffaf0', ground: '#b7ad98', hemi: 1.6, key: '#ffffff', keyIntensity: 1.4, keyPos: [-100, 160, 80] },
    sky: { stars: false, orb: { color: '#c0412b', size: 14, pos: [150, 90, -280], halo: '#e07a5f' } },
    particles: { color: '#d98a98', count: 70, size: 5, speed: 0.4, opacity: 0.85 }, cloud: { color: '#fbf8f1', opacity: 0.42 },
    landmark: 'pagoda', stone: '#2a2724',
    post: { bloom: 0, threshold: 1, pixel: 0, vignette: 0.18, noise: 0.05 },
    road: '#3a3632', route: '#b8442e',
  },
});
