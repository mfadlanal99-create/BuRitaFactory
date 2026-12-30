import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROUTE_SEGMENTS } from '../../config/routes';
import { useBakeryStore } from '../../store';
import type { RouteSegmentDef } from '../../types';
import {
  GEO_UNIT_BOX,
  GEO_UNIT_CYL_LOW,
  MAT_CONTROL_PANEL,
  MAT_CONVEYOR_BELT,
  MAT_FRAME,
  MAT_RUBBER,
  MAT_STAINLESS,
  MAT_STAINLESS_BRIGHT,
  MAT_STAINLESS_DARK,
  MAT_UV_GLOW,
  scrollConveyorTextures,
} from './materials';

interface StraightSpan {
  key: string;
  mid: [number, number, number];
  length: number;
  rotY: number;
  width: number;
  height: number;
  kind: RouteSegmentDef['kind'];
}

interface ConveyorBuckets {
  beltBoxes: THREE.Matrix4[];
  frameBoxes: THREE.Matrix4[];
  stainlessBoxes: THREE.Matrix4[];
  stainlessBrightBoxes: THREE.Matrix4[];
  stainlessDarkBoxes: THREE.Matrix4[];
  rubberBoxes: THREE.Matrix4[];
  stainlessCyls: THREE.Matrix4[];
  stainlessBrightCyls: THREE.Matrix4[];
  stainlessDarkCyls: THREE.Matrix4[];
  motorCyls: THREE.Matrix4[];
}

function StaticInstancedBatch({
  matrices,
  geometry,
  material,
  receiveShadow = false,
}: {
  matrices: THREE.Matrix4[];
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = matrices.length;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, matrices[i]);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices, count]);

  if (count === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, count]}
      castShadow={false}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  );
}

/**
 * Renders connecting roller/belt conveyors between consecutive stations
 * directly from ROUTE_SEGMENTS, batched into static InstancedMeshes (~10 draw calls total)
 * with a single useFrame scrolling all belt textures.
 */
