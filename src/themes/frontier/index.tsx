import './theme.css';
import { defineTheme } from '../types';
import { Sparkle, Sign } from '../shared';
import { Fox, SnowPine, Cottage, Snowman, Snowfall, GroundPines, GroundSnowman } from './cast';
import Scene from './Scene';

export default defineTheme({
  id: 'frontier',
  name: 'Beyond the Frontier', tagline: 'Winter dusk in the north: snowy pines, cosy cabins and falling snow.', hero: null, empty: null, milestone: null, topics: {},
  words: { world: 'The Frontier', trail: 'The Crossing', regions: 'Territories mapped', solved: 'Cairns raised', due: 'Camps to revisit', next: 'Next cairn' },
  Scene,
  vignette: ({ icon, r, special }) => {
    const dusk = <><defs><linearGradient id="fr-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5d5fc4" stopOpacity=".55" /><stop offset=".75" stopColor="#c48ad8" stopOpacity=".25" /><stop offset="1" stopColor="#ffb27a" stopOpacity=".35" /></linearGradient></defs><rect width="260" height="120" fill="url(#fr-sky)" /></>;
    const bg = [<><SnowPine x={214} y={120} /><SnowPine x={240} y={126} s={0.75} /><SnowPine x={194} y={128} s={0.6} /></>,
      <><SnowPine x={160} y={124} s={0.7} /><Cottage x={214} y={122} /><SnowPine x={248} y={126} s={0.65} /></>,
      <><path d="M110 120L160 58L206 120Z" fill="#8a88c8" /><path d="M160 58L148 74L158 70L164 80L172 70Z" fill="#f6f5ff" /><Cottage x={228} y={124} s={0.7} /></>][special ? 1 : r.bg];
    return <>
      {dusk}<Sparkle x={34} y={18} s={0.6} c="#fff3c9" /><Sparkle x={150} y={12} s={0.5} c="#fff3c9" />
      {bg}<path d="M0 132Q60 116 130 126T260 120V140H0Z" fill="#dcd9ff" opacity=".9" /><Snowfall />
      {special ? <><Snowman x={70} y={104} s={0.9} /><Fox x={130} y={110} s={0.65} /></> : r.char === 1 ? <Snowman x={78} y={106} s={0.85} /> : <Fox x={92} y={106} s={0.85} />}
      <Sign x={special ? 112 : r.char === 1 ? 128 : 44} y={special ? 46 : 76} icon={icon} />
    </>;
  },
  perch: (kind) => [<Snowman key="m" x={30} y={30} s={0.62} />, <SnowPine key="p" x={30} y={38} s={0.75} />, <Cottage key="c" x={30} y={44} s={0.7} />][kind],
  ground: () => ({ left: <GroundSnowman />, right: <div className="scale-[.6] origin-bottom-right"><GroundPines /></div> }),
  icons: { cell: (x, y, i) => <rect key={i} x={x + 0.1} y={y + 0.1} width={0.8} height={0.8} rx={0.12} /> },
  world: {
    bg: '#2a2b5c', fog: ['#3a3a76', 170, 430],
    palette: [[-0.3, '#1d1e3d'], [-0.02, '#3a3c78'], [0.01, '#c9c6f0'], [0.08, '#b4b1e6'], [0.3, '#cfcdf4'], [0.55, '#dddcf9'], [0.75, '#ecebfc'], [0.95, '#ffffff']],
    biomes: ['#ffd27a', '#a6e8cf', '#ffb27a', '#b9a8ff', '#9fd0ff', '#ff9fb0', '#c9f0a0', '#e0c0ff'],
    water: { color: '#3a3c78', opacity: 0.92 }, forest: { color: '#1f4a52', density: 1.2 },
    contour: { color: '#5d5f91', strength: 0.12, spacing: 2.6 }, material: 'standard', flat: true,
    light: { sky: '#c9c6ff', ground: '#3a3060', hemi: 1.15, key: '#ffd2a8', keyIntensity: 1.6, keyPos: [-140, 90, -40] },
    sky: { stars: true, orb: { color: '#ffd9b0', size: 16, pos: [-160, 40, -300], halo: '#ffb27a' } },
    particles: { color: '#ffffff', count: 260, size: 2.4, speed: 0.6, opacity: 0.9 }, cloud: { color: '#d9d6ff', opacity: 0.3 },
    landmark: 'spire', stone: '#ffd27a',
    post: { bloom: 0.9, threshold: 0.6, pixel: 0, vignette: 0.4, noise: 0.02 },
  },
});
