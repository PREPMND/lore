import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls, Sparkles, Stars } from '@react-three/drei';
import { Bloom, EffectComposer, Noise, Pixelation, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import type { ThemeId, Topic, TopicLink } from '../types';
import { STATE_META } from '../lib';
import type { WorldTheme } from './worldThemes';
import { THEMES } from '../themes';

/** phones and tablets get a lighter world: lower resolution, smaller shadows, fewer particles, no bloom pass */
const LIGHT = typeof matchMedia === 'function' && matchMedia('(max-width: 1023px), (pointer: coarse)').matches;

// ---------------------------------------------------------------- terrain maths
const W = 220, D = 140, HMAX = 24, SEG_X = 240, SEG_Z = 152;

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
function makeNoise(seed: number) {
  const r = rng(seed), perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const p = new Uint8Array(512).map((_, i) => perm[i & 255]);
  const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (h: number, x: number, y: number) => G[h & 7][0] * x + G[h & 7][1] * y;
  return (x: number, y: number) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, xf = x - Math.floor(x), yf = y - Math.floor(y), u = fade(xf), v = fade(yf);
    const a = dot(p[p[X] + Y], xf, yf), b = dot(p[p[X + 1] + Y], xf - 1, yf), c = dot(p[p[X] + Y + 1], xf, yf - 1), d = dot(p[p[X + 1] + Y + 1], xf - 1, yf - 1);
    return (a + u * (b - a)) + v * ((c + u * (d - c)) - (a + u * (b - a)));
  };
}
const N1 = makeNoise(7), N2 = makeNoise(19), N3 = makeNoise(41);
const fbm = (x: number, y: number) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * N1(x * f, y * f); a *= 0.5; f *= 2.03; } return s; };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const topicXZ = (t: Pick<Topic, 'map_x' | 'map_y'>) => [(t.map_x / 100 - 0.5) * W * 0.86, (t.map_y / 100 - 0.5) * D * 0.86] as const;

/** Island continent: noisy elliptical coast, rolling lowlands, ridged ranges; every landmark is guaranteed land. */
function makeHeight(anchors: (readonly [number, number])[]) {
  return (x: number, z: number) => {
    const u = x / (W / 2), v = z / (D / 2);
    let dist = Math.sqrt(u * u * 0.85 + v * v * 1.15) + N2(u * 1.7 + 3, v * 1.7) * 0.22;
    let land = 1 - smooth(0.62, 1.02, dist);
    for (const [ax, az] of anchors) { const du = (x - ax) / W, dv = (z - az) / D; land = Math.max(land, Math.exp(-(du * du + dv * dv) / 0.004)); }
    const base = fbm(u * 1.9, v * 1.9) * 0.5 + 0.5;
    const ridge = Math.pow(1 - Math.abs(N3(u * 2.6 + 9, v * 2.6 - 4)), 3);
    const h = land * (0.03 + base * 0.32 + ridge * 0.95 * Math.sqrt(base)) * (0.7 + 0.3 * smooth(0.2, 0.9, base));
    return h * HMAX - (1 - land) * 7;
  };
}

