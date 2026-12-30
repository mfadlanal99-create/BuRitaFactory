import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import type { Station, StationState } from '../../types';
import { ControlPanel, MachineFeet } from './StationChrome';
import {
  GEO_CASTER,
  GEO_UNIT_BOX,
  GEO_UNIT_CYL,
  GEO_UNIT_CYL_LOW,
  GEO_UNIT_SPHERE,
  MAT_BLACK_PLASTIC,
  MAT_BRASS,
  MAT_CANVAS_POCKET,
  MAT_CONTROL_PANEL,
  MAT_CONVEYOR_BELT,
  MAT_DOUGH,
  MAT_ENAMEL_GREY,
  MAT_FILLING,
  MAT_FRAME,
  MAT_PAN_METAL,
  MAT_POLYCARBONATE,
  MAT_PRESSURE_DIAL,
  MAT_RUBBER,
  MAT_SAFETY_BLUE,
  MAT_SAFETY_GREEN,
  MAT_SAFETY_RED,
  MAT_SAFETY_YELLOW,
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

  const bowlX = lx * 0.22;
  const bowlBaseY = 0.28;
  const bowlH = isBig ? 0.54 : 0.46;
  const bowlCenterY = bowlBaseY + bowlH / 2;

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Sculpted stepped cast-steel lower pedestal base & bowl turntable plinth */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_ENAMEL_GREY} position={[-lx * 0.04, 0.14, 0]} scale={[lx * 0.88, 0.2, wz * 0.86]} castShadow receiveShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-lx * 0.04, 0.255, 0]} scale={[lx * 0.82, 0.04, wz * 0.8]} receiveShadow />
      {/* Bowl turntable drive collar */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[bowlX, 0.26, 0]} scale={[bowlRadius * 1.55, 0.07, bowlRadius * 1.55]} />
      {/* Heavy sculpted cast-steel rear gooseneck column (layered & chamfered) */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_ENAMEL_GREY} position={[-lx * 0.24, colHeight * 0.46 + 0.12, 0]} scale={[lx * 0.36, colHeight - 0.32, wz * 0.68]} castShadow receiveShadow />
      {/* Front chamfered column spine */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[-lx * 0.07, colHeight * 0.48 + 0.12, 0]} scale={[lx * 0.08, colHeight - 0.44, wz * 0.56]} />
      {/* Side motor inspection panels & cooling louvers on column */}
      {([-1, 1] as const).map((sz) => (
        <group key={sz} position={[-lx * 0.24, colHeight * 0.44, sz * (wz * 0.345)]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} scale={[lx * 0.26, colHeight * 0.42, 0.025]} />
          {[-0.12, -0.04, 0.04, 0.12].map((ly) => (
            <mesh key={ly} geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, ly, sz * 0.014]} scale={[lx * 0.18, 0.02, 0.01]} />
          ))}
        </group>
      ))}
      {/* Sculpted gooseneck upper head housing (chamfered layered steel + brushed stainless crown) */}
      <group position={[lx * 0.02, colHeight - 0.16, 0]}>
        {/* Main cast head block */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_ENAMEL_GREY} position={[0, 0, 0]} scale={[lx * 0.74, 0.28, wz * 0.58]} castShadow />
        {/* Tapered front nose cowling above spiral shaft */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_ENAMEL_GREY} position={[lx * 0.26, 0, 0]} scale={[wz * 0.54, 0.28, wz * 0.54]} castShadow />
        {/* Brushed stainless top crown shroud (stepped chamfer) */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[-0.02, 0.175, 0]} scale={[lx * 0.66, 0.08, wz * 0.48]} castShadow />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[lx * 0.24, 0.175, 0]} scale={[wz * 0.44, 0.08, wz * 0.44]} />
        {/* Underside stainless gear-head flange collar */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[lx * 0.2, -0.16, 0]} scale={[wz * 0.42, 0.06, wz * 0.42]} />
      </group>
      {/* Angled stainless HMI touchscreen pedestal on front operator side (+Z) */}
      <group position={[-lx * 0.04, colHeight * 0.58, wz * 0.42]} userData={DYNAMIC_USER_DATA}>
        {/* Pedestal stanchion arm */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, -0.22, -0.06]} scale={[0.042, 0.48, 0.042]} />
        {/* Angled brushed stainless console housing */}
        <group rotation={[-0.36, 0, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} scale={[0.36, 0.24, 0.065]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, 0.01, 0.028]} scale={[0.31, 0.18, 0.02]} />
          <mesh position={[0, 0.028, 0.04]}>
            <planeGeometry args={[0.26, 0.095]} />
            <meshStandardMaterial color="#090D16" emissive={timerColor} emissiveIntensity={0.24} roughness={0.2} />
          </mesh>
          <Text
            position={[0, 0.028, 0.044]}
            fontSize={0.052}
            color={timerColor}
            anchorX="center"
            anchorY="middle"
            fontWeight={700}
            castShadow={false}
            receiveShadow={false}
          >
            {timerLabel}
          </Text>
          {/* Speed selector buttons + red E-stop mushroom */}
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_GREEN} position={[-0.09, -0.052, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.026, 0.014, 0.026]} />
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_BLUE} position={[-0.02, -0.052, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.026, 0.014, 0.026]} />
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_YELLOW} position={[0.09, -0.052, 0.036]} rotation={[Math.PI / 2, 0, 0]} scale={[0.042, 0.008, 0.042]} />
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_RED} position={[0.09, -0.052, 0.048]} rotation={[Math.PI / 2, 0, 0]} scale={[0.032, 0.02, 0.032]} />
        </group>
      </group>
      {/* Twin-rail hydraulic bowl-tipper / lift mast on larger 160 kg mixers (R2, R2b) */}
      {isBig && (
        <group position={[-lx * 0.45, 0, 0]}>
          {/* Heavy floor baseplate */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.06, 0]} scale={[0.24, 0.06, 0.66]} />
          {/* Twin vertical C-channel guide rails */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, hy * 0.48, -0.24]} scale={[0.1, hy * 0.92, 0.09]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, hy * 0.48, 0.24]} scale={[0.1, hy * 0.92, 0.09]} castShadow />
          {/* Central hydraulic lift cylinder barrel + chrome piston rod */}
          <mesh geometry={GEO_UNIT_CYL} material={MAT_SAFETY_BLUE} position={[0, hy * 0.3, 0]} scale={[0.11, hy * 0.54, 0.11]} />
          <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, hy * 0.68, 0]} scale={[0.058, hy * 0.38, 0.058]} />
          {/* Top crosshead beam & hydraulic manifold cap */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, hy * 0.93, 0]} scale={[0.16, 0.1, 0.64]} />
          {/* Lifting fork carriage & cradle arms */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0.08, 0.56, 0]} scale={[0.12, 0.26, 0.54]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0.18, 0.46, -0.2]} scale={[0.24, 0.055, 0.07]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0.18, 0.46, 0.2]} scale={[0.24, 0.055, 0.07]} />
        </group>
      )}
      {/* Brushed stainless thick-walled cylindrical bowl with rolled top rim + pale dough mass */}
      <group ref={bowlRef} position={[bowlX, bowlCenterY, 0]} userData={DYNAMIC_USER_DATA}>
        {/* Outer brushed stainless wall */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} scale={[bowlRadius * 2, bowlH, bowlRadius * 2]} castShadow receiveShadow />
        {/* Lower reinforced bowl skirt band */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, -bowlH * 0.36, 0]} scale={[bowlRadius * 2.04, 0.09, bowlRadius * 2.04]} />
        {/* Thick rolled stainless top lip torus */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, bowlH / 2, 0]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[bowlRadius, 0.032, 10, 28]} />
        </mesh>
        {/* Inner shadow recess cavity rim */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, bowlH * 0.46, 0]} scale={[bowlRadius * 1.84, 0.03, bowlRadius * 1.84]} />
        {/* Sculpted churning pale dough mass inside bowl */}
        <group ref={doughMassRef} position={[0, bowlH * 0.22, 0]}>
          <mesh geometry={GEO_UNIT_CYL} material={MAT_DOUGH} scale={[bowlRadius * 1.76, 0.22, bowlRadius * 1.76]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[bowlRadius * 0.22, 0.11, 0.06]} scale={[bowlRadius * 0.96, 0.28, bowlRadius * 0.86]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[-bowlRadius * 0.24, 0.09, -0.1]} scale={[bowlRadius * 0.84, 0.24, bowlRadius * 0.8]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[0.04, 0.13, -bowlRadius * 0.22]} scale={[bowlRadius * 0.74, 0.22, bowlRadius * 0.72]} />
        </group>
      </group>
      {/* Stationary vertical stainless center breaker bar anchored to overhanging head */}
      <group position={[bowlX - bowlRadius * 0.28, bowlCenterY + bowlH * 0.42, 0]}>
        <mesh
          geometry={GEO_UNIT_CYL_LOW}
          material={MAT_STAINLESS_DARK}
          position={[0, 0.14, 0]}
          scale={[0.038, Math.max(0.54, colHeight - bowlCenterY - bowlH * 0.28), 0.038]}
        />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0.015, -0.06, 0]} scale={[0.022, 0.22, 0.055]} />
      </group>
      {/* Rotating helical spiral dough hook */}
      <group ref={hookRef} position={[bowlX + 0.05, bowlCenterY + bowlH * 0.56, 0]} userData={DYNAMIC_USER_DATA}>
        {/* Drive shaft & collar flange */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, 0.2, 0]} scale={[0.065, 0.44, 0.065]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 0.32, 0]} scale={[0.13, 0.05, 0.13]} />
        {/* Sculpted double-turn helical spiral hook */}
        <mesh rotation={[0.48, 0, 0.36]} position={[0.06, -0.04, 0]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[0.145, 0.026, 10, 20, Math.PI * 1.68]} />
        </mesh>
        <mesh rotation={[-0.38, 0.55, 0.22]} position={[0.04, -0.15, 0.02]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[0.115, 0.024, 10, 18, Math.PI * 1.4]} />
        </mesh>
        <mesh rotation={[0.25, 1.1, -0.18]} position={[-0.02, -0.22, 0.01]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[0.085, 0.02, 8, 14, Math.PI * 1.1]} />
        </mesh>
      </group>
      {/* Hinged transparent polycarbonate safety bowl cage */}
      <group position={[bowlX, bowlCenterY + bowlH * 0.5 + 0.14, 0]}>
        {/* Rear stainless hinge bracket */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-bowlRadius * 0.96, 0.12, 0]} scale={[0.14, 0.08, 0.28]} />
        {/* Top & bottom stainless guard hoops */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.13, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[bowlRadius * 1.04, 0.015, 8, 28]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[bowlRadius * 1.04, 0.015, 8, 28]} />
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
              position={[rx, 0.015, rz]}
              scale={[0.013, 0.24, 0.013]}
            />
          );
        })}
        {/* Transparent polycarbonate bowl splash shield */}
        <mesh rotation={[0, -Math.PI / 2, 0]} material={MAT_POLYCARBONATE}>
          <cylinderGeometry args={[bowlRadius * 1.01, bowlRadius * 1.01, 0.22, 24, 1, true, 0, Math.PI * 1.45]} />
        </mesh>
        {/* Front black ergonomic cage lift handle */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BLACK_PLASTIC} position={[bowlRadius * 1.07, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.02, 0.18, 0.02]} />
      </group>
      {/* Side electrical disconnect / control box */}
      <ControlPanel position={[-lx * 0.24, colHeight - 0.22, wz * 0.37]} state={state} scale={0.78} />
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
 * 4. Hopper + Volumetric Divider — tapered 4-sided pyramidal stainless dough hopper
 *    with top safety flange & rolled rim, heavy machined dividing head housing with
 *    pressure gauge, stainless outfeed belt & leveling feet.
 */
