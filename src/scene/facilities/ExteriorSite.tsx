import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useBakeryStore } from '../../store';
import { evalFgTruckState, evalRmTruckState, getVisualTruckTime } from '../../sim/logistics';
import { CampusSupportFacilities } from './CampusSupportFacilities';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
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
  // North, East, South perimeter fence (expanded international campus X: -31..83, Z: -18.5..67)
  { x1: -31, z1: -18.5, x2: 83, z2: -18.5 },
  { x1: 83, z1: -18.5, x2: 83, z2: 67 },
  { x1: -31, z1: 67, x2: 83, z2: 67 },
  // West fence with grand 3-lane segregated main gate opening at Z: 26.2..46.8
  // Lane 1 (Z=28.8): Truck IN · Lane 2 (Z=34.4): Truck OUT · Lane 3 (Z=43.4): Staff Vehicles
  { x1: -31, z1: -18.5, x2: -31, z2: 26.2 },
  { x1: -31, z1: 46.8, x2: -31, z2: 67 },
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
  // Relocated 60T Weighbridge corner guard bollards (X=-18.5, Z=10.5..20.5)
  [-20.55, 0, 10.3],
  [-16.45, 0, 10.3],
  [-20.55, 0, 20.7],
  [-16.45, 0, 20.7],
  // Tire-wash pit corner bollards (Lane 1 Truck IN, Z=28.8)
  [-29.7, 0, 26.5],
  [-24.7, 0, 26.5],
  [-29.7, 0, 31.1],
  [-24.7, 0, 31.1],
  // Main gatehouse island nose bollards
  [-30.5, 0, 37.5],
  [-30.5, 0, 40.1],
];

const TREE_SPECS: { pos: [number, number, number]; scale: number; tone: string }[] = [
  // North outside perimeter (Z=-22.2, outside rear utility/WWTP fence at Z=-18.5)
  { pos: [-26, 0, -22.2], scale: 1.15, tone: '#4D7C52' },
  { pos: [-12, 0, -22.4], scale: 1.0, tone: '#5D8E5E' },
  { pos: [4, 0, -22.0], scale: 1.2, tone: '#3F6B45' },
  { pos: [20, 0, -22.5], scale: 1.08, tone: '#4D7C52' },
  { pos: [36, 0, -22.2], scale: 1.22, tone: '#5D8E5E' },
  { pos: [52, 0, -22.4], scale: 1.02, tone: '#4D7C52' },
  { pos: [68, 0, -22.0], scale: 1.16, tone: '#3F6B45' },
  { pos: [81, 0, -22.2], scale: 1.08, tone: '#5D8E5E' },
  // East outside perimeter (X=86.8)
  { pos: [86.8, 0, -10], scale: 1.12, tone: '#4D7C52' },
  { pos: [87.0, 0, 8], scale: 0.96, tone: '#5D8E5E' },
  { pos: [86.6, 0, 24], scale: 1.18, tone: '#3F6B45' },
  { pos: [86.8, 0, 40], scale: 1.04, tone: '#4D7C52' },
  { pos: [86.7, 0, 56], scale: 1.12, tone: '#5D8E5E' },
  // West outside perimeter (X=-34.8, leaving gate opening Z=28..47 clear)
  { pos: [-34.8, 0, -12], scale: 1.1, tone: '#5D8E5E' },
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
  // Front-of-house ornamental campus garden trees (clean south welcome zone, far from parking stalls)
  { pos: [-22.5, 0, 60.8], scale: 0.88, tone: '#4D8B55' },
  { pos: [-16.0, 0, 60.8], scale: 0.82, tone: '#5D9E60' },
  { pos: [50.2, 0, 60.8], scale: 0.88, tone: '#4D8B55' },
  { pos: [54.5, 0, 60.8], scale: 0.92, tone: '#5D9E60' },
];

const SHRUB_COORDS: [number, number, number][] = [
  // Gatehouse island & west approach planters
  [-25.4, 0.35, 37.8],
  [-25.4, 0.35, 39.8],
  [-30.0, 0.35, 25.2],
  [-30.0, 0.35, 47.8],
  // Front Facade Ceremonial Flag Plaza accents (around X=34.0, Z=48.0)
  [29.8, 0.38, 46.4],
  [29.8, 0.38, 49.6],
  [38.2, 0.38, 46.4],
  [38.2, 0.38, 49.6],
  // Front Facade West & East Lawn Garden accents (clean green front where old utilities used to be)
  [16.2, 0.35, 48.0],
  [20.2, 0.35, 48.0],
  [23.8, 0.35, 48.0],
  [48.5, 0.35, 48.0],
  [52.0, 0.35, 48.0],
  // South green welcome parks flanking Staff Parking (replacing old SW WWTP)
  [-24.2, 0.35, 59.0],
  [-18.8, 0.35, 62.2],
  [-14.2, 0.35, 59.0],
  [49.6, 0.35, 59.2],
  [50.5, 0.35, 62.2],
  [57.0, 0.35, 59.2],
  // South parking buffer hedges (behind rear sidewalk Z=64.5)
  [-20.0, 0.35, 65.9],
  [-4.0, 0.35, 65.9],
  [18.0, 0.35, 65.9],
  [36.0, 0.35, 65.9],
  [56.0, 0.35, 65.9],
  [70.0, 0.35, 65.9],
  // Near SE yard corner
  [62.0, 0.35, 44.2],
  [65.0, 0.35, 44.2],
];