// ---------------------------------------------------------------- canvas textures
function softTexture(inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
/** Seigaiha wave pattern for the ink-wash sea. */
function waveTexture(base: string, ink: string) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d')!; g.fillStyle = base; g.fillRect(0, 0, 128, 64); g.strokeStyle = ink; g.lineWidth = 1.6;
  for (const [cx, cy] of [[0, 64], [64, 64], [128, 64], [32, 32], [96, 32], [0, 0], [64, 0], [128, 0]])
    for (let r = 30; r > 4; r -= 7) { g.beginPath(); g.arc(cx, cy, r, Math.PI, 2 * Math.PI); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(150, 300); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- scene parts
const STATE_COLOR: Record<string, string> = { unexplored: '#6b6f7a', progress: '#5fd1b8', practiced: '#a8e07a', strong: '#ffd36a', revision: '#ff6b5a' };
const STATE_GLOW: Record<string, number> = { unexplored: 0.25, progress: 2.2, practiced: 2.8, strong: 4, revision: 3.2 };

function Terrain({ cfg, topics, height }: { cfg: WorldTheme; topics: Topic[]; height: (x: number, z: number) => number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W * 1.6, D * 1.8, SEG_X, SEG_Z); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, [height]);

  // Vertex colours: height palette, then each region tinted by its biome. Unexplored regions are muted and darker.
  useEffect(() => {
    const pos = geo.attributes.position as THREE.BufferAttribute, cols = new Float32Array(pos.count * 3);
    const stops = cfg.palette.map(([h, c]) => [h, new THREE.Color(c)] as const);
    const centers = topics.map((t, i) => ({ xz: topicXZ(t), biome: new THREE.Color(cfg.biomes[i % cfg.biomes.length]), explored: t.state !== 'unexplored' }));
    const c = new THREE.Color(), tmp = new THREE.Color(), R = 26;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), hn = y / HMAX;
      let k = 0; while (k < stops.length - 2 && hn > stops[k + 1][0]) k++;
      const [h0, c0] = stops[k], [h1, c1] = stops[k + 1];
      c.copy(c0).lerp(c1, Math.min(1, Math.max(0, (hn - h0) / (h1 - h0))));
      c.offsetHSL(0, 0, N1(x * 0.35, z * 0.35) * 0.04);
      if (y > 0.4) {
        let best = Infinity, bi = -1;
        centers.forEach((ct, j) => { const d = Math.hypot(x - ct.xz[0], z - ct.xz[1]); if (d < best) { best = d; bi = j; } });
        if (bi >= 0 && best < R) {
          const ct = centers[bi], f = Math.pow(1 - best / R, 0.9);
          c.lerp(ct.biome, f * (ct.explored ? 0.5 : 0.22));
          if (!ct.explored) { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; tmp.setRGB(l, l, l); c.lerp(tmp, f * 0.55).multiplyScalar(1 - f * 0.25); }
        }
      }
      cols.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }, [geo, cfg, topics.map((t) => t.state + t.map_x + t.map_y).join()]);

  const mat = useMemo(() => {
    const opts = { vertexColors: true, flatShading: cfg.flat } as any;
    const m = cfg.material === 'toon' ? new THREE.MeshToonMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.95, metalness: 0 });
    // Topographic contour lines drawn in the fragment shader: depth you can read like a survey map.
    m.onBeforeCompile = (s) => {
      s.uniforms.uContour = { value: new THREE.Color(cfg.contour.color) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = (modelMatrix * vec4(position, 1.0)).y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;\nuniform vec3 uContour;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float cf = vWY / ${cfg.contour.spacing.toFixed(2)};
          float cl = 1.0 - min(abs(fract(cf - 0.5) - 0.5) / fwidth(cf), 1.0);
          float major = step(0.5, fract(floor(cf + 0.5) / 5.0 + 0.1)) < 0.5 ? 1.6 : 1.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, uContour, cl * ${cfg.contour.strength.toFixed(2)} * major * smoothstep(0.2, 1.2, vWY));`);
    };
    return m;
  }, [cfg]);
  return <mesh geometry={geo} material={mat} receiveShadow castShadow />;
}

function Water({ cfg }: { cfg: WorldTheme }) {
  const map = useMemo(() => (cfg.water.waves ? waveTexture(cfg.water.color, cfg.water.waves) : null), [cfg]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => { if (map) map.offset.x = s.clock.elapsedTime * 0.01; else if (ref.current) (ref.current.material as THREE.MeshStandardMaterial).opacity = cfg.water.opacity + Math.sin(s.clock.elapsedTime * 0.6) * 0.02; });
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position-y={0.15} receiveShadow>
      <planeGeometry args={[1400, 1400]} />
      {map ? <meshBasicMaterial map={map} /> : <meshStandardMaterial color={cfg.water.color} transparent opacity={cfg.water.opacity} roughness={0.18} metalness={0.35} />}
    </mesh>
  );
}

function Forest({ cfg, height }: { cfg: WorldTheme; height: (x: number, z: number) => number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const r = rng(99), out: number[][] = [];
    for (let i = 0; i < 9000 && out.length < 1100 * cfg.forest.density; i++) {
      const x = (r() - 0.5) * W * 1.05, z = (r() - 0.5) * D * 1.05, y = height(x, z), hn = y / HMAX;
      if (hn > 0.06 && hn < 0.42 && N2(x * 0.06, z * 0.06) > -0.05) out.push([x, y, z, 0.6 + r() * 0.9, r() * 6.28]);
    }
    return out;
  }, [cfg, height]);
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    spots.forEach(([x, y, z, sc, rot], i) => { sc *= 0.6; q.setFromEuler(new THREE.Euler(0, rot, 0)); s.set(sc, sc * (cfg.forest.thin ? 1.6 : 1), sc); ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + 1.1 * sc, z), q, s)); });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [spots]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} castShadow>
      <coneGeometry args={[cfg.forest.thin ? 0.35 : 0.8, 2.4, 5]} />
      <meshStandardMaterial color={cfg.forest.color} roughness={1} flatShading />
    </instancedMesh>
  );
}

const ray = new THREE.Raycaster(), tmpV = new THREE.Vector3();
function Landmark({ t, cfg, y, selected, hovered, onSelect, onHover, platform, proxy, quiet, onOpen }: {
  t: Topic; cfg: WorldTheme; y: number; selected: boolean; hovered: boolean; onSelect: () => void; onHover: (h: boolean) => void; platform?: number; proxy: THREE.Mesh; quiet: boolean; onOpen?: () => void;
}) {
  const label = useRef<HTMLDivElement>(null), frame = useRef(Math.floor(Math.random() * 8));
  const [x, z] = topicXZ(t), col = STATE_COLOR[t.state], glow = STATE_GLOW[t.state];
  const beacon = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    const e = s.clock.elapsedTime;
    // Depth-correct labels: every 8th frame, fade a label whose landmark is hidden behind terrain; drop detail when far away.
    if (label.current && ++frame.current % 8 === 0) {
      const cam = s.camera.position, lp = tmpV.set(x, y + 9, z), dist = cam.distanceTo(lp);
      ray.set(cam, lp.clone().sub(cam).normalize()); ray.far = dist;
      const hidden = ray.intersectObject(proxy, false).some((h) => h.distance < dist - 2.5);
      // visibility itself is decided by LabelDeclutter, which also resolves overlaps between labels
      const d = label.current.dataset;
      d.occluded = String(hidden && !selected); d.quiet = String(quiet && !hovered); d.dist = String(dist);
      d.prio = String(selected ? 100 : hovered ? 90 : (t.state === 'unexplored' ? 0 : 10) - dist / 50);
    }
    if (beacon.current) (beacon.current.material as THREE.MeshStandardMaterial).emissiveIntensity = glow * (t.state === 'revision' ? 0.7 + Math.sin(e * 3) * 0.3 : 0.9 + Math.sin(e * 1.3 + x) * 0.1);
    if (ring.current) { ring.current.rotation.z = e * 0.4; ring.current.scale.setScalar(selected ? 1 + Math.sin(e * 2.5) * 0.06 : hovered ? 1.05 : 0.85); }
  });
  const stone = <meshStandardMaterial color={cfg.stone} roughness={0.8} flatShading />;
  const handlers = { onClick: (e: any) => { e.stopPropagation(); onSelect(); }, onPointerOver: (e: any) => { e.stopPropagation(); onHover(true); document.body.style.cursor = 'pointer'; }, onPointerOut: () => { onHover(false); document.body.style.cursor = ''; } };
  return (
    <group position={[x, y, z]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.4}>
        <ringGeometry args={[3.6, 4.1, 48]} />
        <meshBasicMaterial color={col} transparent opacity={selected ? 0.95 : 0.5} toneMapped={false} />
      </mesh>
      <group {...handlers} scale={hovered || selected ? 1.12 : 1}>
        {cfg.landmark === 'obelisk' && <><mesh position-y={1} castShadow>{<cylinderGeometry args={[1.8, 2.2, 2, 6]} />}{stone}</mesh><mesh position-y={5.2} castShadow><cylinderGeometry args={[0.25, 1.1, 6.5, 4]} />{stone}</mesh></>}
        {cfg.landmark === 'pagoda' && [0, 1, 2].map((k) => (
          <group key={k} position-y={1.2 + k * 2.2}>
            <mesh castShadow><boxGeometry args={[2.4 - k * 0.5, 1.4, 2.4 - k * 0.5]} />{stone}</mesh>
            <mesh position-y={0.9} rotation-y={Math.PI / 4} castShadow><coneGeometry args={[2.6 - k * 0.55, 0.8, 4]} /><meshStandardMaterial color="#1f1d1a" flatShading /></mesh>
          </group>
        ))}
        {cfg.landmark === 'spire' && <mesh position-y={4} scale={[1, 2.6, 1]} castShadow><octahedronGeometry args={[1.6]} /><meshStandardMaterial color={cfg.stone} transparent opacity={0.85} roughness={0.1} metalness={0.2} flatShading /></mesh>}
        {cfg.landmark === 'torii' && <group position-y={0}>
          {[-1.6, 1.6].map((x) => <mesh key={x} position={[x, 3, 0]} castShadow><cylinderGeometry args={[0.28, 0.32, 6, 10]} /><meshStandardMaterial color={cfg.stone} roughness={0.6} /></mesh>)}
          <mesh position-y={6.2} castShadow><boxGeometry args={[5.4, 0.45, 0.6]} /><meshStandardMaterial color="#2b2326" roughness={0.7} /></mesh>
          <mesh position-y={5.6} castShadow><boxGeometry args={[4.4, 0.3, 0.4]} /><meshStandardMaterial color={cfg.stone} roughness={0.6} /></mesh>
        </group>}
        {typeof cfg.landmark === 'object' && <Suspense fallback={null}><cfg.landmark.Model unexplored={t.state === 'unexplored'} /></Suspense>}
        {cfg.landmark === 'lantern' && <><mesh position-y={3} castShadow><cylinderGeometry args={[0.35, 0.9, 6, 5]} />{stone}</mesh><mesh position-y={6.3} castShadow><coneGeometry args={[1.5, 1.2, 5]} />{stone}</mesh></>}
        <mesh ref={beacon} position-y={typeof cfg.landmark === 'object' ? cfg.landmark.beaconY : cfg.landmark === 'pagoda' ? 8.2 : cfg.landmark === 'spire' ? 9 : cfg.landmark === 'torii' ? 7.4 : 8.6}>
          <sphereGeometry args={[t.state === 'unexplored' ? 0.5 : 0.85, 16, 16]} />
          <meshStandardMaterial color={col} emissive={col} emissiveIntensity={glow} toneMapped={false} />
        </mesh>
        <mesh position-y={5} visible={false}><cylinderGeometry args={[4, 4, 12]} /></mesh>
      </group>
      <Html position={[0, 12, 0]} center distanceFactor={82} zIndexRange={[20, 0]} style={{ pointerEvents: selected ? 'auto' : 'none' }}>
        <div ref={label} className={`map-label ${selected ? 'is-selected' : ''} ${hovered && !selected ? 'is-active' : ''} ${t.state === 'unexplored' ? 'is-fog' : ''}`}>
          <span className="map-label-name">{t.name}</span>
          <span className="map-label-meta">{STATE_META[t.state].label} · {t.total ? `${t.solved}/${t.total} solved` : 'no questions yet'}{t.due ? ` · ${t.due} due` : ''}{platform ? ` · LeetCode ${platform}` : ''}</span>
        </div>
      </Html>
    </group>
  );
}

function Roads({ topics, links, height, color }: { topics: Topic[]; links: TopicLink[]; height: (x: number, z: number) => number; color: string }) {
  const byId = Object.fromEntries(topics.map((t) => [t.id, t]));
  return <>{links.map((l, i) => {
    const a = byId[l.from_id], b = byId[l.to_id];
    if (!a || !b) return null;
    const [x1, z1] = topicXZ(a), [x2, z2] = topicXZ(b), bend = ((i % 2) * 2 - 1) * 0.12;
    const pts = Array.from({ length: 28 }, (_, k) => {
      const s = k / 27, x = x1 + (x2 - x1) * s - (z2 - z1) * bend * Math.sin(Math.PI * s), z = z1 + (z2 - z1) * s + (x2 - x1) * bend * Math.sin(Math.PI * s);
      return new THREE.Vector3(x, Math.max(height(x, z), 0.3) + 0.5, z);
    });
    return <Line key={i} points={pts} color={color} lineWidth={1.4} dashed dashSize={1.2} gapSize={1.1} transparent opacity={0.65} />;
  })}</>;
}

function Route({ topics, route, height, color, reduced }: { topics: Topic[]; route: string[]; height: (x: number, z: number) => number; color: string; reduced: boolean }) {
  const curve = useMemo(() => {
    const pts = route.map((s) => topics.find((t) => t.slug === s)).filter(Boolean).map((t) => { const [x, z] = topicXZ(t!); return new THREE.Vector3(x, height(x, z) + 1.2, z); });
    return pts.length > 1 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : null;
  }, [route.join(), topics.length, height]);
  const spark = useRef<THREE.Mesh>(null);
  useFrame((s) => { if (curve && spark.current && !reduced) spark.current.position.copy(curve.getPointAt((s.clock.elapsedTime * 0.04) % 1)); });
  if (!curve) return null;
  return (
    <>
      <Line points={curve.getPoints(200)} color={color} lineWidth={3} transparent opacity={0.9} toneMapped={false} />
      <mesh ref={spark} position={curve.getPointAt(0)}><sphereGeometry args={[0.7, 12, 12]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    </>
  );
}

/** Painted clouds that sit over unexplored regions and over the open sea. */
function Clouds({ cfg, topics, reduced }: { cfg: WorldTheme; topics: Topic[]; reduced: boolean }) {
  const tex = useMemo(() => softTexture(), []);
  const puffs = useMemo(() => {
    const r = rng(5), out: { p: [number, number, number]; s: number; ph: number }[] = [];
    topics.filter((t) => t.state === 'unexplored').forEach((t) => {
      const [x, z] = topicXZ(t);
      for (let k = 0; k < 2; k++) out.push({ p: [x + (r() - 0.5) * 22, 15 + r() * 4, z + 9 + (r() - 0.5) * 8], s: 8 + r() * 6, ph: r() * 6 });
    });
    for (let k = 0; k < 18; k++) { const a = r() * 6.28, rad = 125 + r() * 60; out.push({ p: [Math.cos(a) * rad, 20 + r() * 14, Math.sin(a) * rad * 0.7], s: 40 + r() * 30, ph: r() * 6 }); }
    return out;
  }, [topics.map((t) => t.state).join()]);
  const grp = useRef<THREE.Group>(null);
  useFrame((s) => { if (reduced || !grp.current) return; grp.current.children.forEach((c, i) => { c.position.x = puffs[i].p[0] + Math.sin(s.clock.elapsedTime * 0.12 + puffs[i].ph) * 2.5; }); });
  return (
    <group ref={grp}>
      {puffs.map((c, i) => <sprite key={i} position={c.p} scale={[c.s, c.s * 0.55, 1]}><spriteMaterial map={tex} color={cfg.cloud.color} transparent opacity={cfg.cloud.opacity} depthWrite={false} fog={false} /></sprite>)}
    </group>
  );
}

function Aurora() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; uniform float t; void main(){ vUv=uv; vec3 p=position; p.z+=sin(p.x*0.015+t*0.3)*18.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float t;
      float h(float n){return fract(sin(n)*43758.5453);} float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.0),f*f*(3.0-2.0*f));}
      void main(){ float bands=n1(vUv.x*24.0+t*0.4)*0.6+n1(vUv.x*61.0-t*0.7)*0.4; float fade=smoothstep(0.0,0.35,vUv.y)*(1.0-smoothstep(0.55,1.0,vUv.y));
        vec3 col=mix(vec3(0.35,0.95,0.75),vec3(0.55,0.45,0.95),vUv.y); gl_FragColor=vec4(col, bands*fade*0.55); }`,
  }), []);
  useFrame((s) => { mat.uniforms.t.value = s.clock.elapsedTime; });
  return <>{[[-40, 95, -230, 0.1], [90, 110, -260, -0.15]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} rotation-z={r} material={mat}><planeGeometry args={[360, 90, 80, 1]} /></mesh>)}</>;
}

