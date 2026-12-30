import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  advanceVisualTruckTime,
  evalFgTruckState,
  evalRmTruckState,
  WHEEL_RADIUS,
  type TruckKinematicState,
} from '../../sim/logistics';
import { useBakeryStore } from '../../store';
import { getTruckLiveryTexture } from '../facilities/sceneTextures';
import { getDiamondTreadplatePbr } from '../pbrTextures';

interface ForkliftLoop {
  id: string;
  waypoints: [number, number][];
  speedMps: number;
  pauseSec: number;
  phaseOffset: number;
  variant: 'rm_forklift' | 'rm_pallet_jack' | 'fg_pallet_jack';
  palletColor: string;
}

const MATERIAL_HANDLERS: ForkliftLoop[] = [
  // RM-FL-01: Dock RM-1 <-> Dry RM Racks (active unloading)
  {
    id: 'RM-FL-01',
    waypoints: [
      [1.2, 11.0],
      [3.6, 11.0],
      [3.6, 8.8],
      [4.5, 8.8],
    ],
    speedMps: 1.35,
    pauseSec: 2.2,
    phaseOffset: 0,
    variant: 'rm_forklift',
    palletColor: '#FDE68A',
  },
  // RM-PJ-02: RM Racks <-> Rapid Roll Roti (Z=5.2) <-> Rapid Roll Bakpao (Z=21.8)
  {
    id: 'RM-PJ-02',
    waypoints: [
      [11.8, 11.8],
      [11.8, 5.2],
      [13.1, 5.2],
      [11.8, 5.2],
      [11.8, 21.8],
      [13.1, 21.8],
    ],
    speedMps: 1.25,
    pauseSec: 1.8,
    phaseOffset: 6.5,
    variant: 'rm_pallet_jack',
    palletColor: '#FED7AA',
  },
  // FG-PJ-01: R17 Staging <-> FG Ambient Rack <-> Dock FG-1
  {
    id: 'FG-PJ-01',
    waypoints: [
      [56.6, 14.0],
      [56.6, 9.2],
      [57.8, 9.2],
      [57.8, 14.0],
      [59.0, 14.0],
    ],
    speedMps: 1.2,
    pauseSec: 2.0,
    phaseOffset: 3.0,
    variant: 'fg_pallet_jack',
    palletColor: '#C28B55',
  },
  // FG-PJ-02: B11 Staging <-> FG Freezer <-> Dock FG-2
  {
    id: 'FG-PJ-02',
    waypoints: [
      [56.6, 26.6],
      [56.6, 23.0],
      [58.1, 23.0],
      [58.1, 26.6],
      [59.0, 26.6],
    ],
    speedMps: 1.2,
    pauseSec: 2.2,
    phaseOffset: 9.0,
    variant: 'fg_pallet_jack',
    palletColor: '#93C5FD',
  },
];

interface CompiledLoop extends ForkliftLoop {
  segLens: number[];
  totalLen: number;
  cycleSec: number;
}

function compileLoop(loop: ForkliftLoop): CompiledLoop {
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < loop.waypoints.length - 1; i++) {
    const len = Math.hypot(
      loop.waypoints[i + 1][0] - loop.waypoints[i][0],
      loop.waypoints[i + 1][1] - loop.waypoints[i][1]
    );
    segLens.push(len);
    totalLen += len;
  }
  const travelDur = totalLen / loop.speedMps;
  return {
    ...loop,
    segLens,
    totalLen,
    cycleSec: (travelDur + loop.pauseSec) * 2,
  };
}

