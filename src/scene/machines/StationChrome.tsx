import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { STATIONS } from '../../config/stations';
import { useBakeryStore } from '../../store';
import type { Station, StationState } from '../../types';
import {
  GEO_FOOT,
  GEO_UNIT_BOX,
  GEO_UNIT_CYL,
  GEO_UNIT_CYL_LOW,
  GEO_UNIT_PLANE,
  MAT_CONTROL_PANEL,
  MAT_RUBBER,
  MAT_SAFETY_RED,
  MAT_SAFETY_YELLOW,
  MAT_STAINLESS_DARK,
} from './materials';

const LABEL_BG_MAT = new THREE.MeshBasicMaterial({
  color: '#0F172A',
  transparent: true,
  opacity: 0.86,
});
const CLEAN_TAG_OK_MAT = new THREE.MeshBasicMaterial({
  color: '#10B981',
  transparent: true,
  opacity: 0.92,
});
const CLEAN_TAG_WARN_MAT = new THREE.MeshBasicMaterial({
  color: '#F59E0B',
  transparent: true,
  opacity: 0.92,
});

const TOWER_LAMP_MAT = new THREE.MeshBasicMaterial({
  color: '#FFFFFF',
  toneMapped: false,
});

// Shared ControlPanel screen materials with selective HDR bloom (toneMapped: false, emissiveIntensity: 1.6)
const MAT_SCREEN_GREEN = new THREE.MeshStandardMaterial({
  color: '#22C55E',
  emissive: '#22C55E',
  emissiveIntensity: 1.6,
  roughness: 0.2,
  toneMapped: false,
});
const MAT_SCREEN_AMBER = new THREE.MeshStandardMaterial({
  color: '#F59E0B',
  emissive: '#F59E0B',
  emissiveIntensity: 1.6,
  roughness: 0.2,
  toneMapped: false,
});
const MAT_SCREEN_RED = new THREE.MeshStandardMaterial({
  color: '#EF4444',
  emissive: '#EF4444',
  emissiveIntensity: 1.6,
  roughness: 0.2,
  toneMapped: false,
});
const MAT_SCREEN_BLUE = new THREE.MeshStandardMaterial({
  color: '#38BDF8',
  emissive: '#38BDF8',
  emissiveIntensity: 1.6,
  roughness: 0.2,
  toneMapped: false,
});

const DYNAMIC_USER_DATA = { dynamic: true };

/**
 * Reusable 4-corner machine leveling feet grounded cleanly at y=0.
 * Static meshes — automatically merged by MergedStaticMachines.
 */
export const MachineFeet = memo(function MachineFeet({
  lengthX,
  widthZ,
  inset = 0.08,
}: {
  lengthX: number;
  widthZ: number;
  inset?: number;
}) {
  const hx = Math.max(0.08, lengthX / 2 - inset);
  const hz = Math.max(0.08, widthZ / 2 - inset);
  return (
    <group>
      <mesh geometry={GEO_FOOT} material={MAT_RUBBER} position={[-hx, 0.03, -hz]} castShadow={false} />
      <mesh geometry={GEO_FOOT} material={MAT_RUBBER} position={[hx, 0.03, -hz]} castShadow={false} />
      <mesh geometry={GEO_FOOT} material={MAT_RUBBER} position={[-hx, 0.03, hz]} castShadow={false} />
      <mesh geometry={GEO_FOOT} material={MAT_RUBBER} position={[hx, 0.03, hz]} castShadow={false} />
    </group>
  );
});

/**
 * Dark industrial HMI control panel with live-colored emissive screen.
 * Cabinet & buttons are static (merged); only the screen plane is dynamic for state color.
 */
export const ControlPanel = memo(function ControlPanel({
  position,
  rotationY = 0,
  state = 'running',
  scale = 1,
}: {
  position: [number, number, number];
  rotationY?: number;
  state?: StationState;
  scale?: number;
}) {
  const screenMat =
    state === 'down' || state === 'ccp_hold'
      ? MAT_SCREEN_RED
      : state === 'cleaning'
        ? MAT_SCREEN_BLUE
        : state === 'blocked' || state === 'starved' || state === 'idle'
          ? MAT_SCREEN_AMBER
          : MAT_SCREEN_GREEN;

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh
        geometry={GEO_UNIT_BOX}
        material={MAT_CONTROL_PANEL}
        scale={[0.34, 0.42, 0.14]}
        castShadow={false}
      />
      <mesh
        geometry={GEO_UNIT_PLANE}
        material={screenMat}
        position={[0, 0.06, 0.072]}
        scale={[0.25, 0.17, 1]}
        castShadow={false}
        receiveShadow={false}
        userData={DYNAMIC_USER_DATA}
      />
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_SAFETY_RED}
        position={[0.09, -0.1, 0.085]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.055, 0.03, 0.055]}
        castShadow={false}
      />
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_SAFETY_YELLOW}
        position={[0.0, -0.1, 0.075]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.035, 0.015, 0.035]}
        castShadow={false}
      />
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_STAINLESS_DARK}
        position={[-0.09, -0.1, 0.075]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.035, 0.015, 0.035]}
        castShadow={false}
      />
    </group>
  );
});

