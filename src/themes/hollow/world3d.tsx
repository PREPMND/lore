import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { WorldExtrasProps } from '../../world/worldThemes';

// Friendly Halloween set dressing for the Hollow Moon world: jack-o'-lanterns, a pumpkin patch,
// floating ghosts and bats. Cute rather than scary: round shapes, warm glow, big eyes.

const ORANGE = '#ff8a1f', STEM = '#4f7a2a', GLOW = '#ffd25a';

/** Carved jack-o'-lantern used as the landmark. Face points south, toward the default camera. */
export function JackOLantern({ glow = 2.5, scale = 1 }: { glow?: number; scale?: number }) {
  const face = <meshStandardMaterial color={GLOW} emissive={GLOW} emissiveIntensity={glow} toneMapped={false} side={THREE.DoubleSide} />;
  return (
    <group scale={scale} position-y={2}>
      {/* ribbed body: six squashed segments around the centre */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[Math.cos((i / 6) * Math.PI * 2) * 0.9, 0, Math.sin((i / 6) * Math.PI * 2) * 0.9]} scale={[1.35, 1.6, 1.35]} castShadow>
          <sphereGeometry args={[1.25, 18, 14]} />
          <meshStandardMaterial color={ORANGE} roughness={0.55} />
        </mesh>
      ))}
      <mesh position-y={2.15} rotation-z={0.25} castShadow><cylinderGeometry args={[0.22, 0.32, 1.1, 6]} /><meshStandardMaterial color={STEM} roughness={0.9} /></mesh>
      <mesh position={[0.45, 2.45, 0]} rotation-z={-0.9}><torusGeometry args={[0.35, 0.07, 6, 12, Math.PI]} /><meshStandardMaterial color={STEM} /></mesh>
      {/* the carved face, slightly proud of the front surface so it always reads */}
      <group position={[0, 0.2, 2.22]}>
        <mesh position={[-0.75, 0.5, 0]}><circleGeometry args={[0.38, 3]} />{face}</mesh>
        <mesh position={[0.75, 0.5, 0]}><circleGeometry args={[0.38, 3]} />{face}</mesh>
        <mesh position={[0, 0.05, 0]} rotation-z={Math.PI}><circleGeometry args={[0.18, 3]} />{face}</mesh>
        <mesh position={[0, -0.55, 0]} scale={[1.6, 0.55, 1]}><circleGeometry args={[0.55, 16, Math.PI, Math.PI]} />{face}</mesh>
      </group>
    </group>
  );
}

/** Little pumpkins scattered over the lowlands. Instanced, so hundreds cost almost nothing. */
export function PumpkinPatch({ height, W, D }: { height: (x: number, z: number) => number; W: number; D: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    let seed = 31; const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const out: number[][] = [];
    for (let i = 0; i < 4000 && out.length < 160; i++) {
      const x = (r() - 0.5) * W, z = (r() - 0.5) * D, y = height(x, z);
      if (y > 0.8 && y < 7) out.push([x, y, z, 0.35 + r() * 0.35]);
    }
    return out;
  }, [height]);
  useMemo(() => queueMicrotask(() => {
    if (!ref.current) return;
    const m = new THREE.Matrix4();
    spots.forEach(([x, y, z, s], i) => ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + s * 0.6, z), new THREE.Quaternion(), new THREE.Vector3(s * 1.3, s, s * 1.3))));
    ref.current.instanceMatrix.needsUpdate = true;
  }), [spots]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} castShadow>
      <sphereGeometry args={[1, 10, 8]} />
      <meshStandardMaterial color={ORANGE} emissive="#ff6a00" emissiveIntensity={0.35} roughness={0.6} flatShading />
    </instancedMesh>
  );
}

