import './theme.css';
import { defineTheme } from '../types';
import { Sparkle, Sign } from '../shared';
import { Ghost, Cat, Pumpkin, Candy, Bat, Castle, Graveyard, GroundPumpkin, Candle } from './cast';
import Scene from './Scene';
import { Ambient, RevealFx } from './fx';
import { lazy } from 'react';

// 3D pieces load with the map, so Three.js stays out of the first page load
const HollowLandmark = lazy(() => import('./world3d').then((m) => ({ default: m.HollowLandmark })));
const HollowExtras = lazy(() => import('./world3d').then((m) => ({ default: m.HollowExtras })));

export default defineTheme({
  id: 'hollow',
  premium: true,
  features: [
    "Friendly ghosts, flitting bats, glowing jack-o'-lanterns and rising embers behind every page",
    "Revealing a problem pops a jack-o'-lantern: a ghost floats up in a burst of candy",
    'Pumpkins and ghosts peek out from behind panels on every page',
    'Statements open with a glowing pumpkin-orange initial',
    "A pumpkin-patch world map with ghosts, bats and jack-o'-lantern landmarks",
    'Moon-arch navigation, a candle-lit workspace, and a ghost and black cat cast across the app',
  ],
  Ambient, RevealFx,
  trail: ['#ff8a1f', '#ffd25a', '#c77dff', '#9be15d'],
  name: 'Hollow Moon', tagline: 'A happy Halloween night: pumpkin patches, friendly ghosts and a big orange moon.', hero: null, empty: null, milestone: null, topics: {},
  words: { world: 'Pumpkin Hollow', trail: 'The Trick-or-Treat Trail', regions: 'Streets visited', solved: 'Treats collected', due: 'Pumpkins to re-light', next: 'Next house' },
  Scene,
  vignette: ({ icon, r, special }) => {
      const bg = [<><circle cx="200" cy="34" r="22" fill="#fff3cf" opacity=".95" /><circle cx="200" cy="34" r="34" fill="#ffd34a" opacity=".12" /><Bat x={160} y={26} s={0.9} /><Bat x={226} y={64} s={0.6} /></>,
        <><circle cx="214" cy="30" r="20" fill="#fff3cf" opacity=".9" /><Castle /><Bat x={140} y={30} s={0.7} /></>,
        <><circle cx="60" cy="28" r="16" fill="#fff3cf" opacity=".8" /><Graveyard /></>][special ? 0 : r.bg];
      const char = [<Ghost key="g" x={86} y={70} s={0.85} />, <Cat key="c" x={92} y={84} s={0.9} />, <Ghost key="w" x={86} y={70} s={0.85} hat />][r.char];
      return <>
        {bg}<Sparkle x={30} y={22} /><Sparkle x={130} y={16} s={0.7} /><Sparkle x={240} y={100} s={0.6} />
        <path d="M0 132Q60 112 130 124T260 118V140H0Z" fill="#2a1748" />
        {special ? <><Ghost x={70} y={66} s={0.85} hat /><Pumpkin x={196} y={112} s={0.9} /><Cat x={196} y={78} s={0.75} /><Ghost x={250} y={40} s={0.35} /><Candy x={150} y={128} r={-15} /><Candy x={172} y={133} c="#5fd3ff" r={20} /><Candy x={128} y={134} c="#9be15d" r={5} /></>
          : <>{char}<Pumpkin x={r.char === 1 ? 40 : 196} y={114} s={0.8} /><Candy x={150} y={130} r={-15} /><Candy x={22} y={132} c="#5fd3ff" r={20} /></>}
        <Sign x={special ? 112 : r.char === 1 ? 140 : 132} y={52} icon={icon} />
      </>;
  },
  perch: (kind) => [<Pumpkin key="p" x={30} y={34} s={0.95} />, <Cat key="c" x={30} y={34} s={0.95} />, <g key="g"><Ghost x={30} y={46} s={0.62} /></g>][kind],
  peek: (kind) => [<Pumpkin key="p" x={40} y={46} s={1.05} />, <Ghost key="g" x={40} y={50} s={0.78} />, <Cat key="c" x={40} y={48} s={1} />][kind % 3],
  ground: () => ({ left: <><Candle /><GroundPumpkin s={0.55} /><GroundPumpkin s={0.42} glow={false} /></>, right: <><GroundPumpkin s={0.45} glow={false} /><GroundPumpkin s={0.7} /><Candle /></> }),
  icons: { crisp: true },
  world: {
    bg: '#1c0f33', fog: ['#2a1650', 170, 430],
    palette: [[-0.3, '#120826'], [-0.02, '#2a1650'], [0.01, '#8a6aa8'], [0.08, '#4b3a78'], [0.3, '#5b4a8c'], [0.55, '#6f5aa0'], [0.8, '#8c74b8'], [0.97, '#d6c6f0']],
    biomes: ['#ff8a1f', '#9be15d', '#c77dff', '#ffd25a', '#ff5fa2', '#5fd3ff', '#ffa94d', '#b5e48c'],
    water: { color: '#24124a', opacity: 0.9 }, forest: { color: '#2a1840', density: 0.7, thin: true },
    contour: { color: '#ffb35a', strength: 0.1, spacing: 2.4 }, material: 'standard', flat: true,
    light: { sky: '#c9a6ff', ground: '#3a1e4a', hemi: 1.25, key: '#fff1c8', keyIntensity: 2.3, keyPos: [140, 150, -80] },
    sky: { stars: true, orb: { color: '#fff4cf', size: 30, pos: [150, 110, -300], halo: '#ffb347' } },
    particles: { color: '#ffb347', count: 140, size: 4, speed: 0.45, opacity: 0.95 }, cloud: { color: '#c9a6ff', opacity: 0.18 },
    landmark: { Model: HollowLandmark, beaconY: 7.4 }, stone: '#ff8a1f', Extras: HollowExtras,
    post: { bloom: 1.35, threshold: 0.55, pixel: 0, vignette: 0.45, noise: 0.03 },
  },
});