function SkyBits({ cfg, reduced }: { cfg: WorldTheme; reduced: boolean }) {
  const halo = useMemo(() => softTexture(), []);
  const o = cfg.sky.orb;
  return (
    <>
      {cfg.sky.stars && <Stars radius={420} depth={80} count={LIGHT ? 800 : 2500} factor={5} fade speed={reduced ? 0 : 0.4} />}
      {o && <group position={o.pos}>
        <mesh><sphereGeometry args={[o.size, 32, 32]} /><meshBasicMaterial color={o.color} toneMapped={false} fog={false} /></mesh>
        <sprite scale={[o.size * 7, o.size * 7, 1]}><spriteMaterial map={halo} color={o.halo} transparent opacity={0.45} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></sprite>
      </group>}
      {cfg.sky.aurora && <Aurora />}
    </>
  );
}

/**
 * Keeps the map legible: every few frames, project all labels and greedily place them by priority
 * (selected > hovered > explored > unexplored, nearer first). A label that would overlap one already
 * placed, sits behind terrain, or belongs to an unfocused region while another is selected, is hidden.
 */
function LabelDeclutter() {
  const { gl } = useThree();
  const n = useRef(0);
  useFrame(() => {
    if (++n.current % 6) return;
    const root = gl.domElement.parentElement?.parentElement;
    if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>('.map-label')];
    const placed: DOMRect[] = [];
    els.sort((a, b) => +(b.dataset.prio || 0) - +(a.dataset.prio || 0));
    for (const el of els) {
      const d = el.dataset;
      let show = d.occluded !== 'true' && d.quiet !== 'true';
      if (show) {
        const r = el.querySelector('.map-label-name')!.getBoundingClientRect();
        const pad = 6;
        if (placed.some((p) => r.left < p.right + pad && r.right > p.left - pad && r.top < p.bottom + pad && r.bottom > p.top - pad)) show = false;
        else placed.push(r);
      }
      el.style.opacity = show ? '' : '0';
    }
  });
  return null;
}

