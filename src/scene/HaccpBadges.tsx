import { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { HACCP_POINTS } from '../config/haccp';
import { STATION_BY_ID } from '../config/stations';
import { useBakeryStore } from '../store';
import type { HaccpId, HaccpPoint, HaccpStatus, Vec3 } from '../types';

interface BadgeInstance {
  key: string;
  point: HaccpPoint;
  position: Vec3;
  stationTopY: number;
  stemCenterY: number;
  stemLen: number;
}

const STATUS_BASE_COLORS: Record<HaccpStatus, THREE.Color> = {
  ok: new THREE.Color('#10B981'),
  warning: new THREE.Color('#F59E0B'),
  deviation: new THREE.Color('#EF4444'),
};

const RIM_BASE_OK = new THREE.Color('#E2F8F0');
const RIM_BASE_WARN = new THREE.Color('#FEF3C7');
const RIM_BASE_DEV = new THREE.Color('#FECACA');

function createShieldGeometry(scale = 1): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.44 * scale);
  s.lineTo(0.56 * scale, 0.3 * scale);
  s.lineTo(0.52 * scale, -0.14 * scale);
  s.quadraticCurveTo(0.32 * scale, -0.36 * scale, 0, -0.48 * scale);
  s.quadraticCurveTo(-0.32 * scale, -0.36 * scale, -0.52 * scale, -0.14 * scale);
  s.lineTo(-0.56 * scale, 0.3 * scale);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

const SHIELD_FILL_GEO = createShieldGeometry(1.0);
const SHIELD_RIM_GEO = createShieldGeometry(1.12);
const READOUT_PILL_GEO = new THREE.PlaneGeometry(1.16, 0.24);
const STEM_UNIT_CYL = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);

// HDR toneMapped: false materials for selective bloom on instanced shields, rims, and stems
const INSTANCED_SHIELD_MAT = new THREE.MeshBasicMaterial({
  color: '#FFFFFF',
  side: THREE.DoubleSide,
  toneMapped: false,
});
const INSTANCED_RIM_MAT = new THREE.MeshBasicMaterial({
  color: '#FFFFFF',
  side: THREE.DoubleSide,
  toneMapped: false,
});
const INSTANCED_STEM_MAT = new THREE.MeshBasicMaterial({
  color: '#FFFFFF',
  transparent: true,
  opacity: 0.72,
  toneMapped: false,
});
const READOUT_PILL_MAT = new THREE.MeshBasicMaterial({
  color: '#0F172A',
  transparent: true,
  opacity: 0.9,
  side: THREE.DoubleSide,
});

// Zero-allocation scratch objects for useFrame
const _dummy = new THREE.Object3D();
const _offset = new THREE.Vector3();
const _shieldColor = new THREE.Color();
const _rimColor = new THREE.Color();
const _stemColor = new THREE.Color();

function formatLiveReading(value: number | undefined, unit: string): string {
  if (value === undefined || Number.isNaN(value)) return 'OK';
  if (unit === 'RLU') return `${Math.round(value)} ${unit}`;
  return `${value.toFixed(1)} ${unit}`;
}

/**
 * Isolated memoized readout text: only re-renders when the formatted 1-decimal string
 * or status color actually changes, preventing badge/parent re-renders on every snapshot.
 */
const HaccpReadoutText = memo(function HaccpReadoutText({
  haccpId,
  defaultUnit,
}: {
  haccpId: HaccpId;
  defaultUnit: string;
}) {
  const readingText = useBakeryStore((s) => {
    const live = s.simSnapshot?.haccpLive[haccpId];
    return formatLiveReading(live?.value, live?.unit ?? defaultUnit);
  });
  const readingColor = useBakeryStore((s) => {
    const st = s.simSnapshot?.haccpLive[haccpId]?.status;
    return st === 'deviation' ? '#FCA5A5' : st === 'warning' ? '#FDE68A' : '#A7F3D0';
  });

  return (
    <Text
      position={[0, -0.49, 0.024]}
      fontSize={0.125}
      color={readingColor}
      anchorX="center"
      anchorY="middle"
      fontWeight={700}
      outlineWidth={0.008}
      outlineColor="#0F172A"
      castShadow={false}
      receiveShadow={false}
    >
      {readingText}
    </Text>
  );
});

/**
 * Lightweight billboarded text & readout overlay synced to the instanced shield & rim.
 */
