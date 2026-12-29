import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useBakeryStore } from '../../store';
import { getAsphaltYardPbr, getDiamondTreadplatePbr } from '../pbrTextures';
import {
  getEvacArrowTexture,
  getFacadeSignTexture,
  getFlagTexture,
  getHazardStripeTexture,
  getLabelTexture,
  getRoadArrowTexture,
  getSafetyFloorPadTexture,
  getSafetyPlacardTexture,
  getSpeedLimitSignTexture,
  getTireWashGrateTexture,
  getTruckLiveryTexture,
  getWeighbridgeLedTexture,
  getZebraCrosswalkTexture,
} from './sceneTextures';

interface TruckProps {
  position: [number, number, number];
  rotationY: number;
  variant: 'rm' | 'cold_chain';
  /** Docked trucks render the rear steel dock-leveler plate bridging into the building */
  docked?: boolean;
}

const FENCE_RUNS: { x1: number; z1: number; x2: number; z2: number }[] = [
  // North, East, South perimeter fence (expanded campus X: -31..83, Z: -16..67)
  { x1: -31, z1: -16, x2: 83, z2: -16 },
  { x1: 83, z1: -16, x2: 83, z2: 67 },
  { x1: -31, z1: 67, x2: 83, z2: 67 },
  // West fence with grand dual-lane main gate opening at Z: 29.0..45.4
  { x1: -31, z1: -16, x2: -31, z2: 29.0 },
  { x1: -31, z1: 45.4, x2: -31, z2: 67 },
];

const BOLLARD_COORDS: [number, number, number][] = [
  // Dock door safety bollards
  [-0.75, 0, 7.6],
  [-0.75, 0, 14.4],
  [-0.75, 0, 20.6],
  [-0.75, 0, 25.6],
  [60.75, 0, 10.6],
  [60.75, 0, 16.9],
  [60.75, 0, 23.6],
  [60.75, 0, 29.2],
  // Weighbridge corner guard bollards
  [-22.55, 0, 16.3],
  [-18.45, 0, 16.3],
  [-22.55, 0, 26.7],
  [-18.45, 0, 26.7],
  // Tire-wash pit corner bollards
  [-29.7, 0, 30.1],
  [-24.7, 0, 30.1],
  [-29.7, 0, 35.1],
  [-24.7, 0, 35.1],
  // Main gatehouse island nose bollards
  [-30.5, 0, 36.6],
  [-30.5, 0, 39.4],
];

const TREE_SPECS: { pos: [number, number, number]; scale: number; tone: string }[] = [
  // North outside perimeter (Z=-19.8)
  { pos: [-26, 0, -19.8], scale: 1.15, tone: '#4D7C52' },
  { pos: [-12, 0, -20.0], scale: 1.0, tone: '#5D8E5E' },
  { pos: [4, 0, -19.6], scale: 1.2, tone: '#3F6B45' },
  { pos: [20, 0, -20.2], scale: 1.08, tone: '#4D7C52' },
  { pos: [36, 0, -19.8], scale: 1.22, tone: '#5D8E5E' },
  { pos: [52, 0, -20.0], scale: 1.02, tone: '#4D7C52' },
  { pos: [68, 0, -19.6], scale: 1.16, tone: '#3F6B45' },
  { pos: [81, 0, -19.8], scale: 1.08, tone: '#5D8E5E' },
  // East outside perimeter (X=86.8)
  { pos: [86.8, 0, -8], scale: 1.12, tone: '#4D7C52' },
  { pos: [87.0, 0, 8], scale: 0.96, tone: '#5D8E5E' },
  { pos: [86.6, 0, 24], scale: 1.18, tone: '#3F6B45' },
  { pos: [86.8, 0, 40], scale: 1.04, tone: '#4D7C52' },
  { pos: [86.7, 0, 56], scale: 1.12, tone: '#5D8E5E' },
  // West outside perimeter (X=-34.8, leaving gate opening Z=28..47 clear)
  { pos: [-34.8, 0, -10], scale: 1.1, tone: '#5D8E5E' },
  { pos: [-35.0, 0, 6], scale: 1.18, tone: '#4D7C52' },
  { pos: [-34.6, 0, 22], scale: 0.96, tone: '#3F6B45' },
  { pos: [-34.8, 0, 52], scale: 1.06, tone: '#4D7C52' },
  { pos: [-34.6, 0, 63], scale: 1.12, tone: '#5D8E5E' },
  // South outside perimeter (Z=70.6)
  { pos: [-22, 0, 70.6], scale: 1.05, tone: '#4D7C52' },
  { pos: [-6, 0, 70.8], scale: 1.14, tone: '#5D8E5E' },
  { pos: [12, 0, 70.5], scale: 1.0, tone: '#3F6B45' },
  { pos: [30, 0, 70.8], scale: 1.18, tone: '#4D7C52' },
  { pos: [48, 0, 70.6], scale: 1.1, tone: '#5D8E5E' },
  { pos: [66, 0, 70.8], scale: 1.04, tone: '#4D7C52' },
  { pos: [80, 0, 70.5], scale: 1.12, tone: '#3F6B45' },
];

const SHRUB_COORDS: [number, number, number][] = [
  // Gatehouse island & west approach planters
  [-25.4, 0.35, 36.8],
  [-25.4, 0.35, 39.2],
  [-30.0, 0.35, 28.0],
  [-30.0, 0.35, 46.6],
  // Flagpole planter island accents (around X=7.5, Z=47.8)
  [5.85, 0.38, 46.8],
  [5.85, 0.38, 48.8],
  [9.15, 0.38, 46.8],
  [9.15, 0.38, 48.8],
  // South parking buffer hedges
  [-13.5, 0.35, 65.2],
  [9.5, 0.35, 65.2],
  [42.8, 0.35, 65.2],
  [52.0, 0.35, 65.2],
  [62.0, 0.35, 65.2],
  [72.0, 0.35, 65.2],
  // Near SE yard corner
  [62.0, 0.35, 44.2],
  [65.0, 0.35, 44.2],
];

const TRUCK_PLACEMENTS: TruckProps[] = [
  // Docked RM truck (west dock RM-1, rear at -0.55, nose at -9.90)
  { position: [-0.55, 0, 11.0], rotationY: Math.PI, variant: 'rm', docked: true },
  // Docked FG cold-chain truck (east dock FG-1, rear at 60.55, nose at 69.90)
  { position: [60.55, 0, 14.0], rotationY: 0, variant: 'cold_chain', docked: true },
  // Waiting white RM cargo box truck parked cleanly in West RM Staging Stall 2
  { position: [-27.6, 0, 3.8], rotationY: 0, variant: 'rm', docked: false },
];