export type CameraCmd = { type: 'zoomIn' | 'zoomOut' | 'rotL' | 'rotR' | 'home' | 'pan'; dx?: number; dz?: number; n: number };
const HOME = { pos: new THREE.Vector3(0, 150, 150), target: new THREE.Vector3(0, 0, 8) };
const MIN_D = 45, MAX_D = 250;

/**
 * All camera movement goes through here: intro fly-in, fly-to-landmark, on-screen buttons, keyboard.
 * Every move is an eased glide to a goal; user drags cancel it. The target is clamped to the continent
 * so the map can never be lost off-screen, and the compass mirrors the current heading.
 */
function CameraRig({ focus, intro, ambient, cmd, compass }: { focus: THREE.Vector3 | null; intro: boolean; ambient?: boolean; cmd?: CameraCmd; compass?: React.RefObject<HTMLElement | null> }) {
  const { camera, controls } = useThree() as any;
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const home = () => ({ pos: HOME.pos.clone(), target: HOME.target.clone() });
  useEffect(() => { if (intro && !ambient) { camera.position.set(-70, 240, 270); goal.current = home(); } else camera.position.copy(HOME.pos); }, []);
  useEffect(() => { if (focus) { const tg = focus.clone().setY(0).add(new THREE.Vector3(0, 0, 6)); goal.current = { pos: tg.clone().add(new THREE.Vector3(0, 62, 84)), target: tg }; } }, [focus?.x, focus?.z]);
  useEffect(() => {
    if (!cmd || !controls) return;
    const t = controls.target.clone(), off = camera.position.clone().sub(t);
    if (cmd.type === 'home') { goal.current = home(); return; }
    if (cmd.type === 'zoomIn' || cmd.type === 'zoomOut') off.setLength(THREE.MathUtils.clamp(off.length() * (cmd.type === 'zoomIn' ? 0.7 : 1.4), MIN_D, MAX_D));
    if (cmd.type === 'rotL' || cmd.type === 'rotR') off.applyAxisAngle(new THREE.Vector3(0, 1, 0), (cmd.type === 'rotL' ? 1 : -1) * Math.PI / 8);
    if (cmd.type === 'pan') {
      const fwd = t.clone().sub(camera.position).setY(0).normalize(), right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
      const step = off.length() * 0.18;
      t.addScaledVector(right, (cmd.dx || 0) * step).addScaledVector(fwd, -(cmd.dz || 0) * step);
    }
    goal.current = { pos: t.clone().add(off), target: t };
  }, [cmd?.n]);
  useEffect(() => {
    if (!controls) return;
    const stop = () => { goal.current = null; };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);
  useFrame((_, dt) => {
    if (!controls) return;
    const g = goal.current;
    if (g) {
      const k = 1 - Math.pow(ambient ? 0.3 : 0.04, dt);
      camera.position.lerp(g.pos, k); controls.target.lerp(g.target, k);
      if (camera.position.distanceTo(g.pos) < 0.2 && controls.target.distanceTo(g.target) < 0.2) goal.current = null;
    }
    // keep the focus point on the continent; move the camera with it so the view never jumps
    const tg = controls.target, cx = THREE.MathUtils.clamp(tg.x, -W * 0.55, W * 0.45), cz = THREE.MathUtils.clamp(tg.z, -D * 0.5, D * 0.5);
    if (cx !== tg.x || cz !== tg.z || tg.y !== 0) { camera.position.x += cx - tg.x; camera.position.z += cz - tg.z; tg.set(cx, 0, cz); }
    controls.update();
    if (compass?.current) { const a = Math.atan2(camera.position.x - tg.x, camera.position.z - tg.z); compass.current.style.transform = `rotate(${a}rad)`; }
  });
  return null;
}

// ---------------------------------------------------------------- the world
export interface WorldProps {
  theme: ThemeId; topics: Topic[]; links: TopicLink[]; route?: string[]; selected?: string | null;
  onSelect?: (slug: string | null) => void; ambient?: boolean; reduced?: boolean; platform?: Record<string, number>; cmd?: CameraCmd; compass?: React.RefObject<HTMLElement | null>; wheel?: boolean; onOpen?: (slug: string) => void;
}

export default function World3D({ theme, topics, links, route = [], selected, onSelect, ambient, reduced = false, platform, cmd, compass, wheel = true, onOpen }: WorldProps) {
  const cfg = THEMES[theme].world;
  const shown = topics.filter((t) => t.on_map && !t.archived);
  const anchors = shown.map(topicXZ);
  const height = useMemo(() => makeHeight(anchors), [anchors.map((a) => a.join(',')).join(';')]);
  const [hover, setHover] = useState<string | null>(null);
  const sel = shown.find((t) => t.slug === selected);
  const focus = useMemo(() => (sel ? (() => { const [x, z] = topicXZ(sel); return new THREE.Vector3(x, height(x, z), z); })() : null), [sel?.slug, height]);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  // Low-resolution copy of the terrain used only for label occlusion raycasts.
  const proxy = useMemo(() => {
    const g = new THREE.PlaneGeometry(W * 1.2, D * 1.2, 70, 46); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(height(p.getX(i), p.getZ(i)), 0) - 0.8);
    g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.updateMatrixWorld();
    return m;
  }, [height]);

  // render only while the map is on screen and the tab is visible; off screen it would burn a phone's GPU for nothing
  const canvas = useRef<HTMLCanvasElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [tabShown, setTabShown] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const el = canvas.current;
    const vis = () => setTabShown(!document.hidden);
    document.addEventListener('visibilitychange', vis);
    const io = el && typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: '120px' }) : null;
    if (io && el) io.observe(el);
    return () => { document.removeEventListener('visibilitychange', vis); io?.disconnect(); };
  }, []);

  return (
    <Canvas ref={canvas} frameloop={onScreen && tabShown ? 'always' : 'never'} shadows dpr={LIGHT ? [1, 1.25] : [1, 1.75]} camera={{ fov: 36, near: 2, far: 1400, position: [0, 150, 150] }} gl={{ antialias: !cfg.post.pixel, powerPreference: 'high-performance' }}
      onPointerMissed={() => onSelect?.(null)} aria-label="3D journey map" role="img">
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={cfg.fog} />
      <hemisphereLight args={[cfg.light.sky, cfg.light.ground, cfg.light.hemi]} />
      <directionalLight ref={keyLight} position={cfg.light.keyPos} intensity={cfg.light.keyIntensity} color={cfg.light.key} castShadow
        shadow-mapSize={LIGHT ? [1024, 1024] : [2048, 2048]} shadow-camera-left={-130} shadow-camera-right={130} shadow-camera-top={100} shadow-camera-bottom={-100} shadow-camera-far={500} shadow-bias={-0.0006} />
      <SkyBits cfg={cfg} reduced={reduced} />
      <Terrain cfg={cfg} topics={shown} height={height} />
      <Water cfg={cfg} />
      <Forest cfg={cfg} height={height} />
      {cfg.Extras && <Suspense fallback={null}><cfg.Extras height={height} W={W} D={D} reduced={reduced} orb={cfg.sky.orb?.pos} /></Suspense>}
      <Clouds cfg={cfg} topics={ambient ? [] : shown} reduced={reduced} />
      {!ambient && <>
        <Roads topics={shown} links={links} height={height} color={cfg.road || '#c8b88a'} />
        <Route topics={shown} route={route} height={height} color={cfg.route || '#ffd36a'} reduced={reduced} />
        {shown.map((t) => {
          const [x, z] = topicXZ(t);
          return <Landmark key={t.id} t={t} cfg={cfg} y={Math.max(height(x, z), 0.4)} selected={t.slug === selected} hovered={hover === t.slug}
            onHover={(h) => setHover(h ? t.slug : null)} onSelect={() => onSelect?.(t.slug)} platform={platform?.[t.slug]} proxy={proxy} quiet={!!selected && t.slug !== selected} onOpen={onOpen ? () => onOpen(t.slug) : undefined} />;
        })}
      </>}
      {cfg.particles.count > 0 && <Sparkles count={LIGHT ? Math.ceil(cfg.particles.count / 2) : cfg.particles.count} scale={[W, 40, D]} position={[0, 18, 0]} size={cfg.particles.size} speed={reduced ? 0 : cfg.particles.speed} opacity={cfg.particles.opacity} color={cfg.particles.color} />}
      <OrbitControls makeDefault enableDamping dampingFactor={0.09} minDistance={MIN_D} maxDistance={MAX_D} minPolarAngle={0.3} maxPolarAngle={1.12}
        zoomToCursor zoomSpeed={0.7} rotateSpeed={0.45} panSpeed={0.9} screenSpacePanning={false}
        mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }} touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }}
        autoRotate={!!ambient && !reduced} autoRotateSpeed={0.35} enablePan={!ambient} enableZoom={!ambient && wheel} enableRotate={!ambient} />
      {!ambient && <LabelDeclutter />}
      <CameraRig focus={focus} intro={!reduced} ambient={ambient} cmd={cmd} compass={compass} />
      {LIGHT ? (cfg.post.pixel > 0 && <EffectComposer multisampling={0}><Pixelation granularity={cfg.post.pixel} /></EffectComposer>) : (
        <EffectComposer multisampling={0}>
          {cfg.post.bloom > 0 ? <Bloom mipmapBlur intensity={cfg.post.bloom} luminanceThreshold={cfg.post.threshold} luminanceSmoothing={0.2} /> : <></>}
          {cfg.post.pixel > 0 ? <Pixelation granularity={cfg.post.pixel} /> : <></>}
          <Vignette darkness={cfg.post.vignette} offset={0.25} />
          <Noise opacity={cfg.post.noise} blendFunction={BlendFunction.OVERLAY} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
