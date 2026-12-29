import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useBakeryStore } from '../../store';
import type { MachineModelProps } from './BakeryPrepMachines';
import { ControlPanel, MachineFeet } from './StationChrome';
import {
  GEO_UNIT_BOX,
  GEO_UNIT_CYL,
  GEO_UNIT_CYL_LOW,
  GEO_UNIT_PLANE,
  GEO_UNIT_SPHERE,
  MAT_BLACK_PLASTIC,
  MAT_BLUE_BELT,
  MAT_BRASS,
  MAT_CARTON,
  MAT_CONTROL_PANEL,
  MAT_CONVEYOR_BELT,
  MAT_COPPER,
  MAT_FILLING,
  MAT_FILM_ROLL,
  MAT_FRAME,
  MAT_INSULATED_WHITE,
  MAT_PALLET_BLUE,
  MAT_POLYCARBONATE,
  MAT_PRESSURE_DIAL,
  MAT_RUBBER,
  MAT_SAFETY_BLUE,
  MAT_SAFETY_GREEN,
  MAT_SAFETY_RED,
  MAT_SAFETY_YELLOW,
  MAT_SEAL_HEAT,
  MAT_STAINLESS,
  MAT_STAINLESS_BRIGHT,
  MAT_STAINLESS_DARK,
  MAT_STEAM_PIPE,
  MAT_STEAM_PUFF,
  MAT_UV_GLOW,
} from './materials';

const DYNAMIC_USER_DATA = { dynamic: true };
const _kettleSteamDummy = new THREE.Object3D();
const _kettleSteamColor = new THREE.Color();
const KETTLE_STEAM_FRESH = new THREE.Color('#FFFFFF');
const KETTLE_STEAM_FADE = new THREE.Color('#CBD5E1');

/**
 * 19. Depanning Station (R11) — suction gantry head + return pan rail.
 */
export function DepannerMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const headRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (headRef.current && state === 'running') {
      headRef.current.position.y = 1.18 + Math.sin(clock.getElapsedTime() * 2.2) * 0.07;
    }
  });
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.86, 0]} scale={[lx, 0.08, wz * 0.82]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx + 0.06, 0.025, wz * 0.6]} />
      {/* Legs */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[sx * (lx * 0.42), 0.43, sz * (wz * 0.36)]} scale={[0.06, 0.82, 0.06]} />
        ))
      )}
      {/* Gantry arch */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 1.15, -wz * 0.4]} scale={[0.12, 0.6, 0.08]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 1.15, wz * 0.4]} scale={[0.12, 0.6, 0.08]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 1.44, 0]} scale={[0.24, 0.12, wz * 0.88]} castShadow />
      {/* Animated suction cup manifold */}
      <group ref={headRef} position={[0, 1.18, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} scale={[0.48, 0.06, 0.48]} />
        {[-0.14, 0.14].map((x) =>
          [-0.14, 0.14].map((z) => (
            <mesh key={`${x}-${z}`} geometry={GEO_UNIT_CYL_LOW} material={MAT_SAFETY_BLUE} position={[x, -0.06, z]} scale={[0.07, 0.08, 0.07]} />
          ))
        )}
      </group>
      <ControlPanel position={[-lx * 0.35, 1.05, wz * 0.46]} state={state} scale={0.72} />
    </group>
  );
}

/**
 * 20. Bread Slicer (R13) — polycarbonate safety guard + multi-blade housing.
 */
export function SlicerMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Main stainless cabinet */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.44, 0]} scale={[lx * 0.84, 0.82, wz * 0.92]} castShadow receiveShadow />
      {/* Belt deck at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.06, 0.025, wz * 0.62]} />
      {/* Blade head arch */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 1.16, 0]} scale={[0.42, 0.52, wz * 0.92]} castShadow />
      {/* Multiple parallel vertical blade plates inside */}
      {[-0.18, -0.1, -0.02, 0.06, 0.14, 0.22].map((bz) => (
        <mesh key={bz} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 1.06, bz]} scale={[0.015, 0.32, 0.01]} />
      ))}
      {/* Polycarbonate infeed/outfeed guards */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[-0.45, 1.12, 0]} scale={[0.48, 0.36, wz * 0.84]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0.45, 1.12, 0]} scale={[0.48, 0.36, wz * 0.84]} />
      <ControlPanel position={[-0.45, 0.72, wz * 0.48]} state={state} scale={0.72} />
    </group>
  );
}

