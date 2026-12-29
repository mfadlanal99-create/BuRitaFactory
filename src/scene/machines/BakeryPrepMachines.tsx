import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type * as THREE from 'three';
import type { Station, StationState } from '../../types';
import { ControlPanel, MachineFeet } from './StationChrome';
import {
  GEO_CASTER,
  GEO_UNIT_BOX,
  GEO_UNIT_CYL,
  GEO_UNIT_CYL_LOW,
  GEO_UNIT_SPHERE,
  MAT_BLACK_PLASTIC,
  MAT_CANVAS_POCKET,
  MAT_CONTROL_PANEL,
  MAT_CONVEYOR_BELT,
  MAT_DOUGH,
  MAT_FILLING,
  MAT_FRAME,
  MAT_PAN_METAL,
  MAT_POLYCARBONATE,
  MAT_RUBBER,
  MAT_SAFETY_BLUE,
  MAT_SAFETY_GREEN,
  MAT_SAFETY_RED,
  MAT_STAINLESS,
  MAT_STAINLESS_BRIGHT,
  MAT_STAINLESS_DARK,
} from './materials';

export interface MachineModelProps {
  station: Station;
  state: StationState;
  cutaway: boolean;
}

const DYNAMIC_USER_DATA = { dynamic: true };

/**
 * 1. Pre-weighing stainless table with digital scale & ingredient bins.
 */
export function WeighTableMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const topY = 0.88;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Tabletop */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, topY, 0]} scale={[lx, 0.055, wz]} castShadow receiveShadow />
      {/* Lower shelf */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.25, 0]} scale={[lx - 0.14, 0.035, wz - 0.14]} />
      {/* 4 tubular legs */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            geometry={GEO_UNIT_CYL_LOW}
            material={MAT_FRAME}
            position={[sx * (lx / 2 - 0.1), topY / 2, sz * (wz / 2 - 0.1)]}
            scale={[0.05, topY - 0.04, 0.05]}
          />
        ))
      )}
      {/* Backsplash lip */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, topY + 0.08, -wz / 2 + 0.02]} scale={[lx, 0.14, 0.03]} />
      {/* Digital bench scale */}
      <group position={[-0.25, topY + 0.03, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0.035, 0]} scale={[0.42, 0.05, 0.36]} />
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, 0.22, -0.17]} scale={[0.03, 0.36, 0.03]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, 0.4, -0.15]} rotation={[-0.3, 0, 0]} scale={[0.24, 0.14, 0.05]} />
        <mesh position={[0, 0.41, -0.123]} rotation={[-0.3, 0, 0]} userData={DYNAMIC_USER_DATA}>
          <planeGeometry args={[0.18, 0.08]} />
          <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={state === 'running' ? 0.7 : 0.2} />
        </mesh>
      </group>
      {/* Color-coded minor ingredient bins */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_BLUE} position={[0.42, topY + 0.13, -0.12]} scale={[0.3, 0.2, 0.24]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_GREEN} position={[0.42, topY + 0.13, 0.18]} scale={[0.3, 0.2, 0.24]} />
      {/* Ingredient bags on lower shelf */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_DOUGH} position={[-0.35, 0.38, 0]} scale={[0.5, 0.22, 0.42]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CANVAS_POCKET} position={[0.35, 0.38, 0]} scale={[0.45, 0.22, 0.38]} />
    </group>
  );
}

/**
 * 2. Spiral Mixer + Bowl Lift (animated rotating spiral hook, visible churning dough mass,
 *    stationary vertical breaker bar, wire safety guard cage, and digital timer face).
 */
const WIRE_GUARD_ANGLES = [-1.35, -1.0, -0.65, -0.3, 0.05, 0.4, 0.75, 1.1, 1.45];