export function DividerMachine({ station, state }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Heavy stepped stainless cabinet base with sanitary side panels */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[-0.14, 0.44, 0]} scale={[lx * 0.66, 0.78, wz * 0.88]} castShadow receiveShadow />
      {/* Recessed front service panel with stainless cam latches */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.14, 0.42, wz * 0.445]} scale={[lx * 0.52, 0.58, 0.02]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[-0.36, 0.52, wz * 0.46]} rotation={[Math.PI / 2, 0, 0]} scale={[0.025, 0.02, 0.025]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0.08, 0.52, wz * 0.46]} rotation={[Math.PI / 2, 0, 0]} scale={[0.025, 0.02, 0.025]} />
      {/* Heavy machined dividing head housing block */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.14, 0.96, 0]} scale={[lx * 0.56, 0.28, wz * 0.78]} castShadow />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_ENAMEL_GREY} position={[-0.14, 0.96, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.26, lx * 0.62, 0.26]} />
      {/* Hydraulic pressure gauge & weight adjustment handwheel on operator (+Z) side */}
      <group position={[-0.38, 1.02, wz * 0.42]}>
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BRASS} position={[0, -0.07, -0.01]} scale={[0.022, 0.1, 0.022]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.045, 0.14]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_PRESSURE_DIAL} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.024]} scale={[0.11, 0.01, 0.11]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_RED} position={[0.01, 0.015, 0.032]} rotation={[0, 0, -0.55]} scale={[0.01, 0.048, 0.006]} />
      </group>
      {/* Weight adjustment handwheel */}
      <group position={[-0.14, 0.88, wz * 0.46]}>
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} rotation={[Math.PI / 2, 0, 0]} scale={[0.035, 0.09, 0.035]} />
        <mesh position={[0, 0, 0.045]} material={MAT_BLACK_PLASTIC}>
          <torusGeometry args={[0.09, 0.016, 8, 16]} />
        </mesh>
      </group>
      {/* Tapered 4-sided pyramidal stainless dough hopper (aligned squarely via Y rotation) */}
      <group position={[-0.14, 1.38, 0]}>
        <mesh rotation={[0, Math.PI / 4, 0]} material={MAT_STAINLESS_BRIGHT} castShadow>
          <cylinderGeometry args={[0.5, 0.22, 0.56, 4]} />
        </mesh>
        {/* Top folded safety flange collar */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.29, 0]} scale={[0.78, 0.045, 0.78]} />
        {/* Rolled stainless perimeter safety rim bars */}
        {([-1, 1] as const).map((s) => (
          <group key={s}>
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0, 0.315, s * 0.39]} rotation={[0, 0, Math.PI / 2]} scale={[0.028, 0.78, 0.028]} />
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[s * 0.39, 0.315, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.028, 0.78, 0.028]} />
          </group>
        ))}
        {/* Pale dough mass resting inside pyramidal hopper */}
        <mesh geometry={GEO_UNIT_SPHERE} material={MAT_DOUGH} position={[0, 0.16, 0]} scale={[0.54, 0.24, 0.54]} />
      </group>
      {/* Translucent safety guard skirt atop hopper */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[-0.14, Math.min(hy - 0.04, 1.75), 0]} scale={[0.74, 0.12, 0.74]} />
      {/* Stainless outfeed belt deck with side rails & end roller at y=0.905 */}
      <group position={[lx * 0.26, 0.87, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, -0.01, -0.23]} scale={[lx * 0.56, 0.09, 0.035]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, -0.01, 0.23]} scale={[lx * 0.56, 0.09, 0.035]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, -0.015, 0]} scale={[lx * 0.54, 0.06, 0.44]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.035, 0]} scale={[lx * 0.55, 0.025, 0.4]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[lx * 0.28, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.075, 0.44, 0.075]} />
      </group>
      <ControlPanel position={[0.18, 0.86, wz * 0.48]} state={state} scale={0.76} />
    </group>
  );
}