/**
 * 21. HFFS Flow-Wrap / Bagger (R14 & B9b) — infeed conveyor, translucent unwinding film roll,
 *     film web & forming collar, and reciprocating vertical heated sealing jaws.
 */
export function HffsMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const rollRef = useRef<THREE.Group>(null);
  const upperJawRef = useRef<THREE.Group>(null);
  const lowerJawRef = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    if (state === 'running') {
      const dt = Math.min(delta, 0.05);
      if (rollRef.current) rollRef.current.rotation.z -= dt * 2.4;
      const stroke = (Math.sin(clock.getElapsedTime() * 8.5) + 1) * 0.5; // 0..1
      if (upperJawRef.current) upperJawRef.current.position.y = 1.03 + stroke * 0.11;
      if (lowerJawRef.current) lowerJawRef.current.position.y = 0.94 - stroke * 0.04;
    }
  });

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} inset={0.16} />
      {/* Base stainless body under sealer */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[lx * 0.12, 0.44, 0]} scale={[lx * 0.65, 0.82, wz * 0.92]} castShadow receiveShadow />
      {/* Infeed conveyor wing */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[-lx * 0.16, 0.86, 0]} scale={[lx * 0.68, 0.08, wz * 0.56]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx + 0.06, 0.025, wz * 0.46]} />
      {/* Film roll holder arch & unwinding translucent packaging film roll */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.08, 1.32, -wz * 0.34]} scale={[0.12, 0.88, 0.06]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.08, 1.32, wz * 0.34]} scale={[0.12, 0.88, 0.06]} />
      <group ref={rollRef} position={[-0.08, 1.58, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_CYL} material={MAT_FILM_ROLL} rotation={[Math.PI / 2, 0, 0]} scale={[0.38, wz * 0.6, 0.38]} />
        {/* Subtle roll stripe markers so unwinding spin is clearly visible */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_BLUE} position={[0.185, 0, 0]} scale={[0.015, 0.035, wz * 0.58]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_BLUE} position={[-0.185, 0, 0]} scale={[0.015, 0.035, wz * 0.58]} />
        {/* Core shaft */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} rotation={[Math.PI / 2, 0, 0]} scale={[0.1, wz * 0.72, 0.1]} />
      </group>
      {/* Film tension guide roller + angled translucent unwinding film web */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0.08, 1.36, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.04, wz * 0.64, 0.04]} />
      <mesh
        geometry={GEO_UNIT_BOX}
        material={MAT_FILM_ROLL}
        position={[0.11, 1.18, 0]}
        rotation={[0, 0, -0.35]}
        scale={[0.012, 0.42, wz * 0.54]}
      />
      {/* Stainless forming collar (folding box / shoulder) */}
      <group position={[0.14, 1.0, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0.08, 0]} rotation={[0, 0, -0.22]} scale={[0.34, 0.028, wz * 0.5]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0.02, 0.01, -wz * 0.25]} scale={[0.32, 0.16, 0.024]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0.02, 0.01, wz * 0.25]} scale={[0.32, 0.16, 0.024]} />
      </group>
      {/* Sealing head transparent guard + reciprocating upper & lower vertical sealing jaws */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[lx * 0.28, 1.14, 0]} scale={[0.72, 0.42, wz * 0.78]} />
      <group ref={upperJawRef} position={[lx * 0.28, 1.08, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} scale={[0.16, 0.09, wz * 0.54]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SEAL_HEAT} position={[0, -0.05, 0]} scale={[0.07, 0.03, wz * 0.52]} />
      </group>
      <group ref={lowerJawRef} position={[lx * 0.28, 0.92, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} scale={[0.14, 0.06, wz * 0.54]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SEAL_HEAT} position={[0, 0.035, 0]} scale={[0.07, 0.024, wz * 0.52]} />
      </group>
      <ControlPanel position={[lx * 0.28, 1.34, wz * 0.48]} state={state} scale={0.85} />
    </group>
  );
}

/**
 * 22. Metal Detector CCP-3 (R15 & B10) — aperture frame, scrolling blue belt,
 *     actuated pneumatic reject pusher arm on simSnapshot.lastRejectPulseSec,
 *     and locked red reject bin with flashing red strobe beacon.
 */