const YARD_LIGHT_POLES: { x: number; z: number; rotY: number }[] = [
  // North yard perimeter (facing south)
  { x: -20, z: -14.8, rotY: 0 },
  { x: 0, z: -14.8, rotY: 0 },
  { x: 20, z: -14.8, rotY: 0 },
  { x: 40, z: -14.8, rotY: 0 },
  { x: 60, z: -14.8, rotY: 0 },
  { x: 78, z: -14.8, rotY: 0 },
  // South parking perimeter (behind canopies, facing north)
  { x: -22, z: 65.4, rotY: Math.PI },
  { x: -2, z: 65.4, rotY: Math.PI },
  { x: 18, z: 65.4, rotY: Math.PI },
  { x: 38, z: 65.4, rotY: Math.PI },
  { x: 58, z: 65.4, rotY: Math.PI },
  { x: 76, z: 65.4, rotY: Math.PI },
  // East dispatch & staging yard (facing west)
  { x: 81.8, z: 2, rotY: -Math.PI / 2 },
  { x: 81.8, z: 24, rotY: -Math.PI / 2 },
  { x: 81.8, z: 46, rotY: -Math.PI / 2 },
  // West staging & weighbridge yard (facing east)
  { x: -29.8, z: -2, rotY: Math.PI / 2 },
  { x: -29.8, z: 16, rotY: Math.PI / 2 },
];

const CAR_STALL_INDICES = [0, 1, 3, 5, 7, 9];
const CAR_COLORS = ['#CBD5E1', '#64748B', '#F8FAFC', '#1E3A8A', '#991B1B', '#334155'];
const MOTO_COLORS = ['#0F172A', '#DC2626', '#F8FAFC', '#1D4ED8', '#64748B', '#334155', '#0284C7', '#1E293B'];

/** Detailed low-poly 3D box truck (wheels & dock bumpers instanced globally in InstancedTruckHardware) */
function LogisticsTruck({ position, rotationY, variant, docked = true }: TruckProps) {
  const liveryTex = useMemo(() => getTruckLiveryTexture(variant), [variant]);
  const treadplatePbr = useMemo(() => getDiamondTreadplatePbr(2, 4), []);
  const isCold = variant === 'cold_chain';
  const cabColor = isCold ? '#F8FAFC' : '#1D4ED8';
  const cabAccent = isCold ? '#0284C7' : '#F59E0B';

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Diamond treadplate steel dock leveler bridge plate (docked trucks only) */}
      {docked && (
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
      )}

      {/* Main chassis rails & underbody */}
      <mesh position={[4.5, 0.72, -0.52]}>
        <boxGeometry args={[8.8, 0.22, 0.14]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[4.5, 0.72, 0.52]}>
        <boxGeometry args={[8.8, 0.22, 0.14]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[5.6, 0.65, 0.88]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 1.25, 10]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.32} />
      </mesh>
      <mesh position={[5.2, 0.54, -1.16]}>
        <boxGeometry args={[2.9, 0.12, 0.05]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[5.2, 0.54, 1.16]}>
        <boxGeometry args={[2.9, 0.12, 0.05]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Cargo Box Body */}
      <mesh position={[3.5, 2.32, 0]}>
        <boxGeometry args={[7.0, 2.56, 2.46]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.38} metalness={0.12} />
      </mesh>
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

      {/* Rear frame & HDR taillights */}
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
        <mesh position={[0, 1.48, 0]}>
          <boxGeometry args={[2.18, 1.38, 2.34]} />
          <meshStandardMaterial color={cabColor} roughness={0.34} metalness={0.18} />
        </mesh>
        <mesh position={[-0.1, 2.48, 0]}>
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

/** Instanced truck tires, alloy rims, dock bumpers & side mirrors across all trucks (3 draw calls) */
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

      for (const bz of [-0.95, 0.95]) {
        const local = new THREE.Matrix4().compose(
          new THREE.Vector3(-0.08, 0.92, bz),
          new THREE.Quaternion(),
          new THREE.Vector3(0.14, 0.24, 0.28)
        );
        bList.push(parent.clone().multiply(local));
      }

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