/**
 * Red Emergency Stop mushroom button box required on every station.
 * Fully static — merged automatically by MergedStaticMachines.
 */
export const EStopBox = memo(function EStopBox({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Yellow safety enclosure */}
      <mesh geometry={GEO_UNIT_BOX} material={MAT_SAFETY_YELLOW} scale={[0.13, 0.13, 0.08]} castShadow={false} />
      {/* Black collar */}
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_RUBBER}
        position={[0, 0, 0.044]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.055, 0.015, 0.055]}
        castShadow={false}
      />
      {/* Red mushroom cap */}
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_SAFETY_RED}
        position={[0, 0, 0.068]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.082, 0.032, 0.082]}
        castShadow={false}
      />
    </group>
  );
});

/**
 * Static pole, base ring, and top cap for Andon Tower Light (merged automatically).
 * The 4 colored lamp segments across all 33 stations are rendered in 1 draw call
 * by <InstancedTowerLamps />.
 */
export const TowerLightFrame = memo(function TowerLightFrame({
  position,
  poleHeight = 0.65,
}: {
  position: [number, number, number];
  poleHeight?: number;
}) {
  const baseTop = poleHeight;
  return (
    <group position={position}>
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_STAINLESS_DARK}
        position={[0, baseTop / 2, 0]}
        scale={[0.032, baseTop, 0.032]}
        castShadow={false}
      />
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_CONTROL_PANEL}
        position={[0, baseTop + 0.02, 0]}
        scale={[0.095, 0.04, 0.095]}
        castShadow={false}
      />
      <mesh
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_CONTROL_PANEL}
        position={[0, baseTop + 0.33, 0]}
        scale={[0.092, 0.025, 0.092]}
        castShadow={false}
      />
    </group>
  );
});

// HDR-scaled instance colors: active tiers pop cleanly across Siang / Senja / Malam, off tiers stay dark
const LAMP_COLORS = {
  greenOn: new THREE.Color('#22C55E').multiplyScalar(1.9),
  greenOff: new THREE.Color('#14532D').multiplyScalar(0.42),
  amberOn: new THREE.Color('#FBBF24').multiplyScalar(2.2),
  amberOff: new THREE.Color('#78350F').multiplyScalar(0.42),
  redBase: new THREE.Color('#FF2A2A'),
  redOff: new THREE.Color('#5A1515').multiplyScalar(0.42),
  blueBase: new THREE.Color('#38BDF8'),
  blueOff: new THREE.Color('#1E3A8A').multiplyScalar(0.42),
};
const _redPulseColor = new THREE.Color();
const _bluePulseColor = new THREE.Color();

/**
 * Renders ALL 33 × 4 = 132 Andon Tower Light lamp segments in a SINGLE InstancedMesh
 * (1 draw call + 1 useFrame instead of 132 meshes + 33 useFrame hooks).
 */