export function MetalDetectorMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;

  const prevPulseRef = useRef<number | undefined>(undefined);
  const actuateTimerRef = useRef(0);
  const strobeTimerRef = useRef(0);
  const pusherRef = useRef<THREE.Group>(null);
  const strobeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // Read reject pulse & active deviations directly from store without React re-renders
    const storeState = useBakeryStore.getState();
    const lastRejectPulse = storeState.simSnapshot?.lastRejectPulseSec?.[station.id];
    if (lastRejectPulse !== undefined && lastRejectPulse !== prevPulseRef.current) {
      prevPulseRef.current = lastRejectPulse;
      actuateTimerRef.current = 0.55;
      strobeTimerRef.current = 1.8;
    }

    let hasMetalDeviation = false;
    const activeDevs = storeState.activeDeviations;
    for (let i = 0; i < activeDevs.length; i++) {
      const d = activeDevs[i];
      if (
        d.active &&
        d.type === 'metal_contamination' &&
        (d.stationId === station.id || d.ccpId === 'CCP-3')
      ) {
        hasMetalDeviation = true;
        break;
      }
    }

    if (actuateTimerRef.current > 0) {
      actuateTimerRef.current = Math.max(0, actuateTimerRef.current - dt);
    }
    if (strobeTimerRef.current > 0) {
      strobeTimerRef.current = Math.max(0, strobeTimerRef.current - dt);
    }

    // Compute brisk pneumatic push-out & retract stroke (0..1)
    let extend = 0;
    if (actuateTimerRef.current > 0) {
      // Fast push out in first 35%, brisk retract over remaining 65%
      const progress = 1 - actuateTimerRef.current / 0.55;
      extend = progress < 0.35 ? progress / 0.35 : Math.max(0, 1 - (progress - 0.35) / 0.65);
    } else if (hasMetalDeviation) {
      // Periodic demonstration reject sweep while metal contamination deviation is active
      const cycle = t % 1.4;
      extend = cycle < 0.45 ? Math.sin((cycle / 0.45) * Math.PI) : 0;
    }

    if (pusherRef.current) {
      pusherRef.current.position.z = -wz * 0.22 + extend * (wz * 0.58);
    }

    const isAlarm = state === 'ccp_hold' || state === 'down' || hasMetalDeviation;
    if (ledMatRef.current) {
      const hex = isAlarm ? '#FF1E1E' : '#10B981';
      ledMatRef.current.color.set(hex);
      ledMatRef.current.emissive.set(hex);
      ledMatRef.current.emissiveIntensity = isAlarm ? 2.4 : 1.5;
    }

    if (strobeMatRef.current) {
      const alarmActive = strobeTimerRef.current > 0 || hasMetalDeviation || state === 'ccp_hold';
      if (alarmActive) {
        const flash = Math.sin(t * 20) > 0 ? 3.2 : 0.45;
        strobeMatRef.current.emissiveIntensity = flash;
      } else {
        strobeMatRef.current.emissiveIntensity = 0.12;
      }
    }
  });

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Frame legs */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.85, 0]} scale={[lx, 0.08, wz * 0.88]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_BLUE_BELT} position={[0, 0.905, 0]} scale={[lx + 0.06, 0.025, wz * 0.68]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[sx * (lx * 0.4), 0.42, sz * (wz * 0.38)]} scale={[0.055, 0.8, 0.055]} />
        ))
      )}
      {/* Rectangular stainless aperture tunnel */}
      <group position={[-0.1, 1.12, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0.2, 0]} scale={[0.42, 0.12, wz * 0.96]} castShadow />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, -0.02, -wz * 0.42]} scale={[0.42, 0.42, 0.1]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, -0.02, wz * 0.42]} scale={[0.42, 0.42, 0.1]} />
        {/* Status LED strip (active-scan green #10B981 / alarm red) */}
        <mesh geometry={GEO_UNIT_PLANE} position={[0, 0.2, wz * 0.49]} scale={[0.26, 0.04, 1]} castShadow={false} receiveShadow={false} userData={DYNAMIC_USER_DATA}>
          <meshStandardMaterial ref={ledMatRef} color="#10B981" emissive="#10B981" emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
      </group>
      {/* Stationary pneumatic cylinder housing on -Z rear side */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0.4, 1.0, -wz * 0.44]} scale={[0.14, 0.12, 0.26]} />
      {/* Actuated pneumatic reject pusher arm + yellow paddle */}
      <group ref={pusherRef} position={[0.4, 1.0, -wz * 0.22]} userData={DYNAMIC_USER_DATA}>
        {/* Stainless piston rod */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]} scale={[0.032, 0.32, 0.032]} />
        {/* High-visibility yellow/red reject pusher paddle */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} position={[0, 0, 0.02]} scale={[0.2, 0.13, 0.04]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_RED} position={[0, 0, 0.045]} scale={[0.16, 0.09, 0.015]} />
      </group>
      {/* LOCKED red reject bin positioned cleanly on +Z front side + flashing strobe beacon */}
      <group position={[0.4, 0.28, wz * 0.72]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_RED} scale={[0.44, 0.56, 0.38]} castShadow />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_BLACK_PLASTIC} position={[0, 0.29, 0]} scale={[0.46, 0.04, 0.4]} />
        {/* Gold padlock icon */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_BRASS} position={[0, 0.16, 0.2]} scale={[0.07, 0.08, 0.03]} />
        {/* Bright HDR red strobe beacon atop locked reject bin */}
        <group position={[0.14, 0.36, -0.1]}>
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_CONTROL_PANEL} position={[0, -0.025, 0]} scale={[0.095, 0.04, 0.095]} />
          <mesh geometry={GEO_UNIT_CYL} position={[0, 0.04, 0]} scale={[0.082, 0.095, 0.082]} userData={DYNAMIC_USER_DATA}>
            <meshStandardMaterial
              ref={strobeMatRef}
              color="#FF1E1E"
              emissive="#FF1E1E"
              emissiveIntensity={0.1}
              roughness={0.18}
              transparent
              opacity={0.92}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
      <ControlPanel position={[-0.1, 1.48, 0]} state={state} scale={0.62} />
    </group>
  );
}