function sampleLoop(
  loop: CompiledLoop,
  t: number
): { x: number; z: number; rotY: number; carrying: boolean; moving: boolean } {
  const half = loop.cycleSec * 0.5;
  const travelDur = loop.totalLen / loop.speedMps;
  const local = (((t + loop.phaseOffset) % loop.cycleSec) + loop.cycleSec) % loop.cycleSec;
  let dist = 0;
  let forward = true;
  let moving = false;

  if (local < travelDur) {
    dist = local * loop.speedMps;
    forward = true;
    moving = true;
  } else if (local < half) {
    dist = loop.totalLen;
    forward = true;
    moving = false;
  } else if (local < half + travelDur) {
    dist = loop.totalLen - (local - half) * loop.speedMps;
    forward = false;
    moving = true;
  } else {
    dist = 0;
    forward = false;
    moving = false;
  }

  let acc = 0;
  for (let i = 0; i < loop.segLens.length; i++) {
    const segLen = loop.segLens[i];
    if (dist <= acc + segLen || i === loop.segLens.length - 1) {
      const a = loop.waypoints[i];
      const b = loop.waypoints[i + 1];
      const u = Math.max(0, Math.min(1, (dist - acc) / Math.max(1e-5, segLen)));
      const x = a[0] + (b[0] - a[0]) * u;
      const z = a[1] + (b[1] - a[1]) * u;
      const dx = forward ? b[0] - a[0] : a[0] - b[0];
      const dz = forward ? b[1] - a[1] : a[1] - b[1];
      return { x, z, rotY: -Math.atan2(dz, dx), carrying: forward, moving };
    }
    acc += segLen;
  }
  return { x: loop.waypoints[0][0], z: loop.waypoints[0][1], rotY: 0, carrying: true, moving: false };
}