export const InstancedTowerLamps = memo(function InstancedTowerLamps() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = STATIONS.length * 4;

  const lampMatrices = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const stObj = new THREE.Object3D();
    const localObj = new THREE.Object3D();
    const offsets = [0.075, 0.145, 0.215, 0.285];
    const heights = [0.07, 0.07, 0.07, 0.068];

    for (let i = 0; i < STATIONS.length; i++) {
      const station = STATIONS[i];
      const [lx, wz, hy] = station.size;
      const towerX = Math.min(lx / 2 - 0.14, lx > 4 ? lx / 2 - 0.65 : lx / 2 - 0.14);
      const towerZ = -wz / 2 + 0.14;
      const towerY = hy > 2.2 ? hy - 0.1 : hy;
      const poleHeight = hy > 2.5 ? 0.32 : 0.48;

      stObj.position.set(station.position[0], station.position[1], station.position[2]);
      stObj.rotation.set(0, station.rotationY ?? 0, 0);
      stObj.scale.set(1, 1, 1);
      stObj.updateMatrix();

      for (let s = 0; s < 4; s++) {
        localObj.position.set(towerX, towerY + poleHeight + offsets[s], towerZ);
        localObj.rotation.set(0, 0, 0);
        localObj.scale.set(0.088, heights[s], 0.088);
        localObj.updateMatrix();
        mats.push(new THREE.Matrix4().multiplyMatrices(stObj.matrix, localObj.matrix));
      }
    }
    return mats;
  }, []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, lampMatrices[i]);
      const seg = i % 4;
      mesh.setColorAt(
        i,
        seg === 0
          ? LAMP_COLORS.greenOn
          : seg === 1
            ? LAMP_COLORS.amberOff
            : seg === 2
              ? LAMP_COLORS.redOff
              : LAMP_COLORS.blueOff
      );
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [lampMatrices, count]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    const stationsSnap = useBakeryStore.getState().simSnapshot?.stations;
    // Smooth HDR pulse: red alarm up to 3.0 on ccp_hold/down, cyan cleaning 1.65–2.4
    const redIntensity = 1.8 + (Math.sin(t * 7.5) * 0.5 + 0.5) * 1.2;
    const blueIntensity = 1.65 + (Math.sin(t * 3.5) * 0.5 + 0.5) * 0.75;
    _redPulseColor.copy(LAMP_COLORS.redBase).multiplyScalar(redIntensity);
    _bluePulseColor.copy(LAMP_COLORS.blueBase).multiplyScalar(blueIntensity);

    for (let i = 0; i < STATIONS.length; i++) {
      const state: StationState = stationsSnap?.[STATIONS[i].id]?.state ?? 'running';
      const isRunning = state === 'running';
      const isAmber = state === 'idle' || state === 'starved' || state === 'blocked';
      const isRed = state === 'down' || state === 'ccp_hold';
      const isBlue = state === 'cleaning';

      const base = i * 4;
      mesh.setColorAt(base, isRunning ? LAMP_COLORS.greenOn : LAMP_COLORS.greenOff);
      mesh.setColorAt(base + 1, isAmber ? LAMP_COLORS.amberOn : LAMP_COLORS.amberOff);
      mesh.setColorAt(base + 2, isRed ? _redPulseColor : LAMP_COLORS.redOff);
      mesh.setColorAt(base + 3, isBlue ? _bluePulseColor : LAMP_COLORS.blueOff);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[GEO_UNIT_CYL, TOWER_LAMP_MAT, count]}
      castShadow={false}
      receiveShadow={false}
      frustumCulled={false}
      userData={DYNAMIC_USER_DATA}
    />
  );
});

/**
 * Only mounted when a station is selected, hovered, or in alarm — avoids idle useFrame hooks.
 */
const FloorStatusRing = memo(function FloorStatusRing({
  lx,
  wz,
  isSelected,
  isHovered,
  isDownOrHold,
}: {
  lx: number;
  wz: number;
  isSelected: boolean;
  isHovered: boolean;
  isDownOrHold: boolean;
}) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  const ringGeo = useMemo(() => {
    const pad = 0.2;
    const hw = lx / 2 + pad;
    const hd = wz / 2 + pad;
    const inner = 0.07;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-(hw - inner), -(hd - inner));
    hole.lineTo(hw - inner, -(hd - inner));
    hole.lineTo(hw - inner, hd - inner);
    hole.lineTo(-(hw - inner), hd - inner);
    hole.closePath();
    shape.holes.push(hole);
    return new THREE.ShapeGeometry(shape);
  }, [lx, wz]);

  useEffect(() => {
    return () => {
      ringGeo.dispose();
    };
  }, [ringGeo]);

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    if (isSelected) {
      matRef.current.opacity = 0.72 + Math.sin(clock.getElapsedTime() * 4) * 0.2;
    } else if (isHovered) {
      matRef.current.opacity = 0.45;
    }
  });

  return (
    <mesh
      geometry={ringGeo}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.028, 0]}
      castShadow={false}
      receiveShadow={false}
      userData={DYNAMIC_USER_DATA}
    >
      <meshBasicMaterial
        ref={matRef}
        color={isDownOrHold ? '#EF4444' : isSelected ? '#2563EB' : '#0EA5E9'}
        transparent
        opacity={isSelected ? 0.85 : 0.5}
        depthWrite={false}
      />
    </mesh>
  );
});