/**
 * 23. Checkweigher (R16) — short dynamic scale conveyor + tall HMI display pole.
 */
export function CheckweigherMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.42, 0]} scale={[lx * 0.72, 0.78, wz * 0.78]} castShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.85, 0]} scale={[lx, 0.07, wz * 0.84]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx + 0.06, 0.025, wz * 0.65]} />
      {/* Display pole */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, 1.25, -wz * 0.42]} scale={[0.045, 0.82, 0.045]} />
      <ControlPanel position={[0, 1.56, -wz * 0.36]} state={state} scale={0.78} />
    </group>
  );
}

/**
 * 24. Cartoning & Palletizing Station (R17 & B11) — packing table + blue plastic pallet + stacked cartons.
 */
export function CartoningStationMachine({ station }: MachineModelProps) {
  const [lx, wz] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Roller packing table on left */}
      <group position={[-lx * 0.22, 0, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.88, 0]} scale={[lx * 0.52, 0.06, wz * 0.88]} castShadow receiveShadow />
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}-${sz}`} geometry={GEO_UNIT_CYL_LOW} material={MAT_FRAME} position={[sx * (lx * 0.22), 0.44, sz * (wz * 0.36)]} scale={[0.05, 0.84, 0.05]} />
          ))
        )}
        {/* Open cartons on table */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[-0.22, 1.06, 0]} scale={[0.42, 0.3, 0.34]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[0.26, 1.06, 0.1]} scale={[0.38, 0.3, 0.32]} />
      </group>
      {/* Blue hygienic plastic pallet + stacked FG cartons on right */}
      <group position={[lx * 0.26, 0, 0]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_PALLET_BLUE} position={[0, 0.075, 0]} scale={[1.15, 0.15, 0.98]} receiveShadow />
        {/* Layer 1 */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[-0.26, 0.32, -0.22]} scale={[0.48, 0.32, 0.4]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[0.26, 0.32, -0.22]} scale={[0.48, 0.32, 0.4]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[-0.26, 0.32, 0.22]} scale={[0.48, 0.32, 0.4]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[0.26, 0.32, 0.22]} scale={[0.48, 0.32, 0.4]} />
        {/* Layer 2 */}
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[-0.26, 0.65, -0.22]} scale={[0.48, 0.32, 0.4]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[0.26, 0.65, -0.22]} scale={[0.48, 0.32, 0.4]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_CARTON} position={[-0.26, 0.65, 0.22]} scale={[0.48, 0.32, 0.4]} />
      </group>
    </group>
  );
}

/**
 * 25. Filling Prep Table + Wash Sink (F1).
 */
export function PrepTableMachine({ station }: MachineModelProps) {
  const [lx, wz] = station.size;
  const topY = 0.88;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, topY, 0]} scale={[lx, 0.055, wz]} castShadow receiveShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.25, 0]} scale={[lx - 0.14, 0.035, wz - 0.14]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} geometry={GEO_UNIT_CYL_LOW} material={MAT_FRAME} position={[sx * (lx / 2 - 0.1), topY / 2, sz * (wz / 2 - 0.1)]} scale={[0.05, topY - 0.04, 0.05]} />
        ))
      )}
      {/* Integrated wash sink basin & gooseneck faucet */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.58, topY - 0.08, 0]} scale={[0.58, 0.22, 0.56]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[-0.58, topY + 0.22, -0.32]} scale={[0.028, 0.42, 0.028]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[-0.58, topY + 0.41, -0.22]} rotation={[Math.PI / 2, 0, 0]} scale={[0.024, 0.22, 0.024]} />
      {/* Blue cutting board (filling color code) */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_BLUE} position={[0.28, topY + 0.04, 0.05]} scale={[0.52, 0.03, 0.36]} />
      {/* Stainless prep bowls */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0.8, topY + 0.1, -0.1]} scale={[0.28, 0.16, 0.28]} />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_FILLING} position={[0.8, topY + 0.14, -0.1]} scale={[0.24, 0.09, 0.24]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_GREEN} position={[0.32, 0.36, 0]} scale={[0.45, 0.2, 0.38]} />
    </group>
  );
}

const KETTLE_PUFF_COUNT = 8;

/**
 * 26. Jacketed Steam Kettle CCP-2a (F2) — tilting cylinder, steam jacket collar,
 *     rotating agitator, steam inlet & gauge, and rising volumetric steam plumes.
 */
export function JacketedKettleMachine({ station, state }: MachineModelProps) {
  const [lx, wz] = station.size;
  const agitatorRef = useRef<THREE.Group>(null);
  const steamInstancedRef = useRef<THREE.InstancedMesh>(null);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    if (agitatorRef.current && state === 'running') {
      agitatorRef.current.rotation.y += dt * 2.4;
    }

    const active = state === 'running' || state === 'idle';
    const intensity = state === 'running' ? 1 : 0.5;
    const steamMesh = steamInstancedRef.current;
    if (steamMesh) {
      if (!active) {
        steamMesh.count = 0;
      } else {
        steamMesh.count = KETTLE_PUFF_COUNT;
        for (let idx = 0; idx < KETTLE_PUFF_COUNT; idx++) {
          const phase = (t * 0.46 + idx / KETTLE_PUFF_COUNT) % 1;
          const envelope = Math.sin(phase * Math.PI);
          const s = (0.16 + phase * 0.44) * (0.35 + 0.65 * envelope) * intensity;

          _kettleSteamDummy.position.set(
            Math.sin(t * 1.2 + idx * 1.9) * (0.08 + phase * 0.18),
            1.15 + phase * 1.15,
            Math.cos(t * 1.0 + idx * 2.3) * (0.08 + phase * 0.18)
          );
          _kettleSteamDummy.rotation.set(0, 0, 0);
          _kettleSteamDummy.scale.set(s, s * 0.72, s);
          _kettleSteamDummy.updateMatrix();
          steamMesh.setMatrixAt(idx, _kettleSteamDummy.matrix);

          _kettleSteamColor.lerpColors(KETTLE_STEAM_FRESH, KETTLE_STEAM_FADE, phase);
          steamMesh.setColorAt(idx, _kettleSteamColor);
        }
        steamMesh.instanceMatrix.needsUpdate = true;
        if (steamMesh.instanceColor) steamMesh.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} />
      {/* Side trunnion tilt pedestals */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-lx * 0.4, 0.48, 0]} scale={[0.16, 0.92, 0.38]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[lx * 0.4, 0.48, 0]} scale={[0.16, 0.92, 0.38]} />
      {/* Steam jacket supply pipe & pressure dial on left trunnion */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STEAM_PIPE} position={[-lx * 0.48, 0.56, -0.12]} scale={[0.045, 0.65, 0.045]} />
      <group position={[-lx * 0.48, 0.92, -0.12]}>
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.04, 0.14]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_PRESSURE_DIAL} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.022]} scale={[0.11, 0.01, 0.11]} />
      </group>
      {/* Main kettle vessel */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 0.68, 0]} scale={[0.92, 0.82, 0.92]} castShadow />
      {/* Copper/steam jacket collar band */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_COPPER} position={[0, 0.56, 0]} scale={[0.98, 0.28, 0.98]} />
      {/* Filling surface inside */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_FILLING} position={[0, 1.02, 0]} scale={[0.84, 0.14, 0.84]} />
      {/* Rotating agitator shaft & paddles */}
      <group ref={agitatorRef} position={[0, 1.08, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, 0.16, 0]} scale={[0.05, 0.48, 0.05]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, -0.02, 0]} scale={[0.64, 0.05, 0.04]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 0.06, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.56, 0.05, 0.04]} />
      </group>
      {/* Top agitator motor bridge */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 1.38, 0]} scale={[0.98, 0.08, 0.18]} />
      <mesh geometry={GEO_UNIT_CYL} material={MAT_CONTROL_PANEL} position={[0, 1.54, 0]} scale={[0.24, 0.24, 0.24]} />
      {/* Handwheel tilt crank */}
      <mesh rotation={[0, Math.PI / 2, 0]} position={[lx * 0.48, 0.86, 0]} material={MAT_SAFETY_RED}>
        <torusGeometry args={[0.14, 0.02, 8, 16]} />
      </mesh>
      {/* Instanced volumetric rising steam plumes (1 draw call for all 8 puffs) */}
      <instancedMesh
        ref={steamInstancedRef}
        args={[GEO_UNIT_SPHERE, MAT_STEAM_PUFF, KETTLE_PUFF_COUNT]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
        userData={DYNAMIC_USER_DATA}
      />
      <ControlPanel position={[-lx * 0.4, 1.08, 0.22]} state={state} scale={0.78} />
    </group>
  );
}

/**
 * 27. Blast Chiller CCP-2b (F3) — stainless insulated vertical chiller cabinet.
 */
export function BlastChillerMachine({ station, state }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} inset={0.14} />
      {/* Insulated stainless cabinet */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, hy / 2, 0]} scale={[lx, hy - 0.08, wz]} castShadow receiveShadow />
      {/* Twin front doors */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[-lx * 0.24, hy * 0.46, wz / 2 + 0.025]} scale={[lx * 0.45, hy * 0.78, 0.05]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[lx * 0.24, hy * 0.46, wz / 2 + 0.025]} scale={[lx * 0.45, hy * 0.78, 0.05]} />
      {/* Vertical door handles */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[-0.08, hy * 0.48, wz / 2 + 0.08]} scale={[0.032, 0.48, 0.032]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0.08, hy * 0.48, wz / 2 + 0.08]} scale={[0.032, 0.48, 0.032]} />
      {/* Top evaporator louver unit */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, hy - 0.14, wz / 2 + 0.02]} scale={[lx * 0.88, 0.22, 0.04]} />
      <ControlPanel position={[lx * 0.34, hy - 0.26, wz / 2 + 0.05]} state={state} scale={0.68} />
    </group>
  );
}

/**
 * 28. Pass-Box (F4) — stainless interlock cabinet bridging filling wall Z=29.5.
 */
export function PassBoxMachine({ station }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  return (
    <group>
      {/* Pedestal base resting cleanly on floor */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.44, 0]} scale={[lx * 0.94, 0.84, wz * 0.9]} castShadow />
      {/* Pass-box stainless chamber bridging wall */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 1.24, 0]} scale={[lx, 0.8, wz + 0.12]} castShadow receiveShadow />
      {/* Inner UV-C sanitization HDR light bar + visible header strips on both sides */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_UV_GLOW} position={[0, 1.56, 0]} scale={[lx * 0.72, 0.04, wz * 0.72]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_UV_GLOW} position={[0, 1.56, wz / 2 + 0.075]} scale={[lx * 0.68, 0.036, 0.025]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_UV_GLOW} position={[0, 1.56, -wz / 2 - 0.075]} scale={[lx * 0.68, 0.036, 0.025]} />
      {/* Transparent inspection doors on both sides (north & south) */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.24, wz / 2 + 0.07]} scale={[lx * 0.76, 0.56, 0.03]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.24, -wz / 2 - 0.07]} scale={[lx * 0.76, 0.56, 0.03]} />
      {/* Interlock handles & status indicator */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_GREEN} position={[lx * 0.32, 1.24, wz / 2 + 0.09]} scale={[0.06, 0.16, 0.03]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_RED} position={[lx * 0.32, 1.24, -wz / 2 - 0.09]} scale={[0.06, 0.16, 0.03]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_RUBBER} position={[0, hy + 0.04, 0]} scale={[lx + 0.08, 0.06, wz + 0.16]} />
    </group>
  );
}
