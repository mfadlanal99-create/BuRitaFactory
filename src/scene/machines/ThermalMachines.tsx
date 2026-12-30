import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { useBakeryStore } from '../../store';
import type { MachineModelProps } from './BakeryPrepMachines';
import { ControlPanel, MachineFeet } from './StationChrome';
import { createRoundedHelixPoints } from './geometryUtils';
import {
  GEO_UNIT_BOX,
  GEO_UNIT_CYL,
  GEO_UNIT_CYL_LOW,
  GEO_UNIT_PLANE,
  GEO_UNIT_SPHERE,
  MAT_BAKPAO,
  MAT_BRASS,
  MAT_BREAD_BAKED,
  MAT_CONTROL_PANEL,
  MAT_CONVEYOR_BELT,
  MAT_COOL_LED,
  MAT_DIAMOND_PLATE,
  MAT_DOUGH,
  MAT_FRAME,
  MAT_FROST,
  MAT_FROST_MIST,
  MAT_INSULATED_BLUE,
  MAT_INSULATED_WHITE,
  MAT_KILL_STEP_RED,
  MAT_MESH_BELT,
  MAT_MOISTURE,
  MAT_OVEN_GLOW,
  MAT_OVEN_INTERIOR,
  MAT_OVEN_WINDOW_GLOW,
  MAT_PAN_METAL,
  MAT_POLYCARBONATE,
  MAT_PRESSURE_DIAL,
  MAT_PROOFER_GLASS,
  MAT_SAFETY_RED,
  MAT_SAFETY_YELLOW,
  MAT_STAINLESS,
  MAT_STAINLESS_BRIGHT,
  MAT_STAINLESS_DARK,
  MAT_STEAMER_WINDOW_GLOW,
  MAT_STEAM_PIPE,
  MAT_STEAM_PUFF,
} from './materials';

const DYNAMIC_USER_DATA = { dynamic: true };
const _steamDummy = new THREE.Object3D();
const _steamColor = new THREE.Color();
const STEAM_COLOR_FRESH = new THREE.Color('#FFFFFF');
const STEAM_COLOR_FADE = new THREE.Color('#CBD5E1');

/**
 * Shared internal rack trolley rendered inside final proofer & bakpao proofer.
 */
function ProoferRackTrolley({ position, isBakpao = false }: { position: [number, number, number]; isBakpao?: boolean }) {
  return (
    <group position={position} userData={DYNAMIC_USER_DATA}>
      {[-0.28, 0.28].map((sx) =>
        [-0.36, 0.36].map((sz) => (
          <mesh key={`${sx}-${sz}`} geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[sx, 0.9, sz]} scale={[0.028, 1.75, 0.028]} />
        ))
      )}
      {[0.35, 0.72, 1.09, 1.46].map((y) => (
        <group key={y} position={[0, y, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_PAN_METAL} scale={[0.56, 0.03, 0.72]} />
          <mesh geometry={GEO_UNIT_BOX} material={isBakpao ? MAT_BAKPAO : MAT_DOUGH} position={[-0.12, 0.045, -0.15]} scale={[0.2, 0.06, 0.2]} />
          <mesh geometry={GEO_UNIT_BOX} material={isBakpao ? MAT_BAKPAO : MAT_DOUGH} position={[0.12, 0.045, 0.15]} scale={[0.2, 0.06, 0.2]} />
        </group>
      ))}
    </group>
  );
}

/**
 * 12 & 13. Final Proofer Room (R9) & Bakpao Proofer (B6) — glass enclosure with rack trolleys & moisture haze.
 */
