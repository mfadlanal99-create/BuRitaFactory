import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useBakeryStore } from '../../store';
import { getAsphaltYardPbr, getDiamondTreadplatePbr } from '../pbrTextures';
import {
  getEvacArrowTexture,
  getFacadeSignTexture,
  getLabelTexture,
  getSafetyFloorPadTexture,
  getSafetyPlacardTexture,
  getTruckLiveryTexture,
} from './sceneTextures';

interface TruckProps {
  position: [number, number, number];
  rotationY: number;
  variant: 'rm' | 'cold_chain';
}

const FENCE_RUNS: { x1: number; z1: number; x2: number; z2: number }[] = [
  { x1: -20, z1: -14, x2: 80, z2: -14 },
  { x1: 80, z1: -14, x2: 80, z2: 58 },
  { x1: -20, z1: 58, x2: 80, z2: 58 },
  { x1: -20, z1: -14, x2: -20, z2: 30 },
  { x1: -20, z1: 40, x2: -20, z2: 58 },
];

const BOLLARD_COORDS: [number, number, number][] = [
  [-0.75, 0, 7.6],
  [-0.75, 0, 14.4],
  [-0.75, 0, 20.6],
  [-0.75, 0, 25.6],
  [60.75, 0, 10.6],
  [60.75, 0, 16.9],
  [60.75, 0, 23.6],
  [60.75, 0, 29.2],
];

const TREE_SPECS: { pos: [number, number, number]; scale: number; tone: string }[] = [
  { pos: [-16, 0, -17.5], scale: 1.15, tone: '#4D7C52' },
  { pos: [-4, 0, -17.8], scale: 0.95, tone: '#5D8E5E' },
  { pos: [12, 0, -17.6], scale: 1.2, tone: '#3F6B45' },
  { pos: [28, 0, -18.0], scale: 1.05, tone: '#4D7C52' },
  { pos: [46, 0, -17.5], scale: 1.18, tone: '#5D8E5E' },
  { pos: [64, 0, -17.8], scale: 1.0, tone: '#4D7C52' },
  { pos: [76, 0, -17.4], scale: 1.12, tone: '#3F6B45' },
  { pos: [83.5, 0, -6], scale: 1.1, tone: '#4D7C52' },
  { pos: [83.8, 0, 8], scale: 0.95, tone: '#5D8E5E' },
  { pos: [83.4, 0, 24], scale: 1.15, tone: '#3F6B45' },
  { pos: [83.6, 0, 40], scale: 1.0, tone: '#4D7C52' },
  { pos: [83.5, 0, 54], scale: 1.08, tone: '#5D8E5E' },
  { pos: [-23.8, 0, -6], scale: 1.05, tone: '#5D8E5E' },
  { pos: [-24.0, 0, 10], scale: 1.15, tone: '#4D7C52' },
  { pos: [-23.6, 0, 22], scale: 0.92, tone: '#3F6B45' },
  { pos: [-16, 0, 61.5], scale: 1.0, tone: '#4D7C52' },
  { pos: [74, 0, 61.5], scale: 1.05, tone: '#5D8E5E' },
];

const SHRUB_COORDS: [number, number, number][] = [
  [-15.2, 0.35, 25.0],
  [-15.2, 0.35, 26.2],
  [-15.2, 0.35, 42.0],
  [-15.2, 0.35, 43.2],
  [62.0, 0.35, 44.0],
  [65.0, 0.35, 44.0],
];

const TRUCK_PLACEMENTS: TruckProps[] = [
  { position: [-0.55, 0, 11.0], rotationY: Math.PI, variant: 'rm' },
  { position: [60.55, 0, 14.0], rotationY: 0, variant: 'cold_chain' },
];

const YARD_LIGHT_POLES: { x: number; z: number; rotY: number }[] = [
  // North yard perimeter (facing south)
  { x: -12, z: -12.6, rotY: 0 },
  { x: 10, z: -12.6, rotY: 0 },
  { x: 32, z: -12.6, rotY: 0 },
  { x: 54, z: -12.6, rotY: 0 },
  { x: 74, z: -12.6, rotY: 0 },
  // South yard perimeter (facing north)
  { x: -10, z: 56.6, rotY: Math.PI },
  { x: 14, z: 56.6, rotY: Math.PI },
  { x: 38, z: 56.6, rotY: Math.PI },
  { x: 62, z: 56.6, rotY: Math.PI },
  // East dispatch yard (facing west)
  { x: 78.6, z: 8, rotY: -Math.PI / 2 },
  { x: 78.6, z: 26, rotY: -Math.PI / 2 },
  { x: 78.6, z: 44, rotY: -Math.PI / 2 },
  // West receiving yard (facing east)
  { x: -18.6, z: 4, rotY: Math.PI / 2 },
  { x: -18.6, z: 18, rotY: Math.PI / 2 },
];