/**
 * 5. Conical Rounder (R5) — tall precision conical teflon-coated drum with
 *    helical external dough-rounding channel track, top stainless flour-duster
 *    hopper cone, and heavy skirted pedestal base.
 */
export function RounderMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const coneRef = useRef<THREE.Group>(null);

  // True ascending helical external dough-rounding channel track wrapping the conical drum
  const trackGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const samples = 64;
    const turns = 2.6;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const angle = t * turns * Math.PI * 2;
      const radius = 0.42 - t * 0.21;
      const y = 0.58 + t * 0.56;
      pts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 64, 0.032, 8, false);
  }, []);

  useEffect(() => {
    return () => {
      trackGeo.dispose();
    };
  }, [trackGeo]);

  useFrame((_, delta) => {
    if (coneRef.current && state === 'running') {
      coneRef.current.rotation.y += Math.min(delta, 0.05) * 2.2;
    }
  });

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Heavy skirted stainless cylindrical pedestal base */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, 0.12, 0]} scale={[lx * 0.88, 0.14, wz * 0.88]} receiveShadow />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS} position={[0, 0.36, 0]} scale={[lx * 0.82, 0.38, wz * 0.82]} castShadow receiveShadow />
      {/* Upper collar flange & dough-catch drip rim */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.55, 0]} material={MAT_STAINLESS_BRIGHT}>
        <torusGeometry args={[lx * 0.42, 0.025, 8, 24]} />
      </mesh>
      {/* Spinning precision teflon-coated conical drum */}
      <group ref={coneRef} position={[0, 0.87, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh material={MAT_CONTROL_PANEL} castShadow>
          <cylinderGeometry args={[0.14, 0.39, 0.64, 24]} />
        </mesh>
        {/* Subtle vertical traction ribs on teflon drum */}
        {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang) => (
          <mesh
            key={ang}
            geometry={GEO_UNIT_BOX}
            material={MAT_STAINLESS_DARK}
            position={[Math.cos(ang) * 0.27, 0, Math.sin(ang) * 0.27]}
            rotation={[0, -ang, 0.35]}
            scale={[0.014, 0.6, 0.018]}
          />
        ))}
      </group>
      {/* Stationary external helical stainless dough-rounding channel track */}
      <mesh geometry={trackGeo} material={MAT_STAINLESS_BRIGHT} castShadow />
      {/* Vertical track support stanchions */}
      {[0.4, 2.5, 4.6].map((ang) => (
        <mesh
          key={ang}
          geometry={GEO_UNIT_CYL_LOW}
          material={MAT_STAINLESS_DARK}
          position={[Math.cos(ang) * 0.43, 0.82, Math.sin(ang) * 0.43]}
          scale={[0.024, 0.58, 0.024]}
        />
      ))}
      {/* Top stainless flour-duster hopper cone on overhead bracket arm */}
      <group position={[0, 1.26, 0]}>
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[-0.22, -0.06, -0.34]} scale={[0.028, 0.42, 0.028]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.11, 0.12, -0.17]} rotation={[0, -0.58, 0]} scale={[0.42, 0.03, 0.035]} />
        <mesh material={MAT_STAINLESS_BRIGHT} castShadow>
          <cylinderGeometry args={[0.16, 0.055, 0.22, 16]} />
        </mesh>
        <mesh position={[0, 0.13, 0]} material={MAT_POLYCARBONATE}>
          <cylinderGeometry args={[0.165, 0.165, 0.05, 16]} />
        </mesh>
      </group>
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
 * 9. Dough Sheeter (B3) — twin articulated stainless conveyor wings with roller
 *    end-drums, central twin-roller head with thickness adjustment handwheel/lever,
 *    stainless flour catch trays underneath, and hinged safety grid guards.
 */