const TRUCK_PLACEMENTS: TruckProps[] = [
  // Parked waiting RM box truck in North-South West RM Staging Bay 1 along West fence (well clear of Weighbridge);
  // active Dock RM-1 & FG Cold-Chain trucks are live animated in LogisticsFlowSystem.tsx!
  { position: [-27.8, 0, 8.2], rotationY: Math.PI / 2, variant: 'rm', docked: false },
];

const YARD_LIGHT_POLES: { x: number; z: number; rotY: number }[] = [
  // North yard perimeter (behind rear utility & WWTP compound, facing south)
  { x: -20, z: -17.3, rotY: 0 },
  { x: 0, z: -17.3, rotY: 0 },
  { x: 20, z: -17.3, rotY: 0 },
  { x: 40, z: -17.3, rotY: 0 },
  { x: 60, z: -17.3, rotY: 0 },
  { x: 78, z: -17.3, rotY: 0 },
  // South parking perimeter (behind rear sidewalk Z=64.5, facing north)
  { x: -22, z: 65.9, rotY: Math.PI },
  { x: -2, z: 65.9, rotY: Math.PI },
  { x: 18, z: 65.9, rotY: Math.PI },
  { x: 38, z: 65.9, rotY: Math.PI },
  { x: 58, z: 65.9, rotY: Math.PI },
  { x: 76, z: 65.9, rotY: Math.PI },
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
    // West RM Staging stalls relocated to 2 North-South parallel bays along West fence (X: -29.6..-22.0, Z: -2.2..9.2)
    for (const xStall of [-29.6, -26.0, -25.6, -22.0]) {
      list.push({ x: xStall, z: 3.5, w: 0.16, d: 11.4, color: '#FACC15' });
    }
    list.push({ x: -27.8, z: -2.2, w: 3.6, d: 0.16, color: '#FACC15' });
    list.push({ x: -23.8, z: -2.2, w: 3.6, d: 0.16, color: '#FACC15' });
    // Yellow lane divider separating Weighbridge IN (X=-18.5) from West Exit Return OUT (X=-13.0)
    list.push({ x: -15.6, z: 17.0, w: 0.14, d: 18.0, color: '#FACC15' });
    // East FG Staging stalls (X: 73.5..81.5, Z: 6.0..17.5, 2 bays)
    for (const xStall of [73.5, 77.2, 77.8, 81.5]) {
      list.push({ x: xStall, z: 11.75, w: 0.16, d: 11.5, color: '#38BDF8' });
    }
    list.push({ x: 75.35, z: 6.0, w: 3.7, d: 0.16, color: '#38BDF8' });
    list.push({ x: 79.65, z: 6.0, w: 3.7, d: 0.16, color: '#38BDF8' });
    // South Perimeter Staff Boulevard edge borders (Z=52.6 & Z=56.2 — zero heavy trucks)
    list.push({ x: 28, z: 52.6, w: 100, d: 0.12, color: '#FACC15' });
    // South edge border leaves open asphalt entries for Parkir Motor (-11.5..7.5) & Parkir Mobil (14.3..40.7)
    list.push({ x: -19.5, z: 56.2, w: 16.0, d: 0.12, color: '#FACC15' });
    list.push({ x: 10.9, z: 56.2, w: 6.8, d: 0.12, color: '#FACC15' });
    list.push({ x: 59.35, z: 56.2, w: 37.3, d: 0.12, color: '#FACC15' });
    // South road dashes (Z=54.4)
    for (let xDash = -20; xDash <= 76; xDash += 7) {
      if (Math.abs(xDash - 11.0) < 3.0) continue;
      list.push({ x: xDash, z: 54.4, w: 2.8, d: 0.14, color: '#E2E8F0' });
    }
    // North Logistics 2-Lane Corridor (Eastbound IN Z=-8.55, Westbound OUT Z=-5.45)
    for (let xDash = -16; xDash <= 68; xDash += 7) {
      list.push({ x: xDash, z: -7.0, w: 2.8, d: 0.14, color: '#E2E8F0' });
    }
    // North logistics corridor border curbs (Z=-10.4 & Z=-3.3)
    list.push({ x: 26, z: -10.4, w: 94, d: 0.12, color: '#FACC15' });
    list.push({ x: 26, z: -3.3, w: 94, d: 0.12, color: '#FACC15' });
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
    // Gate approach lane dividers outside west gate (separating Truck IN 28.8, Truck OUT 34.4, Staff 43.4)
    list.push({ x: -34.5, z: 31.6, w: 7.0, d: 0.18, color: '#FACC15' });
    list.push({ x: -34.5, z: 38.8, w: 7.0, d: 0.2, color: '#FACC15' });
    list.push({ x: -34.5, z: 43.4, w: 5.5, d: 0.12, color: '#E2E8F0' });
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
    // West RM truck staging wheel stops (North-South bays along West fence)
    list.push({ x: -27.8, z: -1.3, w: 2.6, d: 0.26 });
    list.push({ x: -23.8, z: -1.3, w: 2.6, d: 0.26 });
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
  const truckInGateArmRef = useRef<THREE.Group>(null);
  const truckOutGateArmRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const truckTime = getVisualTruckTime();
    const rm = evalRmTruckState(truckTime);
    const fg = evalFgTruckState(truckTime);
    if (truckInGateArmRef.current) {
      truckInGateArmRef.current.rotation.x =
        Math.max(rm.entryGateOpenRatio, fg.entryGateOpenRatio) * 1.32;
    }
    if (truckOutGateArmRef.current) {
      truckOutGateArmRef.current.rotation.x =
        Math.max(rm.exitGateOpenRatio, fg.exitGateOpenRatio) * 1.32;
    }
  });

  return (
    <group name="main-gate-complex">
      {/* Steel Overhead Portal Gantry spanning 3 segregated lanes (Z=26.2..46.8) */}
      <group position={[-30.8, 0, 36.5]}>
        {[-10.3, 2.3, 10.3].map((zOff) => (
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
          <boxGeometry args={[0.68, 1.32, 21.0]} />
          <meshStandardMaterial color="#0F172A" metalness={0.45} roughness={0.35} />
        </mesh>
        <mesh position={[0, 4.78, 0]}>
          <boxGeometry args={[0.72, 0.08, 21.06]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#FBBF24"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>
        {/* Portal signage both outside (West) and inside (East) */}
        <mesh position={[-0.36, 5.45, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[12.4, 1.1]} />
          <meshBasicMaterial map={portalTex} />
        </mesh>
        <mesh position={[0.36, 5.45, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[12.4, 1.1]} />
          <meshBasicMaterial map={portalTex} />
        </mesh>
      </group>

      {/* Concrete Lane Splitter Island between Truck IN (Z=28.8) & Truck OUT (Z=34.4) holding Entry Boom Gate */}
      <group position={[-27.8, 0, 31.6]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[5.2, 0.16, 0.7]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[5.26, 0.08, 0.76]} />
          <meshStandardMaterial color="#FACC15" roughness={0.55} />
        </mesh>
        {/* Entry Boom Gate (spans Lane 1 Truck IN north toward Z=26.2) */}
        <group position={[-2.0, 0, -0.05]}>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.4, 1.12, 0.4]} />
            <meshStandardMaterial color="#16A34A" roughness={0.36} metalness={0.25} />
          </mesh>
          <group ref={truckInGateArmRef} position={[0, 0.96, -0.16]} userData={{ dynamic: true }}>
            <mesh position={[0, 0, -2.5]}>
              <boxGeometry args={[0.09, 0.11, 5.0]} />
              <meshStandardMaterial color="#EF4444" roughness={0.38} />
            </mesh>
            {[-0.8, -1.9, -3.0, -4.1].map((zOff) => (
              <mesh key={zOff} position={[0, 0, zOff]}>
                <boxGeometry args={[0.1, 0.12, 0.44]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* Raised Concrete Center Median Island & Pos Satpam · Food Defense (between Truck OUT & Staff Lane) */}
      <group position={[-27.8, 0, 38.8]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[5.8, 0.16, 3.0]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
        </mesh>
        {/* Guardhouse body */}
        <mesh position={[0.2, 1.38, 0]}>
          <boxGeometry args={[3.2, 2.45, 2.5]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.48} metalness={0.06} />
        </mesh>
        <mesh position={[0.2, 0.58, 0]}>
          <boxGeometry args={[3.24, 0.84, 2.54]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        {/* Wrap tinted security observation windows */}
        <mesh position={[0.2, 1.66, 1.26]}>
          <boxGeometry args={[2.5, 0.94, 0.04]} />
          <meshStandardMaterial color="#0F172A" roughness={0.12} metalness={0.45} />
        </mesh>
        <mesh position={[0.2, 1.66, -1.26]}>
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
          <boxGeometry args={[4.4, 0.22, 3.5]} />
          <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.35} />
        </mesh>
        <mesh position={[0.1, 2.58, 0]}>
          <boxGeometry args={[4.44, 0.05, 3.54]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={1.5}
            toneMapped={false}
          />
        </mesh>
        {/* Pos Satpam sign facing West, East, and South */}
        <mesh position={[0.1, 3.16, 1.68]}>
          <planeGeometry args={[2.8, 0.7]} />
          <meshBasicMaterial map={gateSignTex} />
        </mesh>
        <mesh position={[0.1, 3.16, -1.68]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.8, 0.7]} />
          <meshBasicMaterial map={gateSignTex} />
        </mesh>
        {/* Area Bebas Rokok / Food Defense placard on east wall of guardhouse */}
        <mesh position={[1.83, 1.02, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.55, 0.39]} />
          <meshBasicMaterial map={smokeFreeTex} />
        </mesh>

        {/* Exit Boom Gate (North side of island, spans Lane 2 Truck OUT toward Z=31.95) */}
        <group position={[-2.0, 0, -1.45]}>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.42, 1.12, 0.42]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.36} metalness={0.25} />
          </mesh>
          <group ref={truckOutGateArmRef} position={[0, 0.96, -0.18]} userData={{ dynamic: true }}>
            <mesh position={[0, 0, -2.65]}>
              <boxGeometry args={[0.09, 0.11, 5.3]} />
              <meshStandardMaterial color="#EF4444" roughness={0.38} />
            </mesh>
            {[-0.85, -1.95, -3.05, -4.15, -5.0].map((zOff) => (
              <mesh key={zOff} position={[0, 0, zOff]}>
                <boxGeometry args={[0.1, 0.12, 0.44]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Staff Vehicle Lane Boom Gate (South side of island, Lane 3 Z=40.4..46.4) */}
        <group position={[-2.0, 0, 1.55]}>
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[0.42, 1.12, 0.42]} />
            <meshStandardMaterial color="#0284C7" roughness={0.36} metalness={0.25} />
          </mesh>
          <group position={[0, 0.96, 0.18]} rotation={[-0.04, 0, 0]}>
            <mesh position={[0, 0, 2.75]}>
              <boxGeometry args={[0.09, 0.11, 5.5]} />
              <meshStandardMaterial color="#EF4444" roughness={0.38} />
            </mesh>
            {[0.8, 1.9, 3.0, 4.1, 5.1].map((zOff) => (
              <mesh key={zOff} position={[0, 0, zOff]}>
                <boxGeometry args={[0.1, 0.12, 0.44]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.32} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* Recessed Blue-Grated Tire-Wash / Disinfection Pit strictly on Lane 1 (Heavy Truck IN, Z=28.8) */}
      <group position={[-27.2, 0, 28.8]}>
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
      {/* Main raised steel diamond-treadplate weigh deck (X: -20.2..-16.8, Z: 10.5..20.5) */}
      <group position={[-18.5, 0, 15.5]}>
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

      {/* Digital LED Weight Readout Display (West-South corner, clear of East exit lane) */}
      <group position={[-22.2, 0, 21.8]} rotation={[0, -0.35, 0]}>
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

      {/* Compact Pos Timbang Operator Cabin (West side of relocated deck) */}
      <group position={[-23.0, 0, 15.5]}>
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

      {/* Car Parking Signpost — placed cleanly on side divider (never blocking vehicle entry) */}
      <group position={[13.3, 0, 57.6]}>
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

      {/* Motorcycle Parking Signpost — placed cleanly on side divider (never blocking entry) */}
      <group position={[8.5, 0, 57.6]}>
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

/**
 * Raised concrete pedestrian sidewalks (Y=0.10m) with instanced Safety Yellow handrails & 2 Zebra Crosswalks.
 * Designed so car & motorcycle parking entries along South Road (Z=56.2..58.1) are 100% OPEN and unobstructed:
 * pedestrians walk behind wheel-stops along Rear Sidewalk (Z=64.5) -> Central Pedestrian Spine (X=11.0)
 * -> Main Zebra Crosswalk (X=11.0, Z=54.4) -> Staff Entrance EXIT-08.
 */
function RaisedSidewalksAndCrosswalks() {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const zebraTex = useMemo(() => getZebraCrosswalkTexture(), []);

  const slabs: { x: number; z: number; w: number; d: number }[] = [
    // West sidewalk south from Pos Satpam pedestrian wicket (X=-27.8, Z=46.8..65.15 — clears Staff Lane 3)
    { x: -27.8, z: 55.975, w: 1.4, d: 18.35 },
    // Rear safe sidewalk BEHIND WWTP, Parkir Motor, Parkir Mobil & Front Flag Plaza (Z=64.5)
    { x: 12.85, z: 64.5, w: 81.3, d: 1.3 },
    // Central Pedestrian Spine between Parkir Motor (max X=7.5) & Parkir Mobil (min X=14.3)
    { x: 11.0, z: 60.4, w: 2.0, d: 7.4 },
    // Main Staff Entrance spur leading into EXIT-08 (clear of Bay 1 X=13.8)
    { x: 10.45, z: 48.3, w: 1.3, d: 8.6 },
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

    // East edge of west Pos Satpam sidewalk (protecting pedestrians from gate traffic)
    addRailRun(-27.15, 47.0, -27.15, 63.8);
    // West & East edges of Central Pedestrian Spine (separating walkers from Motor & Car bays)
    addRailRun(10.05, 56.9, 10.05, 63.8);
    addRailRun(11.95, 56.9, 11.95, 63.8);
    // Outer edges of EXIT-08 staff entrance spur (stopping clear of South Evac Spine Z=51.8)
    addRailRun(9.86, 44.8, 9.86, 51.0);
    addRailRun(11.04, 45.2, 11.04, 51.0);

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

      {/* 2 Crisp Zebra Crosswalks (never intersecting parking stalls) */}
      {/* 1. Main Staff Entrance Crosswalk (Central Pedestrian Spine X=11.0 -> EXIT-08) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[11.0, -0.008, 54.4]}>
        <planeGeometry args={[3.5, 2.6]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {/* 2. West Gate Staff Lane Crosswalk (Pos Satpam -> Raised West Sidewalk, Z=43.4) */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-27.8, -0.008, 43.4]}>
        <planeGeometry args={[5.8, 2.1]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  );
}

/**
 * Front Ceremonial Flagpole Plaza & Landscaped Front Gardens directly in front of the factory facade
 * (X=34.0, Z=48.0 — centered directly below the main factory facade signboard!).
 * Protocol per UU No. 24 Tahun 2009:
 * - Center pole (HIGHEST, 9.4 m): Bendera Negara Republik Indonesia (Merah Putih)
 * - Left pole (7.8 m): Bendera Perusahaan (Bu Rita Bakery)
 * - Right pole (7.8 m): Bendera K3
 */
function FlagpolePlanterIsland() {
  const flagIdTex = useMemo(() => getFlagTexture('indonesia'), []);
  const flagK3Tex = useMemo(() => getFlagTexture('k3'), []);
  const flagCorpTex = useMemo(() => getFlagTexture('corporate'), []);
  const monumentTex = useMemo(
    () =>
      getLabelTexture('PT BU RITA BAKERY INDONESIA', 'FSSC 22000 · GMP · HACCP · HALAL CERTIFIED', {
        bg: '#0F172A',
        fg: '#FFFFFF',
        subFg: '#FACC15',
        border: '#F59E0B',
        width: 512,
        height: 112,
        fontSize: 30,
        subFontSize: 17,
      }),
    []
  );

  const flagIdRef = useRef<THREE.Group>(null);
  const flagCorpRef = useRef<THREE.Group>(null);
  const flagK3Ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (flagCorpRef.current) flagCorpRef.current.rotation.y = 0.25 + Math.sin(t * 1.9) * 0.14;
    if (flagIdRef.current) flagIdRef.current.rotation.y = 0.25 + Math.sin(t * 2.1 + 1.1) * 0.14;
    if (flagK3Ref.current) flagK3Ref.current.rotation.y = 0.25 + Math.sin(t * 1.7 + 2.2) * 0.14;
  });

  // Indonesia (Merah Putih) is CENTER & TALLEST per UU No. 24 Tahun 2009
  const poles = [
    { x: -2.0, h: 7.8, flagW: 1.56, flagH: 1.04, tex: flagCorpTex, ref: flagCorpRef },
    { x: 0, h: 9.4, flagW: 1.84, flagH: 1.22, tex: flagIdTex, ref: flagIdRef },
    { x: 2.0, h: 7.8, flagW: 1.56, flagH: 1.04, tex: flagK3Tex, ref: flagK3Ref },
  ];

  return (
    <group name="front-campus-gardens-and-flags">
      {/* Flanking Front-of-House Green Gardens along South Facade (cleanly clearing EXIT-08, EXIT-09, EXIT-11) */}
      {[
        { x: 19.6, z: 48.0, w: 9.6, d: 4.4 },
        { x: 50.4, z: 48.0, w: 6.4, d: 4.4 },
        // Welcome green parks flanking staff parking along south side (zero odor, replacing old SW WWTP)
        { x: -19.4, z: 60.7, w: 12.6, d: 5.4 },
        { x: 53.4, z: 60.7, w: 9.2, d: 5.4 },
      ].map((g, i) => (
        <group key={i} position={[g.x, 0, g.z]}>
          <mesh position={[0, 0.07, 0]} receiveShadow>
            <boxGeometry args={[g.w, 0.14, g.d]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.82} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.148, 0]}>
            <planeGeometry args={[g.w - 0.5, g.d - 0.5]} />
            <meshStandardMaterial color="#5D9A54" roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Central Ceremonial Flagpole Plaza directly in front of main facade signboard (X=34.0, Z=48.0) */}
      <group name="campus-flagpole-island" position={[34.0, 0, 48.0]}>
        {/* Architectural stone plaza base */}
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[10.0, 0.16, 4.6]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.78} />
        </mesh>
        {/* Green landscaped lawn border inside plaza */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.168, 0]}>
          <planeGeometry args={[9.4, 4.0]} />
          <meshStandardMaterial color="#5D9A54" roughness={0.92} />
        </mesh>
        {/* Central ceremonial paving pad */}
        <mesh position={[0, 0.21, -0.25]}>
          <boxGeometry args={[6.4, 0.1, 2.4]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.72} />
        </mesh>
        {/* Low corporate monument wall facing South (toward main road & arriving visitors/staff) */}
        <group position={[0, 0.16, 1.65]}>
          <mesh position={[0, 0.54, 0]}>
            <boxGeometry args={[5.2, 1.08, 0.42]} />
            <meshStandardMaterial color="#1E293B" roughness={0.48} metalness={0.22} />
          </mesh>
          <mesh position={[0, 1.1, 0]}>
            <boxGeometry args={[5.28, 0.06, 0.48]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.35} />
          </mesh>
          {/* Front (South) & back (North) monument signage */}
          <mesh position={[0, 0.56, 0.22]}>
            <planeGeometry args={[4.8, 0.94]} />
            <meshBasicMaterial map={monumentTex} />
          </mesh>
          <mesh position={[0, 0.56, -0.22]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[4.8, 0.94]} />
            <meshBasicMaterial map={monumentTex} />
          </mesh>
        </group>

        {poles.map((p, idx) => (
          <group key={idx} position={[p.x, 0.26, -0.25]}>
            {/* Stepped concrete plinth */}
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.22, 0.3, 0.28, 12]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.75} />
            </mesh>
            {/* Tapered brushed stainless flagpole */}
            <mesh position={[0, p.h / 2, 0]}>
              <cylinderGeometry args={[0.045, 0.095, p.h, 12]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.22} />
            </mesh>
            {/* Golden finial sphere */}
            <mesh position={[0, p.h + 0.12, 0]}>
              <sphereGeometry args={[0.13, 10, 8]} />
              <meshStandardMaterial color="#F59E0B" metalness={0.85} roughness={0.22} />
            </mesh>
            {/* Gently waving banner flag */}
            <group ref={p.ref} position={[0.06, p.h - p.flagH * 0.58, 0]} userData={{ dynamic: true }}>
              <mesh position={[p.flagW / 2, 0, 0]}>
                <planeGeometry args={[p.flagW, p.flagH]} />
                <meshStandardMaterial map={p.tex} side={THREE.DoubleSide} roughness={0.75} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

/**
 * Wastewater Treatment Plant (WWTP / IPAL) located in the NORTHWEST Rear/Downwind Compound
 * (X: -2.0..11.4, Z: -16.4..-10.6 — only 10.6 m from the production hall for short gravity drainage,
 * > 68 m away from all staff parking & canteen for zero odor, and > 21 m downwind/west of WTP Bay 3).
 */
function WwtpPlant() {
  const wwtpSignTex = useMemo(
    () =>
      getLabelTexture('WWTP / IPAL', 'PENGOLAHAN AIR LIMBAH · BAKU MUTU KLHK', {
        bg: '#0F172A',
        fg: '#4ADE80',
        subFg: '#E2E8F0',
        border: '#22C55E',
        width: 512,
        height: 112,
        fontSize: 34,
        subFontSize: 17,
      }),
    []
  );
  const greaseTex = useMemo(
    () =>
      getLabelTexture('GREASE TRAP', 'EKUALISASI', {
        bg: '#1E293B',
        fg: '#FACC15',
        subFg: '#CBD5E1',
        width: 256,
        height: 64,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );
  const aerasiTex = useMemo(
    () =>
      getLabelTexture('BIO-AERASI', 'BLOWER O2', {
        bg: '#0C4A6E',
        fg: '#38BDF8',
        subFg: '#E0F2FE',
        width: 256,
        height: 64,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );
  const clarifierTex = useMemo(
    () =>
      getLabelTexture('CLARIFIER', 'EFFLUENT KLHK', {
        bg: '#064E3B',
        fg: '#34D399',
        subFg: '#D1FAE5',
        width: 256,
        height: 64,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );

  return (
    <group name="wwtp-plant" position={[4.7, 0, -13.5]}>
      {/* Raised Concrete Compound Slab (13.4 m x 5.8 m) */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[13.4, 0.16, 5.8]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
      </mesh>
      {/* Green environmental accent curb facing South (North Service Road) */}
      <mesh position={[0, 0.168, 2.82]}>
        <boxGeometry args={[13.4, 0.02, 0.16]} />
        <meshStandardMaterial color="#16A34A" roughness={0.5} />
      </mesh>

      {/* 1. Grease Trap & Equalization Basin (East side, closest to production drains) */}
      <group position={[4.2, 0.16, -0.2]}>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[3.0, 1.44, 3.6]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.78} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.38, 0]}>
          <planeGeometry args={[2.65, 3.25]} />
          <meshStandardMaterial color="#78716C" roughness={0.28} metalness={0.18} />
        </mesh>
        {[-0.55, 0.55].map((bx, i) => (
          <mesh key={i} position={[bx, 1.4, 0]}>
            <boxGeometry args={[0.08, 0.12, 3.28]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 1.47, 1.35]}>
          <boxGeometry args={[2.9, 0.06, 0.65]} />
          <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.42} />
        </mesh>
        <mesh position={[0, 1.0, 1.82]}>
          <planeGeometry args={[1.9, 0.48]} />
          <meshBasicMaterial map={greaseTex} />
        </mesh>
      </group>

      {/* 2. Aerobic Bio-Reactor / Aeration Basin (Center) */}
      <group position={[0.4, 0.16, -0.2]}>
        <mesh position={[0, 0.82, 0]}>
          <boxGeometry args={[3.8, 1.64, 3.8]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.78} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.58, 0]}>
          <planeGeometry args={[3.44, 3.44]} />
          <meshStandardMaterial color="#0EA5E9" roughness={0.22} metalness={0.25} />
        </mesh>
        {[-0.95, 0, 0.95].map((az, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.6, az]}>
            <planeGeometry args={[3.0, 0.22]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.72} />
          </mesh>
        ))}
        <mesh position={[0, 1.68, 0]}>
          <boxGeometry args={[3.86, 0.08, 0.68]} />
          <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.38} />
        </mesh>
        {[-0.32, 0.32].map((rz, i) => (
          <mesh key={i} position={[0, 2.22, rz]}>
            <boxGeometry args={[3.86, 0.05, 0.05]} />
            <meshStandardMaterial color="#FACC15" roughness={0.38} />
          </mesh>
        ))}
        <mesh position={[0, 1.05, 1.92]}>
          <planeGeometry args={[1.9, 0.48]} />
          <meshBasicMaterial map={aerasiTex} />
        </mesh>
      </group>

      {/* 3. Circular Secondary Clarifier Tank with Scraper Bridge (West-Center) */}
      <group position={[-3.45, 0.16, -0.2]}>
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[1.72, 1.72, 1.7, 20]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.76} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.64, 0]}>
          <circleGeometry args={[1.56, 20]} />
          <meshStandardMaterial color="#14B8A6" roughness={0.18} metalness={0.28} />
        </mesh>
        <mesh position={[0, 1.7, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.28, 12]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.82, 0]}>
          <boxGeometry args={[3.48, 0.1, 0.46]} />
          <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.36} />
        </mesh>
        <mesh position={[0, 2.25, 0.22]}>
          <boxGeometry args={[3.48, 0.045, 0.045]} />
          <meshStandardMaterial color="#FACC15" roughness={0.38} />
        </mesh>
        <mesh position={[0, 2.25, -0.22]}>
          <boxGeometry args={[3.48, 0.045, 0.045]} />
          <meshStandardMaterial color="#FACC15" roughness={0.38} />
        </mesh>
        <mesh position={[0, 1.05, 1.75]}>
          <planeGeometry args={[1.9, 0.48]} />
          <meshBasicMaterial map={clarifierTex} />
        </mesh>
      </group>

      {/* 4. Blower Skid, Chemical Dosing & WWTP Control Panel (West end) */}
      <group position={[-5.75, 0.16, -0.2]}>
        {[-0.85, 0.0].map((bz, i) => (
          <mesh key={i} position={[0, 0.42, bz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.26, 0.26, 0.86, 12]} />
            <meshStandardMaterial color="#0284C7" metalness={0.45} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 0.55, 1.15]}>
          <cylinderGeometry args={[0.36, 0.36, 1.1, 12]} />
          <meshStandardMaterial color="#FACC15" roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.95, 2.0]}>
          <boxGeometry args={[0.8, 1.5, 0.48]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.32, 2.26]}>
          <boxGeometry args={[0.42, 0.24, 0.03]} />
          <meshStandardMaterial
            color="#22C55E"
            emissive="#22C55E"
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 5. Effluent Biological Indicator Pond (South-East strip facing service road) */}
      <group position={[2.2, 0.16, 2.22]}>
        <mesh position={[0, 0.24, 0]}>
          <boxGeometry args={[5.4, 0.48, 0.9]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.46, 0]}>
          <planeGeometry args={[5.05, 0.62]} />
          <meshStandardMaterial color="#34D399" roughness={0.15} metalness={0.22} />
        </mesh>
      </group>

      {/* Interconnecting Process Pipes between Grease Trap -> Aerasi -> Clarifier */}
      <mesh position={[2.35, 1.15, -0.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 10]} />
        <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[-1.58, 1.22, -0.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 10]} />
        <meshStandardMaterial color="#0284C7" metalness={0.55} roughness={0.32} />
      </mesh>

      {/* Flush underground wastewater gravity trench & inspection manholes crossing north service road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.2, 0.008, 8.2]}>
        <planeGeometry args={[0.45, 10.6]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.65} />
      </mesh>
      {[3.4, 11.4].map((mz, i) => (
        <mesh key={i} position={[4.2, 0.014, mz]}>
          <cylinderGeometry args={[0.38, 0.38, 0.02, 14]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.55} />
        </mesh>
      ))}

      {/* Perimeter Safety Fence (West, East, North; South has vacuum truck access gate facing service road) */}
      {[
        { x: -6.65, z: 0, w: 0.06, d: 5.7 },
        { x: 6.65, z: 0, w: 0.06, d: 5.7 },
        { x: 0, z: -2.85, w: 13.3, d: 0.06 },
        { x: -4.4, z: 2.85, w: 4.5, d: 0.06 },
        { x: 4.4, z: 2.85, w: 4.5, d: 0.06 },
      ].map((f, i) => (
        <mesh key={i} position={[f.x, 0.72, f.z]}>
          <boxGeometry args={[f.w, 1.12, f.d]} />
          <meshStandardMaterial color="#475569" transparent opacity={0.32} roughness={0.55} />
        </mesh>
      ))}

      {/* Prominent WWTP / IPAL Signboard facing South (towards building & camera) and North */}
      <group position={[0, 0, 2.88]}>
        <mesh position={[-1.6, 1.45, 0]}>
          <cylinderGeometry args={[0.05, 0.055, 2.9, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[1.6, 1.45, 0]}>
          <cylinderGeometry args={[0.05, 0.055, 2.9, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, 2.7, 0]}>
          <boxGeometry args={[3.8, 0.88, 0.08]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0, 2.7, 0.048]}>
          <planeGeometry args={[3.68, 0.8]} />
          <meshBasicMaterial map={wwtpSignTex} />
        </mesh>
        <mesh position={[0, 2.7, -0.048]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.68, 0.8]} />
          <meshBasicMaterial map={wwtpSignTex} />
        </mesh>
      </group>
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
    [-24.5, 25.6, 0],
    [-24.5, 47.4, Math.PI / 2],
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
      <group position={[-25.8, 0, -2.9]}>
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-27.8, -0.011, 10.2]}>
        <planeGeometry args={[3.2, 0.64]} />
        <meshBasicMaterial map={rm1PadTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-23.8, -0.011, 10.2]}>
        <planeGeometry args={[3.2, 0.64]} />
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

      {/* Asphalt ONE WAY / Segregated Directional Arrows */}
      {/* Lane 1: Truck IN (Z=28.8 East -> Weighbridge North) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-23.8, -0.011, 28.8]}>
        <planeGeometry args={[3.2, 1.5]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-18.5, -0.011, 24.8]}>
        <planeGeometry args={[2.6, 1.3]} />
        <meshBasicMaterial map={plainArrowTex} transparent depthWrite={false} />
      </mesh>
      {/* Lane 2: Truck OUT (West Exit Return X=-13.0 South -> Z=34.4 West) */}
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[-13.0, -0.011, 22.0]}>
        <planeGeometry args={[2.8, 1.4]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[-22.0, -0.011, 34.4]}>
        <planeGeometry args={[3.2, 1.5]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      {/* South Staff Boulevard (2-way staff vehicles, zero trucks) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, -0.011, 54.4]}>
        <planeGeometry args={[3.0, 1.4]} />
        <meshBasicMaterial map={plainArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[34, -0.011, 54.4]}>
        <planeGeometry args={[3.0, 1.4]} />
        <meshBasicMaterial map={plainArrowTex} transparent depthWrite={false} />
      </mesh>
      {/* North Logistics 2-Lane Corridor (Eastbound IN Z=-8.55, Westbound OUT Z=-5.45) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[15, -0.011, -8.55]}>
        <planeGeometry args={[3.0, 1.3]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[15, -0.011, -5.45]}>
        <planeGeometry args={[3.0, 1.3]} />
        <meshBasicMaterial map={oneWayArrowTex} transparent depthWrite={false} />
      </mesh>
      {/* East Road bidirectional indicator */}
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[71.2, -0.011, 4.0]}>
        <planeGeometry args={[2.8, 1.4]} />
        <meshBasicMaterial map={plainArrowTex} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[71.2, -0.011, 24.0]}>
        <planeGeometry args={[2.8, 1.4]} />
        <meshBasicMaterial map={plainArrowTex} transparent depthWrite={false} />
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
  // North exterior evacuation footpath (Z = -2.6, X = 2.1..61.8) serving EXIT-01..04 & EXIT-10 -> TK-02 ([65.0, 0, -3.5])
  { id: 'ext-evac-n-main', x: 31.95, z: -2.6, len: 59.7, wid: 0.85, rotY: 0 },
  // Door spurs from EXIT-01..04 & EXIT-10 into North footpath
  { id: 'ext-evac-ex1', x: 2.1, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex2', x: 15.7, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex10', x: 33.5, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex3', x: 41.2, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  { id: 'ext-evac-ex4', x: 55.0, z: -1.4, len: 2.4, wid: 0.8, rotY: Math.PI / 2 },
  // South-East exterior footpath serving EXIT-07 & EXIT-06 -> TK-01 ([69.0, 0, 47.5])
  { id: 'ext-evac-ex7-s', x: 54.9, z: 45.7, len: 3.6, wid: 0.85, rotY: -Math.PI / 2 },
  { id: 'ext-evac-se-spine', x: 60.2, z: 47.5, len: 10.6, wid: 0.85, rotY: 0 },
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
    <group position={[34, signY, 44.28]} userData={{ dynamic: true }}>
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
      <StaticMeshBatcher name="batched-exterior-site">
        {/* Outer Campus Lawn Backdrop (Y=-0.05, zero z-fighting with paved asphalt) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[26, -0.05, 24.25]}>
          <planeGeometry args={[160, 132]} />
          <meshStandardMaterial color="#7FAE73" roughness={0.95} />
        </mesh>

        {/* Crisp Paved Asphalt Campus Yard (X: -31..83, Z: -18.5..67) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[26, -0.025, 24.25]} receiveShadow>
          <planeGeometry args={[114, 85.5]} />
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

        {/* West 3-Lane Segregated Approach Road Extension (X: -39..-31, Z: 26..47) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-35, -0.024, 36.5]} receiveShadow>
          <planeGeometry args={[8.4, 21.0]} />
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

        {/* Subtle South Parking Buffer Grass Strip inside South Fence (behind rear sidewalk Z=64.5) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[26, -0.019, 66.0]}>
          <planeGeometry args={[110, 1.8]} />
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

        {/* 3 Flagpoles in Front Ceremonial Plaza (Indonesia center & tallest) */}
        <FlagpolePlanterIsland />

        {/* Wastewater Treatment Plant (WWTP / IPAL) in Northwest Downwind Zone */}
        <WwtpPlant />

        {/* Cooling Tower, Maintenance Workshop, Rear Waste TPS, Musholah & Smoking Area */}
        <CampusSupportFacilities />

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
          position={[65.0, 0, -3.5]}
          padSize={[6.5, 4.5]}
          signOffset={[0, -2.45]}
          signRotY={0}
        />
        {EXTERIOR_EVAC_PATHS.map((seg) => (
          <ExteriorEvacFootpath key={seg.id} seg={seg} />
        ))}
      </StaticMeshBatcher>

      {/* Bold Architectural Facade Sign (dynamic Y when cutaway toggles) */}
      <ArchitecturalFacadeSign />
    </group>
  );
}