/** Detailed low-poly 3D box truck (wheels & dock bumpers instanced globally in InstancedTruckHardware) */
function LogisticsTruck({ position, rotationY, variant }: TruckProps) {
  const liveryTex = useMemo(() => getTruckLiveryTexture(variant), [variant]);
  const treadplatePbr = useMemo(() => getDiamondTreadplatePbr(2, 4), []);
  const isCold = variant === 'cold_chain';
  const cabColor = isCold ? '#F8FAFC' : '#1D4ED8';
  const cabAccent = isCold ? '#0284C7' : '#F59E0B';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Diamond treadplate steel dock leveler bridge plate at rear */}
      <mesh position={[-0.25, 0.92, 0]} receiveShadow>
        <boxGeometry args={[0.9, 0.06, 2.25]} />
        <meshStandardMaterial
          color="#475569"
          metalness={0.8}
          roughness={0.38}
          bumpMap={treadplatePbr.bumpMap}
          bumpScale={0.038}
          roughnessMap={treadplatePbr.roughnessMap}
        />
      </mesh>

      {/* Main chassis rails & underbody */}
      <mesh position={[4.5, 0.72, -0.52]}>
        <boxGeometry args={[8.8, 0.22, 0.14]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[4.5, 0.72, 0.52]}>
        <boxGeometry args={[8.8, 0.22, 0.14]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* Underbody fuel tank & air reservoir */}
      <mesh position={[5.6, 0.65, 0.88]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 1.25, 10]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.32} />
      </mesh>
      {/* Side underrun safety guard bars */}
      <mesh position={[5.2, 0.54, -1.16]}>
        <boxGeometry args={[2.9, 0.12, 0.05]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[5.2, 0.54, 1.16]}>
        <boxGeometry args={[2.9, 0.12, 0.05]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Cargo Box Body (main shadow caster) */}
      <mesh position={[3.5, 2.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.0, 2.56, 2.46]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.38} metalness={0.12} />
      </mesh>
      {/* Top & bottom aluminum extrusion trim */}
      <mesh position={[3.5, 3.61, 0]}>
        <boxGeometry args={[7.06, 0.08, 2.52]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[3.5, 1.03, 0]}>
        <boxGeometry args={[7.06, 0.1, 2.52]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* Left & Right Livery Graphics */}
      <mesh position={[3.5, 2.32, 1.238]}>
        <planeGeometry args={[6.82, 2.42]} />
        <meshStandardMaterial map={liveryTex} roughness={0.42} metalness={0.05} />
      </mesh>
      <mesh position={[3.5, 2.32, -1.238]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[6.82, 2.42]} />
        <meshStandardMaterial map={liveryTex} roughness={0.42} metalness={0.05} />
      </mesh>

      {/* Rear dock contact frame & HDR red taillights (rubber bumpers instanced in InstancedTruckHardware) */}
      <mesh position={[-0.02, 2.32, 0]}>
        <boxGeometry args={[0.06, 2.52, 2.42]} />
        <meshStandardMaterial color="#334155" roughness={0.7} metalness={0.3} />
      </mesh>
      <mesh position={[-0.06, 1.18, -0.96]}>
        <boxGeometry args={[0.05, 0.14, 0.34]} />
        <meshStandardMaterial
          color="#FCA5A5"
          emissive="#EF4444"
          emissiveIntensity={2.4}
          toneMapped={false}
          roughness={0.18}
        />
      </mesh>
      <mesh position={[-0.06, 1.18, 0.96]}>
        <boxGeometry args={[0.05, 0.14, 0.34]} />
        <meshStandardMaterial
          color="#FCA5A5"
          emissive="#EF4444"
          emissiveIntensity={2.4}
          toneMapped={false}
          roughness={0.18}
        />
      </mesh>

      {/* Roof-mounted Thermo-King Refrigeration Unit (cold_chain truck only) */}
      {isCold && (
        <group position={[7.22, 3.24, 0]}>
          <mesh>
            <boxGeometry args={[0.78, 0.68, 1.62]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.32} metalness={0.18} />
          </mesh>
          <mesh position={[-0.08, 0.36, 0]}>
            <boxGeometry args={[0.62, 0.08, 1.54]} />
            <meshStandardMaterial color="#0284C7" roughness={0.35} />
          </mesh>
          <mesh position={[0.4, 0, 0]}>
            <boxGeometry args={[0.04, 0.44, 1.28]} />
            <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.6} />
          </mesh>
          <mesh position={[0.41, 0.25, 0.56]}>
            <boxGeometry args={[0.03, 0.06, 0.08]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      {/* Truck Cab */}
      <group position={[8.25, 0, 0]}>
        <mesh position={[0, 1.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.18, 1.38, 2.34]} />
          <meshStandardMaterial color={cabColor} roughness={0.34} metalness={0.18} />
        </mesh>
        <mesh position={[-0.1, 2.48, 0]} castShadow>
          <boxGeometry args={[1.92, 0.72, 2.26]} />
          <meshStandardMaterial color={cabColor} roughness={0.34} metalness={0.18} />
        </mesh>
        <mesh position={[0.02, 1.32, 0]}>
          <boxGeometry args={[2.2, 0.14, 2.36]} />
          <meshStandardMaterial color={cabAccent} roughness={0.35} />
        </mesh>
        <mesh position={[0.88, 2.32, 0]} rotation={[0, 0, -0.14]}>
          <boxGeometry args={[0.08, 0.74, 2.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        <mesh position={[0.12, 2.36, 1.15]}>
          <boxGeometry args={[1.22, 0.62, 0.05]} />
          <meshStandardMaterial color="#1E293B" roughness={0.14} metalness={0.4} />
        </mesh>
        <mesh position={[0.12, 2.36, -1.15]}>
          <boxGeometry args={[1.22, 0.62, 0.05]} />
          <meshStandardMaterial color="#1E293B" roughness={0.14} metalness={0.4} />
        </mesh>
        <mesh position={[1.1, 1.38, 0]}>
          <boxGeometry args={[0.06, 0.52, 1.42]} />
          <meshStandardMaterial color="#1E293B" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[1.14, 0.86, 0]}>
          <boxGeometry args={[0.22, 0.3, 2.38]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.55} />
        </mesh>
        <mesh position={[1.12, 1.12, -0.84]}>
          <boxGeometry args={[0.06, 0.18, 0.34]} />
          <meshStandardMaterial
            color="#FEF9C3"
            emissive="#FEF9C3"
            emissiveIntensity={2.8}
            toneMapped={false}
            roughness={0.16}
          />
        </mesh>
        <mesh position={[1.12, 1.12, 0.84]}>
          <boxGeometry args={[0.06, 0.18, 0.34]} />
          <meshStandardMaterial
            color="#FEF9C3"
            emissive="#FEF9C3"
            emissiveIntensity={2.8}
            toneMapped={false}
            roughness={0.16}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Instanced truck tires, alloy rims, dock bumpers & side mirrors across all docked trucks (36+ meshes -> 3 DC) */
function InstancedTruckHardware() {
  const tireRef = useRef<THREE.InstancedMesh>(null);
  const rimRef = useRef<THREE.InstancedMesh>(null);
  const bumperRef = useRef<THREE.InstancedMesh>(null);

  const { wheels, bumpers } = useMemo(() => {
    const wList: THREE.Matrix4[] = [];
    const bList: THREE.Matrix4[] = [];
    const wheelX = [1.85, 3.05, 8.25];
    const unitScale = new THREE.Vector3(1, 1, 1);

    for (const tr of TRUCK_PLACEMENTS) {
      const parent = new THREE.Matrix4().compose(
        new THREE.Vector3(tr.position[0], tr.position[1], tr.position[2]),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tr.rotationY),
        unitScale
      );

      for (const wx of wheelX) {
        for (const wz of [-1.08, 1.08]) {
          const local = new THREE.Matrix4().compose(
            new THREE.Vector3(wx, 0.46, wz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
            unitScale
          );
          wList.push(parent.clone().multiply(local));
        }
      }

      // Rear rubber dock bumpers
      for (const bz of [-0.95, 0.95]) {
        const local = new THREE.Matrix4().compose(
          new THREE.Vector3(-0.08, 0.92, bz),
          new THREE.Quaternion(),
          new THREE.Vector3(0.14, 0.24, 0.28)
        );
        bList.push(parent.clone().multiply(local));
      }

      // Cab side mirror arms & housings
      for (const side of [-1, 1]) {
        const arm = new THREE.Matrix4().compose(
          new THREE.Vector3(8.97, 2.26, side * 1.24),
          new THREE.Quaternion(),
          new THREE.Vector3(0.05, 0.05, 0.22)
        );
        const housing = new THREE.Matrix4().compose(
          new THREE.Vector3(8.97, 2.26, side * 1.34),
          new THREE.Quaternion(),
          new THREE.Vector3(0.1, 0.36, 0.14)
        );
        bList.push(parent.clone().multiply(arm));
        bList.push(parent.clone().multiply(housing));
      }
    }

    return { wheels: wList, bumpers: bList };
  }, []);

  useEffect(() => {
    if (tireRef.current && rimRef.current) {
      wheels.forEach((m, i) => {
        tireRef.current!.setMatrixAt(i, m);
        rimRef.current!.setMatrixAt(i, m);
      });
      tireRef.current.instanceMatrix.needsUpdate = true;
      tireRef.current.computeBoundingSphere();
      rimRef.current.instanceMatrix.needsUpdate = true;
      rimRef.current.computeBoundingSphere();
    }
    if (bumperRef.current) {
      bumpers.forEach((m, i) => {
        bumperRef.current!.setMatrixAt(i, m);
      });
      bumperRef.current.instanceMatrix.needsUpdate = true;
      bumperRef.current.computeBoundingSphere();
    }
  }, [wheels, bumpers]);

  return (
    <group>
      <instancedMesh ref={tireRef} args={[undefined, undefined, wheels.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.46, 0.46, 0.3, 12]} />
        <meshStandardMaterial color="#1E293B" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={rimRef} args={[undefined, undefined, wheels.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.25, 0.25, 0.32, 10]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={bumperRef} args={[undefined, undefined, bumpers.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1E293B" roughness={0.75} />
      </instancedMesh>
    </group>
  );
}

/** Sleek exterior perimeter yard light poles with HDR glowing LED floodlight lamps (2 draw calls total!) */
function InstancedYardLightPoles() {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const lampRef = useRef<THREE.InstancedMesh>(null);

  // 3 structural box parts per pole (base plinth, mast shaft, top luminaire arm)
  const polePartCount = YARD_LIGHT_POLES.length * 3;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const localVec = new THREE.Vector3();
    const euler = new THREE.Euler();

    if (poleRef.current && lampRef.current) {
      let pIdx = 0;
      YARD_LIGHT_POLES.forEach((p, i) => {
        euler.set(0, p.rotY, 0);

        // Concrete plinth base
        dummy.position.set(p.x, 0.22, p.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.36, 0.44, 0.36);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(pIdx++, dummy.matrix);

        // Tall dark-slate steel light mast
        dummy.position.set(p.x, 4.1, p.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.14, 7.6, 0.14);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(pIdx++, dummy.matrix);

        // Top luminaire arm + housing pointing inward toward yard
        localVec.set(0, 7.85, 0.55).applyEuler(euler);
        dummy.position.set(p.x + localVec.x, localVec.y, p.z + localVec.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.42, 0.12, 1.25);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(pIdx++, dummy.matrix);

        // HDR glowing LED floodlight diffuser underside
        localVec.set(0, 7.77, 0.78).applyEuler(euler);
        dummy.position.set(p.x + localVec.x, localVec.y, p.z + localVec.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.36, 0.05, 0.68);
        dummy.updateMatrix();
        lampRef.current!.setMatrixAt(i, dummy.matrix);
      });

      poleRef.current.instanceMatrix.needsUpdate = true;
      poleRef.current.computeBoundingSphere();
      lampRef.current.instanceMatrix.needsUpdate = true;
      lampRef.current.computeBoundingSphere();
    }
  }, []);

  return (
    <group name="yard-light-poles">
      <instancedMesh ref={poleRef} args={[undefined, undefined, polePartCount]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.36} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[undefined, undefined, YARD_LIGHT_POLES.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive="#FEF08A"
          emissiveIntensity={2.6}
          toneMapped={false}
          roughness={0.16}
        />
      </instancedMesh>
    </group>
  );
}

/** Instanced stylized low-poly architectural trees & shrubs (74 meshes -> 2 draw calls) */
function InstancedLandscaping() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);

  const foliageCount = TREE_SPECS.length * 3 + SHRUB_COORDS.length;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunkRef.current) {
      TREE_SPECS.forEach((t, i) => {
        dummy.position.set(t.pos[0], t.pos[1] + 0.9 * t.scale, t.pos[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
    }

    if (foliageRef.current) {
      let idx = 0;
      for (const t of TREE_SPECS) {
        const s = t.scale;
        // Main canopy
        dummy.position.set(t.pos[0], t.pos[1] + 2.35 * s, t.pos[2]);
        dummy.scale.setScalar(1.15 * s);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(idx, dummy.matrix);
        foliageRef.current.setColorAt(idx, color.set(t.tone));
        idx += 1;

        // Upper-right crown
        dummy.position.set(t.pos[0] + 0.42 * s, t.pos[1] + 3.05 * s, t.pos[2] + 0.22 * s);
        dummy.scale.setScalar(0.76 * s);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(idx, dummy.matrix);
        foliageRef.current.setColorAt(idx, color.set('#5D8E5E'));
        idx += 1;

        // Upper-left crown
        dummy.position.set(t.pos[0] - 0.38 * s, t.pos[1] + 2.9 * s, t.pos[2] - 0.25 * s);
        dummy.scale.setScalar(0.68 * s);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(idx, dummy.matrix);
        foliageRef.current.setColorAt(idx, color.set('#3F6B45'));
        idx += 1;
      }

      for (const [x, y, z] of SHRUB_COORDS) {
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(0.55);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(idx, dummy.matrix);
        foliageRef.current.setColorAt(idx, color.set('#4D8B55'));
        idx += 1;
      }

      foliageRef.current.instanceMatrix.needsUpdate = true;
      foliageRef.current.computeBoundingSphere();
      if (foliageRef.current.instanceColor) foliageRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, TREE_SPECS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.14, 0.22, 1.8, 7]} />
        <meshStandardMaterial color="#785A40" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={foliageRef} args={[undefined, undefined, foliageCount]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.84} flatShading />
      </instancedMesh>
    </group>
  );
}

/** Instanced yellow steel safety bollards (24 meshes -> 3 draw calls, no castShadow) */
function InstancedBollards() {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const collarRef = useRef<THREE.InstancedMesh>(null);
  const domeRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    BOLLARD_COORDS.forEach(([x, y, z], i) => {
      dummy.position.set(x, y + 0.5, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 0.82, z);
      dummy.updateMatrix();
      collarRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 1.0, z);
      dummy.updateMatrix();
      domeRef.current?.setMatrixAt(i, dummy.matrix);
    });

    for (const ref of [postRef, collarRef, domeRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
      }
    }
  }, []);

  return (
    <group>
      <instancedMesh ref={postRef} args={[undefined, undefined, BOLLARD_COORDS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.085, 0.085, 1.0, 10]} />
        <meshStandardMaterial color="#FACC15" roughness={0.35} metalness={0.25} />
      </instancedMesh>
      <instancedMesh ref={collarRef} args={[undefined, undefined, BOLLARD_COORDS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.088, 0.088, 0.14, 10]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={domeRef} args={[undefined, undefined, BOLLARD_COORDS.length]} frustumCulled={false}>
        <sphereGeometry args={[0.085, 8, 6]} />
        <meshStandardMaterial color="#FACC15" roughness={0.35} metalness={0.25} />
      </instancedMesh>
    </group>
  );
}

/** Instanced road markings (28 white dock & dashed road lines -> 1 draw call) */
function InstancedRoadMarkings() {
  const markRef = useRef<THREE.InstancedMesh>(null);

  const lines = useMemo(() => {
    const list: { x: number; z: number; w: number; d: number; color: string }[] = [];
    // West RM dock bay lines
    for (const zLine of [8.0, 14.0, 20.8, 25.4]) {
      list.push({ x: -6.5, z: zLine, w: 12.4, d: 0.16, color: '#F8FAFC' });
    }
    // East FG dock bay lines
    for (const zLine of [11.0, 16.6, 23.8, 28.8]) {
      list.push({ x: 66.5, z: zLine, w: 12.4, d: 0.16, color: '#F8FAFC' });
    }
    // South road dashes
    for (const xDash of [-14, -6, 2, 10, 18, 26, 34, 42, 50, 58, 66, 74]) {
      list.push({ x: xDash, z: 54.5, w: 3.2, d: 0.16, color: '#E2E8F0' });
    }
    // West road dashes
    for (const zDash of [-6, 2, 10, 18, 26, 34, 42, 50]) {
      list.push({ x: -15.5, z: zDash, w: 0.16, d: 3.2, color: '#E2E8F0' });
    }
    return list;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    if (markRef.current) {
      lines.forEach((l, i) => {
        dummy.position.set(l.x, -0.012, l.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(l.w, l.d, 1);
        dummy.updateMatrix();
        markRef.current!.setMatrixAt(i, dummy.matrix);
        markRef.current!.setColorAt(i, color.set(l.color));
      });
      markRef.current.instanceMatrix.needsUpdate = true;
      markRef.current.computeBoundingSphere();
      if (markRef.current.instanceColor) markRef.current.instanceColor.needsUpdate = true;
    }
  }, [lines]);

  return (
    <instancedMesh ref={markRef} args={[undefined, undefined, lines.length]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}

/** Security Gatehouse (Pos Satpam) on west entrance road */
function SecurityGatehouse() {
  const gateSignTex = useMemo(
    () =>
      getLabelTexture('POS SATPAM', 'AREA GMP · WAJIB LAPOR', {
        bg: '#0F172A',
        fg: '#FFFFFF',
        subFg: '#FACC15',
        border: '#38BDF8',
        width: 384,
        height: 96,
        fontSize: 30,
        subFontSize: 17,
      }),
    []
  );

  return (
    <group position={[-17.8, 0, 27.6]}>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.16, 3.6]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 2.4, 2.8]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.48} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.58, 0]}>
        <boxGeometry args={[3.44, 0.84, 2.84]} />
        <meshStandardMaterial color="#334155" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.62, 1.42]}>
        <boxGeometry args={[2.7, 0.96, 0.04]} />
        <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.42} />
      </mesh>
      <mesh position={[-1.72, 1.62, 0]}>
        <boxGeometry args={[0.04, 0.96, 2.1]} />
        <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.42} />
      </mesh>
      <mesh position={[1.72, 1.62, 0]}>
        <boxGeometry args={[0.04, 0.96, 2.1]} />
        <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.42} />
      </mesh>
      <mesh position={[0, 2.66, 0.4]} castShadow>
        <boxGeometry args={[4.4, 0.2, 4.2]} />
        <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[0, 2.98, 2.42]}>
        <planeGeometry args={[2.5, 0.62]} />
        <meshBasicMaterial map={gateSignTex} />
      </mesh>

      {/* Boom barrier pedestal & red/white arm across west entrance lane */}
      <group position={[-1.6, 0, 2.4]}>
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[0.42, 1.1, 0.42]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.38} metalness={0.25} />
        </mesh>
        <group position={[0, 0.95, 0.18]} rotation={[-0.22, 0, 0]}>
          <mesh position={[0, 0, 2.6]}>
            <boxGeometry args={[0.08, 0.1, 5.2]} />
            <meshStandardMaterial color="#EF4444" roughness={0.4} />
          </mesh>
          {[0.8, 2.0, 3.2, 4.4].map((zOff) => (
            <mesh key={zOff} position={[0, 0, zOff]}>
              <boxGeometry args={[0.09, 0.11, 0.42]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/** Perimeter industrial security fence segments with instanced posts (~70 posts -> 1 draw call) */
function PerimeterFence() {
  const postRef = useRef<THREE.InstancedMesh>(null);

  const posts = useMemo(() => {
    const pts: [number, number][] = [];
    for (const r of FENCE_RUNS) {
      const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
      const count = Math.max(2, Math.round(len / 5));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        pts.push([r.x1 + (r.x2 - r.x1) * t, r.z1 + (r.z2 - r.z1) * t]);
      }
    }
    return pts;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (postRef.current) {
      posts.forEach(([px, pz], i) => {
        dummy.position.set(px, 1.0, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postRef.current!.setMatrixAt(i, dummy.matrix);
      });
      postRef.current.instanceMatrix.needsUpdate = true;
      postRef.current.computeBoundingSphere();
    }
  }, [posts]);

  return (
    <group name="perimeter-fence">
      {FENCE_RUNS.map((r, idx) => {
        const dx = r.x2 - r.x1;
        const dz = r.z2 - r.z1;
        const len = Math.hypot(dx, dz);
        const cx = (r.x1 + r.x2) / 2;
        const cz = (r.z1 + r.z2) / 2;
        const rotY = -Math.atan2(dz, dx);
        return (
          <group key={idx} position={[cx, 0, cz]} rotation={[0, rotY, 0]}>
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[len, 0.28, 0.16]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.95, 0]}>
              <boxGeometry args={[len, 0.05, 0.05]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.85, 0]}>
              <boxGeometry args={[len, 0.06, 0.06]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.06, 0]}>
              <boxGeometry args={[len, 1.56, 0.02]} />
              <meshStandardMaterial
                color="#64748B"
                transparent
                opacity={0.22}
                roughness={0.6}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
      {/* Instanced fence steel posts */}
      <instancedMesh ref={postRef} args={[undefined, undefined, posts.length]} frustumCulled={false}>
        <boxGeometry args={[0.1, 2.0, 0.1]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.45} />
      </instancedMesh>
    </group>
  );
}

interface ExteriorEvacSeg {
  id: string;
  x: number;
  z: number;
  len: number;
  wid: number;
  rotY: number;
}

const EXTERIOR_EVAC_PATHS: ExteriorEvacSeg[] = [
  // North exterior evacuation footpath (Z = -2.6, X = 2.1..55.0) serving EXIT-01..04 & EXIT-10 -> TK-02
  { id: 'ext-evac-n-west', x: 16.05, z: -2.6, len: 27.9, wid: 0.85, rotY: 0 },
  { id: 'ext-evac-n-east', x: 42.5, z: -2.6, len: 25.0, wid: 0.85, rotY: Math.PI },
  { id: 'ext-evac-n-tk2', x: 30.0, z: -4.1, len: 3.1, wid: 0.9, rotY: Math.PI / 2 },
  // Door spurs from EXIT-01..04 & EXIT-10 into North footpath
  { id: 'ext-evac-ex1', x: 2.1, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex2', x: 15.7, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex10', x: 33.5, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex3', x: 41.2, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex4', x: 55.0, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  // South-East exterior footpath serving EXIT-07 (routed north of Bay 4 fence at Z=45.6) & EXIT-06 -> TK-01 ([69.0, 0, 47.5])
  { id: 'ext-evac-ex7-s', x: 54.9, z: 44.45, len: 1.0, wid: 0.85, rotY: -Math.PI / 2 },
  { id: 'ext-evac-se-north', x: 59.45, z: 44.85, len: 9.1, wid: 0.85, rotY: 0 },
  { id: 'ext-evac-se-spine', x: 66.5, z: 47.5, len: 5.0, wid: 0.85, rotY: 0 },
  { id: 'ext-evac-ex6-e', x: 62.1, z: 32.5, len: 3.8, wid: 0.85, rotY: 0 },
  { id: 'ext-evac-ex6-s', x: 64.0, z: 40.0, len: 15.0, wid: 0.85, rotY: -Math.PI / 2 },
  // South Perimeter Exterior Evac Spine (Z = 51.8, X = -1.8..69.0) serving EXIT-05, EXIT-08, EXIT-09, EXIT-11 -> TK-01
  { id: 'ext-evac-s-spine', x: 33.6, z: 51.8, len: 70.8, wid: 0.85, rotY: 0 },
  { id: 'ext-evac-s-tk1', x: 69.0, z: 51.0, len: 2.4, wid: 0.9, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex5-w', x: -0.9, z: 29.2, len: 1.8, wid: 0.8, rotY: Math.PI },
  { id: 'ext-evac-ex5-s', x: -1.8, z: 40.5, len: 22.6, wid: 0.85, rotY: -Math.PI / 2 },
  { id: 'ext-evac-ex8-s', x: 12.0, z: 47.9, len: 7.8, wid: 0.85, rotY: -Math.PI / 2 },
  { id: 'ext-evac-ex9-s', x: 26.4, z: 47.9, len: 7.8, wid: 0.85, rotY: -Math.PI / 2 },
  { id: 'ext-evac-ex11-s', x: 45.6, z: 47.9, len: 7.8, wid: 0.85, rotY: -Math.PI / 2 },
];

/** High-contrast exterior pedestrian sidewalk from Pos Satpam (X=-15.5, Z=28..52.8) -> South (Z=52.8) -> Main Staff Entrance (EXIT-08, X=12.0, Z=44.0) */
function StaffExteriorSidewalk() {
  const segs: { x: number; z: number; w: number; d: number }[] = [
    // West leg south from Pos Satpam (X=-15.5, Z=28.0..52.8)
    { x: -15.5, z: 40.4, w: 1.5, d: 24.8 },
    // South leg east safely south of TPS apron & south evac spine (Z=52.8, X=-15.5..12.0)
    { x: -1.75, z: 52.8, w: 29.0, d: 1.5 },
    // North leg into Main Staff Entrance EXIT-08 (X=12.0, Z=44.0..52.8)
    { x: 12.0, z: 48.4, w: 1.6, d: 8.8 },
  ];

  return (
    <group name="exterior-staff-sidewalk">
      {segs.map((s, i) => (
        <group key={i} position={[s.x, 0.002, s.z]}>
          {/* Light concrete pedestrian walkway slab */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[s.w, s.d]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.82} polygonOffset polygonOffsetFactor={-1} />
          </mesh>
          {/* High-contrast safety yellow border frame */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
            <planeGeometry args={[s.w + 0.18, s.d + 0.18]} />
            <meshBasicMaterial color="#FACC15" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ExteriorEvacFootpath({ seg }: { seg: ExteriorEvacSeg }) {
  const tex = useMemo(
    () => getEvacArrowTexture(Math.max(1, Math.round(seg.len / 1.4))),
    [seg.len]
  );

  return (
    <group position={[seg.x, 0.014, seg.z]} rotation={[0, seg.rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[seg.len, seg.wid]} />
        <meshBasicMaterial map={tex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  );
}

/** ISO 7010 E007 Titik Kumpul (Assembly Point) painted pad + 2.8m stainless signpost */
function AssemblyPointZone({
  position,
  padSize,
  signOffset,
  signRotY = 0,
}: {
  position: [number, number, number];
  padSize: [number, number];
  signOffset: [number, number];
  signRotY?: number;
}) {
  const padTex = useMemo(() => getSafetyFloorPadTexture('assembly'), []);
  const signTex = useMemo(() => getSafetyPlacardTexture('assembly_point'), []);

  return (
    <group position={position}>
      {/* Opaque Safety Green #00873E painted ground pad with ISO 7010 E007 emblem */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 0]}>
        <planeGeometry args={padSize} />
        <meshBasicMaterial map={padTex} polygonOffset polygonOffsetFactor={-3} />
      </mesh>

      {/* 2.8m stainless steel signpost with crisp HDR-assisted Assembly Point placard */}
      <group position={[signOffset[0], 0, signOffset[1]]} rotation={[0, signRotY, 0]}>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.46, 0.28, 0.46]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.54, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 2.8, 12]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 2.75, 0]}>
          <boxGeometry args={[1.38, 1.38, 0.07]} />
          <meshStandardMaterial color="#0F172A" metalness={0.45} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.75, 0.042]}>
          <planeGeometry args={[1.3, 1.3]} />
          <meshStandardMaterial
            map={signTex}
            emissive="#22C55E"
            emissiveMap={signTex}
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 2.75, -0.042]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.3, 1.3]} />
          <meshStandardMaterial
            map={signTex}
            emissive="#22C55E"
            emissiveMap={signTex}
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Bold Architectural Factory Facade Sign on South/Front Top Edge with HDR Accent Light Strip */
function ArchitecturalFacadeSign() {
  const cutaway = useBakeryStore((s) => s.cutaway);
  const signTex = useMemo(() => getFacadeSignTexture(), []);
  const signY = cutaway ? 3.2 : 4.65;
  const strutRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!strutRef.current) return;
    const dummy = new THREE.Object3D();
    [-6.0, 0, 6.0].forEach((xOff, i) => {
      if (cutaway) {
        dummy.position.set(xOff, -1.16, -0.18);
        dummy.scale.set(1, 2.75, 1);
      } else {
        dummy.position.set(xOff, -0.68, -0.06);
        dummy.scale.set(1, 1, 1);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      strutRef.current!.setMatrixAt(i, dummy.matrix);
    });
    strutRef.current.instanceMatrix.needsUpdate = true;
    strutRef.current.computeBoundingSphere();
  }, [cutaway]);

  return (
    <group position={[34, signY, 44.28]}>
      <mesh>
        <boxGeometry args={[15.4, 1.18, 0.16]} />
        <meshStandardMaterial color="#0F172A" metalness={0.45} roughness={0.35} />
      </mesh>
      {/* HDR glowing amber architectural accent strips along top & bottom edge */}
      <mesh position={[0, 0.61, 0.04]}>
        <boxGeometry args={[15.48, 0.055, 0.16]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={2.0}
          toneMapped={false}
          roughness={0.18}
        />
      </mesh>
      <mesh position={[0, -0.61, 0.04]}>
        <boxGeometry args={[15.48, 0.055, 0.16]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={2.0}
          toneMapped={false}
          roughness={0.18}
        />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <planeGeometry args={[15.1, 1.06]} />
        <meshStandardMaterial
          map={signTex}
          emissive="#FBBF24"
          emissiveMap={signTex}
          emissiveIntensity={1.25}
          toneMapped={false}
          roughness={0.32}
        />
      </mesh>
      <instancedMesh ref={strutRef} args={[undefined, undefined, 3]} frustumCulled={false}>
        <boxGeometry args={[0.12, 0.42, 0.12]} />
        <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.35} />
      </instancedMesh>
    </group>
  );
}

export function ExteriorSite() {
  const asphaltPbr = useMemo(() => getAsphaltYardPbr(18, 14), []);
  const dockRm1Tex = useMemo(
    () =>
      getLabelTexture('DOCK RM-1', undefined, {
        bg: 'transparent',
        fg: '#F8FAFC',
        width: 256,
        height: 64,
        fontSize: 34,
      }),
    []
  );
  const dockRm2Tex = useMemo(
    () =>
      getLabelTexture('DOCK RM-2', undefined, {
        bg: 'transparent',
        fg: '#F8FAFC',
        width: 256,
        height: 64,
        fontSize: 34,
      }),
    []
  );
  const dockFg1Tex = useMemo(
    () =>
      getLabelTexture('DOCK FG-1', undefined, {
        bg: 'transparent',
        fg: '#F8FAFC',
        width: 256,
        height: 64,
        fontSize: 34,
      }),
    []
  );
  const dockFg2Tex = useMemo(
    () =>
      getLabelTexture('DOCK FG-2', undefined, {
        bg: 'transparent',
        fg: '#F8FAFC',
        width: 256,
        height: 64,
        fontSize: 34,
      }),
    []
  );

  return (
    <group name="exterior-site">
      {/* Crisp Paved Asphalt Logistics Yard with Procedural PBR Maps (X: -20..80, Z: -14..58) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[30, -0.025, 22]} receiveShadow>
        <planeGeometry args={[100, 72]} />
        <meshStandardMaterial
          map={asphaltPbr.map}
          bumpMap={asphaltPbr.bumpMap}
          bumpScale={0.042}
          roughnessMap={asphaltPbr.roughnessMap}
          roughness={0.86}
          metalness={0.06}
          envMapIntensity={0.85}
        />
      </mesh>

      {/* West Entry Driveway Extension */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-28, -0.024, 35]} receiveShadow>
        <planeGeometry args={[16, 10.5]} />
        <meshStandardMaterial
          map={asphaltPbr.map}
          bumpMap={asphaltPbr.bumpMap}
          bumpScale={0.042}
          roughnessMap={asphaltPbr.roughnessMap}
          roughness={0.86}
          metalness={0.06}
          envMapIntensity={0.85}
        />
      </mesh>

      {/* Perimeter Landscaping Grass Strips */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[30, -0.02, -18.5]} receiveShadow>
        <planeGeometry args={[116, 9]} />
        <meshStandardMaterial color="#83B577" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[84.5, -0.02, 22]} receiveShadow>
        <planeGeometry args={[9, 72]} />
        <meshStandardMaterial color="#83B577" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24.5, -0.02, 7.5]} receiveShadow>
        <planeGeometry args={[9, 43]} />
        <meshStandardMaterial color="#83B577" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24.5, -0.02, 50]} receiveShadow>
        <planeGeometry args={[9, 18]} />
        <meshStandardMaterial color="#83B577" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[30, -0.02, 62]} receiveShadow>
        <planeGeometry args={[116, 8]} />
        <meshStandardMaterial color="#83B577" roughness={0.94} />
      </mesh>

      {/* Instanced Stylized Low-Poly Trees & Shrubs */}
      <InstancedLandscaping />

      {/* Instanced Dock Bay & Road Lane Markings */}
      <InstancedRoadMarkings />

      {/* Dock Floor Labels */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-11.4, -0.012, 11.0]}>
        <planeGeometry args={[2.8, 0.7]} />
        <meshBasicMaterial map={dockRm1Tex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-11.4, -0.012, 23.1]}>
        <planeGeometry args={[2.8, 0.7]} />
        <meshBasicMaterial map={dockRm2Tex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[71.4, -0.012, 13.8]}>
        <planeGeometry args={[2.8, 0.7]} />
        <meshBasicMaterial map={dockFg1Tex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[71.4, -0.012, 26.3]}>
        <planeGeometry args={[2.8, 0.7]} />
        <meshBasicMaterial map={dockFg2Tex} transparent depthWrite={false} />
      </mesh>

      {/* Instanced Yellow Safety Bollards Flanking All Dock Doors */}
      <InstancedBollards />

      {/* Two Detailed 3D Logistics Trucks + Instanced Wheels/Bumpers/Mirrors */}
      {TRUCK_PLACEMENTS.map((tr, idx) => (
        <LogisticsTruck
          key={idx}
          position={tr.position}
          rotationY={tr.rotationY}
          variant={tr.variant}
        />
      ))}
      <InstancedTruckHardware />

      {/* Instanced Perimeter Yard Light Poles with HDR Lamps (2 draw calls total) */}
      <InstancedYardLightPoles />

      {/* Perimeter Security Fence & West Gatehouse */}
      <PerimeterFence />
      <SecurityGatehouse />

      {/* Dedicated Exterior Staff Sidewalk (Pos Satpam -> Main Staff Entrance EXIT-08) */}
      <StaffExteriorSidewalk />

      {/* Titik Kumpul Utama (TK-01) & Titik Kumpul Utara (TK-02) + Exterior Evacuation Footpaths */}
      <AssemblyPointZone
        position={[69.0, 0, 47.5]}
        padSize={[7.0, 5.5]}
        signOffset={[0, -2.95]}
        signRotY={0}
      />
      <AssemblyPointZone
        position={[30.0, 0, -7.8]}
        padSize={[7.0, 4.5]}
        signOffset={[0, -2.45]}
        signRotY={0}
      />
      {EXTERIOR_EVAC_PATHS.map((seg) => (
        <ExteriorEvacFootpath key={seg.id} seg={seg} />
      ))}

      {/* Bold Architectural Facade Sign */}
      <ArchitecturalFacadeSign />
    </group>
  );
}