export function SpiralMixerMachine({ station, state }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const bowlRef = useRef<THREE.Group>(null);
  const doughMassRef = useRef<THREE.Group>(null);
  const hookRef = useRef<THREE.Group>(null);
  const isBig = lx >= 1.6;
  const bowlRadius = isBig ? 0.48 : 0.36;
  const colHeight = Math.min(hy, isBig ? 2.1 : 1.55);

  useFrame(({ clock }, delta) => {
    if (state === 'running' || state === 'idle') {
      const speed = state === 'running' ? 1 : 0.15;
      const dt = Math.min(delta, 0.05);
      if (bowlRef.current) bowlRef.current.rotation.y += dt * 0.95 * speed;
      if (hookRef.current) hookRef.current.rotation.y -= dt * 5.4 * speed;
      if (doughMassRef.current && state === 'running') {
        const t = clock.getElapsedTime();
        doughMassRef.current.scale.y = 1 + Math.sin(t * 4.5) * 0.06;
      }
    }
  });

  const timerColor =
    state === 'running' ? '#22C55E' : state === 'down' || state === 'ccp_hold' ? '#EF4444' : '#F59E0B';
  const timerLabel = state === 'running' ? '08:45' : state === 'idle' ? 'READY' : state.toUpperCase();

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Heavy pedestal base */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.16, 0]} scale={[lx * 0.9, 0.26, wz * 0.88]} castShadow receiveShadow />
      {/* Rear motor column */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[-lx * 0.22, colHeight / 2 + 0.1, 0]} scale={[lx * 0.42, colHeight - 0.12, wz * 0.72]} castShadow />
      {/* Overhanging mixer head */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[lx * 0.08, colHeight - 0.12, 0]} scale={[lx * 0.72, 0.34, wz * 0.62]} castShadow />
      {/* Digital timer & speed readout bezel on mixer head operator face */}
      <group position={[lx * 0.22, colHeight - 0.1, wz * 0.315]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} scale={[0.32, 0.18, 0.04]} />
        <mesh position={[0, 0.015, 0.022]}>
          <planeGeometry args={[0.26, 0.095]} />
          <meshStandardMaterial color="#090D16" emissive={timerColor} emissiveIntensity={0.22} roughness={0.2} />
        </mesh>
        <Text
          position={[0, 0.015, 0.026]}
          fontSize={0.056}
          color={timerColor}
          anchorX="center"
          anchorY="middle"
          fontWeight={700}
          castShadow={false}
          receiveShadow={false}
        >
          {timerLabel}
        </Text>
        {/* Dual speed indicator LEDs */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_GREEN} position={[-0.08, -0.055, 0.022]} rotation={[Math.PI / 2, 0, 0]} scale={[0.024, 0.01, 0.024]} />
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_BLUE} position={[0.0, -0.055, 0.022]} rotation={[Math.PI / 2, 0, 0]} scale={[0.024, 0.01, 0.024]} />
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_RED} position={[0.08, -0.055, 0.022]} rotation={[Math.PI / 2, 0, 0]} scale={[0.024, 0.01, 0.024]} />
      </group>
      {/* Bowl Lift mast on larger R2 */}
      {isBig && (
        <group position={[-lx * 0.48, 0, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, hy * 0.48, -0.22]} scale={[0.1, hy * 0.94, 0.1]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, hy * 0.48, 0.22]} scale={[0.1, hy * 0.94, 0.1]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, hy * 0.94, 0]} scale={[0.14, 0.1, 0.6]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0.08, 0.52, 0]} scale={[0.2, 0.08, 0.48]} />
        </group>
      )}
      {/* Rotating stainless bowl + sculpted visible dough mass */}
      <group ref={bowlRef} position={[lx * 0.22, 0.55, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} scale={[bowlRadius * 2, 0.52, bowlRadius * 2]} castShadow />
        {/* Sculpted churning dough mass inside bowl */}
        <group ref={doughMassRef} position={[0, 0.14, 0]}>
          <mesh geometry={GEO_UNIT_CYL} material={MAT_DOUGH} scale={[bowlRadius * 1.78, 0.24, bowlRadius * 1.78]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[bowlRadius * 0.22, 0.1, 0.06]} scale={[bowlRadius * 0.95, 0.26, bowlRadius * 0.85]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[-bowlRadius * 0.24, 0.08, -0.1]} scale={[bowlRadius * 0.82, 0.22, bowlRadius * 0.78]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[0.04, 0.12, -bowlRadius * 0.22]} scale={[bowlRadius * 0.72, 0.2, bowlRadius * 0.7]} />
        </group>
        {/* Bowl lip ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.26, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[bowlRadius, 0.025, 8, 24]} />
        </mesh>
      </group>
      {/* Stationary vertical stainless breaker bar anchored to overhanging head */}
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_STAINLESS_DARK}
        position={[lx * 0.22 - bowlRadius * 0.34, 0.98, 0]}
        scale={[0.036, Math.max(0.55, colHeight - 0.95), 0.036]}
      />
      {/* Rotating spiral hook */}
      <group ref={hookRef} position={[lx * 0.22 + 0.04, 0.96, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, 0.14, 0]} scale={[0.06, 0.38, 0.06]} />
        <mesh rotation={[0.45, 0, 0.35]} position={[0.06, -0.06, 0]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[0.14, 0.024, 8, 16, Math.PI * 1.65]} />
        </mesh>
        <mesh rotation={[-0.35, 0.5, 0.2]} position={[0.04, -0.16, 0.02]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[0.11, 0.022, 8, 16, Math.PI * 1.3]} />
        </mesh>
      </group>
      {/* Wire safety guard bowl cover cage */}
      <group position={[lx * 0.22, 0.92, 0]}>
        {/* Top & bottom stainless guard hoops */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.13, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[bowlRadius * 1.04, 0.014, 6, 24]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.09, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[bowlRadius * 1.04, 0.014, 6, 24]} />
        </mesh>
        {/* Vertical wire guard bars spaced around perimeter */}
        {WIRE_GUARD_ANGLES.map((ang) => {
          const rx = Math.cos(ang) * bowlRadius * 1.04;
          const rz = Math.sin(ang) * bowlRadius * 1.04;
          return (
            <mesh
              key={ang}
              geometry={GEO_UNIT_CYL_LOW}
              material={MAT_STAINLESS_BRIGHT}
              position={[rx, 0.02, rz]}
              scale={[0.012, 0.24, 0.012]}
            />
          );
        })}
        {/* Light polycarbonate dust splash shield behind wires */}
        <mesh rotation={[0, -Math.PI / 2, 0]} material={MAT_POLYCARBONATE}>
          <cylinderGeometry args={[bowlRadius * 1.01, bowlRadius * 1.01, 0.2, 20, 1, true, 0, Math.PI * 1.4]} />
        </mesh>
      </group>
      {/* HMI control panel on side */}
      <ControlPanel position={[-lx * 0.16, colHeight - 0.14, wz * 0.39]} state={state} scale={0.9} />
    </group>
  );
}