export function FinalProoferMachine({ station, state, cutaway }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const isBakpao = station.machineType === 'bakpao_proofer';
  const moistureRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (moistureRef.current) {
      const mat = moistureRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.1 + Math.sin(clock.getElapsedTime() * 1.1) * 0.04;
    }
  });

  return (
    <group>
      {/* Diamond-tread stainless floor threshold */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_DIAMOND_PLATE} position={[0, 0.03, 0]} scale={[lx, 0.06, wz]} receiveShadow />
      {/* Solid insulated back wall */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[0, hy / 2, -wz / 2 + 0.05]} scale={[lx, hy, 0.1]} castShadow />
      {/* Side pillars */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}-${sz}`}
            geometry={GEO_UNIT_BOX}
            material={MAT_STAINLESS_DARK}
            position={[sx * (lx / 2 - 0.06), hy / 2, sz * (wz / 2 - 0.06)]}
            scale={[0.12, hy, 0.12]}
          />
        ))
      )}
      {/* Roof (cutaway hides top lid for clear inspection) */}
      {!cutaway && (
        <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[0, hy - 0.06, 0]} scale={[lx, 0.12, wz]} castShadow />
      )}
      {/* Glass front/side enclosure */}
      {!cutaway && (
        <mesh geometry={GEO_UNIT_BOX} material={MAT_PROOFER_GLASS} position={[0, hy / 2, wz / 2 - 0.02]} scale={[lx - 0.16, hy - 0.2, 0.04]} />
      )}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_PROOFER_GLASS} position={[-lx / 2 + 0.02, hy / 2, 0]} scale={[0.04, hy - 0.2, wz - 0.16]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_PROOFER_GLASS} position={[lx / 2 - 0.02, hy / 2, 0]} scale={[0.04, hy - 0.2, wz - 0.16]} />
      {/* Subtle internal moisture cloud */}
      <mesh ref={moistureRef} geometry={GEO_UNIT_BOX} material={MAT_MOISTURE} position={[0, hy * 0.56, 0]} scale={[lx * 0.82, hy * 0.65, wz * 0.82]} userData={DYNAMIC_USER_DATA} />
      {/* Internal rack trolleys */}
      <ProoferRackTrolley position={[-0.62, 0.06, -0.55]} isBakpao={isBakpao} />
      <ProoferRackTrolley position={[0.62, 0.06, -0.55]} isBakpao={isBakpao} />
      {wz > 3.2 && (
        <>
          <ProoferRackTrolley position={[-0.62, 0.06, 0.72]} isBakpao={isBakpao} />
          <ProoferRackTrolley position={[0.62, 0.06, 0.72]} isBakpao={isBakpao} />
        </>
      )}
      {/* Through conveyor track at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.08, 0.025, 0.58]} />
      <ControlPanel position={[-lx / 2 + 0.35, 1.38, wz / 2 + 0.05]} state={state} scale={0.9} />
    </group>
  );
}

const OVEN_WINDOW_XS = [-2.55, -0.95, 1.85];
const OVEN_BURNER_XS = [-4.8, -3.2, -1.6, 1.6, 3.2, 4.8];
const OVEN_SEAM_XS = [-6.25, -3.75, -1.25, 1.25, 3.75, 6.25];
const SPROCKET_TEETH_ANGLES = [0, 0.785, 1.57, 2.356];

/**
 * Isolated memoized PID temperature plate for Tunnel Oven R10 so the entire
 * 30+ mesh oven never re-renders when live CCP-1 temperature jitters.
 */
const OvenPidPlate = memo(function OvenPidPlate({
  position,
}: {
  position: [number, number, number];
}) {
  const pidText = useBakeryStore((s) => {
    const v = s.simSnapshot?.haccpLive['CCP-1']?.value;
    return v !== undefined ? `${v.toFixed(1)} °C` : '95.4 °C';
  });
  const pidColor = useBakeryStore((s) => {
    const st = s.simSnapshot?.haccpLive['CCP-1']?.status;
    return st === 'deviation' ? '#EF4444' : st === 'warning' ? '#F59E0B' : '#22C55E';
  });

  return (
    <group position={position} userData={DYNAMIC_USER_DATA}>
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} scale={[0.74, 0.34, 0.06]} castShadow={false} />
      <mesh
        geometry={GEO_UNIT_PLANE}
        position={[0, -0.02, 0.034]}
        scale={[0.64, 0.16, 1]}
        castShadow={false}
        receiveShadow={false}
      >
        <meshStandardMaterial color="#090D16" emissive={pidColor} emissiveIntensity={0.22} roughness={0.2} />
      </mesh>
      <Text
        position={[0, 0.1, 0.036]}
        fontSize={0.052}
        color="#CBD5E1"
        anchorX="center"
        anchorY="middle"
        fontWeight={700}
        castShadow={false}
        receiveShadow={false}
      >
        PID CORE TEMP (CCP-1)
      </Text>
      <Text
        position={[0, -0.02, 0.038]}
        fontSize={0.1}
        color={pidColor}
        anchorX="center"
        anchorY="middle"
        fontWeight={800}
        castShadow={false}
        receiveShadow={false}
      >
        {pidText}
      </Text>
    </group>
  );
});

/**
 * 14. Tunnel Oven Pass-Through (R10) — straddles Kill-Step Wall X=36,
 * 3 illuminated inspection windows, live PID temp plate, animated radiant burner bars,
 * motorized rotating end sprockets, chimney flues, and cutaway support.
 */
export function TunnelOvenMachine({ station, state, cutaway }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const glowRef = useRef<THREE.MeshStandardMaterial>(null);
  const inSprocketRef = useRef<THREE.Group>(null);
  const outSprocketRef = useRef<THREE.Group>(null);

  // Single shared HDR emissive material across all 6 radiant burner bars
  const burnerMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FF5A1F',
        emissive: '#FF5A1F',
        emissiveIntensity: 2.9,
        roughness: 0.26,
        toneMapped: false,
      }),
    []
  );
  const burnerMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    burnerMatRef.current = burnerMat;
    return () => {
      burnerMatRef.current = null;
      burnerMat.dispose();
    };
  }, [burnerMat]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const active = state === 'running' || state === 'ccp_hold';
    if (glowRef.current) {
      const base = state === 'ccp_hold' ? 0.75 : active ? 2.6 : 0.45;
      glowRef.current.emissiveIntensity = base + Math.sin(t * 5.2) * 0.32;
    }
    if (burnerMatRef.current) {
      const burnerBase = state === 'ccp_hold' ? 0.85 : state === 'running' ? 2.9 : 0.4;
      burnerMatRef.current.emissiveIntensity = burnerBase + Math.sin(t * 6.8) * 0.38;
    }
    if (state === 'running') {
      if (inSprocketRef.current) inSprocketRef.current.rotation.z -= dt * 2.6;
      if (outSprocketRef.current) outSprocketRef.current.rotation.z -= dt * 2.6;
    }
  });

  const flueHeight = cutaway ? 2.4 : 4.4;

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} inset={0.35} />
      {/* Lower insulated plinth & legs */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.38, 0]} scale={[lx - 0.25, 0.68, wz - 0.12]} castShadow receiveShadow />
      {/* Back wall (always visible) */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 1.15, -wz / 2 + 0.12]} scale={[lx - 0.5, hy - 0.72, 0.2]} castShadow />
      {/* Interior refractory floor & chamber */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_OVEN_INTERIOR} position={[0, 0.8, 0]} scale={[lx - 0.55, 0.16, wz - 0.42]} />
      {/* Continuous scrolling wire mesh belt at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_MESH_BELT} position={[0, 0.9, 0]} scale={[lx + 0.15, 0.032, wz * 0.58]} />
      {/* Motorized end sprockets at both infeed & outfeed */}
      {([-1, 1] as const).map((end) => (
        <group key={end} position={[end * (lx / 2 + 0.02), 0.88, 0]}>
          <group ref={end === -1 ? inSprocketRef : outSprocketRef} userData={DYNAMIC_USER_DATA}>
            <mesh
              geometry={GEO_UNIT_CYL}
              material={MAT_STAINLESS_BRIGHT}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[0.14, wz * 0.66, 0.14]}
            />
            {SPROCKET_TEETH_ANGLES.map((ang) => (
              <mesh
                key={ang}
                geometry={GEO_UNIT_BOX}
                material={MAT_STAINLESS_DARK}
                rotation={[0, 0, ang]}
                scale={[0.18, 0.025, wz * 0.64]}
              />
            ))}
          </group>
          {/* Side bearing blocks */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, 0, -wz * 0.36]} scale={[0.12, 0.12, 0.08]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, 0, wz * 0.36]} scale={[0.12, 0.12, 0.08]} />
        </group>
      ))}
      {/* Outfeed drive gearbox motor */}
      <mesh
        geometry={GEO_UNIT_CYL}
        material={MAT_CONTROL_PANEL}
        position={[lx / 2 - 0.08, 0.82, -wz * 0.48]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.2, 0.24, 0.2]}
      />
      {/* Baked loaves travelling inside */}
      {[-3.6, -2.0, -0.4, 1.2, 2.8].map((bx) => (
        <mesh key={bx} geometry={GEO_UNIT_BOX} material={MAT_BREAD_BAKED} position={[bx, 0.96, 0]} scale={[0.38, 0.11, 0.24]} />
      ))}
      {/* Animated glowing radiant burner bars visible on cutaway */}
      {OVEN_BURNER_XS.map((hx) => (
        <group key={hx} position={[hx, 1.33, 0]}>
          <mesh
            geometry={GEO_UNIT_CYL_LOW}
            material={burnerMat}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[0.048, wz * 0.66, 0.048]}
            userData={DYNAMIC_USER_DATA}
          />
          {/* Reflector hood strip above burner */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.05, 0]} scale={[0.1, 0.02, wz * 0.68]} />
        </group>
      ))}
      {/* Orange HDR interior glow planes at both mouths */}
      <mesh position={[-lx / 2 + 0.28, 1.12, 0]} rotation={[0, -Math.PI / 2, 0]} userData={DYNAMIC_USER_DATA}>
        <planeGeometry args={[wz * 0.62, 0.42]} />
        <meshStandardMaterial ref={glowRef} color="#FF5A1F" emissive="#FF5A1F" emissiveIntensity={2.6} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[lx / 2 - 0.28, 1.12, 0]} rotation={[0, Math.PI / 2, 0]} material={MAT_OVEN_GLOW}>
        <planeGeometry args={[wz * 0.62, 0.42]} />
      </mesh>
      {/* Front stainless enclosure & roof (removed when cutaway is ON) */}
      {!cutaway && (
        <>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 1.15, wz / 2 - 0.12]} scale={[lx - 0.5, hy - 0.72, 0.2]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, hy - 0.04, 0]} scale={[lx - 0.4, 0.14, wz]} castShadow />
          {/* Vertical modular insulated panel expansion seams every 2.5 m along front & roof */}
          {OVEN_SEAM_XS.map((sx) => (
            <group key={`seam-f-${sx}`} position={[sx, 0, 0]}>
              <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 1.15, wz / 2 - 0.01]} scale={[0.045, hy - 0.7, 0.025]} />
              <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, hy + 0.035, 0]} scale={[0.05, 0.022, wz + 0.02]} />
            </group>
          ))}
        </>
      )}
      {/* Rear modular panel expansion seams every 2.5 m (always visible) */}
      {OVEN_SEAM_XS.map((sx) => (
        <mesh key={`seam-b-${sx}`} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[sx, 1.15, -wz / 2 + 0.01]} scale={[0.045, hy - 0.7, 0.025]} />
      ))}
      {/* Top longitudinal gas-burner supply manifold pipe with vertical injectors & pressure gauges */}
      <group position={[0, hy + 0.26, 0.22]}>
        {/* Longitudinal gas supply header pipe (safety yellow gas line) */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_SAFETY_YELLOW} rotation={[0, 0, Math.PI / 2]} scale={[0.09, lx - 2.2, 0.09]} castShadow />
        {/* Brushed stainless pipe support stanchions */}
        {[-5.2, -2.4, 2.4, 5.2].map((px) => (
          <mesh key={`sup-${px}`} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[px, -0.12, 0]} scale={[0.06, 0.22, 0.14]} />
        ))}
        {/* Vertical burner injector drop pipes, solenoid valves & pressure gauges along crown */}
        {OVEN_BURNER_XS.map((bx) => (
          <group key={`inj-${bx}`} position={[bx, -0.14, 0]}>
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} scale={[0.055, 0.24, 0.055]} />
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, -0.1, 0]} scale={[0.11, 0.035, 0.11]} />
            <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, 0.04, 0.06]} scale={[0.09, 0.08, 0.08]} />
            {/* Burner zone pressure gauge */}
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BRASS} position={[0.08, 0.08, 0.04]} scale={[0.02, 0.08, 0.02]} />
            <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0.08, 0.14, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.11, 0.035, 0.11]} />
            <mesh geometry={GEO_UNIT_CYL} material={MAT_PRESSURE_DIAL} position={[0.08, 0.14, 0.06]} rotation={[Math.PI / 2, 0, 0]} scale={[0.085, 0.01, 0.085]} />
          </group>
        ))}
        {/* Main red gas shutoff valve wheel */}
        <mesh position={[-lx * 0.36, 0.11, 0.06]} material={MAT_SAFETY_RED}>
          <torusGeometry args={[0.1, 0.018, 8, 16]} />
        </mesh>
      </group>
      {/* Cutaway glass strip along front */}
      {cutaway && (
        <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.15, wz / 2 - 0.04]} scale={[lx - 0.6, 0.64, 0.03]} />
      )}
      {/* 3 heavy hinged inspection doors with glowing viewports & stainless cam-latches */}
      {OVEN_WINDOW_XS.map((wx) => (
        <group key={wx} position={[wx, 1.16, wz / 2 + 0.01]}>
          {/* Heavy insulated stainless door leaf */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} scale={[1.04, 0.56, 0.055]} castShadow />
          {/* Dark stainless viewport bezel */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.02, 0.024]} scale={[0.82, 0.36, 0.03]} />
          {/* Warm amber illuminated glass pane */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_OVEN_WINDOW_GLOW} position={[0, 0.02, 0.036]} scale={[0.72, 0.26, 0.016]} />
          {/* Twin heavy strap hinges on left side */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.49, 0.16, 0.035]} scale={[0.12, 0.05, 0.03]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.49, -0.16, 0.035]} scale={[0.12, 0.05, 0.03]} />
          {/* Heavy vertical stainless cam-latch handle on right side */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0.45, 0, 0.045]} scale={[0.055, 0.18, 0.04]} />
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0.45, 0.08, 0.085]} scale={[0.024, 0.18, 0.024]} />
        </group>
      ))}
      {/* Digital PID Temperature Readout Plate on Grey-zone operator side (+Z) */}
      <OvenPidPlate position={[-lx * 0.18, 1.56, wz / 2 + 0.05]} />
      {/* Kill-Step Wall flange collar right at X=52 (local x=0) */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_KILL_STEP_RED} position={[0, hy / 2 + 0.05, 0]} scale={[0.24, hy + 0.24, wz + 0.22]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} position={[0.14, hy / 2 + 0.05, 0]} scale={[0.04, hy + 0.2, wz + 0.18]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} position={[-0.14, hy / 2 + 0.05, 0]} scale={[0.04, hy + 0.2, wz + 0.18]} />
      {/* Twin insulated roof flue stacks with flanged base collars & thermal expansion bands */}
      {([-2.8, 2.8] as const).map((fx, i) => {
        const d = i === 0 ? 0.42 : 0.38;
        return (
          <group key={fx} position={[fx, hy, -0.35]}>
            {/* Insulated base collar flange */}
            <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 0.12, 0]} scale={[d + 0.16, 0.22, d + 0.16]} />
            {/* Main insulated cylindrical flue stack */}
            <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, flueHeight / 2 - 0.05, 0]} scale={[d, flueHeight, d]} castShadow />
            {/* Stainless expansion joint bands */}
            <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 1.15, 0]} scale={[d + 0.05, 0.08, d + 0.05]} />
            <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, 2.2, 0]} scale={[d + 0.05, 0.08, d + 0.05]} />
          </group>
        );
      })}
      {/* Dual insulated tapered exhaust hoods at mouths with damper levers */}
      {([-1, 1] as const).map((side) => (
        <group key={`hood-${side}`} position={[side * (lx / 2 - 0.48), hy + 0.24, 0]}>
          {/* Lower hood skirt */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, -0.1, 0]} scale={[0.96, 0.18, wz + 0.14]} castShadow />
          {/* Tapered pyramidal exhaust transition */}
          <mesh position={[0, 0.14, 0]} rotation={[0, Math.PI / 4, 0]} material={MAT_STAINLESS_BRIGHT} castShadow>
            <cylinderGeometry args={[0.32, 0.72, 0.32, 4]} />
          </mesh>
          {/* Upper exhaust duct stub */}
          <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, 0.42, 0]} scale={[0.36, 0.32, 0.36]} />
          {/* Damper quadrant & manual adjustment lever on +Z operator side */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.38, 0.22]} scale={[0.16, 0.12, 0.03]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_RED} position={[0.08, 0.42, 0.25]} rotation={[0, 0, -0.5]} scale={[0.2, 0.028, 0.025]} />
        </group>
      ))}
      <ControlPanel position={[-lx * 0.38, 1.15, wz / 2 + 0.06]} state={state} scale={0.95} />
    </group>
  );
}

const STEAMER_PUFF_COUNT = 14;
const STEAM_DROP_XS = [-3.2, -1.6, 1.6, 3.2];
const STEAMER_WINDOW_XS = [-2.2, 2.2];
const STEAMER_SEAM_XS = [-3.8, -1.9, 1.9, 3.8];

/**
 * 15. Tunnel Steamer Pass-Through (B7) — straddles X=36 with multi-puff volumetric-look
 * rising steam plumes, external stainless steam header pipe, pressure gauge dial & cutaway.
 */
export function TunnelSteamerMachine({ station, state, cutaway }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const steamInstancedRef = useRef<THREE.InstancedMesh>(null);
  const needleRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const active = state === 'running' || state === 'idle';
    const intensity = state === 'running' ? 1 : 0.55;

    const steamMesh = steamInstancedRef.current;
    if (steamMesh) {
      if (!active) {
        steamMesh.count = 0;
      } else {
        steamMesh.count = STEAMER_PUFF_COUNT;
        const half = STEAMER_PUFF_COUNT / 2;
        for (let idx = 0; idx < STEAMER_PUFF_COUNT; idx++) {
          const side = idx < half ? -1 : 1;
          const localIdx = idx % half;
          const phase = (t * 0.42 + localIdx / half) % 1;
          const baseX = side * (lx / 2 - 0.34);

          const envelope = Math.sin(phase * Math.PI);
          const scaleXZ = (0.22 + phase * 0.62) * (0.35 + 0.65 * envelope) * intensity;
          const scaleY = (0.18 + phase * 0.42) * (0.35 + 0.65 * envelope) * intensity;

          _steamDummy.position.set(
            baseX + Math.sin(t * 1.1 + idx * 1.7) * (0.08 + phase * 0.2),
            hy + 0.12 + phase * 1.65,
            Math.cos(t * 0.9 + idx * 2.1) * (0.12 + phase * 0.26)
          );
          _steamDummy.rotation.set(0, 0, 0);
          _steamDummy.scale.set(scaleXZ, scaleY, scaleXZ);
          _steamDummy.updateMatrix();
          steamMesh.setMatrixAt(idx, _steamDummy.matrix);

          _steamColor.lerpColors(STEAM_COLOR_FRESH, STEAM_COLOR_FADE, phase);
          steamMesh.setColorAt(idx, _steamColor);
        }
        steamMesh.instanceMatrix.needsUpdate = true;
        if (steamMesh.instanceColor) steamMesh.instanceColor.needsUpdate = true;
      }
    }

    if (needleRef.current) {
      const targetAngle = state === 'running' ? -0.45 + Math.sin(t * 8) * 0.04 : 0.85;
      needleRef.current.rotation.z = targetAngle;
    }
  });

  const flueHeight = cutaway ? 2.1 : 4.1;

  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} inset={0.3} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.38, 0]} scale={[lx - 0.22, 0.68, wz - 0.1]} castShadow receiveShadow />
      {/* Back insulated wall */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 1.24, -wz / 2 + 0.1]} scale={[lx - 0.42, hy - 0.7, 0.16]} castShadow />
      {/* Scrolling wire mesh belt at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_MESH_BELT} position={[0, 0.9, 0]} scale={[lx + 0.15, 0.032, wz * 0.6]} />
      {/* Steamed bakpao pieces moving inside */}
      {[-3.0, -1.5, 0, 1.5, 3.0].map((bx) => (
        <mesh key={bx} geometry={GEO_UNIT_SPHERE} material={MAT_BAKPAO} position={[bx, 0.96, 0]} scale={[0.16, 0.12, 0.16]} />
      ))}
      {/* Stainless internal steam manifold pipes */}
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STEAM_PIPE} position={[0, 1.48, -0.25]} rotation={[0, 0, Math.PI / 2]} scale={[0.075, lx - 0.7, 0.075]} />
      <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STEAM_PIPE} position={[0, 1.48, 0.25]} rotation={[0, 0, Math.PI / 2]} scale={[0.075, lx - 0.7, 0.075]} />
      {/* External stainless steam distribution header pipe + control valves + pressure gauges */}
      <group position={[0, hy + 0.34, -wz * 0.24]}>
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} rotation={[0, 0, Math.PI / 2]} scale={[0.11, lx - 1.4, 0.11]} castShadow />
        {STEAM_DROP_XS.map((dx) => (
          <group key={dx} position={[dx, -0.18, 0]}>
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STEAM_PIPE} scale={[0.058, 0.36, 0.058]} />
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} position={[0, 0.16, 0]} scale={[0.12, 0.04, 0.12]} />
            {/* Pneumatic/manual globe control valve on each drop */}
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BRASS} position={[0, 0.02, 0.06]} rotation={[Math.PI / 2, 0, 0]} scale={[0.045, 0.08, 0.045]} />
            <mesh position={[0, 0.02, 0.11]} material={MAT_SAFETY_RED}>
              <torusGeometry args={[0.065, 0.013, 8, 14]} />
            </mesh>
          </group>
        ))}
        {/* Secondary crown pressure gauge on east zone */}
        <group position={[lx * 0.24, 0.15, 0.04]}>
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BRASS} position={[0, -0.08, 0]} scale={[0.024, 0.1, 0.024]} />
          <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.045, 0.14]} />
          <mesh geometry={GEO_UNIT_CYL} material={MAT_PRESSURE_DIAL} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.024]} scale={[0.11, 0.01, 0.11]} />
        </group>
        {/* Main red manual steam isolation handwheel */}
        <mesh position={[-lx * 0.28, 0.12, 0.08]} material={MAT_SAFETY_RED}>
          <torusGeometry args={[0.11, 0.018, 8, 16]} />
        </mesh>
      </group>
      {/* Pressure gauge dial on Grey-zone operator side */}
      <group position={[-lx * 0.2, 1.58, wz / 2 + 0.08]}>
        {/* Brass vertical stem */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_BRASS} position={[0, -0.14, -0.02]} scale={[0.028, 0.18, 0.028]} />
        {/* Stainless dial housing */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} rotation={[Math.PI / 2, 0, 0]} scale={[0.24, 0.06, 0.24]} />
        {/* Crisp white gauge face */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_PRESSURE_DIAL} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.028]} scale={[0.2, 0.012, 0.2]} />
        {/* Live vibrating red needle */}
        <mesh ref={needleRef} geometry={GEO_UNIT_BOX} material={MAT_SAFETY_RED} position={[0, 0, 0.038]} scale={[0.014, 0.085, 0.008]} userData={DYNAMIC_USER_DATA} />
        {/* Center pivot cap */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_CONTROL_PANEL} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.04]} scale={[0.028, 0.01, 0.028]} />
      </group>
      {!cutaway && (
        <>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, 1.24, wz / 2 - 0.1]} scale={[lx - 0.42, hy - 0.7, 0.16]} castShadow />
          {/* Heavy-gauge sloped condensate-drip pitched stainless hood roof */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, hy - 0.02, -wz * 0.25]} rotation={[-0.22, 0, 0]} scale={[lx - 0.36, 0.08, wz * 0.54]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, hy - 0.02, wz * 0.25]} rotation={[0.22, 0, 0]} scale={[lx - 0.36, 0.08, wz * 0.54]} castShadow />
          {/* Central ridge cap */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, hy + 0.075, 0]} scale={[lx - 0.34, 0.045, 0.14]} />
          {/* Vertical panel seams along front wall */}
          {STEAMER_SEAM_XS.map((sx) => (
            <mesh key={`st-seam-${sx}`} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[sx, 1.24, wz / 2 - 0.01]} scale={[0.04, hy - 0.68, 0.025]} />
          ))}
        </>
      )}
      {cutaway && (
        <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[0, 1.24, wz / 2 - 0.03]} scale={[lx - 0.5, 0.68, 0.03]} />
      )}
      {/* Heavy clamped side inspection hatches with glowing steam-chamber viewports */}
      {STEAMER_WINDOW_XS.map((wx) => (
        <group key={wx} position={[wx, 1.22, wz / 2 + 0.01]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} scale={[1.04, 0.54, 0.05]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.02, 0.022]} scale={[0.84, 0.34, 0.028]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STEAMER_WINDOW_GLOW} position={[0, 0.02, 0.034]} scale={[0.74, 0.25, 0.016]} />
          {/* Twin stainless hinges (left) & star-knob cam clamps (right) */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.49, 0.14, 0.032]} scale={[0.1, 0.045, 0.03]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-0.49, -0.14, 0.032]} scale={[0.1, 0.045, 0.03]} />
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0.46, 0.12, 0.048]} rotation={[Math.PI / 2, 0, 0]} scale={[0.042, 0.04, 0.042]} />
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0.46, -0.12, 0.048]} rotation={[Math.PI / 2, 0, 0]} scale={[0.042, 0.04, 0.042]} />
        </group>
      ))}
      {/* Subtle warm-white/cyan steam chamber light strips at both mouths */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STEAMER_WINDOW_GLOW} position={[-lx / 2 + 0.28, 1.36, 0]} scale={[0.04, 0.06, wz * 0.54]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_STEAMER_WINDOW_GLOW} position={[lx / 2 - 0.28, 1.36, 0]} scale={[0.04, 0.06, wz * 0.54]} />
      {/* Kill-Step collar at X=52 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_KILL_STEP_RED} position={[0, hy / 2 + 0.05, 0]} scale={[0.24, hy + 0.24, wz + 0.22]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} position={[0.14, hy / 2 + 0.05, 0]} scale={[0.04, hy + 0.2, wz + 0.18]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} position={[-0.14, hy / 2 + 0.05, 0]} scale={[0.04, hy + 0.2, wz + 0.18]} />
      {/* Insulated steam-curtain entry/exit shrouds + tapered exhaust hoods */}
      {([-1, 1] as const).map((side) => (
        <group key={`shroud-${side}`} position={[side * (lx / 2 - 0.42), 0, 0]}>
          {/* Tapered overhead steam-capture hood */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, hy + 0.14, 0]} scale={[0.88, 0.24, wz + 0.12]} castShadow />
          <mesh position={[0, hy + 0.36, 0]} rotation={[0, Math.PI / 4, 0]} material={MAT_STAINLESS_BRIGHT}>
            <cylinderGeometry args={[0.24, 0.56, 0.24, 4]} />
          </mesh>
          {/* Steam-curtain baffle shroud framing the mouth */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[side * 0.32, 1.48, 0]} scale={[0.12, 0.34, wz * 0.72]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_POLYCARBONATE} position={[side * 0.36, 1.18, 0]} scale={[0.025, 0.36, wz * 0.62]} />
        </group>
      ))}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, hy + flueHeight / 2 - 0.08, -0.3]} scale={[0.36, flueHeight, 0.36]} castShadow />
      {/* Instanced volumetric rising steam plumes (1 draw call for all 14 puffs) */}
      <instancedMesh
        ref={steamInstancedRef}
        args={[GEO_UNIT_SPHERE, MAT_STEAM_PUFF, STEAMER_PUFF_COUNT]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
        userData={DYNAMIC_USER_DATA}
      />
      <ControlPanel position={[-lx * 0.36, 1.15, wz / 2 + 0.06]} state={state} scale={0.9} />
    </group>
  );
}

const FRAME_RIB_ANGLES = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, (5 * Math.PI) / 4, (3 * Math.PI) / 2, (7 * Math.PI) / 4];
const FAN_BLADE_ANGLES = [0, 1.256, 2.513, 3.77, 5.026];
const SPIRAL_TIER_FRACS = [0.22, 0.4, 0.58, 0.76, 0.94];

/**
 * 16. Spiral Cooler (R12, Ø4.5 m, H 4.8 m) — heavy stainless structural corner columns,
 *     multi-tier stainless spiral lattice cage, individual tiered mesh-belt flights with
 *     baked bread loaves riding up the spiral, and upper stainless evaporator fan plenum
 *     with curved return-air duct elbows.
 */
export function SpiralCoolerMachine({ station, state, cutaway }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const r = Math.min(lx, wz) * 0.44;
  const helixRef = useRef<THREE.Group>(null);
  const topFanRef = useRef<THREE.Group>(null);

  const helixGeo = useMemo(() => {
    const pts = createRoundedHelixPoints(r * 0.72, hy * 0.72, 5, 110);
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 110, 0.13, 8, false);
  }, [r, hy]);

  // Tiered mesh-belt flights & bread loaves distributed along the ascending spiral
  const spiralFlights = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; rotY: number; hasLoaf: boolean }> = [];
    const count = 30;
    const turns = 5;
    const trackR = r * 0.72;
    const trackH = hy * 0.72;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const ang = t * turns * Math.PI * 2;
      items.push({
        x: Math.cos(ang) * trackR,
        y: 0.42 + t * trackH,
        z: Math.sin(ang) * trackR,
        rotY: -ang,
        hasLoaf: i % 1 === 0,
      });
    }
    return items;
  }, [r, hy]);

  useEffect(() => {
    return () => {
      helixGeo.dispose();
    };
  }, [helixGeo]);

  useFrame((_, delta) => {
    if (state === 'running') {
      const dt = Math.min(delta, 0.05);
      if (helixRef.current) helixRef.current.rotation.y += dt * 0.35;
      if (topFanRef.current) topFanRef.current.rotation.y += dt * 7.5;
    }
  });

  const colOffset = r * 0.92;

  return (
    <group>
      {/* Diamond-tread stainless circular floor deck */}
      <mesh geometry={GEO_UNIT_CYL} material={MAT_DIAMOND_PLATE} position={[0, 0.08, 0]} scale={[r * 2.16, 0.16, r * 2.16]} receiveShadow />
      {/* 4 heavy stainless structural corner columns with bolted baseplates */}
      {([-1, 1] as const).map((sx) =>
        ([-1, 1] as const).map((sz) => (
          <group key={`col-${sx}-${sz}`} position={[sx * colOffset, 0, sz * colOffset]}>
            <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.05, 0]} scale={[0.26, 0.06, 0.26]} />
            <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} position={[0, hy * 0.48, 0]} scale={[0.13, hy * 0.94, 0.13]} castShadow />
          </group>
        ))
      )}
      {/* Multi-tier stainless spiral lattice cage: 8 vertical ribs + 5 horizontal tier rings */}
      {FRAME_RIB_ANGLES.map((ang) => (
        <mesh
          key={ang}
          geometry={GEO_UNIT_BOX}
          material={MAT_STAINLESS_DARK}
          position={[Math.cos(ang) * (r + 0.04), hy * 0.47, Math.sin(ang) * (r + 0.04)]}
          rotation={[0, -ang, 0]}
          scale={[0.055, hy * 0.88, 0.055]}
        />
      ))}
      {SPIRAL_TIER_FRACS.map((frac) => (
        <mesh key={frac} rotation={[Math.PI / 2, 0, 0]} position={[0, hy * frac, 0]} material={MAT_STAINLESS}>
          <torusGeometry args={[r + 0.04, 0.026, 8, 32]} />
        </mesh>
      ))}
      {/* Spinning central drum core + drive cage bars + tiered mesh-belt flights + bread loaves */}
      <group ref={helixRef} position={[0, 0, 0]} userData={DYNAMIC_USER_DATA}>
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, hy * 0.46, 0]} scale={[r * 0.56, hy * 0.84, r * 0.56]} castShadow />
        {/* Vertical drive cage bars on central drum so rotation is unmistakable */}
        {FRAME_RIB_ANGLES.map((ang) => (
          <mesh
            key={ang}
            geometry={GEO_UNIT_BOX}
            material={MAT_STAINLESS_BRIGHT}
            position={[Math.cos(ang) * (r * 0.3), hy * 0.46, Math.sin(ang) * (r * 0.3)]}
            rotation={[0, -ang, 0]}
            scale={[0.04, hy * 0.8, 0.03]}
          />
        ))}
        {/* Helical stainless rail core */}
        <group position={[0, 0.42, 0]}>
          <mesh geometry={helixGeo} material={MAT_STAINLESS_BRIGHT} />
        </group>
        {/* Individual tiered mesh-belt flights with baked bread loaves riding up the spiral */}
        {spiralFlights.map((f, idx) => (
          <group key={idx} position={[f.x, f.y, f.z]} rotation={[0, f.rotY, 0]}>
            <mesh geometry={GEO_UNIT_BOX} material={MAT_MESH_BELT} scale={[0.56, 0.035, 0.34]} />
            {f.hasLoaf && (
              <mesh geometry={GEO_UNIT_BOX} material={MAT_BREAD_BAKED} position={[0, 0.08, 0]} scale={[0.26, 0.11, 0.18]} />
            )}
          </group>
        ))}
      </group>
      {/* Outer translucent drum shell (half-open on cutaway) */}
      <mesh position={[0, hy * 0.47, 0]} material={MAT_PROOFER_GLASS}>
        <cylinderGeometry
          args={[r, r, hy * 0.86, 28, 1, true, cutaway ? Math.PI * 0.35 : 0, cutaway ? Math.PI * 1.3 : Math.PI * 2]}
        />
      </mesh>
      {/* Upper stainless evaporator fan plenum with curved return-air duct elbows */}
      {!cutaway && (
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS} position={[0, hy - 0.18, 0]} scale={[r * 2.08, 0.24, r * 2.08]} castShadow />
      )}
      {/* Twin curved stainless return-air duct elbows arching from upper plenum down into tower */}
      {([-1, 1] as const).map((side) => (
        <group key={`duct-${side}`} position={[side * (r * 0.88), hy - 0.24, 0]}>
          {/* Horizontal upper takeoff from plenum */}
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[-side * 0.22, 0.18, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.28, 0.56, 0.28]} />
          {/* Curved elbow knee */}
          <mesh geometry={GEO_UNIT_SPHERE} material={MAT_STAINLESS_BRIGHT} position={[side * 0.08, 0.16, 0]} scale={[0.3, 0.3, 0.3]} />
          {/* Vertical return-air downcomer duct */}
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS} position={[side * 0.12, -0.58, 0]} scale={[0.26, 1.4, 0.26]} />
          {/* Lower diffuser plenum collar */}
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[side * 0.02, -1.24, 0]} scale={[0.34, 0.22, 0.42]} />
        </group>
      ))}
      <group position={[0, hy - 0.02, 0]}>
        {/* Fan shroud ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[r * 0.52, 0.055, 8, 24]} />
        </mesh>
        {/* Cool status glow under fan */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_COOL_LED} position={[0, -0.04, 0]} scale={[r * 0.92, 0.025, r * 0.92]} />
        {/* Rotating 5-blade impeller */}
        <group ref={topFanRef} position={[0, 0.0, 0]} userData={DYNAMIC_USER_DATA}>
          <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_CONTROL_PANEL} scale={[0.22, 0.06, 0.22]} />
          {FAN_BLADE_ANGLES.map((ang) => (
            <mesh
              key={ang}
              geometry={GEO_UNIT_BOX}
              material={MAT_STAINLESS_BRIGHT}
              position={[Math.cos(ang) * (r * 0.24), 0, Math.sin(ang) * (r * 0.24)]}
              rotation={[0.22, -ang, 0]}
              scale={[r * 0.42, 0.018, 0.12]}
            />
          ))}
        </group>
        {/* Protective stainless grille rings & crossbars above blades */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[r * 0.34, 0.012, 6, 20]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} material={MAT_STAINLESS_DARK}>
          <torusGeometry args={[r * 0.18, 0.012, 6, 16]} />
        </mesh>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.06, 0]} scale={[r * 1.0, 0.014, 0.016]} />
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.06, 0]} scale={[0.016, 0.014, r * 1.0]} />
      </group>
      {/* Infeed/outfeed belt stubs at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.9, 0]} scale={[lx + 0.1, 0.025, 0.5]} />
      <ControlPanel position={[-r * 0.98, 1.25, r * 0.65]} state={state} scale={0.9} />
    </group>
  );
}

/**
 * 17. Cooling Conveyor HEPA (B8) — enclosed white PU belt with transparent hood & top HEPA fan units.
 */
export function CoolingConveyorMachine({ station, state, cutaway }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  return (
    <group>
      <MachineFeet lengthX={lx} widthZ={wz} inset={0.18} />
      {/* Support legs */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (lx * 0.38), 0, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.44, -wz * 0.38]} scale={[0.06, 0.84, 0.06]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.44, wz * 0.38]} scale={[0.06, 0.84, 0.06]} />
        </group>
      ))}
      {/* Belt deck at y=0.9 */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_FRAME} position={[0, 0.86, 0]} scale={[lx, 0.08, wz * 0.86]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_CONVEYOR_BELT} position={[0, 0.905, 0]} scale={[lx + 0.06, 0.025, wz * 0.72]} />
      {/* Polycarbonate HEPA hood */}
      <mesh
        geometry={GEO_UNIT_BOX}
        material={MAT_PROOFER_GLASS}
        position={[0, 1.26, cutaway ? -0.14 : 0]}
        scale={[lx - 0.16, 0.68, cutaway ? wz * 0.56 : wz * 0.84]}
      />
      {/* Top stainless HEPA filter boxes */}
      {[-0.95, 0.95].map((fx) => (
        <group key={fx} position={[fx, hy - 0.16, 0]}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS} scale={[1.1, 0.32, wz * 0.88]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_COOL_LED} position={[0, -0.165, 0]} scale={[0.75, 0.02, 0.35]} />
        </group>
      ))}
      <ControlPanel position={[-lx * 0.38, 1.08, wz * 0.48]} state={state} scale={0.78} />
    </group>
  );
}

/**
 * 18. Blast Freezer Spiral (B9a) — insulated cold box with cutaway revealing structural ribs,
 * spinning central drum & spiral belt, rotating multi-blade evaporator fans behind protective grille,
 * and cool frost-blue mist glow.
 */
export function BlastFreezerMachine({ station, state, cutaway }: MachineModelProps) {
  const [lx, wz, hy] = station.size;
  const r = Math.min(lx, wz) * 0.34;
  const fanTopRef = useRef<THREE.Group>(null);
  const fanBotRef = useRef<THREE.Group>(null);
  const spiralRef = useRef<THREE.Group>(null);
  const mistRef = useRef<THREE.Mesh>(null);

  const helixGeo = useMemo(() => {
    const pts = createRoundedHelixPoints(r, hy * 0.68, 4.5, 96);
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 96, 0.13, 8, false);
  }, [r, hy]);

  useEffect(() => {
    return () => {
      helixGeo.dispose();
    };
  }, [helixGeo]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (state === 'running') {
      if (fanTopRef.current) fanTopRef.current.rotation.z += dt * 8.5;
      if (fanBotRef.current) fanBotRef.current.rotation.z += dt * 8.5;
      if (spiralRef.current) spiralRef.current.rotation.y += dt * 0.3;
    }
    if (mistRef.current) {
      const mat = mistRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (state === 'running' ? 0.13 : 0.05) + Math.sin(clock.getElapsedTime() * 1.4) * 0.035;
    }
  });

  return (
    <group>
      {/* Insulated base */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_BLUE} position={[0, 0.08, 0]} scale={[lx, 0.16, wz]} receiveShadow />
      {/* Back wall & left insulated modular walls with vertical cam-lock seams */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[0, hy / 2, -wz / 2 + 0.08]} scale={[lx, hy, 0.16]} castShadow />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[-lx / 2 + 0.08, hy / 2, 0]} scale={[0.16, hy, wz]} castShadow />
      {/* Corner stainless flashings */}
      {([-1, 1] as const).map((sx) =>
        ([-1, 1] as const).map((sz) => (
          <mesh
            key={`bf-corner-${sx}-${sz}`}
            geometry={GEO_UNIT_BOX}
            material={MAT_STAINLESS_DARK}
            position={[sx * (lx / 2 - 0.01), hy / 2, sz * (wz / 2 - 0.01)]}
            scale={[0.07, hy, 0.07]}
          />
        ))
      )}
      {/* Vertical cam-lock modular panel seams on left (-X) & back (-Z) walls */}
      {[-1.0, 0, 1.0].map((s) => (
        <group key={`bf-seam-${s}`}>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[s, hy / 2, -wz / 2 - 0.008]} scale={[0.025, hy - 0.16, 0.018]} />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[-lx / 2 - 0.008, hy / 2, s]} scale={[0.018, hy - 0.16, 0.025]} />
        </group>
      ))}
      {/* External refrigeration manifold pipes with frost-coated valve stems along -X exterior wall */}
      <group position={[-lx / 2 - 0.12, 0, -0.55]}>
        {/* Vertical insulated suction & liquid refrigerant risers */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[0, hy * 0.56, -0.22]} scale={[0.085, hy * 0.72, 0.085]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_FROST} position={[0, hy * 0.56, 0.16]} scale={[0.1, hy * 0.72, 0.1]} />
        {/* Horizontal manifold header bridge */}
        <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_FROST} position={[0, 1.85, -0.03]} rotation={[Math.PI / 2, 0, 0]} scale={[0.075, 0.52, 0.075]} />
        {/* Frost-coated valve stems & red expansion handwheels */}
        {[-0.22, 0.16].map((vz) => (
          <group key={`ref-v-${vz}`} position={[-0.08, 1.85, vz]}>
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_FROST} rotation={[0, 0, Math.PI / 2]} scale={[0.045, 0.14, 0.045]} />
            <mesh position={[-0.08, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={MAT_SAFETY_RED}>
              <torusGeometry args={[0.075, 0.014, 8, 14]} />
            </mesh>
          </group>
        ))}
        {/* Suction pressure gauge */}
        <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_BRIGHT} position={[-0.06, 2.25, -0.22]} rotation={[0, Math.PI / 2, 0]} scale={[0.13, 0.04, 0.13]} />
        <mesh geometry={GEO_UNIT_CYL} material={MAT_PRESSURE_DIAL} position={[-0.082, 2.25, -0.22]} rotation={[0, Math.PI / 2, 0]} scale={[0.1, 0.01, 0.1]} />
      </group>
      {!cutaway && (
        <>
          <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[lx / 2 - 0.08, hy / 2, 0]} scale={[0.16, hy, wz]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[0, hy / 2, wz / 2 - 0.08]} scale={[lx, hy, 0.16]} castShadow />
          <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_BLUE} position={[0, hy - 0.08, 0]} scale={[lx, 0.16, wz]} castShadow />
          {/* Vertical cam-lock modular panel seams on front (+Z) & right (+X) walls */}
          {[-1.2, 1.2].map((s) => (
            <mesh key={`bf-fseam-${s}`} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[s, hy / 2, wz / 2 + 0.008]} scale={[0.025, hy - 0.16, 0.018]} />
          ))}
          {[-1.0, 0, 1.0].map((s) => (
            <mesh key={`bf-rseam-${s}`} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[lx / 2 + 0.008, hy / 2, s]} scale={[0.018, hy - 0.16, 0.025]} />
          ))}
          {/* Heavy insulated freezer door with stainless lever handle & heated frost-free viewport */}
          <group position={[0.15, 1.16, wz / 2 + 0.03]}>
            {/* Outer stainless heated door frame */}
            <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} scale={[1.34, 2.24, 0.06]} />
            {/* Thick insulated door leaf */}
            <mesh geometry={GEO_UNIT_BOX} material={MAT_INSULATED_WHITE} position={[0, 0, 0.04]} scale={[1.18, 2.08, 0.09]} castShadow />
            {/* Lower stainless diamond kickplate */}
            <mesh geometry={GEO_UNIT_BOX} material={MAT_DIAMOND_PLATE} position={[0, -0.74, 0.09]} scale={[1.14, 0.52, 0.016]} />
            {/* Heavy chrome cam-rise hinges (left edge) */}
            {[-0.68, 0, 0.68].map((hyOff) => (
              <mesh key={hyOff} geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[-0.6, hyOff, 0.075]} scale={[0.12, 0.09, 0.05]} />
            ))}
            {/* Heavy stainless lever handle + latch block (right edge) */}
            <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0.48, -0.05, 0.095]} scale={[0.08, 0.24, 0.045]} />
            <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_BRIGHT} position={[0.48, 0.04, 0.145]} scale={[0.028, 0.24, 0.028]} />
            {/* Heated frost-free viewport window */}
            <mesh geometry={GEO_UNIT_BOX} material={MAT_COOL_LED} position={[0, 0.44, 0.088]} scale={[0.56, 0.46, 0.02]} />
            <mesh geometry={GEO_UNIT_BOX} material={MAT_CONTROL_PANEL} position={[0, 0.44, 0.096]} scale={[0.48, 0.38, 0.018]} />
          </group>
          {/* Twin rooftop evaporator fan cowls */}
          {([-0.92, 0.92] as const).map((cx) => (
            <group key={`cowl-${cx}`} position={[cx, hy + 0.18, -0.2]}>
              <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS} scale={[0.92, 0.36, 0.92]} castShadow />
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.18, 0]} material={MAT_STAINLESS_DARK}>
                <torusGeometry args={[0.46, 0.032, 8, 22]} />
              </mesh>
              <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.19, 0]} scale={[0.88, 0.018, 0.02]} />
              <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} position={[0, 0.19, 0]} scale={[0.02, 0.018, 0.88]} />
            </group>
          ))}
        </>
      )}
      {/* Cool frost-blue interior mist glow volume */}
      <mesh
        ref={mistRef}
        geometry={GEO_UNIT_BOX}
        material={MAT_FROST_MIST}
        position={[0, hy * 0.48, 0]}
        scale={[lx - 0.45, hy * 0.72, wz - 0.45]}
        userData={DYNAMIC_USER_DATA}
      />
      {/* Cool frost LED interior & exterior HDR cyan indicator bars */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_COOL_LED} position={[-0.25, hy * 0.88, -wz * 0.36]} scale={[lx * 0.55, 0.04, 0.06]} />
      <mesh geometry={GEO_UNIT_BOX} material={MAT_COOL_LED} position={[0, hy - 0.22, wz / 2 + 0.04]} scale={[lx * 0.52, 0.045, 0.035]} />
      {/* Internal spiral tower with structural stainless frame ribs & spinning central drum */}
      <group position={[-0.28, 0, 0]}>
        {FRAME_RIB_ANGLES.map((ang) => (
          <mesh
            key={ang}
            geometry={GEO_UNIT_BOX}
            material={MAT_STAINLESS_DARK}
            position={[Math.cos(ang) * (r + 0.16), hy * 0.48, Math.sin(ang) * (r + 0.16)]}
            rotation={[0, -ang, 0]}
            scale={[0.055, hy * 0.82, 0.055]}
          />
        ))}
        <group ref={spiralRef} position={[0, 0.4, 0]} userData={DYNAMIC_USER_DATA}>
          <mesh geometry={GEO_UNIT_CYL} material={MAT_STAINLESS_DARK} position={[0, hy * 0.36, 0]} scale={[r * 0.72, hy * 0.78, r * 0.72]} />
          {/* Vertical drive bars on central drum */}
          {FRAME_RIB_ANGLES.map((ang) => (
            <mesh
              key={ang}
              geometry={GEO_UNIT_BOX}
              material={MAT_STAINLESS_BRIGHT}
              position={[Math.cos(ang) * (r * 0.38), hy * 0.36, Math.sin(ang) * (r * 0.38)]}
              rotation={[0, -ang, 0]}
              scale={[0.035, hy * 0.74, 0.025]}
            />
          ))}
          <mesh geometry={helixGeo} material={MAT_FROST} />
        </group>
      </group>
      {/* Internal dual multi-blade evaporator fan bank behind protective grilles */}
      <group position={[lx * 0.34, hy * 0.54, -0.25]}>
        <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_DARK} scale={[0.45, 1.85, 1.55]} />
        {([0.46, -0.46] as const).map((fy, idx) => (
          <group key={fy} position={[-0.24, fy, 0]} rotation={[0, -Math.PI / 2, 0]}>
            {/* Recessed shroud ring */}
            <mesh material={MAT_CONTROL_PANEL}>
              <torusGeometry args={[0.38, 0.035, 8, 22]} />
            </mesh>
            {/* Spinning 5-blade evaporator fan */}
            <group ref={idx === 0 ? fanTopRef : fanBotRef} userData={DYNAMIC_USER_DATA}>
              <mesh geometry={GEO_UNIT_CYL_LOW} material={MAT_STAINLESS_DARK} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.05, 0.14]} />
              {FAN_BLADE_ANGLES.map((ang) => (
                <mesh
                  key={ang}
                  geometry={GEO_UNIT_BOX}
                  material={MAT_COOL_LED}
                  position={[Math.cos(ang) * 0.18, Math.sin(ang) * 0.18, 0]}
                  rotation={[0, 0.25, ang]}
                  scale={[0.3, 0.085, 0.015]}
                />
              ))}
            </group>
            {/* Protective stainless wire grille in front of blades */}
            <mesh position={[0, 0, 0.035]} material={MAT_STAINLESS_BRIGHT}>
              <torusGeometry args={[0.26, 0.01, 6, 18]} />
            </mesh>
            <mesh position={[0, 0, 0.035]} material={MAT_STAINLESS_BRIGHT}>
              <torusGeometry args={[0.14, 0.01, 6, 14]} />
            </mesh>
            <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0, 0.035]} scale={[0.72, 0.012, 0.012]} />
            <mesh geometry={GEO_UNIT_BOX} material={MAT_STAINLESS_BRIGHT} position={[0, 0, 0.035]} scale={[0.012, 0.72, 0.012]} />
          </group>
        ))}
      </group>
      <ControlPanel position={[-lx / 2 + 0.45, 1.38, wz / 2 + 0.06]} state={state} scale={0.95} />
    </group>
  );
}