/** A friendly ghost: rounded sheet with a wavy hem and two big eyes. */
function Ghost() {
  return (
    <group>
      <mesh position-y={1.2}><sphereGeometry args={[1.3, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#fbf7ff" emissive="#d8c8ff" emissiveIntensity={0.35} transparent opacity={0.92} /></mesh>
      <mesh position-y={0.2}><cylinderGeometry args={[1.3, 1.45, 2, 20, 1, true]} /><meshStandardMaterial color="#fbf7ff" emissive="#d8c8ff" emissiveIntensity={0.35} transparent opacity={0.92} side={THREE.DoubleSide} /></mesh>
      {[-0.45, 0.45].map((x) => <mesh key={x} position={[x, 1.25, 1.12]}><sphereGeometry args={[0.24, 10, 10]} /><meshBasicMaterial color="#1b1030" /></mesh>)}
      <mesh position={[0, 0.7, 1.25]}><sphereGeometry args={[0.14, 10, 10]} /><meshBasicMaterial color="#1b1030" /></mesh>
    </group>
  );
}

export function Ghosts({ reduced }: { reduced: boolean }) {
  const grp = useRef<THREE.Group>(null);
  const paths = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ r: 40 + (i % 3) * 22, h: 18 + (i % 4) * 4, speed: 0.05 + (i % 3) * 0.02, phase: i * 0.9, s: 0.9 + (i % 2) * 0.5 })), []);
  useFrame((st) => {
    if (!grp.current) return;
    const t = reduced ? 0 : st.clock.elapsedTime;
    grp.current.children.forEach((g, i) => {
      const p = paths[i], a = p.phase + t * p.speed;
      g.position.set(Math.cos(a) * p.r, p.h + Math.sin(t * 1.4 + i) * 1.4, Math.sin(a) * p.r * 0.6);
      g.rotation.y = -a + Math.PI; // face the direction of travel
    });
  });
  return <group ref={grp}>{paths.map((p, i) => <group key={i} scale={p.s}><Ghost /></group>)}</group>;
}

/** Bats circling the moon, flapping. */
export function Bats({ reduced, center }: { reduced: boolean; center: [number, number, number] }) {
  const grp = useRef<THREE.Group>(null);
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(-1, 0.9, -2.6, 0.5); s.quadraticCurveTo(-2, 0.1, -2.1, -0.4); s.quadraticCurveTo(-1.5, -0.1, -1.2, -0.5);
    s.quadraticCurveTo(-0.7, -0.1, 0, -0.6); s.quadraticCurveTo(0.7, -0.1, 1.2, -0.5); s.quadraticCurveTo(1.5, -0.1, 2.1, -0.4);
    s.quadraticCurveTo(2, 0.1, 2.6, 0.5); s.quadraticCurveTo(1, 0.9, 0, 0);
    return new THREE.ShapeGeometry(s);
  }, []);
  useFrame((st) => {
    if (!grp.current) return;
    const t = reduced ? 0 : st.clock.elapsedTime;
    grp.current.children.forEach((b, i) => {
      const a = i * 1.1 + t * (0.25 + (i % 3) * 0.08), r = 40 + (i % 4) * 9;
      b.position.set(center[0] + Math.cos(a) * r, center[1] - 20 + Math.sin(a * 2) * 8, center[2] + Math.sin(a) * r * 0.4 + 30);
      b.scale.set(2.2, 2.2 * (0.55 + Math.abs(Math.sin(t * 9 + i)) * 0.6), 2.2);
    });
  });
  return <group ref={grp}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} geometry={shape}><meshBasicMaterial color="#120a1e" side={THREE.DoubleSide} fog={false} /></mesh>)}</group>;
}

/** Hollow Moon's landmark and world extras, plugged into World3D through the theme's world config. */
export const HollowLandmark = ({ unexplored }: { unexplored: boolean }) => <JackOLantern glow={unexplored ? 0.6 : 2.8} scale={0.85} />;
export const HollowExtras = ({ height, W, D, reduced, orb }: WorldExtrasProps) => <><PumpkinPatch height={height} W={W} D={D} /><Ghosts reduced={reduced} />{orb && <Bats reduced={reduced} center={orb} />}</>;