const HaccpBadgeLabelOverlay = memo(function HaccpBadgeLabelOverlay({
  badge,
  index,
  registerFloatRef,
}: {
  badge: BadgeInstance;
  index: number;
  registerFloatRef: (idx: number, el: THREE.Group | null) => void;
}) {
  const { point, position } = badge;
  const haccpId: HaccpId = point.id;
  const isCcp = point.kind === 'CCP';

  return (
    <group position={[position[0], position[1], position[2]]}>
      <group
        ref={(el) => {
          registerFloatRef(index, el);
        }}
      >
        <Billboard follow lockX={false} lockY={false} lockZ={false}>
          {/* Top micro-tag (CCP / OPRP) */}
          <Text
            position={[0, 0.22, 0.024]}
            fontSize={0.105}
            color="#F8FAFC"
            anchorX="center"
            anchorY="middle"
            fontWeight={700}
            outlineWidth={0.008}
            outlineColor="#0F172A"
            castShadow={false}
            receiveShadow={false}
          >
            {isCcp ? 'CCP' : 'OPRP'}
          </Text>
          {/* Main ID label */}
          <Text
            position={[0, 0.01, 0.024]}
            fontSize={isCcp ? 0.15 : 0.13}
            color="#FFFFFF"
            anchorX="center"
            anchorY="middle"
            fontWeight={800}
            outlineWidth={0.012}
            outlineColor="#0F172A"
            castShadow={false}
            receiveShadow={false}
          >
            {point.id}
          </Text>
          {/* Crisp live numeric readout pill underneath shield */}
          <mesh
            geometry={READOUT_PILL_GEO}
            material={READOUT_PILL_MAT}
            position={[0, -0.49, 0.012]}
            castShadow={false}
            receiveShadow={false}
          />
          <HaccpReadoutText haccpId={haccpId} defaultUnit={point.unit} />
        </Billboard>
      </group>
    </group>
  );
});

/**
 * Floating HACCP / OPRP shield badges above every controlled station.
 * Renders ALL shield bodies, outer rims, and vertical anchor stems in just 3 InstancedMeshes
 * with selective HDR bloom, click picking via e.instanceId, and a single useFrame loop.
 */
