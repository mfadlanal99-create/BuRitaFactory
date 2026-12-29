import { useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { AirPressureArrowDef } from '../../types';
import { getLabelTexture } from '../facilities/sceneTextures';

const UP_VEC = new THREE.Vector3(0, 1, 0);
const LOCAL_SHAFT = new THREE.Vector3(0, -0.25, 0);
const LOCAL_HEAD = new THREE.Vector3(0, 0.25, 0);
const WORLD_POS = new THREE.Vector3();
const DUMMY_MAT = new THREE.Matrix4();
const SCALE_ONE = new THREE.Vector3(1, 1, 1);

function PressureLabel({ arrow, labelY }: { arrow: AirPressureArrowDef; labelY: number }) {
  const tex = useMemo(
    () =>
      getLabelTexture(`+${arrow.fromPa} → +${arrow.toPa} Pa`, `${arrow.fromZone} › ${arrow.toZone}`, {
        bg: 'rgba(15,23,42,0.88)',
        fg: '#F8FAFC',
        subFg: '#BAE6FD',
        border: '#38BDF8',
        width: 288,
        height: 92,
        fontSize: 30,
        subFontSize: 18,
        radius: 14,
      }),
    [arrow.fromPa, arrow.toPa, arrow.fromZone, arrow.toZone]
  );

  return (
    <Billboard position={[arrow.position[0], labelY, arrow.position[2]]}>
      <mesh>
        <planeGeometry args={[1.6, 0.52]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} />
      </mesh>
    </Billboard>
  );
}

export function AirPressureArrows() {
  const showAirPressure = useBakeryStore((s) => s.layers.airPressure);
  const shaftRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);

  const compiled = useMemo(
    () =>
      FACILITY_CONFIG.airPressureArrows.map((arrow) => {
        const dir = new THREE.Vector3(
          arrow.direction[0],
          arrow.direction[1],
          arrow.direction[2]
        ).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir);
        const shaftOffset = LOCAL_SHAFT.clone().applyQuaternion(quat);
        const headOffset = LOCAL_HEAD.clone().applyQuaternion(quat);
        const arrowY = Math.max(arrow.position[1], 3.95);
        const labelY = Math.max(arrowY + 0.65, 4.55);
        return { arrow, dir, quat, shaftOffset, headOffset, arrowY, labelY };
      }),
    []
  );

  useFrame(({ clock }) => {
    if (!showAirPressure || !shaftRef.current || !headRef.current) return;
    const offset = Math.sin(clock.getElapsedTime() * 2.8) * 0.22;

    for (let i = 0; i < compiled.length; i++) {
      const c = compiled[i];
      const bx = c.arrow.position[0] + c.dir.x * offset;
      const by = c.arrowY;
      const bz = c.arrow.position[2] + c.dir.z * offset;

      WORLD_POS.set(bx + c.shaftOffset.x, by + c.shaftOffset.y, bz + c.shaftOffset.z);
      DUMMY_MAT.compose(WORLD_POS, c.quat, SCALE_ONE);
      shaftRef.current.setMatrixAt(i, DUMMY_MAT);

      WORLD_POS.set(bx + c.headOffset.x, by + c.headOffset.y, bz + c.headOffset.z);
      DUMMY_MAT.compose(WORLD_POS, c.quat, SCALE_ONE);
      headRef.current.setMatrixAt(i, DUMMY_MAT);
    }

    shaftRef.current.instanceMatrix.needsUpdate = true;
    headRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!showAirPressure) return null;

  return (
    <group name="air-pressure-arrows">
      <instancedMesh ref={shaftRef} args={[undefined, undefined, compiled.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.055, 0.055, 0.75, 8]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#E0F2FE" emissiveIntensity={1.2} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, compiled.length]} frustumCulled={false}>
        <coneGeometry args={[0.16, 0.36, 10]} />
        <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.4} />
      </instancedMesh>
      {compiled.map((c) => (
        <PressureLabel key={c.arrow.id} arrow={c.arrow} labelY={c.labelY} />
      ))}
    </group>
  );
}