/**
 * 3. Bulk rest trolley bowl with cover & caster wheels.
 */
export function BulkTrolleyMachine({ station }: MachineModelProps) {
  const [lx, wz] = station.size;
  const r = Math.min(lx, wz) * 0.42;
  return (
    <group>
      {/* Chassis frame */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.18, 0]} scale={[lx * 0.85, 0.06, wz * 0.85]} />
      {/* 4 caster wheels */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            geometry={GEO_CASTER}
            material={MAT_RUBBER}
            position={[sx * (lx * 0.34), 0.06, sz * (wz * 0.34)]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        ))
      )}
      {/* Stainless trough bowl */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 0.56, 0]} scale={[r * 2, 0.68, r * 2]} castShadow />
      {/* Resting dough visible underneath semi-transparent cover */}
      <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[0, 0.82, 0]} scale={[r * 1.75, 0.32, r * 1.75]} />
      {/* Translucent hygiene cover */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_POLYCARBONATE} position={[0, 0.96, 0]} scale={[r * 2.08, 0.06, r * 2.08]} />
      {/* Push handle */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[-lx * 0.44, 0.62, -wz * 0.32]} scale={[0.035, 0.82, 0.035]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[-lx * 0.44, 0.62, wz * 0.32]} scale={[0.035, 0.82, 0.035]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BLACK_PLASTIC} position={[-lx * 0.44, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.04, wz * 0.68, 0.04]} />
    </group>
  );
}