export function HaccpBadges() {
  const visible = useBakeryStore((s) => s.layers.haccpBadges);
  const selectHaccp = useBakeryStore((s) => s.selectHaccp);

  const badges = useMemo<BadgeInstance[]>(() => {
    const out: BadgeInstance[] = [];
    for (const point of HACCP_POINTS) {
      point.stationIds.forEach((stationId, idx) => {
        const st = STATION_BY_ID[stationId];
        const stationTopY = st ? st.size[2] : point.badgePosition[1] - 0.9;
        const pos: Vec3 =
          idx === 0
            ? point.badgePosition
            : st
              ? [st.position[0], Math.max(2.5, st.size[2] + 1.25), st.position[2]]
              : point.badgePosition;
        const stemTop = -0.58;
        const stemBottom = Math.min(-0.82, stationTopY - pos[1]);
        const stemLen = Math.max(0.24, stemTop - stemBottom);
        const stemCenterY = (stemTop + stemBottom) / 2;

        if (idx === 0 || st) {
          out.push({
            key: `${point.id}-${stationId}`,
            point,
            position: pos,
            stationTopY,
            stemCenterY,
            stemLen,
          });
        }
      });
    }
    return out;
  }, []);

  const count = badges.length;
  const shieldMeshRef = useRef<THREE.InstancedMesh>(null);
  const rimMeshRef = useRef<THREE.InstancedMesh>(null);
  const stemMeshRef = useRef<THREE.InstancedMesh>(null);
  const floatRefs = useRef<(THREE.Group | null)[]>([]);

  const registerFloatRef = useCallback((idx: number, el: THREE.Group | null) => {
    floatRefs.current[idx] = el;
  }, []);

  // Initialize static stem matrices and default instance colors
  useLayoutEffect(() => {
    const shieldMesh = shieldMeshRef.current;
    const rimMesh = rimMeshRef.current;
    const stemMesh = stemMeshRef.current;
    if (!shieldMesh || !rimMesh || !stemMesh) return;

    _shieldColor.copy(STATUS_BASE_COLORS.ok).multiplyScalar(1.35);
    _rimColor.copy(RIM_BASE_OK).multiplyScalar(1.35);
    _stemColor.copy(STATUS_BASE_COLORS.ok).multiplyScalar(1.15);

    for (let i = 0; i < count; i++) {
      const b = badges[i];

      // Initial shield & rim transforms
      _dummy.position.set(b.position[0], b.position[1] + 0.04, b.position[2]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      shieldMesh.setMatrixAt(i, _dummy.matrix);
      rimMesh.setMatrixAt(i, _dummy.matrix);

      // Static vertical stem anchored to station roof
      _dummy.position.set(b.position[0], b.position[1] + b.stemCenterY, b.position[2]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, b.stemLen, 1);
      _dummy.updateMatrix();
      stemMesh.setMatrixAt(i, _dummy.matrix);

      shieldMesh.setColorAt(i, _shieldColor);
      rimMesh.setColorAt(i, _rimColor);
      stemMesh.setColorAt(i, _stemColor);
    }

    shieldMesh.count = count;
    rimMesh.count = count;
    stemMesh.count = count;
    shieldMesh.instanceMatrix.needsUpdate = true;
    rimMesh.instanceMatrix.needsUpdate = true;
    stemMesh.instanceMatrix.needsUpdate = true;
    if (shieldMesh.instanceColor) shieldMesh.instanceColor.needsUpdate = true;
    if (rimMesh.instanceColor) rimMesh.instanceColor.needsUpdate = true;
    if (stemMesh.instanceColor) stemMesh.instanceColor.needsUpdate = true;
  }, [badges, count, visible]);

  const handleInstanceClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (e.instanceId === undefined) return;
      e.stopPropagation();
      const target = badges[e.instanceId];
      if (target) {
        selectHaccp(target.point.id);
      }
    },
    [badges, selectHaccp]
  );

  const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'auto';
  }, []);

  useFrame(({ clock, camera }) => {
    if (!visible) return;
    const shieldMesh = shieldMeshRef.current;
    const rimMesh = rimMeshRef.current;
    const stemMesh = stemMeshRef.current;
    if (!shieldMesh || !rimMesh || !stemMesh) return;

    const t = clock.getElapsedTime();
    const { simSnapshot, selectedHaccpId } = useBakeryStore.getState();
    const haccpLive = simSnapshot?.haccpLive;
    const devPulseScale = 1.08 + Math.sin(t * 8.5) * 0.14;
    // HDR intensity: 1.35 ok, 1.75 warning, pulsing up to 2.6 on deviation
    const devIntensity = 1.65 + (Math.sin(t * 10) * 0.5 + 0.5) * 0.95;

    for (let i = 0; i < count; i++) {
      const b = badges[i];
      const haccpId = b.point.id;
      const status: HaccpStatus = haccpLive?.[haccpId]?.status ?? 'ok';
      const isSelected = selectedHaccpId === haccpId;

      const bobY = Math.sin(t * 2.1 + b.position[0] * 0.4) * 0.085;
      const scale = status === 'deviation' ? devPulseScale : isSelected ? 1.14 : 1.0;

      // Sync billboarded text overlay group
      const grp = floatRefs.current[i];
      if (grp) {
        grp.position.y = bobY;
        grp.scale.setScalar(scale);
      }

      // Update instanced shield body (billboarded to camera)
      _offset.set(0, 0.04 * scale, 0).applyQuaternion(camera.quaternion);
      _dummy.position.set(
        b.position[0] + _offset.x,
        b.position[1] + bobY + _offset.y,
        b.position[2] + _offset.z
      );
      _dummy.quaternion.copy(camera.quaternion);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      shieldMesh.setMatrixAt(i, _dummy.matrix);

      // Update instanced outer rim (slightly behind shield along camera forward)
      _offset.set(0, 0.04 * scale, -0.014 * scale).applyQuaternion(camera.quaternion);
      _dummy.position.set(
        b.position[0] + _offset.x,
        b.position[1] + bobY + _offset.y,
        b.position[2] + _offset.z
      );
      _dummy.updateMatrix();
      rimMesh.setMatrixAt(i, _dummy.matrix);

      // Apply HDR emissive-equivalent status colors
      const intensity =
        status === 'deviation' ? devIntensity : status === 'warning' ? 1.75 : 1.35;
      _shieldColor.copy(STATUS_BASE_COLORS[status]).multiplyScalar(intensity);
      _rimColor
        .copy(
          status === 'deviation'
            ? RIM_BASE_DEV
            : status === 'warning'
              ? RIM_BASE_WARN
              : RIM_BASE_OK
        )
        .multiplyScalar(intensity);
      _stemColor.copy(STATUS_BASE_COLORS[status]).multiplyScalar(status === 'deviation' ? 1.8 : 1.1);

      shieldMesh.setColorAt(i, _shieldColor);
      rimMesh.setColorAt(i, _rimColor);
      stemMesh.setColorAt(i, _stemColor);
    }

    shieldMesh.instanceMatrix.needsUpdate = true;
    rimMesh.instanceMatrix.needsUpdate = true;
    if (shieldMesh.instanceColor) shieldMesh.instanceColor.needsUpdate = true;
    if (rimMesh.instanceColor) rimMesh.instanceColor.needsUpdate = true;
    if (stemMesh.instanceColor) stemMesh.instanceColor.needsUpdate = true;
  });

  if (!visible) return null;

  return (
    <group name="haccp-badges">
      {/* 1. Instanced shield bodies */}
      <instancedMesh
        ref={shieldMeshRef}
        args={[SHIELD_FILL_GEO, INSTANCED_SHIELD_MAT, count]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
        onClick={handleInstanceClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />
      {/* 2. Instanced outer rims */}
      <instancedMesh
        ref={rimMeshRef}
        args={[SHIELD_RIM_GEO, INSTANCED_RIM_MAT, count]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
        onClick={handleInstanceClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />
      {/* 3. Instanced vertical anchor stems */}
      <instancedMesh
        ref={stemMeshRef}
        args={[STEM_UNIT_CYL, INSTANCED_STEM_MAT, count]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
        onClick={handleInstanceClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />
      {/* Crisp billboarded ID & live numeric readout overlays */}
      {badges.map((b, idx) => (
        <HaccpBadgeLabelOverlay
          key={b.key}
          badge={b}
          index={idx}
          registerFloatRef={registerFloatRef}
        />
      ))}
    </group>
  );
}