export const ConveyorSegments = memo(function ConveyorSegments() {
  useFrame((_, delta) => {
    const { running, speed, simSnapshot } = useBakeryStore.getState();
    if (!running) return;
    const r10Hold = simSnapshot?.stations['R10']?.state === 'ccp_hold';
    const b7Hold = simSnapshot?.stations['B7']?.state === 'ccp_hold';
    if (r10Hold && b7Hold) return;
    const beltMps = simSnapshot?.logistics?.rotiBeltSpeedMps ?? 0.2;
    const rate = Math.min(speed, 16);
    const dt = Math.min(delta, 0.05);
    scrollConveyorTextures(dt * beltMps * rate);
  });

  const buckets = useMemo<ConveyorBuckets>(() => {
    const spans: StraightSpan[] = [];
    for (const seg of ROUTE_SEGMENTS) {
      for (let i = 0; i < seg.waypoints.length - 1; i++) {
        const a = seg.waypoints[i];
        const b = seg.waypoints[i + 1];
        const dx = b[0] - a[0];
        const dz = b[2] - a[2];
        const len = Math.hypot(dx, dz);
        if (len < 0.08) continue;
        // Skip long transfer-cart or cross-room pass-box links that would visually cut across aisles
        if (seg.kind === 'transfer_cart' && len > 2.2) continue;
        if (seg.kind === 'pass_box') continue;

        const mx = (a[0] + b[0]) / 2;
        const mz = (a[2] + b[2]) / 2;
        const rotY = -Math.atan2(dz, dx);
        spans.push({
          key: `${seg.id}-${i}`,
          mid: [mx, seg.height, mz],
          length: len,
          rotY,
          width: seg.conveyorWidth,
          height: seg.height,
          kind: seg.kind,
        });
      }
    }

    const out: ConveyorBuckets = {
      beltBoxes: [],
      frameBoxes: [],
      stainlessBoxes: [],
      stainlessBrightBoxes: [],
      stainlessDarkBoxes: [],
      rubberBoxes: [],
      stainlessCyls: [],
      stainlessBrightCyls: [],
      stainlessDarkCyls: [],
      motorCyls: [],
    };

    const spanObj = new THREE.Object3D();
    const localObj = new THREE.Object3D();
    const pushPart = (
      target: THREE.Matrix4[],
      px: number,
      py: number,
      pz: number,
      sx: number,
      sy: number,
      sz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      localObj.position.set(px, py, pz);
      localObj.rotation.set(rx, ry, rz);
      localObj.scale.set(sx, sy, sz);
      localObj.updateMatrix();
      const worldMat = new THREE.Matrix4().multiplyMatrices(spanObj.matrix, localObj.matrix);
      target.push(worldMat);
    };

    const HALF_PI = Math.PI / 2;

    for (const span of spans) {
      const { mid, length, rotY, width, height, kind } = span;
      spanObj.position.set(mid[0], 0, mid[2]);
      spanObj.rotation.set(0, rotY, 0);
      spanObj.scale.set(1, 1, 1);
      spanObj.updateMatrix();

      if (kind === 'overhead_bowl') {
        const railY = 2.6;
        const legCount = Math.max(2, Math.floor(length / 2.2) + 1);
        pushPart(out.stainlessDarkBoxes, 0, railY, 0, length + 0.08, 0.1, 0.12);
        pushPart(out.frameBoxes, 0, railY - 0.08, 0, length, 0.05, 0.08);
        for (let idx = 0; idx < legCount; idx++) {
          const t = legCount === 1 ? 0 : idx / (legCount - 1) - 0.5;
          const x = t * Math.max(0.2, length - 0.2);
          pushPart(out.frameBoxes, x, railY / 2, width * 0.55, 0.06, railY, 0.06);
          pushPart(out.rubberBoxes, x, 0.02, width * 0.55, 0.12, 0.04, 0.12);
        }
        continue;
      }

      if (kind === 'transfer_cart') {
        pushPart(out.stainlessDarkBoxes, 0, 0.015, -width * 0.38, length, 0.024, 0.04);
        pushPart(out.stainlessDarkBoxes, 0, 0.015, width * 0.38, length, 0.024, 0.04);
        pushPart(out.stainlessBoxes, 0, 0.01, 0, length * 0.92, 0.018, width * 0.72);
        continue;
      }

      const isRoller = kind === 'gravity_roller';
      const deckY = height - 0.04;
      const rollerCount = isRoller ? Math.max(3, Math.floor(length / 0.14)) : 0;
      const legPairs = length > 1.8 ? 2 : 1;
      const beltWidth = Math.max(0.24, width - 0.06);
      const guidePostCount = Math.max(2, Math.min(5, Math.floor(length / 0.9) + 1));

      if (!isRoller) {
        // Main scrolling PU belt
        pushPart(out.beltBoxes, 0, deckY + 0.025, 0, length + 0.02, 0.032, beltWidth);
        // Drive & idle end-rollers + bearing pillow-blocks
        for (const end of [-1, 1] as const) {
          const ex = end * (length / 2);
          pushPart(
            out.stainlessBrightCyls,
            ex,
            deckY + 0.014,
            0,
            0.064,
            beltWidth + 0.02,
            0.064,
            HALF_PI
          );
          pushPart(
            out.stainlessDarkBoxes,
            ex,
            deckY + 0.014,
            -width / 2 - 0.015,
            0.065,
            0.065,
            0.035
          );
          pushPart(
            out.stainlessDarkBoxes,
            ex,
            deckY + 0.014,
            width / 2 + 0.015,
            0.065,
            0.065,
            0.035
          );
        }
        // Under-deck compact drive motor on downstream end
        if (length >= 0.65) {
          pushPart(
            out.motorCyls,
            length / 2 - 0.14,
            deckY - 0.09,
            -width / 2 - 0.04,
            0.085,
            0.14,
            0.085,
            HALF_PI
          );
        }
      } else {
        // Gravity rollers
        const rollerW = Math.max(0.24, width - 0.05);
        for (let idx = 0; idx < rollerCount; idx++) {
          const x = ((idx + 0.5) / rollerCount - 0.5) * length;
          pushPart(out.stainlessCyls, x, deckY + 0.025, 0, 0.052, rollerW, 0.052, HALF_PI);
        }
      }

      // Side stainless frame rails
      pushPart(out.frameBoxes, 0, deckY, -width / 2, length + 0.04, 0.08, 0.04);
      pushPart(out.frameBoxes, 0, deckY, width / 2, length + 0.04, 0.08, 0.04);

      // Elevated side guide rails + support posts
      pushPart(out.stainlessBrightBoxes, 0, deckY + 0.08, -width / 2 + 0.012, length, 0.02, 0.016);
      pushPart(out.stainlessBrightBoxes, 0, deckY + 0.08, width / 2 - 0.012, length, 0.02, 0.016);

      for (let idx = 0; idx < guidePostCount; idx++) {
        const t = guidePostCount === 1 ? 0 : idx / (guidePostCount - 1) - 0.5;
        const gx = t * Math.max(0.12, length - 0.14);
        pushPart(out.stainlessDarkCyls, gx, deckY + 0.045, -width / 2 + 0.012, 0.016, 0.085, 0.016);
        pushPart(out.stainlessDarkCyls, gx, deckY + 0.045, width / 2 - 0.012, 0.016, 0.085, 0.016);
      }

      // Support & belt tension legs
      for (let p = 0; p < legPairs; p++) {
        const x = legPairs === 1 ? 0 : (p === 0 ? -1 : 1) * (length * 0.36);
        pushPart(out.frameBoxes, x, deckY / 2, -width / 2 + 0.02, 0.045, deckY, 0.045);
        pushPart(out.frameBoxes, x, deckY / 2, width / 2 - 0.02, 0.045, deckY, 0.045);
        // Lower horizontal tie-bar + upper tension crossbar
        pushPart(out.stainlessDarkBoxes, x, 0.22, 0, 0.03, 0.03, width - 0.04);
        pushPart(
          out.stainlessBrightCyls,
          x,
          deckY - 0.14,
          0,
          0.026,
          width - 0.06,
          0.026,
          HALF_PI
        );
        pushPart(out.rubberBoxes, x, 0.015, -width / 2 + 0.02, 0.07, 0.03, 0.07);
        pushPart(out.rubberBoxes, x, 0.015, width / 2 - 0.02, 0.07, 0.03, 0.07);
      }
    }

    return out;
  }, []);

  return (
    <group name="route-conveyors">
      <StaticInstancedBatch
        matrices={buckets.beltBoxes}
        geometry={GEO_UNIT_BOX}
        material={MAT_CONVEYOR_BELT}
        receiveShadow
      />
      <StaticInstancedBatch
        matrices={buckets.frameBoxes}
        geometry={GEO_UNIT_BOX}
        material={MAT_FRAME}
      />
      <StaticInstancedBatch
        matrices={buckets.stainlessBoxes}
        geometry={GEO_UNIT_BOX}
        material={MAT_STAINLESS}
      />
      <StaticInstancedBatch
        matrices={buckets.stainlessBrightBoxes}
        geometry={GEO_UNIT_BOX}
        material={MAT_STAINLESS_BRIGHT}
      />
      <StaticInstancedBatch
        matrices={buckets.stainlessDarkBoxes}
        geometry={GEO_UNIT_BOX}
        material={MAT_STAINLESS_DARK}
      />
      <StaticInstancedBatch
        matrices={buckets.rubberBoxes}
        geometry={GEO_UNIT_BOX}
        material={MAT_RUBBER}
      />
      <StaticInstancedBatch
        matrices={buckets.stainlessCyls}
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_STAINLESS}
      />
      <StaticInstancedBatch
        matrices={buckets.stainlessBrightCyls}
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_STAINLESS_BRIGHT}
      />
      <StaticInstancedBatch
        matrices={buckets.stainlessDarkCyls}
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_STAINLESS_DARK}
      />
      <StaticInstancedBatch
        matrices={buckets.motorCyls}
        geometry={GEO_UNIT_CYL_LOW}
        material={MAT_CONTROL_PANEL}
      />
    </group>
  );
});

/**
 * Helper to avoid unused warning if MAT_UV_GLOW isn't used in this file yet
 */
export function PassThroughUVIndicator({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position} material={MAT_UV_GLOW} castShadow={false} receiveShadow={false}>
      <boxGeometry args={[0.12, 0.03, 0.4]} />
    </mesh>
  );
}