/** Animated industrial electric forklift or pallet jack (+ optional pallet load) */
function MaterialHandlerVehicle({
  loop,
  setGroupRef,
  setCargoRef,
  setBeaconRef,
}: {
  loop: CompiledLoop;
  setGroupRef: (el: THREE.Group | null) => void;
  setCargoRef: (el: THREE.Group | null) => void;
  setBeaconRef: (el: THREE.Mesh | null) => void;
}) {
  const isForklift = loop.variant === 'rm_forklift';
  const bodyColor = isForklift ? '#F59E0B' : loop.variant === 'rm_pallet_jack' ? '#D97706' : '#0284C7';

  return (
    <group ref={setGroupRef} name={`handler-${loop.id}`}>
      {isForklift ? (
        <group>
          {/* Main yellow electric forklift body */}
          <mesh position={[-0.25, 0.42, 0]}>
            <boxGeometry args={[1.18, 0.56, 0.92]} />
            <meshStandardMaterial color={bodyColor} roughness={0.38} metalness={0.22} />
          </mesh>
          {/* Counterweight rear */}
          <mesh position={[-0.78, 0.52, 0]}>
            <boxGeometry args={[0.32, 0.68, 0.94]} />
            <meshStandardMaterial color="#1E293B" roughness={0.55} metalness={0.35} />
          </mesh>
          {/* Overhead ROPS safety cage posts + roof */}
          {[
            [-0.65, -0.38],
            [-0.65, 0.38],
            [0.2, -0.38],
            [0.2, 0.38],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 1.16, pz]}>
              <boxGeometry args={[0.06, 1.02, 0.06]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[-0.22, 1.69, 0]}>
            <boxGeometry args={[0.98, 0.06, 0.86]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Flashing amber safety beacon on roof */}
          <mesh ref={setBeaconRef} position={[-0.55, 1.81, 0]}>
            <cylinderGeometry args={[0.07, 0.08, 0.14, 10]} />
            <meshStandardMaterial
              color="#FDE047"
              emissive="#F59E0B"
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
          {/* Seated APD operator silhouette */}
          <mesh position={[-0.26, 0.94, 0]}>
            <cylinderGeometry args={[0.15, 0.13, 0.44, 8]} />
            <meshStandardMaterial color="#E5E7EB" roughness={0.68} />
          </mesh>
          <mesh position={[-0.26, 1.28, 0]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#E5B893" roughness={0.68} />
          </mesh>
          <mesh position={[-0.26, 1.33, 0]}>
            <sphereGeometry args={[0.135, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#FACC15" roughness={0.5} />
          </mesh>
          {/* Vertical mast & twin forks (+X forward) */}
          {[-0.24, 0.24].map((mz, idx) => (
            <group key={idx}>
              <mesh position={[0.42, 0.95, mz]}>
                <boxGeometry args={[0.09, 1.72, 0.09]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
              </mesh>
              <mesh position={[0.88, 0.12, mz]}>
                <boxGeometry args={[0.92, 0.05, 0.11]} />
                <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.32} />
              </mesh>
            </group>
          ))}
          {/* 4 wheels */}
          {[
            [-0.58, -0.44],
            [-0.58, 0.44],
            [0.2, -0.44],
            [0.2, 0.44],
          ].map(([wx, wz], idx) => (
            <mesh key={idx} position={[wx, 0.22, wz]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.14, 10]} />
              <meshStandardMaterial color="#0F172A" roughness={0.86} />
            </mesh>
          ))}
        </group>
      ) : (
        <group>
          {/* Walk-behind Electric Pallet Jack */}
          <mesh position={[-0.36, 0.28, 0]}>
            <boxGeometry args={[0.56, 0.42, 0.68]} />
            <meshStandardMaterial color={bodyColor} roughness={0.38} metalness={0.25} />
          </mesh>
          <mesh position={[-0.58, 0.62, 0]} rotation={[0, 0, 0.25]}>
            <cylinderGeometry args={[0.03, 0.035, 0.72, 8]} />
            <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.38} />
          </mesh>
          <mesh position={[-0.68, 0.96, 0]}>
            <boxGeometry args={[0.08, 0.06, 0.36]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          {/* Flashing safety beacon */}
          <mesh ref={setBeaconRef} position={[-0.36, 0.56, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.1, 8]} />
            <meshStandardMaterial
              color="#FEF08A"
              emissive="#F59E0B"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
          {/* Twin pallet forks (+X forward) */}
          {[-0.2, 0.2].map((fz, idx) => (
            <mesh key={idx} position={[0.38, 0.07, fz]}>
              <boxGeometry args={[0.98, 0.05, 0.14]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* Cargo pallet load (shown on loaded forward trips) */}
      <group ref={setCargoRef} position={[isForklift ? 0.92 : 0.44, isForklift ? 0.15 : 0.1, 0]}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.88, 0.1, 0.78]} />
          <meshStandardMaterial color="#1D4ED8" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <boxGeometry args={[0.78, 0.52, 0.68]} />
          <meshStandardMaterial color={loop.palletColor} roughness={0.68} />
        </mesh>
      </group>
    </group>
  );
}

/** Detailed live moving 3D box truck (rear bumper pivot at [0,0,0], cab faces +X when rotY=0) */
function MovingTruckMesh({
  variant,
  groupRef,
  bodyRef,
  steerWheelRefs,
  rollWheelRefs,
  dockPlateRef,
  brakeRefs,
  reverseRefs,
  leftSignalRefs,
  rightSignalRefs,
}: {
  variant: 'rm' | 'cold_chain';
  groupRef: React.RefObject<THREE.Group | null>;
  bodyRef: React.RefObject<THREE.Group | null>;
  steerWheelRefs: React.RefObject<(THREE.Group | null)[]>;
  rollWheelRefs: React.RefObject<(THREE.Group | null)[]>;
  dockPlateRef: React.RefObject<THREE.Mesh | null>;
  brakeRefs: React.RefObject<(THREE.MeshStandardMaterial | null)[]>;
  reverseRefs: React.RefObject<(THREE.MeshStandardMaterial | null)[]>;
  leftSignalRefs: React.RefObject<(THREE.MeshStandardMaterial | null)[]>;
  rightSignalRefs: React.RefObject<(THREE.MeshStandardMaterial | null)[]>;
}) {
  const liveryTex = useMemo(() => getTruckLiveryTexture(variant), [variant]);
  const treadplatePbr = useMemo(() => getDiamondTreadplatePbr(2, 4), []);
  const isCold = variant === 'cold_chain';
  const cabColor = isCold ? '#F8FAFC' : '#1D4ED8';
  const cabAccent = isCold ? '#0284C7' : '#F59E0B';
  // Rear tandem axles (0..3) and front Ackermann steer axle (4..5)
  const wheelCoords: [number, number, number][] = [
    [1.85, WHEEL_RADIUS, -1.08],
    [1.85, WHEEL_RADIUS, 1.08],
    [3.05, WHEEL_RADIUS, -1.08],
    [3.05, WHEEL_RADIUS, 1.08],
    [8.25, WHEEL_RADIUS, -1.08],
    [8.25, WHEEL_RADIUS, 1.08],
  ];

  const setBrakeMat = (idx: number) => (el: THREE.MeshStandardMaterial | null) => {
    if (brakeRefs.current) brakeRefs.current[idx] = el;
  };
  const setReverseMat = (idx: number) => (el: THREE.MeshStandardMaterial | null) => {
    if (reverseRefs.current) reverseRefs.current[idx] = el;
  };
  const setLeftSignalMat = (idx: number) => (el: THREE.MeshStandardMaterial | null) => {
    if (leftSignalRefs.current) leftSignalRefs.current[idx] = el;
  };
  const setRightSignalMat = (idx: number) => (el: THREE.MeshStandardMaterial | null) => {
    if (rightSignalRefs.current) rightSignalRefs.current[idx] = el;
  };

  return (
    <group ref={groupRef} name={`live-truck-${variant}`}>
      {/* Dock leveler steel bridge plate (visible only when docked flush) */}
      <mesh ref={dockPlateRef} position={[-0.25, 0.92, 0]}>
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

      {/* Suspended chassis + cargo + cab pivoting smoothly around wheelbase midpoint [5.35, 0.46, 0] */}
      <group ref={bodyRef} position={[5.35, WHEEL_RADIUS, 0]}>
        <group position={[-5.35, -WHEEL_RADIUS, 0]}>
          {/* Chassis rails */}
          <mesh position={[4.5, 0.72, -0.52]}>
            <boxGeometry args={[8.8, 0.22, 0.14]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.5} />
          </mesh>
          <mesh position={[4.5, 0.72, 0.52]}>
            <boxGeometry args={[8.8, 0.22, 0.14]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.5} />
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

          {/* Left & Right Livery */}
          <mesh position={[3.5, 2.32, 1.238]}>
            <planeGeometry args={[6.82, 2.42]} />
            <meshStandardMaterial map={liveryTex} roughness={0.42} metalness={0.05} />
          </mesh>
          <mesh position={[3.5, 2.32, -1.238]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[6.82, 2.42]} />
            <meshStandardMaterial map={liveryTex} roughness={0.42} metalness={0.05} />
          </mesh>

          {/* Rear frame, brake taillights, white reverse lights & amber turn/hazard blinkers */}
          <mesh position={[-0.02, 2.32, 0]}>
            <boxGeometry args={[0.06, 2.52, 2.42]} />
            <meshStandardMaterial color="#334155" roughness={0.7} metalness={0.3} />
          </mesh>
          {[-0.96, 0.96].map((tz, i) => (
            <mesh key={`brake-${i}`} position={[-0.06, 1.18, tz]}>
              <boxGeometry args={[0.05, 0.14, 0.34]} />
              <meshStandardMaterial
                ref={setBrakeMat(i)}
                color="#FCA5A5"
                emissive="#EF4444"
                emissiveIntensity={0.7}
                toneMapped={false}
              />
            </mesh>
          ))}
          {[-0.6, 0.6].map((rz, i) => (
            <mesh key={`rev-${i}`} position={[-0.06, 1.18, rz]}>
              <boxGeometry args={[0.05, 0.12, 0.22]} />
              <meshStandardMaterial
                ref={setReverseMat(i)}
                color="#E2E8F0"
                emissive="#FFFFFF"
                emissiveIntensity={0}
                toneMapped={false}
              />
            </mesh>
          ))}
          {/* Rear left (-Z) & right (+Z) amber turn/hazard blinkers */}
          <mesh position={[-0.06, 1.18, -1.16]}>
            <boxGeometry args={[0.05, 0.14, 0.12]} />
            <meshStandardMaterial
              ref={setLeftSignalMat(0)}
              color="#FDE68A"
              emissive="#F59E0B"
              emissiveIntensity={0}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[-0.06, 1.18, 1.16]}>
            <boxGeometry args={[0.05, 0.14, 0.12]} />
            <meshStandardMaterial
              ref={setRightSignalMat(0)}
              color="#FDE68A"
              emissive="#F59E0B"
              emissiveIntensity={0}
              toneMapped={false}
            />
          </mesh>

          {/* Thermo-King Refrigeration Unit on Cold-Chain FG Truck */}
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

          {/* Cab */}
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
            <mesh position={[1.14, 0.86, 0]}>
              <boxGeometry args={[0.22, 0.3, 2.38]} />
              <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.55} />
            </mesh>
            {[-0.84, 0.84].map((hz, i) => (
              <mesh key={`head-${i}`} position={[1.12, 1.12, hz]}>
                <boxGeometry args={[0.06, 0.18, 0.34]} />
                <meshStandardMaterial
                  color="#FEF9C3"
                  emissive="#FEF9C3"
                  emissiveIntensity={2.2}
                  toneMapped={false}
                />
              </mesh>
            ))}
            {/* Front left (-Z) & right (+Z) amber turn/hazard blinkers */}
            <mesh position={[1.12, 1.12, -1.1]}>
              <boxGeometry args={[0.06, 0.16, 0.14]} />
              <meshStandardMaterial
                ref={setLeftSignalMat(1)}
                color="#FDE68A"
                emissive="#F59E0B"
                emissiveIntensity={0}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[1.12, 1.12, 1.1]}>
              <boxGeometry args={[0.06, 0.16, 0.14]} />
              <meshStandardMaterial
                ref={setRightSignalMat(1)}
                color="#FDE68A"
                emissive="#F59E0B"
                emissiveIntensity={0}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>
      </group>

      {/* 6 physically grounded wheels with Ackermann front steering & visible rolling rims */}
      {wheelCoords.map(([wx, wy, wz], idx) => {
        const isFrontSteer = idx >= 4;
        const sideSign = wz >= 0 ? 1 : -1;
        return (
          <group
            key={idx}
            position={[wx, wy, wz]}
            ref={
              isFrontSteer
                ? (el) => {
                    if (steerWheelRefs.current) steerWheelRefs.current[idx - 4] = el;
                  }
                : undefined
            }
          >
            <group
              ref={(el) => {
                if (rollWheelRefs.current) rollWheelRefs.current[idx] = el;
              }}
            >
              {/* Rubber tire */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[WHEEL_RADIUS, WHEEL_RADIUS, 0.3, 14]} />
                <meshStandardMaterial color="#1E293B" roughness={0.88} />
              </mesh>
              {/* Silver steel rim disc */}
              <mesh position={[0, 0, sideSign * 0.145]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.27, 0.27, 0.04, 12]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.28} />
              </mesh>
              {/* Dark center hubcap */}
              <mesh position={[0, 0, sideSign * 0.165]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 0.03, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
              </mesh>
              {/* High-contrast lug bar so tire rotation is unmistakably visible */}
              <mesh position={[0, 0, sideSign * 0.172]}>
                <boxGeometry args={[0.42, 0.055, 0.025]} />
                <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Live accumulating FG carton pallet stacks beside R17 (Roti) and B11 (Bakpao).
 * Uses 2 InstancedMeshes total (pallet bases + cartons 0..25 per line).
 */
function LiveFgPalletStacks() {
  const palletRef = useRef<THREE.InstancedMesh>(null);
  const cartonRef = useRef<THREE.InstancedMesh>(null);
  const lastRotiRef = useRef(-1);
  const lastBakpaoRef = useRef(-1);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (palletRef.current) {
      // Roti pallet base beside R17 & Bakpao pallet base beside B11
      const bases: [number, number][] = [
        [56.6, 14.0],
        [56.6, 26.6],
      ];
      bases.forEach(([bx, bz], i) => {
        dummy.position.set(bx, 0.06, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        palletRef.current!.setMatrixAt(i, dummy.matrix);
      });
      palletRef.current.instanceMatrix.needsUpdate = true;
      palletRef.current.computeBoundingSphere();
    }
  }, []);

  useFrame(() => {
    const snap = useBakeryStore.getState().simSnapshot;
    const rotiCount = Math.min(25, (snap?.logistics?.fgCartonsRoti ?? 4) % 25 || (snap?.logistics?.fgCartonsRoti ? 25 : 4));
    const bakpaoCount = Math.min(25, (snap?.logistics?.fgCartonsBakpao ?? 3) % 25 || (snap?.logistics?.fgCartonsBakpao ? 25 : 3));
    if (rotiCount === lastRotiRef.current && bakpaoCount === lastBakpaoRef.current) return;
    lastRotiRef.current = rotiCount;
    lastBakpaoRef.current = bakpaoCount;

    const mesh = cartonRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let idx = 0;

    const pushStack = (cx: number, cz: number, count: number, hex: string) => {
      color.set(hex);
      // 3 x 2 x 4+ layers (up to 25 cartons)
      for (let i = 0; i < count && idx < 50; i++) {
        const layer = Math.floor(i / 6);
        const rem = i % 6;
        const col = rem % 3;
        const row = Math.floor(rem / 3);
        dummy.position.set(cx + (col - 1) * 0.36, 0.25 + layer * 0.25, cz + (row - 0.5) * 0.34);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, color);
        idx += 1;
      }
    };

    pushStack(56.6, 14.0, rotiCount, '#C28B55');
    pushStack(56.6, 26.6, bakpaoCount, '#93C5FD');
    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  });

  return (
    <group name="live-fg-pallet-stacks">
      <instancedMesh ref={palletRef} args={[undefined, undefined, 2]} frustumCulled={false}>
        <boxGeometry args={[1.2, 0.12, 0.92]} />
        <meshStandardMaterial color="#1E3A8A" roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={cartonRef} args={[undefined, undefined, 50]} frustumCulled={false}>
        <boxGeometry args={[0.33, 0.23, 0.3]} />
        <meshStandardMaterial roughness={0.72} />
      </instancedMesh>
    </group>
  );
}

const RM_SCRATCH: TruckKinematicState = {
  x: -0.55,
  y: 0,
  z: 11.0,
  rotY: Math.PI,
  pitch: 0,
  roll: 0,
  wheelAngle: 0,
  steerAngle: 0,
  docked: true,
  entryGateOpenRatio: 0,
  exitGateOpenRatio: 0,
  gateOpenRatio: 0,
  phaseLabel: '',
  brakeOn: true,
  reversing: false,
  turnSignal: 0,
  speedMps: 0,
};

const FG_SCRATCH: TruckKinematicState = {
  x: 60.55,
  y: 0,
  z: 14.0,
  rotY: 0,
  pitch: 0,
  roll: 0,
  wheelAngle: 0,
  steerAngle: 0,
  docked: true,
  entryGateOpenRatio: 0,
  exitGateOpenRatio: 0,
  gateOpenRatio: 0,
  phaseLabel: '',
  brakeOn: true,
  reversing: false,
  turnSignal: 0,
  speedMps: 0,
};

function applyTruckPose(
  st: TruckKinematicState,
  blinkOn: boolean,
  group: THREE.Group | null,
  body: THREE.Group | null,
  steerWheels: (THREE.Group | null)[],
  rollWheels: (THREE.Group | null)[],
  dockPlate: THREE.Mesh | null,
  brakeMats: (THREE.MeshStandardMaterial | null)[],
  reverseMats: (THREE.MeshStandardMaterial | null)[],
  leftSignalMats: (THREE.MeshStandardMaterial | null)[],
  rightSignalMats: (THREE.MeshStandardMaterial | null)[]
): void {
  if (group) {
    group.position.set(st.x, st.y, st.z);
    group.rotation.set(0, st.rotY, 0);
  }
  if (body) {
    body.rotation.set(st.roll, 0, st.pitch);
  }
  if (dockPlate) {
    dockPlate.visible = st.docked;
  }
  for (let i = 0; i < steerWheels.length; i++) {
    const sw = steerWheels[i];
    if (sw) sw.rotation.y = st.steerAngle;
  }
  for (let i = 0; i < rollWheels.length; i++) {
    const rw = rollWheels[i];
    if (rw) rw.rotation.z = -st.wheelAngle;
  }
  const brakeIntensity = st.brakeOn ? 2.8 : 0.7;
  for (let i = 0; i < brakeMats.length; i++) {
    if (brakeMats[i]) brakeMats[i]!.emissiveIntensity = brakeIntensity;
  }
  const revIntensity = st.reversing ? 2.4 : 0;
  for (let i = 0; i < reverseMats.length; i++) {
    if (reverseMats[i]) reverseMats[i]!.emissiveIntensity = revIntensity;
  }
  const leftOn = blinkOn && (st.turnSignal === 1 || st.turnSignal === 2);
  const rightOn = blinkOn && (st.turnSignal === -1 || st.turnSignal === 2);
  for (let i = 0; i < leftSignalMats.length; i++) {
    if (leftSignalMats[i]) leftSignalMats[i]!.emissiveIntensity = leftOn ? 2.6 : 0;
  }
  for (let i = 0; i < rightSignalMats.length; i++) {
    if (rightSignalMats[i]) rightSignalMats[i]!.emissiveIntensity = rightOn ? 2.6 : 0;
  }
}

/**
 * End-to-end live physical material flow & logistics system:
 * - 2 animated electric RM forklifts / pallet jacks (Dock RM-1 -> Racks -> Rapid Roll)
 * - 2 animated electric FG pallet jacks (R17 / B11 Staging -> Racks -> Dock FG-1/2)
 * - Live accumulating FG carton pallet stacks beside R17 & B11
 * - 2 live moving 3D trucks on smooth 60-FPS Ackermann-steered paths with suspension,
 *   brake, reverse & turn/hazard signals
 */
export function LogisticsFlowSystem() {
  const compiledLoops = useMemo(() => MATERIAL_HANDLERS.map(compileLoop), []);
  const handlerGroupsRef = useRef<(THREE.Group | null)[]>([]);
  const cargoGroupsRef = useRef<(THREE.Group | null)[]>([]);
  const beaconMeshesRef = useRef<(THREE.Mesh | null)[]>([]);

  const rmTruckRef = useRef<THREE.Group>(null);
  const rmBodyRef = useRef<THREE.Group>(null);
  const rmSteerRefs = useRef<(THREE.Group | null)[]>([]);
  const rmRollRefs = useRef<(THREE.Group | null)[]>([]);
  const rmDockPlateRef = useRef<THREE.Mesh>(null);
  const rmBrakeRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const rmReverseRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const rmLeftSigRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const rmRightSigRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const fgTruckRef = useRef<THREE.Group>(null);
  const fgBodyRef = useRef<THREE.Group>(null);
  const fgSteerRefs = useRef<(THREE.Group | null)[]>([]);
  const fgRollRefs = useRef<(THREE.Group | null)[]>([]);
  const fgDockPlateRef = useRef<THREE.Mesh>(null);
  const fgBrakeRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const fgReverseRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const fgLeftSigRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const fgRightSigRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const handlerTimeRef = useRef(0);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useBakeryStore.getState();

    // 1. Advance smooth 60-FPS visual truck clock gently scaled by sim speed
    const truckTime = advanceVisualTruckTime(dt, state.speed, state.running);
    const blinkOn = Math.floor(clock.elapsedTime * 3.6) % 2 === 0; // ~1.8 Hz blinker

    const rm = evalRmTruckState(truckTime, RM_SCRATCH);
    applyTruckPose(
      rm,
      blinkOn,
      rmTruckRef.current,
      rmBodyRef.current,
      rmSteerRefs.current,
      rmRollRefs.current,
      rmDockPlateRef.current,
      rmBrakeRefs.current,
      rmReverseRefs.current,
      rmLeftSigRefs.current,
      rmRightSigRefs.current
    );

    const fg = evalFgTruckState(truckTime, FG_SCRATCH);
    applyTruckPose(
      fg,
      blinkOn,
      fgTruckRef.current,
      fgBodyRef.current,
      fgSteerRefs.current,
      fgRollRefs.current,
      fgDockPlateRef.current,
      fgBrakeRefs.current,
      fgReverseRefs.current,
      fgLeftSigRefs.current,
      fgRightSigRefs.current
    );

    // 2. Update 4 Electric Forklifts / Pallet Jacks
    if (state.running) {
      handlerTimeRef.current += dt * Math.min(2.6, Math.max(1.0, Math.sqrt(state.speed) * 0.55));
    }
    const ht = handlerTimeRef.current;
    const pulse = (Math.sin(clock.elapsedTime * 7.5) * 0.5 + 0.5) * 1.6 + 0.6;

    for (let i = 0; i < compiledLoops.length; i++) {
      const loop = compiledLoops[i];
      const sample = sampleLoop(loop, ht);
      const grp = handlerGroupsRef.current[i];
      if (grp) {
        grp.position.set(sample.x, 0, sample.z);
        grp.rotation.set(0, sample.rotY, 0);
      }
      const cargo = cargoGroupsRef.current[i];
      if (cargo) {
        cargo.visible = sample.carrying;
      }
      const beacon = beaconMeshesRef.current[i];
      if (beacon && beacon.material instanceof THREE.MeshStandardMaterial) {
        beacon.material.emissiveIntensity = sample.moving ? pulse : 0.8;
      }
    }
  });

  return (
    <group name="logistics-flow-system">
      {compiledLoops.map((loop, idx) => (
        <MaterialHandlerVehicle
          key={loop.id}
          loop={loop}
          setGroupRef={(el) => {
            handlerGroupsRef.current[idx] = el;
          }}
          setCargoRef={(el) => {
            cargoGroupsRef.current[idx] = el;
          }}
          setBeaconRef={(el) => {
            beaconMeshesRef.current[idx] = el;
          }}
        />
      ))}

      <LiveFgPalletStacks />

      <MovingTruckMesh
        variant="rm"
        groupRef={rmTruckRef}
        bodyRef={rmBodyRef}
        steerWheelRefs={rmSteerRefs}
        rollWheelRefs={rmRollRefs}
        dockPlateRef={rmDockPlateRef}
        brakeRefs={rmBrakeRefs}
        reverseRefs={rmReverseRefs}
        leftSignalRefs={rmLeftSigRefs}
        rightSignalRefs={rmRightSigRefs}
      />
      <MovingTruckMesh
        variant="cold_chain"
        groupRef={fgTruckRef}
        bodyRef={fgBodyRef}
        steerWheelRefs={fgSteerRefs}
        rollWheelRefs={fgRollRefs}
        dockPlateRef={fgDockPlateRef}
        brakeRefs={fgBrakeRefs}
        reverseRefs={fgReverseRefs}
        leftSignalRefs={fgLeftSigRefs}
        rightSignalRefs={fgRightSigRefs}
      />
    </group>
  );
}