/**
 * Station chrome bundle: E-stop box, Tower light frame, Asset code plate,
 * Cleaning status tag, and hover/selection highlight ring.
 */
export const StationChrome = memo(function StationChrome({
  station,
  state,
  isClean,
  showLabels,
  isHovered,
  isSelected,
}: {
  station: Station;
  state: StationState;
  isClean: boolean;
  showLabels: boolean;
  isHovered: boolean;
  isSelected: boolean;
}) {
  const [lx, wz, hy] = station.size;

  // Place tower light on a corner away from center so it never clips conveyors
  const towerX = Math.min(lx / 2 - 0.14, lx > 4 ? lx / 2 - 0.65 : lx / 2 - 0.14);
  const towerZ = -wz / 2 + 0.14;
  const towerBaseY = hy;

  // E-stop on front (+Z) operator corner at ergonomic height ~1.0m
  const eStopX = Math.min(lx / 2 - 0.18, lx > 4 ? -lx / 2 + 0.55 : lx / 2 - 0.18);
  const eStopZ = wz / 2 + 0.045;
  const eStopY = Math.min(1.02, Math.max(0.75, hy * 0.68));

  // Offset pass-through stations (R10 oven, B7 steamer) off the X=36 kill-step wall onto Grey side
  const labelX = station.isKillStepPassThrough
    ? station.machineType === 'tunnel_oven'
      ? -1.4
      : -2.2
    : 0;
  // Label height safely above machine
  const labelY = hy + (station.isKillStepPassThrough ? 0.72 : 0.42);
  const cleanTagText = isClean ? 'BERSIH' : 'PERLU BERSIH';
  const labelWidth = Math.max(1.22, (station.id.length + station.assetCode.length + 3) * 0.088 + 0.22);

  const isDownOrHold = state === 'down' || state === 'ccp_hold';

  return (
    <group>
      {/* E-Stop box (static — merged) */}
      <EStopBox position={[eStopX, eStopY, eStopZ]} />

      {/* Tower light frame (static — merged; lamps rendered in InstancedTowerLamps) */}
      <TowerLightFrame
        position={[towerX, towerBaseY > 2.2 ? towerBaseY - 0.1 : towerBaseY, towerZ]}
        poleHeight={hy > 2.5 ? 0.32 : 0.48}
      />

      {/* Asset code plate & Cleaning status tag (when layers.labels is ON) */}
      {showLabels && (
        <group userData={DYNAMIC_USER_DATA}>
          <Billboard position={[labelX, labelY, (wz / 2) * 0.25]}>
            {/* Dark slate backing plate for asset code */}
            <mesh
              geometry={GEO_UNIT_PLANE}
              material={LABEL_BG_MAT}
              position={[0, 0, -0.01]}
              scale={[labelWidth, 0.24, 1]}
              castShadow={false}
              receiveShadow={false}
            />
            <Text
              position={[0, 0, 0.005]}
              fontSize={0.13}
              color="#F8FAFC"
              anchorX="center"
              anchorY="middle"
              fontWeight={700}
              outlineWidth={0.006}
              outlineColor="#0F172A"
              castShadow={false}
              receiveShadow={false}
            >
              {`${station.id} · ${station.assetCode}`}
            </Text>

            {/* Cleaning status pill just beneath */}
            <mesh
              geometry={GEO_UNIT_PLANE}
              material={isClean ? CLEAN_TAG_OK_MAT : CLEAN_TAG_WARN_MAT}
              position={[0, -0.21, -0.01]}
              scale={[isClean ? 0.62 : 0.94, 0.15, 1]}
              castShadow={false}
              receiveShadow={false}
            />
            <Text
              position={[0, -0.21, 0.005]}
              fontSize={0.088}
              color="#FFFFFF"
              anchorX="center"
              anchorY="middle"
              fontWeight={700}
              castShadow={false}
              receiveShadow={false}
            >
              {cleanTagText}
            </Text>
          </Billboard>
        </group>
      )}

      {/* Selection / Hover / Alarm outline ring on floor */}
      {(isSelected || isHovered || isDownOrHold) && (
        <FloorStatusRing
          lx={lx}
          wz={wz}
          isSelected={isSelected}
          isHovered={isHovered}
          isDownOrHold={isDownOrHold}
        />
      )}
    </group>
  );
});