/**
 * 4. Hopper + Volumetric Divider.
 */
export function DividerMachine({ station, state }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Main stainless cabinet */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[-0.1, 0.56, 0]} scale={[lx * 0.72, 1.04, wz * 0.92]} castShadow receiveShadow />
      {/* Trapezoid hopper sitting on top */}
      <mesh position={[-0.1, 1.38, 0]} material={MAT_STAINLESS_BRIGHT} castShadow>
        <cylinderGeometry args={[0.46, 0.24, 0.62, 4]} />
      </mesh>
      {/* Dough mound peeking inside hopper */}
      <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[-0.1, 1.56, 0]} scale={[0.52, 0.24, 0.52]} />
      {/* Guard rim around hopper */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[-0.1, hy * 0.98, 0]} scale={[0.68, 0.14, 0.68]} />
      {/* Outfeed belt matching conveyor height 0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[lx * 0.28, 0.86, 0]} scale={[lx * 0.55, 0.08, 0.48]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[lx * 0.28, 0.905, 0]} scale={[lx * 0.55, 0.025, 0.4]} />
      <ControlPanel position={[0.16, 0.82, wz * 0.49]} state={state} scale={0.78} />
    </group>
  );
}

/**
 * 5. Conical Rounder (spinning cone + spiral track).
 */
export function RounderMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const coneRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (coneRef.current && state === 'running') {
      coneRef.current.rotation.y += delta * 2.2;
    }
  });
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Pedestal base */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS} position={[0, 0.34, 0]} scale={[lx * 0.82, 0.62, wz * 0.82]} castShadow receiveShadow />
      {/* Spinning cone */}
      <mesh ref={coneRef} position={[0, 0.88, 0]} material={MAT_STAINLESS_DARK} castShadow userData={DYNAMIC_USER_DATA}>
        <coneGeometry args={[0.38, 0.64, 18]} />
      </mesh>
      {/* Spiral guide track collar */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.72, 0]} material={MAT_STAINLESS_BRIGHT}>
        <torusGeometry args={[0.39, 0.032, 8, 24]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.92, 0]} material={MAT_STAINLESS_BRIGHT}>
        <torusGeometry args={[0.28, 0.028, 8, 24]} />
      </mesh>
      {/* Dusting flour hopper on top */}
      <mesh position={[0, 1.26, 0]} material={MAT_POLYCARBONATE}>
        <cylinderGeometry args={[0.14, 0.06, 0.18, 12]} />
      </mesh>
      {/* Through belt stub at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.06, 0.025, 0.34]} />
    </group>
  );
}

/**
 * 6. Intermediate Proofer (transparent polycarbonate cabinet with moving canvas pockets).
 */
export function InterProoferMachine({ station, state }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const pocketsRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (pocketsRef.current && state === 'running') {
      pocketsRef.current.position.y = Math.sin(clock.getElapsedTime() * 1.4) * 0.08;
    }
  });
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Base stainless skirt */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.42, 0]} scale={[lx, 0.76, wz]} castShadow receiveShadow />
      {/* Frame corner posts */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            geometry={GEO_UNIT_BOX}
            material={MAT_STAINLESS_DARK}
            position={[sx * (lx / 2 - 0.04), 1.42, sz * (wz / 2 - 0.04)]}
            scale={[0.07, hy - 0.72, 0.07]}
          />
        ))
      )}
      {/* Roof cap */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, hy - 0.05, 0]} scale={[lx, 0.1, wz]} castShadow />
      {/* Transparent polycarbonate cabinet walls */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.44, 0]} scale={[lx - 0.04, hy - 0.88, wz - 0.04]} />
      {/* Moving pocket trays inside */}
      <group ref={pocketsRef} userData={DYNAMIC_USER_DATA}>
        {[0, 1, 2].map((row) =>
          [-0.85, -0.28, 0.28, 0.85].map((x) => (
            <group key={`${row}-${x}`} position={[x, 1.15 + row * 0.34, 0]}>
              <mesh geometry={GEO_UNIT_BOX} material={MAT_CANVAS_POCKET} scale={[0.24, 0.06, wz * 0.65]} />
              <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[0, 0.06, 0]} scale={[0.16, 0.1, 0.16]} />
            </group>
          ))
        )}
      </group>
      {/* Infeed/outfeed belt stubs at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.08, 0.025, 0.4]} />
      <ControlPanel position={[-lx * 0.34, 0.96, wz / 2 + 0.04]} state={state} scale={0.78} />
    </group>
  );
}

/**
 * 7. Moulder (dual rollers + curling belt + stainless cabinet).
 */
export function MoulderMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (state === 'running') {
      if (r1.current) r1.current.rotation.z -= delta * 4;
      if (r2.current) r2.current.rotation.z += delta * 4;
    }
  });
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Body frame */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.44, 0]} scale={[lx * 0.86, 0.82, wz * 0.9]} castShadow receiveShadow />
      {/* Horizontal belt deck at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.06, 0.03, wz * 0.65]} />
      {/* Side plates holding rollers */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.22, 1.06, -wz * 0.36]} scale={[0.72, 0.38, 0.05]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.22, 1.06, wz * 0.36]} scale={[0.72, 0.38, 0.05]} />
      {/* Twin sheeting rollers */}
      <mesh ref={r1} geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[-0.36, 1.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, wz * 0.68, 0.14]} userData={DYNAMIC_USER_DATA} />
      <mesh ref={r2} geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[-0.1, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, wz * 0.68, 0.14]} userData={DYNAMIC_USER_DATA} />
      {/* Top polycarbonate guard over rollers */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[-0.22, 1.24, 0]} scale={[0.68, 0.12, wz * 0.72]} />
      {/* Pressure board on outfeed */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0.36, 1.0, 0]} scale={[0.52, 0.08, wz * 0.64]} />
      <ControlPanel position={[0.42, 0.72, wz * 0.48]} state={state} scale={0.7} />
    </group>
  );
}