/** Sleek exterior perimeter yard light poles with HDR glowing LED floodlight lamps (2 draw calls) */
function InstancedYardLightPoles() {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const lampRef = useRef<THREE.InstancedMesh>(null);
  const polePartCount = YARD_LIGHT_POLES.length * 3;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const localVec = new THREE.Vector3();
    const euler = new THREE.Euler();

    if (poleRef.current && lampRef.current) {
      let pIdx = 0;
      YARD_LIGHT_POLES.forEach((p, i) => {
        euler.set(0, p.rotY, 0);

        dummy.position.set(p.x, 0.22, p.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.36, 0.44, 0.36);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(pIdx++, dummy.matrix);

        dummy.position.set(p.x, 4.1, p.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.14, 7.6, 0.14);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(pIdx++, dummy.matrix);

        localVec.set(0, 7.85, 0.55).applyEuler(euler);
        dummy.position.set(p.x + localVec.x, localVec.y, p.z + localVec.z);
        dummy.rotation.copy(euler);
        dummy.scale.set(0.42, 0.12, 1.25);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(pIdx++, dummy.matrix);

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

/** Instanced stylized low-poly architectural trees & shrubs (2 draw calls total) */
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
        dummy.position.set(t.pos[0], t.pos[1] + 2.35 * s, t.pos[2]);
        dummy.scale.setScalar(1.15 * s);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(idx, dummy.matrix);
        foliageRef.current.setColorAt(idx, color.set(t.tone));
        idx += 1;

        dummy.position.set(t.pos[0] + 0.42 * s, t.pos[1] + 3.05 * s, t.pos[2] + 0.22 * s);
        dummy.scale.setScalar(0.76 * s);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(idx, dummy.matrix);
        foliageRef.current.setColorAt(idx, color.set('#5D8E5E'));
        idx += 1;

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

/** Instanced yellow steel safety bollards (3 draw calls total) */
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

/** Instanced road markings, dock bays, staging bays & parking stalls (1 draw call!) */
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
    // West RM Staging stalls (X: -29.0..-16.5, Z: -3.0..1.0 & 1.8..5.8)
    for (const zStall of [-3.0, 1.0, 1.8, 5.8]) {
      list.push({ x: -22.75, z: zStall, w: 12.5, d: 0.16, color: '#FACC15' });
    }
    list.push({ x: -29.0, z: -1.0, w: 0.16, d: 4.0, color: '#FACC15' });
    list.push({ x: -29.0, z: 3.8, w: 0.16, d: 4.0, color: '#FACC15' });
    // East FG Staging stalls (X: 73.5..81.5, Z: 6.0..17.5, 2 bays)
    for (const xStall of [73.5, 77.2, 77.8, 81.5]) {
      list.push({ x: xStall, z: 11.75, w: 0.16, d: 11.5, color: '#38BDF8' });
    }
    list.push({ x: 75.35, z: 6.0, w: 3.7, d: 0.16, color: '#38BDF8' });
    list.push({ x: 79.65, z: 6.0, w: 3.7, d: 0.16, color: '#38BDF8' });
    // South Perimeter Road edge borders (Z=52.6 & Z=56.2)
    list.push({ x: 28, z: 52.6, w: 100, d: 0.12, color: '#FACC15' });
    list.push({ x: 28, z: 56.2, w: 100, d: 0.12, color: '#FACC15' });
    // South road dashes (Z=54.4)
    for (let xDash = -20; xDash <= 76; xDash += 7) {
      if (Math.abs(xDash - 12.0) < 3.0 || Math.abs(xDash - 26.4) < 2.5) continue;
      list.push({ x: xDash, z: 54.4, w: 2.8, d: 0.14, color: '#E2E8F0' });
    }
    // North ring road dashes (Z=-12.8)
    for (let xDash = -22; xDash <= 74; xDash += 8) {
      list.push({ x: xDash, z: -12.8, w: 3.2, d: 0.14, color: '#E2E8F0' });
    }
    // East perimeter road dashes (X=71.2)
    for (let zDash = -6; zDash <= 40; zDash += 8) {
      list.push({ x: 71.2, z: zDash, w: 0.14, d: 3.0, color: '#E2E8F0' });
    }
    // Parkir Mobil Karyawan & Tamu: 10 white car stalls (X: 14.5..40.5, Z: 58.3..63.5)
    for (let i = 0; i <= 10; i++) {
      const sx = 14.5 + i * 2.6;
      list.push({ x: sx, z: 60.9, w: 0.12, d: 5.2, color: '#F8FAFC' });
    }
    list.push({ x: 27.5, z: 63.5, w: 26.0, d: 0.12, color: '#F8FAFC' });
    // Parkir Motor Karyawan: narrow double-row painted stalls (X: -11.0..7.0, Z: 58.4..63.4)
    for (let xMoto = -11.0; xMoto <= 7.0; xMoto += 1.125) {
      list.push({ x: xMoto, z: 59.5, w: 0.07, d: 2.2, color: '#F8FAFC' });
      list.push({ x: xMoto, z: 62.3, w: 0.07, d: 2.2, color: '#F8FAFC' });
    }
    list.push({ x: -2.0, z: 60.9, w: 18.2, d: 0.1, color: '#FACC15' });
    // Gate approach center lane separator outside west gate
    list.push({ x: -34.5, z: 38.0, w: 7.0, d: 0.2, color: '#FACC15' });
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

/** Instanced concrete wheel stops for truck staging bays & car parking stalls (1 draw call) */
function InstancedWheelStops() {
  const stopRef = useRef<THREE.InstancedMesh>(null);

  const stops = useMemo(() => {
    const list: { x: number; z: number; w: number; d: number }[] = [];
    // Car stalls wheel stops (10 stalls)
    for (let i = 0; i < 10; i++) {
      list.push({ x: 14.5 + i * 2.6 + 1.3, z: 62.75, w: 1.7, d: 0.2 });
    }
    // West RM truck staging wheel stops
    list.push({ x: -28.05, z: -1.0, w: 0.26, d: 2.6 });
    list.push({ x: -28.05, z: 3.8, w: 0.26, d: 2.6 });
    // East FG truck staging wheel stops
    list.push({ x: 75.35, z: 6.95, w: 2.4, d: 0.26 });
    list.push({ x: 79.65, z: 6.95, w: 2.4, d: 0.26 });
    return list;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (!stopRef.current) return;
    stops.forEach((s, i) => {
      dummy.position.set(s.x, 0.08, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s.w, 0.16, s.d);
      dummy.updateMatrix();
      stopRef.current!.setMatrixAt(i, dummy.matrix);
    });
    stopRef.current.instanceMatrix.needsUpdate = true;
    stopRef.current.computeBoundingSphere();
  }, [stops]);

  return (
    <instancedMesh ref={stopRef} args={[undefined, undefined, stops.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#FACC15" roughness={0.62} />
    </instancedMesh>
  );
}

/** Dual-Lane Main Gate, Overhead Portal, Pos Satpam · Food Defense, Boom Gates & Tire-Wash Pit */
function MainGateComplex() {
  const gateSignTex = useMemo(
    () =>
      getLabelTexture('POS SATPAM', 'FOOD DEFENSE · WAJIB LAPOR', {
        bg: '#0F172A',
        fg: '#FFFFFF',
        subFg: '#FACC15',
        border: '#38BDF8',
        width: 448,
        height: 112,
        fontSize: 34,
        subFontSize: 18,
      }),
    []
  );
  const portalTex = useMemo(
    () =>
      getLabelTexture('BU RITA BAKERY · FOOD DEFENSE GATE', 'FSSC 22000 · JALUR TRUK & KARYAWAN TERPISAH', {
        bg: '#0F172A',
        fg: '#FFFFFF',
        subFg: '#FACC15',
        border: '#F59E0B',
        width: 768,
        height: 128,
        fontSize: 32,
        subFontSize: 20,
      }),
    []
  );
  const tireWashSignTex = useMemo(
    () =>
      getLabelTexture('DISINFEKSI RODA', 'BAK CELUP & SEMPROT TRUK', {
        bg: '#0369A1',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        border: '#38BDF8',
        width: 384,
        height: 96,
        fontSize: 28,
        subFontSize: 16,
      }),
    []
  );
  const smokeFreeTex = useMemo(
    () =>
      getLabelTexture('AREA BEBAS ROKOK', 'FOOD DEFENSE · NO SMOKING', {
        bg: '#991B1B',
        fg: '#FFFFFF',
        subFg: '#FEE2E2',
        border: '#FFFFFF',
        width: 384,
        height: 96,
        fontSize: 26,
        subFontSize: 16,
      }),
    []
  );
  const tireGrateTex = useMemo(() => getTireWashGrateTexture(), []);

  return (
    <group name="main-gate-complex">
      {/* Steel Overhead Portal Gantry spanning Heavy Truck Lane & Staff Vehicle Lane */}
      <group position={[-30.8, 0, 37.2]}>
        {[-8.2, 0.8, 8.2].map((zOff) => (
          <group key={zOff} position={[0, 0, zOff]}>
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.7, 0.5, 0.7]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
            </mesh>
            <mesh position={[0, 2.8, 0]}>
              <boxGeometry args={[0.42, 5.2, 0.42]} />
              <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
            </mesh>
          </group>
        ))}
        {/* Top spanning truss beam (4.8m clear height for trucks) */}
        <mesh position={[0, 5.45, 0]}>
          <boxGeometry args={[0.68, 1.32, 16.8]} />
          <meshStandardMaterial color="#0F172A" metalness={0.45} roughness={0.35} />
        </mesh>
        <mesh position={[0, 4.78, 0]}>
          <boxGeometry args={[0.72, 0.08, 16.86]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#FBBF24"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>
        {/* Portal signage both outside (West) and inside (East) */}
        <mesh position={[-0.36, 5.45, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[10.4, 1.1]} />
          <meshBasicMaterial map={portalTex} />
        </mesh>
        <mesh position={[0.36, 5.45, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[10.4, 1.1]} />
          <meshBasicMaterial map={portalTex} />
        </mesh>
      </group>

      {/* Raised Concrete Center Median Island & Pos Satpam · Food Defense */}
      <group position={[-27.8, 0, 38.0]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[5.8, 0.16, 3.2]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
        </mesh>
        {/* Guardhouse body */}
        <mesh position={[0.2, 1.38, 0]}>
          <boxGeometry args={[3.2, 2.45, 2.6]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.48} metalness={0.06} />
        </mesh>
        <mesh position={[0.2, 0.58, 0]}>
          <boxGeometry args={[3.24, 0.84, 2.64]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        {/* Wrap tinted security observation windows */}
        <mesh position={[0.2, 1.66, 1.31]}>
          <boxGeometry args={[2.5, 0.94, 0.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        <mesh position={[0.2, 1.66, -1.31]}>
          <boxGeometry args={[2.5, 0.94, 0.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        <mesh position={[-1.41, 1.66, 0]}>
          <boxGeometry args={[0.04, 0.94, 1.9]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        <mesh position={[1.81, 1.66, 0]}>
          <boxGeometry args={[0.04, 0.94, 1.9]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        {/* Modern cantilevered roof overhang */}
        <mesh position={[0.1, 2.7, 0]}>
          <boxGeometry args={[4.4, 0.22, 3.6]} />
          <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.35} />
        </mesh>
        <mesh position={[0.1, 2.58, 0]}>
          <boxGeometry args={[4.44, 0.05, 3.64]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={1.5}
            toneMapped={false}
          />
        </mesh>
        {/* Pos Satpam sign facing West, East, and South */}
        <mesh position={[0.1, 3.16, 1.72]}>
          <planeGeometry args={[2.8, 0.7]} />
          <meshBasicMaterial map={gateSignTex} />
        </mesh>
        <mesh position={[0.1, 3.16, -1.72]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.8, 0.7]} />
          <meshBasicMaterial map={gateSignTex} />
        </mesh>
        {/* Area Bebas Rokok / Food Defense placard on east wall of guardhouse */}
        <mesh position={[1.83, 1.02, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.55, 0.39]} />
          <meshBasicMaterial map={smokeFreeTex} />
        </mesh>

        {/* Heavy Truck Lane Boom Gate (North side of island, angled slightly open) */}
        <group position={[-2.0, 0, -1.65]}>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.42, 1.12, 0.42]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.36} metalness={0.25} />
          </mesh>
          <group position={[0, 0.96, -0.18]} rotation={[0.18, 0, 0]}>
            <mesh position={[0, 0, -3.0]}>
              <boxGeometry args={[0.09, 0.11, 6.0]} />
              <meshStandardMaterial color="#EF4444" roughness={0.38} />
            </mesh>
            {[-0.9, -2.1, -3.3, -4.5, -5.5].map((zOff) => (
              <mesh key={zOff} position={[0, 0, zOff]}>
                <boxGeometry args={[0.1, 0.12, 0.44]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Staff Vehicle Lane Boom Gate (South side of island, lowered) */}
        <group position={[-2.0, 0, 1.65]}>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.42, 1.12, 0.42]} />
            <meshStandardMaterial color="#0284C7" roughness={0.36} metalness={0.25} />
          </mesh>
          <group position={[0, 0.96, 0.18]} rotation={[-0.04, 0, 0]}>
            <mesh position={[0, 0, 2.5]}>
              <boxGeometry args={[0.09, 0.11, 5.0]} />
              <meshStandardMaterial color="#EF4444" roughness={0.38} />
            </mesh>
            {[0.8, 1.9, 3.0, 4.1].map((zOff) => (
              <mesh key={zOff} position={[0, 0, zOff]}>
                <boxGeometry args={[0.1, 0.12, 0.44]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* Recessed Blue-Grated Tire-Wash / Disinfection Pit on Heavy Truck Lane */}
      <group position={[-27.2, 0, 32.6]}>
        {/* Disinfection grate pit bed */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <planeGeometry args={[4.4, 4.2]} />
          <meshStandardMaterial
            map={tireGrateTex}
            roughness={0.28}
            metalness={0.42}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
        {/* Flanking low concrete guide curbs */}
        <mesh position={[0, 0.12, -2.2]}>
          <boxGeometry args={[4.8, 0.24, 0.28]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.12, 2.2]}>
          <boxGeometry args={[4.8, 0.24, 0.28]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
        </mesh>
        {/* Flanking stainless spray-nozzle manifold rails */}
        <mesh position={[0, 0.45, -2.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 4.2, 10]} />
          <meshStandardMaterial color="#0284C7" metalness={0.55} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.45, 2.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 4.2, 10]} />
          <meshStandardMaterial color="#0284C7" metalness={0.55} roughness={0.3} />
        </mesh>
        {/* Small tire-wash instruction placard */}
        <mesh position={[-1.9, 1.5, -2.45]}>
          <boxGeometry args={[0.06, 1.9, 0.06]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[-1.9, 2.25, -2.4]} rotation={[0, 0, 0]}>
          <boxGeometry args={[1.64, 0.46, 0.06]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[-1.9, 2.25, -2.36]}>
          <planeGeometry args={[1.58, 0.4]} />
          <meshBasicMaterial map={tireWashSignTex} />
        </mesh>
      </group>
    </group>
  );
}

/** 60-Ton Truck Weighbridge with diamond-treadplate deck, ramps, hazard curbs, LED display & Pos Timbang */
function TruckWeighbridge() {
  const treadPbr = useMemo(() => getDiamondTreadplatePbr(3, 8), []);
  const hazardTex = useMemo(() => getHazardStripeTexture(1, 10), []);
  const ledTex = useMemo(() => getWeighbridgeLedTexture('24.850 KG'), []);
  const cabinSignTex = useMemo(
    () =>
      getLabelTexture('POS TIMBANG', 'MAKS. 60 TON · KALIBRASI', {
        bg: '#0F172A',
        fg: '#FFFFFF',
        subFg: '#4ADE80',
        border: '#FACC15',
        width: 384,
        height: 96,
        fontSize: 30,
        subFontSize: 16,
      }),
    []
  );

  return (
    <group name="truck-weighbridge">
      {/* Main raised steel diamond-treadplate weigh deck (X: -22.2..-18.8, Z: 16.5..26.5) */}
      <group position={[-20.5, 0, 21.5]}>
        {/* Structural pit frame */}
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[3.5, 0.18, 10.1]} />
          <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.48} />
        </mesh>
        {/* Steel diamond-treadplate weighing deck */}
        <mesh position={[0, 0.21, 0]}>
          <boxGeometry args={[3.35, 0.06, 10.0]} />
          <meshStandardMaterial
            color="#64748B"
            metalness={0.78}
            roughness={0.34}
            bumpMap={treadPbr.bumpMap}
            bumpScale={0.04}
            roughnessMap={treadPbr.roughnessMap}
          />
        </mesh>
        {/* Center guide stripe */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.245, 0]}>
          <planeGeometry args={[0.14, 9.6]} />
          <meshBasicMaterial color="#FACC15" />
        </mesh>
        {/* Left & Right yellow-black hazard side curbs */}
        <mesh position={[-1.82, 0.19, 0]}>
          <boxGeometry args={[0.26, 0.34, 10.1]} />
          <meshStandardMaterial map={hazardTex} roughness={0.55} />
        </mesh>
        <mesh position={[1.82, 0.19, 0]}>
          <boxGeometry args={[0.26, 0.34, 10.1]} />
          <meshStandardMaterial map={hazardTex} roughness={0.55} />
        </mesh>
        {/* North & South sloped concrete approach ramps */}
        <mesh position={[0, 0.105, -5.98]} rotation={[0.11, 0, 0]}>
          <boxGeometry args={[3.5, 0.08, 2.0]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.105, 5.98]} rotation={[-0.11, 0, 0]}>
          <boxGeometry args={[3.5, 0.08, 2.0]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.85} />
        </mesh>
      </group>

      {/* Digital LED Weight Readout Display (24.850 KG) */}
      <group position={[-17.8, 0, 27.2]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[0.5, 0.3, 0.5]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.9, 0]}>
          <cylinderGeometry args={[0.075, 0.085, 3.6, 12]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 3.45, 0]}>
          <boxGeometry args={[3.2, 1.44, 0.22]} />
          <meshStandardMaterial color="#0F172A" metalness={0.45} roughness={0.38} />
        </mesh>
        <mesh position={[0, 3.45, 0.12]}>
          <planeGeometry args={[3.04, 1.32]} />
          <meshStandardMaterial
            map={ledTex}
            emissive="#4ADE80"
            emissiveMap={ledTex}
            emissiveIntensity={0.85}
            toneMapped={false}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 3.45, -0.12]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.04, 1.32]} />
          <meshStandardMaterial
            map={ledTex}
            emissive="#4ADE80"
            emissiveMap={ledTex}
            emissiveIntensity={0.65}
            toneMapped={false}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* Compact Pos Timbang Operator Cabin */}
      <group position={[-24.8, 0, 21.5]}>
        <mesh position={[0, 0.09, 0]}>
          <boxGeometry args={[3.1, 0.18, 3.7]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.38, 0]}>
          <boxGeometry args={[2.5, 2.4, 3.1]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.48} />
        </mesh>
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[2.54, 0.8, 3.14]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        {/* Observation window facing weighbridge deck (+X) */}
        <mesh position={[1.26, 1.62, 0]}>
          <boxGeometry args={[0.04, 0.96, 2.3]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        <mesh position={[0, 1.62, 1.56]}>
          <boxGeometry args={[1.6, 0.96, 0.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        {/* Slanted canopy roof */}
        <mesh position={[0.15, 2.68, 0]}>
          <boxGeometry args={[3.3, 0.18, 3.9]} />
          <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.3} />
        </mesh>
        <mesh position={[0, 3.04, 1.88]}>
          <planeGeometry args={[2.5, 0.62]} />
          <meshBasicMaterial map={cabinSignTex} />
        </mesh>
        <mesh position={[1.56, 3.04, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[2.5, 0.62]} />
          <meshBasicMaterial map={cabinSignTex} />
        </mesh>
      </group>
    </group>
  );
}

/** Instanced stylized cars inside Carport Canopy (6 cars, ~5 draw calls total!) */
function InstancedStaffCars() {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const cabinRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const wheelRef = useRef<THREE.InstancedMesh>(null);

  const count = CAR_STALL_INDICES.length;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let wIdx = 0;

    CAR_STALL_INDICES.forEach((stallIdx, i) => {
      const cx = 14.5 + stallIdx * 2.6 + 1.3;
      const cz = 60.8;
      // Lower chassis body
      dummy.position.set(cx, 0.56, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.76, 0.58, 4.1);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      bodyRef.current?.setColorAt(i, color.set(CAR_COLORS[i % CAR_COLORS.length]));

      // Upper cabin greenhouse
      dummy.position.set(cx, 1.08, cz + 0.12);
      dummy.scale.set(1.52, 0.48, 2.18);
      dummy.updateMatrix();
      cabinRef.current?.setMatrixAt(i, dummy.matrix);
      cabinRef.current?.setColorAt(i, color.set(CAR_COLORS[i % CAR_COLORS.length]));

      // Tinted window band slightly wider than cabin core
      dummy.position.set(cx, 1.04, cz + 0.12);
      dummy.scale.set(1.56, 0.34, 2.04);
      dummy.updateMatrix();
      glassRef.current?.setMatrixAt(i, dummy.matrix);

      // 4 tires
      for (const wx of [-0.82, 0.82]) {
        for (const wz of [-1.22, 1.22]) {
          dummy.position.set(cx + wx, 0.32, cz + wz);
          dummy.rotation.set(0, 0, Math.PI / 2);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          wheelRef.current?.setMatrixAt(wIdx++, dummy.matrix);
        }
      }
    });

    for (const ref of [bodyRef, cabinRef, glassRef, wheelRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, [count]);

  return (
    <group name="instanced-staff-cars">
      <instancedMesh ref={bodyRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.34} metalness={0.38} />
      </instancedMesh>
      <instancedMesh ref={cabinRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.34} metalness={0.38} />
      </instancedMesh>
      <instancedMesh ref={glassRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0F172A" roughness={0.14} metalness={0.55} />
      </instancedMesh>
      <instancedMesh ref={wheelRef} args={[undefined, undefined, count * 4]} frustumCulled={false}>
        <cylinderGeometry args={[0.32, 0.32, 0.22, 10]} />
        <meshStandardMaterial color="#1E293B" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

/** Instanced stylized motorcycles/scooters inside covered shelter (16 bikes, 3 draw calls total!) */
function InstancedStaffMotorcycles() {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const seatRef = useRef<THREE.InstancedMesh>(null);
  const wheelRef = useRef<THREE.InstancedMesh>(null);

  const bikes = useMemo(() => {
    const list: { x: number; z: number; rotY: number; color: string }[] = [];
    for (let i = 0; i < 8; i++) {
      const bx = -9.8 + i * 2.15;
      list.push({ x: bx, z: 59.5, rotY: 0, color: MOTO_COLORS[i % MOTO_COLORS.length] });
      list.push({
        x: bx + 0.55,
        z: 62.3,
        rotY: Math.PI,
        color: MOTO_COLORS[(i + 3) % MOTO_COLORS.length],
      });
    }
    return list;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let wIdx = 0;

    bikes.forEach((b, i) => {
      dummy.position.set(b.x, 0.62, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(0.46, 0.5, 1.48);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      bodyRef.current?.setColorAt(i, color.set(b.color));

      // Seat + handlebar mass
      dummy.position.set(b.x, 0.88, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(0.38, 0.16, 0.88);
      dummy.updateMatrix();
      seatRef.current?.setMatrixAt(i, dummy.matrix);

      // Front & rear wheels
      const fwdZ = b.rotY === 0 ? 0.56 : -0.56;
      for (const wz of [-fwdZ, fwdZ]) {
        dummy.position.set(b.x, 0.28, b.z + wz);
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wheelRef.current?.setMatrixAt(wIdx++, dummy.matrix);
      }
    });

    for (const ref of [bodyRef, seatRef, wheelRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, [bikes]);

  return (
    <group name="instanced-staff-motorcycles">
      <instancedMesh ref={bodyRef} args={[undefined, undefined, bikes.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.36} metalness={0.32} />
      </instancedMesh>
      <instancedMesh ref={seatRef} args={[undefined, undefined, bikes.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1E293B" roughness={0.78} />
      </instancedMesh>
      <instancedMesh ref={wheelRef} args={[undefined, undefined, bikes.length * 2]} frustumCulled={false}>
        <cylinderGeometry args={[0.28, 0.28, 0.12, 10]} />
        <meshStandardMaterial color="#0F172A" roughness={0.86} />
      </instancedMesh>
    </group>
  );
}

/** Segregated Staff Parking Complex (Parkir Mobil Berkanopi + Parkir Motor Berkanopi) */
function SegregatedStaffParking() {
  const carSignTex = useMemo(
    () =>
      getLabelTexture('PARKIR MOBIL', 'KARYAWAN & TAMU', {
        bg: '#1E3A8A',
        fg: '#FFFFFF',
        subFg: '#BFDBFE',
        border: '#FFFFFF',
        width: 384,
        height: 96,
        fontSize: 30,
        subFontSize: 18,
      }),
    []
  );
  const motoSignTex = useMemo(
    () =>
      getLabelTexture('PARKIR MOTOR', 'KARYAWAN · BERKANOPI', {
        bg: '#0369A1',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        border: '#FFFFFF',
        width: 384,
        height: 96,
        fontSize: 30,
        subFontSize: 18,
      }),
    []
  );

  return (
    <group name="segregated-staff-parking">
      {/* Parkir Mobil Karyawan & Tamu Carport Canopy (X: 14.3..40.7, Z: 58.1..63.7) */}
      <group position={[27.5, 0, 60.9]}>
        {[ -12.8, -6.4, 0, 6.4, 12.8 ].map((xOff) => (
          <group key={xOff} position={[xOff, 0, 2.3]}>
            <mesh position={[0, 1.55, 0]}>
              <boxGeometry args={[0.18, 3.1, 0.18]} />
              <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
            </mesh>
            {/* Cantilevered roof support arm */}
            <mesh position={[0, 2.86, -2.1]} rotation={[0.08, 0, 0]}>
              <boxGeometry args={[0.14, 0.14, 4.9]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
            </mesh>
          </group>
        ))}
        {/* Sleek lightweight translucent slate-blue carport canopy */}
        <mesh position={[0, 3.05, 0.05]} rotation={[0.08, 0, 0]}>
          <boxGeometry args={[26.6, 0.08, 5.6]} />
          <meshStandardMaterial
            color="#38BDF8"
            transparent
            opacity={0.48}
            roughness={0.22}
            metalness={0.28}
          />
        </mesh>
        <mesh position={[0, 2.84, -2.72]}>
          <boxGeometry args={[26.64, 0.16, 0.14]} />
          <meshStandardMaterial color="#1E3A8A" metalness={0.5} roughness={0.35} />
        </mesh>
      </group>

      {/* Car Parking Signpost */}
      <group position={[14.2, 0, 57.9]}>
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 2.4, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.32, 0.03]}>
          <boxGeometry args={[2.06, 0.56, 0.06]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 2.32, 0.065]}>
          <planeGeometry args={[1.98, 0.49]} />
          <meshBasicMaterial map={carSignTex} />
        </mesh>
        <mesh position={[0, 2.32, -0.005]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.98, 0.49]} />
          <meshBasicMaterial map={carSignTex} />
        </mesh>
      </group>

      <InstancedStaffCars />

      {/* Parkir Motor Karyawan Berkanopi (X: -11.5..7.5, Z: 58.3..63.5) */}
      <group position={[-2.0, 0, 60.9]}>
        {[-9.0, -3.0, 3.0, 9.0].map((xOff) => (
          <group key={xOff}>
            <mesh position={[xOff, 1.25, -2.1]}>
              <boxGeometry args={[0.14, 2.5, 0.14]} />
              <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
            </mesh>
            <mesh position={[xOff, 1.25, 2.1]}>
              <boxGeometry args={[0.14, 2.5, 0.14]} />
              <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
            </mesh>
            <mesh position={[xOff, 2.55, 0]}>
              <boxGeometry args={[0.14, 0.14, 4.7]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
            </mesh>
          </group>
        ))}
        {/* Pitched dual-slope light-steel shelter roof */}
        <mesh position={[0, 2.75, -1.25]} rotation={[0.18, 0, 0]}>
          <boxGeometry args={[19.4, 0.08, 2.65]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.45} roughness={0.42} />
        </mesh>
        <mesh position={[0, 2.75, 1.25]} rotation={[-0.18, 0, 0]}>
          <boxGeometry args={[19.4, 0.08, 2.65]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.45} roughness={0.42} />
        </mesh>
        {/* Corporate blue ridge & fascia trim */}
        <mesh position={[0, 2.98, 0]}>
          <boxGeometry args={[19.46, 0.14, 0.24]} />
          <meshStandardMaterial color="#0284C7" roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.52, -2.56]}>
          <boxGeometry args={[19.46, 0.16, 0.12]} />
          <meshStandardMaterial color="#0284C7" roughness={0.35} />
        </mesh>
      </group>

      {/* Motorcycle Parking Signpost */}
      <group position={[7.4, 0, 57.9]}>
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 2.4, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.32, 0.03]}>
          <boxGeometry args={[2.06, 0.56, 0.06]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 2.32, 0.065]}>
          <planeGeometry args={[1.98, 0.49]} />
          <meshBasicMaterial map={motoSignTex} />
        </mesh>
        <mesh position={[0, 2.32, -0.005]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.98, 0.49]} />
          <meshBasicMaterial map={motoSignTex} />
        </mesh>
      </group>

      <InstancedStaffMotorcycles />
    </group>
  );
}

/** Raised concrete pedestrian sidewalk (Y=0.10m) with instanced Safety Yellow handrails & 3 Zebra Crosswalks */
function RaisedSidewalksAndCrosswalks() {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const zebraTex = useMemo(() => getZebraCrosswalkTexture(), []);

  const slabs: { x: number; z: number; w: number; d: number }[] = [
    // West sidewalk south from Pos Satpam pedestrian wicket (X=-27.8, Z=45.4..57.7)
    { x: -27.8, z: 51.55, w: 1.4, d: 12.3 },
    // South continuous raised sidewalk separating pedestrians from South Perimeter Road (Z=57.0)
    { x: 6.5, z: 57.0, w: 70.0, d: 1.4 },
    // Main Staff Entrance spur leading into EXIT-08 (clear of EXIT-08 evac X=12.0 & Bay 1 X=13.8)
    { x: 10.45, z: 48.3, w: 1.25, d: 8.6 },
    // Entrance landing flare at EXIT-08 door
    { x: 11.4, z: 44.5, w: 3.1, d: 1.2 },
  ];

  const { posts, rails } = useMemo(() => {
    const pList: [number, number][] = [];
    const rList: { x: number; z: number; w: number; d: number }[] = [];

    const addRailRun = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const count = Math.max(2, Math.round(len / 2.2) + 1);
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        pList.push([x1 + (x2 - x1) * t, z1 + (z2 - z1) * t]);
      }
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      if (Math.abs(x2 - x1) >= Math.abs(z2 - z1)) {
        rList.push({ x: cx, z: cz, w: len, d: 0.065 });
      } else {
        rList.push({ x: cx, z: cz, w: 0.065, d: len });
      }
    };

    // East edge of west Pos Satpam sidewalk
    addRailRun(-27.15, 45.6, -27.15, 56.3);
    // North road-facing edge of south sidewalk (split neatly at Main & Secondary Crosswalks)
    addRailRun(-26.9, 56.36, 10.4, 56.36);
    addRailRun(13.6, 56.36, 25.0, 56.36);
    addRailRun(27.8, 56.36, 41.2, 56.36);
    // Outer edges of EXIT-08 staff entrance spur (stopping clear of South Evac Spine Z=51.8)
    addRailRun(9.88, 44.8, 9.88, 51.0);
    addRailRun(11.02, 45.2, 11.02, 51.0);

    return { posts: pList, rails: rList };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (postRef.current) {
      posts.forEach(([px, pz], i) => {
        dummy.position.set(px, 0.56, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.06, 0.92, 0.06);
        dummy.updateMatrix();
        postRef.current!.setMatrixAt(i, dummy.matrix);
      });
      postRef.current.instanceMatrix.needsUpdate = true;
      postRef.current.computeBoundingSphere();
    }
    if (railRef.current) {
      let idx = 0;
      for (const r of rails) {
        // Top rail (Y=1.0) & Mid rail (Y=0.58)
        for (const ry of [0.58, 1.0]) {
          dummy.position.set(r.x, ry, r.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(r.w, 0.055, r.d);
          dummy.updateMatrix();
          railRef.current!.setMatrixAt(idx++, dummy.matrix);
        }
      }
      railRef.current.instanceMatrix.needsUpdate = true;
      railRef.current.computeBoundingSphere();
    }
  }, [posts, rails]);

  return (
    <group name="raised-sidewalks-and-crosswalks">
      {/* Raised Concrete Sidewalk Slabs (top Y=0.10m) with crisp Yellow Curb Edge */}
      {slabs.map((s, i) => (
        <group key={i} position={[s.x, 0.05, s.z]}>
          <mesh receiveShadow>
            <boxGeometry args={[s.w, 0.1, s.d]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.025, 0]}>
            <boxGeometry args={[s.w + 0.1, 0.05, s.d + 0.1]} />
            <meshStandardMaterial color="#FACC15" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Instanced Bright Safety Yellow Handrail Posts & Rails (2 draw calls total) */}
      <instancedMesh ref={postRef} args={[undefined, undefined, posts.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FACC15" roughness={0.36} metalness={0.22} />
      </instancedMesh>
      <instancedMesh ref={railRef} args={[undefined, undefined, rails.length * 2]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FACC15" roughness={0.36} metalness={0.22} />
      </instancedMesh>

      {/* 3 Crisp Zebra Crosswalks */}
      {/* 1. Main Staff Entrance Crosswalk (Parkir -> EXIT-08) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[12.0, -0.008, 54.4]}>
        <planeGeometry args={[3.5, 2.6]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {/* 2. Secondary Car Park Crosswalk (aligned with Bay 2A/2B gap -> EXIT-09) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[26.4, -0.008, 54.4]}>
        <planeGeometry args={[3.5, 2.2]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {/* 3. West Gate Staff Lane Crosswalk (Pos Satpam -> Raised South Sidewalk) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-27.8, -0.008, 42.5]}>
        <planeGeometry args={[5.4, 2.1]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  );
}

/** 3 Campus Flagpoles in a landscaped green planter island near South Main Entrance */
function FlagpolePlanterIsland() {
  const flagIdTex = useMemo(() => getFlagTexture('indonesia'), []);
  const flagK3Tex = useMemo(() => getFlagTexture('k3'), []);
  const flagCorpTex = useMemo(() => getFlagTexture('corporate'), []);

  const flag1Ref = useRef<THREE.Group>(null);
  const flag2Ref = useRef<THREE.Group>(null);
  const flag3Ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (flag1Ref.current) flag1Ref.current.rotation.y = 0.25 + Math.sin(t * 1.9) * 0.14;
    if (flag2Ref.current) flag2Ref.current.rotation.y = 0.25 + Math.sin(t * 2.1 + 1.1) * 0.14;
    if (flag3Ref.current) flag3Ref.current.rotation.y = 0.25 + Math.sin(t * 1.7 + 2.2) * 0.14;
  });

  const poles = [
    { x: -1.35, h: 7.4, tex: flagIdTex, ref: flag1Ref },
    { x: 0, h: 8.1, tex: flagCorpTex, ref: flag2Ref },
    { x: 1.35, h: 7.4, tex: flagK3Tex, ref: flag3Ref },
  ];

  return (
    <group name="campus-flagpole-island" position={[7.5, 0, 47.8]}>
      {/* Raised concrete planter border */}
      <mesh position={[0, 0.11, 0]}>
        <boxGeometry args={[4.2, 0.22, 2.8]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.78} />
      </mesh>
      {/* Green landscaped turf inset */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.228, 0]}>
        <planeGeometry args={[3.76, 2.36]} />
        <meshStandardMaterial color="#5D9A54" roughness={0.92} />
      </mesh>
      {poles.map((p, idx) => (
        <group key={idx} position={[p.x, 0.22, 0]}>
          {/* Plinth collar */}
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 0.2, 12]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.75} />
          </mesh>
          {/* Tapered aluminum pole */}
          <mesh position={[0, p.h / 2, 0]}>
            <cylinderGeometry args={[0.04, 0.085, p.h, 12]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.82} roughness={0.24} />
          </mesh>
          {/* Golden finial sphere */}
          <mesh position={[0, p.h + 0.1, 0]}>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.85} roughness={0.22} />
          </mesh>
          {/* Gently waving banner flag */}
          <group ref={p.ref} position={[0.06, p.h - 0.62, 0]}>
            <mesh position={[0.78, 0, 0]}>
              <planeGeometry args={[1.56, 1.04]} />
              <meshStandardMaterial map={p.tex} side={THREE.DoubleSide} roughness={0.75} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Crisp roadside campus signs (Staging, Speed Limit 15 KM/JAM, Road Directional Arrows) */
function CampusSignageAndArrows() {
  const speedTex = useMemo(() => getSpeedLimitSignTexture(15), []);
  const oneWayArrowTex = useMemo(() => getRoadArrowTexture('ONE WAY'), []);
  const plainArrowTex = useMemo(() => getRoadArrowTexture(), []);
  const rmStagingSign = useMemo(
    () =>
      getLabelTexture('PARKIR TRUK', 'STAGING RM · TUNGGU DOCK', {
        bg: '#0F172A',
        fg: '#FACC15',
        subFg: '#F8FAFC',
        border: '#FACC15',
        width: 384,
        height: 96,
        fontSize: 30,
        subFontSize: 16,
      }),
    []
  );
  const fgStagingSign = useMemo(
    () =>
      getLabelTexture('PARKIR TRUK', 'STAGING FG · COLD CHAIN', {
        bg: '#0F172A',
        fg: '#38BDF8',
        subFg: '#F8FAFC',
        border: '#38BDF8',
        width: 384,
        height: 96,
        fontSize: 30,
        subFontSize: 16,
      }),
    []
  );
  const rm1PadTex = useMemo(
    () => getLabelTexture('STAGING RM-1', undefined, { bg: 'transparent', fg: '#FACC15', width: 320, height: 64, fontSize: 34 }),
    []
  );
  const rm2PadTex = useMemo(
    () => getLabelTexture('STAGING RM-2', undefined, { bg: 'transparent', fg: '#FACC15', width: 320, height: 64, fontSize: 34 }),
    []
  );
  const fg1PadTex = useMemo(
    () => getLabelTexture('FG-STG 1', undefined, { bg: 'transparent', fg: '#38BDF8', width: 256, height: 64, fontSize: 34 }),
    []
  );
  const fg2PadTex = useMemo(
    () => getLabelTexture('FG-STG 2', undefined, { bg: 'transparent', fg: '#38BDF8', width: 256, height: 64, fontSize: 34 }),
    []
  );

  const speedPosts: [number, number, number][] = [
    [-24.2, 29.5, 0],
    [-24.2, 46.2, Math.PI / 2],
    [42.0, 52.3, 0],
  ];

  return (
    <group name="campus-signage-and-arrows">
      {/* MAX 15 KM/JAM speed limit lollipop signs */}
      {speedPosts.map(([x, z, rotY], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, rotY, 0]}>
          <mesh position={[0, 1.25, 0]}>
            <cylinderGeometry args={[0.04, 0.045, 2.5, 8]} />
            <meshStandardMaterial color="#64748B" metalness={0.72} roughness={0.35} />
          </mesh>
          <mesh position={[0, 2.45, 0.03]}>
            <cylinderGeometry args={[0.38, 0.38, 0.04, 18]} />
            <meshStandardMaterial color="#E2E8F0" />
          </mesh>
          <mesh position={[0, 2.45, 0.055]} rotation={[0, 0, 0]}>
            <planeGeometry args={[0.74, 0.74]} />
            <meshBasicMaterial map={speedTex} transparent />
          </mesh>
          <mesh position={[0, 2.45, -0.005]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.74, 0.74]} />
            <meshBasicMaterial map={speedTex} transparent />
          </mesh>
        </group>
      ))}

      {/* Staging Area Upright Signs */}
      <group position={[-28.8, 0, -3.5]}>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.05, 0.055, 2.7, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <boxGeometry args={[2.3, 0.62, 0.06]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 2.55, 0.036]}>
          <planeGeometry args={[2.2, 0.55]} />
          <meshBasicMaterial map={rmStagingSign} />
        </mesh>
      </group>
      <group position={[77.5, 0, 5.4]}>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.05, 0.055, 2.7, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <boxGeometry args={[2.3, 0.62, 0.06]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 2.55, 0.036]}>
          <planeGeometry args={[2.2, 0.55]} />
          <meshBasicMaterial map={fgStagingSign} />
        </mesh>
      </group>

      {/* Painted Staging Bay Floor Labels */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-15.0, -0.011, -1.0]}>
        <planeGeometry args={[3.4, 0.68]} />
        <meshBasicMaterial map={rm1PadTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-15.0, -0.011, 3.8]}>
        <planeGeometry args={[3.4, 0.68]} />
        <meshBasicMaterial map={rm2PadTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[75.35, -0.011, 18.6]}>
        <planeGeometry args={[2.8, 0.68]} />
        <meshBasicMaterial map={fg1PadTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[79.65, -0.011, 18.6]}>
        <planeGeometry args={[2.8, 0.68]} />
        <meshBasicMaterial map={fg2PadTex} transparent depthWrite={false} />
      </mesh>

      {/* Asphalt ONE WAY / Directional Arrows */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-23.0, -0.011, 32.6]}>
        <planeGeometry args={[3.4, 1.7]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-20.5, -0.011, 30.2]}>
        <planeGeometry args={[2.6, 1.3]} />
        <meshBasicMaterial map={plainArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, -0.011, 54.4]}>
        <planeGeometry args={[3.2, 1.6]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[34, -0.011, 54.4]}>
        <planeGeometry args={[3.2, 1.6]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[12, -0.011, -12.8]}>
        <planeGeometry args={[3.2, 1.6]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[71.2, -0.011, 30.0]}>
        <planeGeometry args={[3.2, 1.6]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Perimeter Food Defense security fence with instanced posts & top outrigger arms */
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
        dummy.position.set(px, 1.1, pz);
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
              <boxGeometry args={[len, 0.28, 0.18]} />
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
            {/* Food Defense top deterrent strand */}
            <mesh position={[0, 2.15, 0]}>
              <boxGeometry args={[len, 0.03, 0.03]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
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
      <instancedMesh ref={postRef} args={[undefined, undefined, posts.length]} frustumCulled={false}>
        <boxGeometry args={[0.1, 2.2, 0.1]} />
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 0]}>
        <planeGeometry args={padSize} />
        <meshBasicMaterial map={padTex} polygonOffset polygonOffsetFactor={-3} />
      </mesh>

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
  const asphaltPbr = useMemo(() => getAsphaltYardPbr(20, 16), []);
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
      {/* Outer Campus Lawn Backdrop (Y=-0.05, zero z-fighting with paved asphalt) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[26, -0.05, 25.5]}>
        <planeGeometry args={[156, 126]} />
        <meshStandardMaterial color="#7FAE73" roughness={0.95} />
      </mesh>

      {/* Crisp Paved Asphalt Campus Yard (X: -31..83, Z: -16..67) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[26, -0.025, 25.5]} receiveShadow>
        <planeGeometry args={[114, 83]} />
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

      {/* West Dual-Lane Approach Road Extension (X: -39..-31, Z: 29..45.4) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-35, -0.024, 37.2]} receiveShadow>
        <planeGeometry args={[8.4, 16.4]} />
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

      {/* Subtle South Parking Buffer Grass Strip inside South Fence */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[26, -0.019, 65.4]}>
        <planeGeometry args={[110, 2.8]} />
        <meshStandardMaterial color="#6FA162" roughness={0.94} />
      </mesh>

      {/* Instanced Stylized Low-Poly Trees & Shrubs */}
      <InstancedLandscaping />

      {/* Instanced Dock Bay, Staging, Road & Parking Markings */}
      <InstancedRoadMarkings />
      <InstancedWheelStops />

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

      {/* Instanced Yellow Safety Bollards */}
      <InstancedBollards />

      {/* 3 Detailed 3D Logistics Trucks (2 docked + 1 waiting RM truck in staging) + Instanced Hardware */}
      {TRUCK_PLACEMENTS.map((tr, idx) => (
        <LogisticsTruck
          key={idx}
          position={tr.position}
          rotationY={tr.rotationY}
          variant={tr.variant}
          docked={tr.docked}
        />
      ))}
      <InstancedTruckHardware />

      {/* Instanced Perimeter Yard Light Poles with HDR Lamps */}
      <InstancedYardLightPoles />

      {/* Expanded Food Defense Perimeter Fence */}
      <PerimeterFence />

      {/* Dual-Lane Main Gate, Pos Satpam · Food Defense & Tire-Wash Pit */}
      <MainGateComplex />

      {/* 60-Ton Truck Weighbridge & Pos Timbang */}
      <TruckWeighbridge />

      {/* Segregated Staff Parking (Mobil & Motor Berkanopi) */}
      <SegregatedStaffParking />

      {/* Raised Handrailed Pedestrian Sidewalks & Zebra Crosswalks */}
      <RaisedSidewalksAndCrosswalks />

      {/* 3 Flagpoles in Landscaped Planter Island */}
      <FlagpolePlanterIsland />

      {/* Crisp Site Signage & Directional Arrows */}
      <CampusSignageAndArrows />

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
