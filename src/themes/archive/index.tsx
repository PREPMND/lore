import './theme.css';
import { defineTheme } from '../types';
import { Sign } from '../shared';
import { Owl, Candle, Quill, Manuscript, Books, Shelf, ArchWindow, Dust, GroundBooks, GroundDesk } from './cast';
import Scene from './Scene';

export default defineTheme({
  id: 'archive',
  name: 'The Archive', tagline: 'A private library where every problem is a sealed manuscript: burgundy, parchment and antique gold.', hero: null, empty: null, milestone: null, topics: {},
  words: { world: 'The Archive', trail: 'The Catalogue', regions: 'Wings catalogued', solved: 'Manuscripts unsealed', due: 'Volumes to re-read', next: 'Next manuscript' },
  Scene,
  vignette: ({ icon, r, special }) => {
    const glow = <><defs><radialGradient id="ar-v" cx=".5" cy=".75" r=".7"><stop offset="0" stopColor="#ffcf7a" stopOpacity=".28" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient></defs><rect width="260" height="140" fill="url(#ar-v)" /></>;
    const bg = [
      <><Shelf x={150} y={30} w={104} h={34} seed={4} /><Shelf x={150} y={70} w={104} h={34} seed={9} /></>,
      <><ArchWindow x={204} y={112} s={0.95} /><Shelf x={10} y={18} w={70} h={30} seed={2} /></>,
      <><Shelf x={160} y={24} w={94} h={30} seed={6} /><Manuscript x={208} y={92} s={0.8} r={-10} /></>,
    ][special ? 1 : r.bg];
    return <>
      {glow}{bg}
      <rect x="0" y="118" width="260" height="22" fill="#3a2418" /><path d="M0 118h260" stroke="#d8b45c" strokeOpacity=".35" />
      {special ? <><Owl x={76} y={86} s={0.95} /><Candle x={150} y={118} s={0.8} /><Manuscript x={210} y={110} s={0.7} r={8} /></>
        : r.char === 1 ? <><Candle x={70} y={118} s={1} /><Books x={120} y={118} s={0.7} /></>
        : r.char === 2 ? <Quill x={78} y={118} s={1} /> : <Owl x={80} y={88} s={0.9} />}
      <Dust />
      <Sign x={special ? 128 : r.char === 0 ? 132 : 128} y={54} icon={icon} />
    </>;
  },
  perch: (kind) => [<Owl key="o" x={30} y={20} s={0.55} />, <g key="c"><Books x={22} y={46} s={0.55} /><Candle x={44} y={46} s={0.55} /></g>, <Manuscript key="m" x={30} y={38} s={0.62} r={-6} />][kind],
  ground: () => ({ left: <GroundBooks />, right: <GroundDesk /> }),
  // ink-pressed cells: slightly rounded, a little uneven, like letterpress
  icons: { cell: (x, y, i) => <rect key={i} x={x + 0.07} y={y + 0.07} width={0.86} height={0.86} rx={0.2} opacity={0.82 + ((x * 7 + y * 13) % 5) * 0.045} /> },
  world: {
    bg: '#24160f', fog: ['#2e1c13', 170, 430],
    palette: [[-0.3, '#2a1a12'], [-0.02, '#4a2a26'], [0.01, '#d9c39a'], [0.08, '#c8ad80'], [0.3, '#b39669'], [0.55, '#9c7d55'], [0.8, '#7d6142'], [0.97, '#efe2c4']],
    biomes: ['#8c2433', '#b8913f', '#5a6b3a', '#7a4a6a', '#a0622e', '#3e5a66', '#9c7a2e', '#6e1f2a'],
    water: { color: '#4a2a26', opacity: 0.94 }, forest: { color: '#4a3020', density: 0.9 },
    contour: { color: '#3a2418', strength: 0.35, spacing: 2.1 }, material: 'standard', flat: true,
    light: { sky: '#ffe2b0', ground: '#3a2418', hemi: 1.2, key: '#ffcf8a', keyIntensity: 1.9, keyPos: [-120, 140, 60] },
    sky: { stars: false, orb: { color: '#ffd78a', size: 14, pos: [-150, 80, -300], halo: '#ffb35a' } },
    particles: { color: '#ffdf9e', count: 140, size: 2.2, speed: 0.25, opacity: 0.75 }, cloud: { color: '#e9d6b0', opacity: 0.18 },
    landmark: 'obelisk', stone: '#d8b45c',
    road: '#7a1f2b', route: '#d8b45c',
    post: { bloom: 0.7, threshold: 0.7, pixel: 0, vignette: 0.5, noise: 0.03 },
  },
});