/**
 * 8. Manual panning table with baking pans and dough cylinders.
 */
export function PanningTableMachine({ station }: MachineModelProps) {
  const [lx, wz] = station.size;
  const topY = 0.88;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, topY, 0]} scale={[lx, 0.055, wz]} castShadow receiveShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, topY + 0.032, 0]} scale={[lx + 0.04, 0.02, 0.48]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.24, 0]} scale={[lx - 0.14, 0.035, wz - 0.14]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            geometry={GEO_UNIT_CYL_LOW}
            material={MAT_FRAME}
            position={[sx * (lx / 2 - 0.1), topY / 2, sz * (wz / 2 - 0.1)]}
            scale={[0.05, topY - 0.04, 0.05]}
          />
        ))
      )}
      {/* Sample loaf pans with dough */}
      {[-0.48, 0, 0.48].map((x) => (
        <group key={x} position={[x, topY + 0.08, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_PAN_METAL} scale={[0.32, 0.09, 0.22]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_DOUGH} position={[0, 0.04, 0]} scale={[0.26, 0.07, 0.17]} />
        </group>
      ))}
    </group>
  );
}

/**
 * 9. Dough Sheeter (twin conveyor wings + central adjustable roller arch).
 */
export function DoughSheeterMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const rollerRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (rollerRef.current && state === 'running') {
      rollerRef.current.rotation.z -= delta * 3.5;
    }
  });
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Center pedestal housing */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.56, 0]} scale={[0.68, 1.06, wz * 0.94]} castShadow receiveShadow />
      {/* Twin wings extending along X at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.86, 0]} scale={[lx, 0.08, wz * 0.78]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx - 0.04, 0.025, wz * 0.66]} />
      {/* Rolled dough sheet resting on belt */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_DOUGH} position={[-0.45, 0.925, 0]} scale={[0.72, 0.02, wz * 0.5]} />
      {/* Roller arch & spinning roller */}
      <mesh ref={rollerRef} geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.15, wz * 0.78, 0.15]} userData={DYNAMIC_USER_DATA} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.12, 0]} scale={[0.56, 0.18, wz * 0.84]} />
      {/* Red safety bar */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_RED} position={[-0.3, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.025, wz * 0.82, 0.025]} />
      <ControlPanel position={[0, 0.74, wz * 0.49]} state={state} scale={0.72} />
    </group>
  );
}

