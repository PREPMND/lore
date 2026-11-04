import './theme.css';
import { defineTheme } from '../types';
import { Sign } from '../shared';
import { Owl, FloatCandle, Potion, Cauldron, Spellbook, Grimoire, Shelf, RuneCircle, Stars, Motes, GroundPotions, GroundCauldron } from './cast';
import Scene from './Scene';
import { Ambient, RevealFx } from './fx';

const SKY = [[20, 14, 1], [60, 30, 0.8], [96, 10, 1.1], [140, 26, 0.7], [178, 12, 1], [220, 30, 0.9], [244, 8, 0.8]];

export default defineTheme({
  id: 'arcane',
  premium: true,
  name: 'Arcanum', tagline: 'A midnight academy of spells: floating candles, glowing potions, sealed grimoires and trials by moonlight.', hero: null, empty: null, milestone: null, topics: {},
  words: { world: 'The Arcanum', trail: 'The Moonlit Path', regions: 'Halls explored', solved: 'Trials passed', due: 'Spells to recast', next: 'Next trial' },
  features: [
    'Floating candles, glowing potions, a turning rune circle and rising motes of light behind every page',
    'Revealing a problem casts an unsealing spell: the grimoire blazes open inside a rune circle',
    'Problems become trials, regions become halls, the map becomes a moonlit academy',
    'Statements open with a glowing illuminated initial',
    'Crystal-orb navigation, starlit panels with gilded rune corners',
    'An owl familiar, a bubbling cauldron and a floating spellbook across the app',
  ],
  Ambient, RevealFx,
  trail: ['#ffd27a', '#b18cff', '#5ef2b8', '#fff6dc'],
  Scene,
  vignette: ({ icon, r, special }) => {
    const night = <><defs><linearGradient id="an-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2265" stopOpacity=".7" /><stop offset="1" stopColor="#5ef2b8" stopOpacity=".08" /></linearGradient></defs><rect width="260" height="140" fill="url(#an-v)" /><Stars at={SKY} /></>;
    const bg = [
      <><Shelf x={168} y={26} w={86} h={34} seed={4} /><Shelf x={168} y={66} w={86} h={34} seed={9} /></>,
      <><circle cx="214" cy="38" r="20" fill="#f1ecff" /><circle cx="214" cy="38" r="34" fill="#e9e2ff" opacity=".12" /><Potion x={222} y={116} s={0.8} c="#b18cff" shape={1} /></>,
      <><g transform="translate(208 112) scale(1 .35)"><RuneCircle x={0} y={0} r={50} /></g><Grimoire x={210} y={88} s={0.7} r={-8} /></>,
    ][special ? 1 : r.bg];
    return <>
      {night}{bg}
      {[40, 90, 140, 190].map((x, i) => <FloatCandle key={x} x={x} y={i % 2 ? 22 : 14} s={0.55} d={i * 0.5} />)}
      <rect x="0" y="120" width="260" height="20" fill="#0f0b1f" />
      {special ? <><Owl x={70} y={90} s={0.9} /><Cauldron x={150} y={124} s={0.75} /><Spellbook x={214} y={118} s={0.65} /></>
        : r.char === 1 ? <Cauldron x={80} y={124} s={0.9} /> : r.char === 2 ? <Spellbook x={80} y={118} s={0.85} /> : <Owl x={80} y={90} s={0.9} />}
      <Motes />
      <Sign x={special ? 128 : 136} y={58} icon={icon} />
    </>;
  },
  perch: (kind) => [<Owl key="o" x={30} y={20} s={0.55} />, <Potion key="p" x={30} y={46} s={0.7} c="#5ef2b8" />, <Grimoire key="g" x={30} y={30} s={0.5} r={-8} />][kind],
  ground: () => ({ left: <GroundCauldron />, right: <GroundPotions /> }),
  // starlit cells: soft round glints
  icons: { cell: (x, y, i) => <rect key={i} x={x + 0.08} y={y + 0.08} width={0.84} height={0.84} rx={0.3} /> },
  world: {
    bg: '#120d1f', fog: ['#1c1533', 170, 430],
    palette: [[-0.3, '#0d0a18'], [-0.02, '#241c48'], [0.01, '#4a4370'], [0.08, '#3a5a52'], [0.3, '#34504a'], [0.55, '#4a4a66'], [0.8, '#6a6290'], [0.97, '#d9d2f2']],
    biomes: ['#b18cff', '#5ef2b8', '#ffd27a', '#ff8ac0', '#7ab8ff', '#c9a6ff', '#9be15d', '#f2c46b'],
    water: { color: '#241c48', opacity: 0.92 }, forest: { color: '#1c2a2a', density: 1.1 },
    contour: { color: '#b18cff', strength: 0.12, spacing: 2.4 }, material: 'standard', flat: true,
    light: { sky: '#b9a8ff', ground: '#1c1533', hemi: 1.2, key: '#e9e2ff', keyIntensity: 1.7, keyPos: [130, 150, -80] },
    sky: { stars: true, orb: { color: '#f1ecff', size: 22, pos: [150, 100, -300], halo: '#b18cff' } },
    particles: { color: '#ffd27a', count: 200, size: 2.6, speed: 0.35, opacity: 0.9 }, cloud: { color: '#b18cff', opacity: 0.14 },
    landmark: 'spire', stone: '#b18cff',
    road: '#5a4a8a', route: '#ffd27a',
    post: { bloom: 1.3, threshold: 0.55, pixel: 0, vignette: 0.5, noise: 0.03 },
  },
});