export function DoughSheeterMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const upperRollerRef = useRef<THREE.Mesh>(null);
  const lowerRollerRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (state === 'running') {
      const dt = Math.min(delta, 0.05);
      if (upperRollerRef.current) upperRollerRef.current.rotation.z -= dt * 3.5;
      if (lowerRollerRef.current) lowerRollerRef.current.rotation.z += dt * 3.5;
    }
  });
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Sculpted tapered center pedestal housing */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_ENAMEL_GREY} position={[0, 0.18, 0]} scale={[0.74, 0.24, wz * 0.92]} receiveShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.58, 0]} scale={[0.64, 0.68, wz * 0.88]} castShadow receiveShadow />
      {/* Twin articulated stainless conveyor wings with side rails & roller end-drums */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * (lx * 0.25), 0.86, 0]}>
          {/* Side stainless table rails */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0.01, -wz * 0.39]} scale={[lx * 0.5, 0.09, 0.032]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0.01, wz * 0.39]} scale={[lx * 0.5, 0.09, 0.032]} />
          {/* Wing support bed */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, -0.005, 0]} scale={[lx * 0.48, 0.06, wz * 0.74]} />
          {/* Articulated wing brace strut */}
          <mesh
            geometry={GEO_UNIT_CYL_LOW}
            material={MAT_STAINLESS_DARK}
            position={[-side * 0.12, -0.18, 0]}
            rotation={[0, 0, side * 0.58]}
            scale={[0.032, 0.44, 0.032]}
          />
          {/* Stainless end-drum roller at wing tip */}
          <mesh
            geometry={GEO_UNIT_CYL}
            material={MAT_STAINLESS_BRIGHT}
            position={[side * (lx * 0.25), 0.02, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[0.08, wz * 0.74, 0.08]}
          />
          {/* Pull-out stainless flour catch tray slung underneath each wing */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[side * 0.08, -0.11, 0]} scale={[lx * 0.38, 0.03, wz * 0.68]} />
          {/* Hinged stainless wire safety grid guard + red interlock bar */}
          <group position={[-side * 0.04, 0.16, 0]}>
            {[-0.22, -0.11, 0, 0.11, 0.22].map((gz) => (
              <mesh
                key={gz}
                geometry={GEO_UNIT_CYL_LOW}
                material={MAT_STAINLESS_BRIGHT}
                position={[0, 0.01, gz]}
                rotation={[0, 0, Math.PI / 2]}
                scale={[0.012, 0.34, 0.012]}
              />
            ))}
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_RED} position={[side * 0.17, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.022, wz * 0.78, 0.022]} />
          </group>
        </group>
      ))}
      {/* Continuous PU sheeting conveyor belt at y=0.905 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx - 0.02, 0.025, wz * 0.68]} />
      {/* Rolled dough sheet resting on belt */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_DOUGH} position={[-0.45, 0.925, 0]} scale={[0.72, 0.02, wz * 0.5]} />
      {/* Central twin-roller head with arched side cheeks */}
      <group position={[0, 1.04, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.02, -wz * 0.42]} scale={[0.42, 0.34, 0.055]} castShadow />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.02, wz * 0.42]} scale={[0.42, 0.34, 0.055]} castShadow />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0.19, 0]} scale={[0.38, 0.05, wz * 0.88]} castShadow />
        {/* Upper & lower spinning chrome-stainless sheeting rollers */}
        <mesh
          ref={upperRollerRef}
          geometry={GEO_UNIT_CYL}
          material={MAT_STAINLESS_BRIGHT}
          position={[0, 0.06, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[0.135, wz * 0.78, 0.135]}
          userData={DYNAMIC_USER_DATA}
        />
        <mesh
          ref={lowerRollerRef}
          geometry={GEO_UNIT_CYL}
          material={MAT_STAINLESS_BRIGHT}
          position={[0, -0.09, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[0.11, wz * 0.78, 0.11]}
          userData={DYNAMIC_USER_DATA}
        />
        {/* Calibrated thickness adjustment quadrant + lever + knurled handwheel on +Z operator side */}
        <group position={[0.16, 0.12, wz * 0.46]}>
          <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.025, 0.14]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0.06, 0.08, 0.025]} rotation={[0, 0, -0.55]} scale={[0.025, 0.22, 0.02]} />
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_SAFETY_RED} position={[0.12, 0.17, 0.025]} scale={[0.055, 0.055, 0.055]} />
        </group>
        <group position={[-0.14, 0.06, wz * 0.47]}>
          <mesh material={MAT_BLACK_PLASTIC}>
            <torusGeometry args={[0.065, 0.014, 8, 16]} />
          </mesh>
        </group>
      </group>
      <ControlPanel position={[0, 0.72, wz * 0.48]} state={state} scale={0.72} />
    </group>
  );
}