/**
 * 10. Encrusting / Pao Forming Machine (dual hoppers: dough + filling, nozzle, belt).
 */
export function EncrusterMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Main body */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.46, 0]} scale={[lx * 0.85, 0.86, wz * 0.92]} castShadow receiveShadow />
      {/* Through belt at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.08, 0.025, 0.4]} />
      {/* Dough hopper (left/rear) */}
      <group position={[-0.24, 1.24, -0.06]}>
        <mesh material={MAT_STAINLESS_BRIGHT}>
          <cylinderGeometry args={[0.24, 0.1, 0.36, 14]} />
        </mesh>
        <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[0, 0.14, 0]} scale={[0.36, 0.14, 0.36]} />
      </group>
      {/* Filling hopper (right/front) */}
      <group position={[0.24, 1.24, -0.06]}>
        <mesh material={MAT_STAINLESS_BRIGHT}>
          <cylinderGeometry args={[0.22, 0.09, 0.36, 14]} />
        </mesh>
        <mesh geometry={GEO_UNIT_SPHERE} material={MAT_FILLING} position={[0, 0.14, 0]} scale={[0.32, 0.12, 0.32]} />
      </group>
      {/* Central encrusting shutter head */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, 1.04, 0]} scale={[0.22, 0.16, 0.22]} />
      {/* Polycarbonate shield */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.08, 0.22]} scale={[0.62, 0.28, 0.02]} />
      <ControlPanel position={[0.42, 0.72, wz * 0.48]} state={state} scale={0.72} />
    </group>
  );
}

/**
 * 11. Manual bakpao tray & liner paper table.
 */
export function TrayTableMachine({ station }: MachineModelProps) {
  const [lx, wz] = station.size;
  const topY = 0.88;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, topY, 0]} scale={[lx, 0.055, wz]} castShadow receiveShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.24, 0]} scale={[lx - 0.14, 0.035, wz - 0.14]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            geometry={GEO_UNIT_CYL_LOW}
            material={MAT_FRAME}
            position={[sx * (lx / 2 - 0.1), topY / 2, sz * (wz / 2 - 0.1)]}
            scale={[0.05, topY - 0.04, 0.05]}
          />
        ))
      )}
      {/* Perforated steamer tray holding white bakpao balls */}
      {[-0.36, 0.36].map((tx) => (
        <group key={tx} position={[tx, topY + 0.05, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} scale={[0.56, 0.03, 0.44]} />
          {[-0.16, 0, 0.16].map((bx) =>
            [-0.1, 0.1].map((bz) => (
              <mesh
                key={`${bx}-${bz}`}
                geometry={GEO_UNIT_SPHERE}
                material={MAT_DOUGH}
                position={[bx, 0.055, bz]}
                scale={[0.1, 0.08, 0.1]}
              />
            ))
          )}
        </group>
      ))}
    </group>
  );
}