/**
 * 10. Encrusting / Pao Forming Machine (B4) — sculpted twin vertical cylindrical
 *     stainless hoppers (dough & filling) with conical bottoms, geared drive housing,
 *     lower rotary shutter forming nozzle, and discharge belt.
 */
export function EncrusterMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Sculpted main stainless cabinet & rear geared drive housing */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.44, 0]} scale={[lx * 0.84, 0.8, wz * 0.88]} castShadow receiveShadow />
      {/* Rear stainless geared drive housing + horizontal motor cylinder */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 1.04, -wz * 0.28]} scale={[0.88, 0.48, 0.32]} castShadow />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_ENAMEL_GREY} position={[-0.28, 1.08, -wz * 0.38]} rotation={[0, 0, Math.PI / 2]} scale={[0.2, 0.36, 0.2]} />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_ENAMEL_GREY} position={[0.28, 1.08, -wz * 0.38]} rotation={[0, 0, Math.PI / 2]} scale={[0.2, 0.36, 0.2]} />
      {/* Cantilevered discharge belt with side rails & end rollers at y=0.905 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.87, -0.22]} scale={[lx + 0.06, 0.06, 0.028]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.87, 0.22]} scale={[lx + 0.06, 0.06, 0.028]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx + 0.08, 0.025, 0.4]} />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[lx * 0.52, 0.89, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.065, 0.42, 0.065]} />
      {/* Twin vertical cylindrical stainless hoppers with conical bottoms (Dough left, Filling right) */}
      {(
        [
          { x: -0.28, mat: MAT_DOUGH, r: 0.22 },
          { x: 0.28, mat: MAT_FILLING, r: 0.2 },
        ] as const
      ).map(({ x, mat, r }) => (
        <group key={x} position={[x, 1.24, -0.06]}>
          {/* Lower conical discharge funnel */}
          <mesh position={[0, -0.06, 0]} material={MAT_STAINLESS_BRIGHT} castShadow>
            <cylinderGeometry args={[r, 0.085, 0.22, 18]} />
          </mesh>
          {/* Upper cylindrical stainless hopper barrel */}
          <mesh position={[0, 0.16, 0]} material={MAT_STAINLESS_BRIGHT} castShadow>
            <cylinderGeometry args={[r, r, 0.24, 18]} />
          </mesh>
          {/* Rolled top rim ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.28, 0]} material={MAT_STAINLESS_DARK}>
            <torusGeometry args={[r, 0.016, 8, 22]} />
          </mesh>
          {/* Visible product inside hopper */}
          <mesh geometry={GEO_UNIT_SPHERE} material={mat} position={[0, 0.23, 0]} scale={[r * 1.65, 0.11, r * 1.65]} />
          {/* Angled stainless auger feed elbow converging to central shutter head */}
          <mesh
            geometry={GEO_UNIT_CYL_LOW}
            material={MAT_STAINLESS_DARK}
            position={[-Math.sign(x) * 0.12, -0.2, 0.04]}
            rotation={[0, 0, Math.sign(x) * 0.85]}
            scale={[0.085, 0.28, 0.085]}
          />
        </group>
      ))}
      {/* Lower rotary shutter forming nozzle & iris ring */}
      <group position={[0, 1.03, 0]}>
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} scale={[0.26, 0.14, 0.26]} />
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.07, 0]} material={MAT_STAINLESS_BRIGHT}>
          <torusGeometry args={[0.11, 0.02, 8, 18]} />
        </mesh>
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BLACK_PLASTIC} position={[0, -0.095, 0]} scale={[0.1, 0.04, 0.1]} />
      </group>
      {/* Framed polycarbonate safety shield */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.08, 0.24]} scale={[0.64, 0.28, 0.022]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 1.22, 0.24]} scale={[0.66, 0.025, 0.03]} />
      <ControlPanel position={[0.42, 0.72, wz * 0.46]} state={state} scale={0.72} />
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
