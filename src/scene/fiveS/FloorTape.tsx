import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FLOOR_TAPE_HEX } from '../../config/constants';
import { FIVE_S_CONFIG } from '../../config/fiveS';
import { useBakeryStore } from '../../store';
import type { FloorTapeDef } from '../../types';
import {
  getEvacArrowTexture,
  getHazardStripeTexture,
  getLabelTexture,
  getPedestrianLaneTexture,
  getZebraCrosswalkTexture,
} from '../facilities/sceneTextures';

interface TapeQuad {
  x: number;
  y: number;
  z: number;
  rotY: number;
  w: number;
  d: number;
  color: string;
}

interface JunctionPatch {
  x: number;
  z: number;
  w: number;
  d: number;
}

// Match getPedestrianLaneTexture() in sceneTextures.ts (W=512, H=256):
// yellow outer stripe = 24px, dark gap = 4px, white inner curb hairline = 3px (31px total).
const LANE_YELLOW_FRAC = 24 / 256;
const LANE_CURB_FRAC = 32 / 256;
const JUNCTION_EPS = 0.02;
const JUNCTION_BLEED = 0.008;
// Deterministic Y separation stack (zero z-fighting):
// pedestrian alongZ (0.0205, -1/-1) < alongX (0.0215, -2/-1) < junctionPatches (0.0223, -2/-1)
// < hazard (0.0225, -2/-1) < crosswalk (0.024, -3/-2) < evac_path (0.0255, -4/-2)
const JUNCTION_PATCH_Y = 0.0223;
const WALKWAY_SLATE_HEX = '#1E293B';

let plainLaneTexCache: THREE.CanvasTexture | null = null;

/** Plain bordered walkway texture matching getPedestrianLaneTexture() without icon/dashes for short stubs */
function getPlainPedestrianLaneTexture(): THREE.CanvasTexture {
  if (plainLaneTexCache) return plainLaneTexCache;
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = WALKWAY_SLATE_HEX;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, W, 24);
  ctx.fillRect(0, H - 24, W, 24);

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 28, W, 3);
  ctx.fillRect(0, H - 31, W, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  plainLaneTexCache = tex;
  return tex;
}

/**
 * Automatically compute seamless #1E293B interior patches for every L-corner, T-junction,
 * +crossing, and flush-abutting perpendicular seam between pedestrian_lane segments.
 * Outer yellow perimeter stripes stay continuous while inner cross-bars vanish completely.
 */
function computeJunctionPatches(items: FloorTapeDef[]): JunctionPatch[] {
  const patches: JunctionPatch[] = [];

  const pushRect = (x0: number, x1: number, z0: number, z1: number) => {
    const w = x1 - x0;
    const d = z1 - z0;
    if (w <= 0.01 || d <= 0.01) return;
    patches.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w, d });
  };

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      const aAlongZ = a.depth > a.width;
      const bAlongZ = b.depth > b.width;
      if (aAlongZ === bAlongZ) continue;

      const v = aAlongZ ? a : b;
      const h = aAlongZ ? b : a;

      const vx0 = v.x - v.width / 2;
      const vx1 = v.x + v.width / 2;
      const vz0 = v.z - v.depth / 2;
      const vz1 = v.z + v.depth / 2;

      const hx0 = h.x - h.width / 2;
      const hx1 = h.x + h.width / 2;
      const hz0 = h.z - h.depth / 2;
      const hz1 = h.z + h.depth / 2;

      const ix0 = Math.max(vx0, hx0);
      const ix1 = Math.min(vx1, hx1);
      const iz0 = Math.max(vz0, hz0);
      const iz1 = Math.min(vz1, hz1);
      const ox = ix1 - ix0;
      const oz = iz1 - iz0;

      if (ox < -JUNCTION_EPS || oz < -JUNCTION_EPS) continue;
      if (ox <= 0.05 && oz <= 0.05) continue;

      const bV = v.width * LANE_YELLOW_FRAC;
      const cV = v.width * LANE_CURB_FRAC;
      const bH = h.depth * LANE_YELLOW_FRAC;
      const cH = h.depth * LANE_CURB_FRAC;

      if (ox <= JUNCTION_EPS && oz > 0.05) {
        // Flush seam along X: h open end touches v's west or east yellow border
        const touchingWest = Math.abs(hx1 - vx0) <= JUNCTION_EPS;
        const px0 = touchingWest ? vx0 - JUNCTION_BLEED : vx1 - cV - 0.005;
        const px1 = touchingWest ? vx0 + cV + 0.005 : vx1 + JUNCTION_BLEED;
        pushRect(px0, px1, iz0 + bH, iz1 - bH);
      } else if (oz <= JUNCTION_EPS && ox > 0.05) {
        // Flush seam along Z: v open end touches h's north or south yellow border
        const touchingNorth = Math.abs(vz1 - hz0) <= JUNCTION_EPS;
        const pz0 = touchingNorth ? hz0 - JUNCTION_BLEED : hz1 - cH - 0.005;
        const pz1 = touchingNorth ? hz0 + cH + 0.005 : hz1 + JUNCTION_BLEED;
        pushRect(ix0 + bV, ix1 - bV, pz0, pz1);
      } else {
        // Overlapping L-corner, T-junction, or +crossing
        const hExtWest = hx0 < vx0 - JUNCTION_EPS;
        const hExtEast = hx1 > vx1 + JUNCTION_EPS;
        const vExtNorth = vz0 < hz0 - JUNCTION_EPS;
        const vExtSouth = vz1 > hz1 + JUNCTION_EPS;

        const openCount =
          (hExtWest ? 1 : 0) + (hExtEast ? 1 : 0) + (vExtNorth ? 1 : 0) + (vExtSouth ? 1 : 0);

        if (openCount <= 2 && !(hExtWest && hExtEast) && !(vExtNorth && vExtSouth)) {
          // Pure L-corner: single crisp interior patch keeping both outer perimeter yellow stripes
          const lx0 = hExtWest
            ? vx0 - JUNCTION_BLEED
            : ix0 > vx0 + bV
              ? ix0 - JUNCTION_BLEED
              : vx0 + bV;
          const lx1 = hExtEast
            ? vx1 + JUNCTION_BLEED
            : ix1 < vx1 - bV
              ? ix1 + JUNCTION_BLEED
              : vx1 - bV;
          const lz0 = vExtNorth
            ? hz0 - JUNCTION_BLEED
            : iz0 > hz0 + bH
              ? iz0 - JUNCTION_BLEED
              : hz0 + bH;
          const lz1 = vExtSouth
            ? hz1 + JUNCTION_BLEED
            : iz1 < hz1 - bH
              ? iz1 + JUNCTION_BLEED
              : hz1 - bH;
          pushRect(lx0, lx1, lz0, lz1);
        } else {
          // T-junction or +crossing: non-overlapping cross decomposition preserving all 90° outer corners
          const midX0 = ix0 > vx0 + bV ? ix0 - JUNCTION_BLEED : vx0 + bV;
          const midX1 = ix1 < vx1 - bV ? ix1 + JUNCTION_BLEED : vx1 - bV;
          const midZ0 = iz0 > hz0 + bH ? iz0 - JUNCTION_BLEED : hz0 + bH;
          const midZ1 = iz1 < hz1 - bH ? iz1 + JUNCTION_BLEED : hz1 - bH;

          // Center + horizontal opening wings (clears v's inner yellow borders across h's opening)
          const hBarX0 = hExtWest ? vx0 - JUNCTION_BLEED : midX0;
          const hBarX1 = hExtEast ? vx1 + JUNCTION_BLEED : midX1;
          pushRect(hBarX0, hBarX1, midZ0, midZ1);

          // North / South wings (clears h's inner yellow borders inside v's open interior)
          if (vExtNorth) pushRect(midX0, midX1, hz0 - JUNCTION_BLEED, midZ0);
          if (vExtSouth) pushRect(midX0, midX1, midZ1, hz1 + JUNCTION_BLEED);
        }
      }
    }
  }

  return patches;
}

function HazardTapeStrip({ item }: { item: FloorTapeDef }) {
  const hazardTex = useMemo(
    () =>
      getHazardStripeTexture(
        Math.max(1, Math.round(item.width / 0.5)),
        Math.max(1, Math.round(item.depth / 0.5))
      ),
    [item.width, item.depth]
  );

  return (
    <mesh position={[item.x, 0.0225, item.z]} rotation={[-Math.PI / 2, 0, item.rotationY ?? 0]}>
      <planeGeometry args={[item.width, item.depth]} />
      <meshBasicMaterial map={hazardTex} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-1} />
    </mesh>
  );
}

function EvacPathStrip({ item }: { item: FloorTapeDef }) {
  const dir = item.arrowDir ?? '+x';
  const isAlongZ = dir === '+z' || dir === '-z';
  const len = isAlongZ ? item.depth : item.width;
  const wid = isAlongZ ? item.width : item.depth;
  const rotY =
    dir === '+x' ? 0 : dir === '-x' ? Math.PI : dir === '-z' ? Math.PI / 2 : -Math.PI / 2;

  const evacTex = useMemo(
    () => getEvacArrowTexture(Math.max(1, Math.round(len / 1.15))),
    [len]
  );

  return (
    <group position={[item.x, 0.0255, item.z]} rotation={[0, rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[len, wid]} />
        <meshBasicMaterial map={evacTex} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-2} />
      </mesh>
    </group>
  );
}

function PedestrianLaneStrip({ item }: { item: FloorTapeDef }) {
  const isAlongZ = item.depth > item.width;
  const len = isAlongZ ? item.depth : item.width;
  const wid = isAlongZ ? item.width : item.depth;
  const rotY = isAlongZ ? Math.PI / 2 : 0;
  // Deterministic Y separation for 90° L-corners & T-junctions (zero z-fighting)
  const yLayer = isAlongZ ? 0.0205 : 0.0215;
  const polyFactor = isAlongZ ? -1 : -2;
  const isShortStub = len / wid < 1.6;

  const laneTex = useMemo(
    () =>
      isShortStub
        ? getPlainPedestrianLaneTexture()
        : getPedestrianLaneTexture(Math.max(1, Math.round(len / 3.2))),
    [isShortStub, len]
  );

  return (
    <group position={[item.x, yLayer, item.z]} rotation={[0, rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[len, wid]} />
        <meshBasicMaterial map={laneTex} polygonOffset polygonOffsetFactor={polyFactor} polygonOffsetUnits={-1} />
      </mesh>
    </group>
  );
}

function CrosswalkStrip({ item }: { item: FloorTapeDef }) {
  const isAlongZ = item.depth > item.width;
  const len = isAlongZ ? item.depth : item.width;
  const wid = isAlongZ ? item.width : item.depth;
  const rotY = isAlongZ ? Math.PI / 2 : 0;
  const zebraTex = useMemo(() => getZebraCrosswalkTexture(), []);

  return (
    <group position={[item.x, 0.024, item.z]} rotation={[0, rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[len, wid]} />
        <meshBasicMaterial map={zebraTex} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-2} />
      </mesh>
    </group>
  );
}

function TapeRectLabel({ item }: { item: FloorTapeDef }) {
  const labelTex = useMemo(
    () =>
      getLabelTexture(item.label ?? '', undefined, {
        bg:
          item.color === 'red'
            ? '#DC2626'
            : item.color === 'blue'
              ? '#1D4ED8'
              : item.color === 'green'
                ? '#15803D'
                : '#FACC15',
        fg: item.color === 'yellow' ? '#0F172A' : '#FFFFFF',
        width: 384,
        height: 64,
        fontSize: 28,
        radius: 6,
      }),
    [item.label, item.color]
  );

  return (
    <group position={[item.x, 0.024, item.z]} rotation={[0, item.rotationY ?? 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, item.depth / 2 - 0.3]}>
        <planeGeometry args={[Math.min(2.4, item.width * 0.72), 0.36]} />
        <meshBasicMaterial map={labelTex} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Instanced 5S floor tape (~120+ tape meshes -> 2 InstancedMeshes + 1 junction-patch InstancedMesh) */
function FloorTapeInner() {
  const opaqueRef = useRef<THREE.InstancedMesh>(null);
  const translucentRef = useRef<THREE.InstancedMesh>(null);
  const junctionRef = useRef<THREE.InstancedMesh>(null);

  const {
    opaqueQuads,
    translucentQuads,
    junctionPatches,
    hazardItems,
    evacItems,
    pedestrianItems,
    crosswalkItems,
    labelItems,
  } = useMemo(() => {
    const opq: TapeQuad[] = [];
    const trn: TapeQuad[] = [];
    const haz: FloorTapeDef[] = [];
    const evac: FloorTapeDef[] = [];
    const ped: FloorTapeDef[] = [];
    const xwalk: FloorTapeDef[] = [];
    const lbl: FloorTapeDef[] = [];
    const y = 0.022;

    const pushLocal = (
      target: TapeQuad[],
      item: FloorTapeDef,
      lx: number,
      ly: number,
      lz: number,
      w: number,
      d: number,
      color: string
    ) => {
      const rotY = item.rotationY ?? 0;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      target.push({
        x: item.x + lx * cosR + lz * sinR,
        y: ly,
        z: item.z - lx * sinR + lz * cosR,
        rotY,
        w,
        d,
        color,
      });
    };

    for (const item of FIVE_S_CONFIG.floorTape) {
      const color = FLOOR_TAPE_HEX[item.color];
      const stroke = item.strokeWidth ?? 0.08;

      if (item.kind === 'evac_path') {
        evac.push(item);
      } else if (item.kind === 'pedestrian_lane') {
        ped.push(item);
      } else if (item.kind === 'crosswalk') {
        xwalk.push(item);
      } else if (item.kind === 'rect_outline') {
        pushLocal(opq, item, 0, y, -item.depth / 2 + stroke / 2, item.width, stroke, color);
        pushLocal(opq, item, 0, y, item.depth / 2 - stroke / 2, item.width, stroke, color);
        pushLocal(opq, item, -item.width / 2 + stroke / 2, y, 0, stroke, item.depth, color);
        pushLocal(opq, item, item.width / 2 - stroke / 2, y, 0, stroke, item.depth, color);
        if (item.label) lbl.push(item);
      } else if (item.kind === 'kanban_slot') {
        const s = 0.045;
        pushLocal(trn, item, 0, y, 0, item.width, item.depth, '#FFFFFF');
        pushLocal(opq, item, 0, y + 0.001, -item.depth / 2, item.width, s, '#10B981');
        pushLocal(opq, item, 0, y + 0.001, item.depth / 2, item.width, s, '#10B981');
        pushLocal(opq, item, -item.width / 2, y + 0.001, 0, s, item.depth, '#10B981');
        pushLocal(opq, item, item.width / 2, y + 0.001, 0, s, item.depth, '#10B981');
      } else if (item.kind === 'footprint_marker') {
        pushLocal(opq, item, -0.1, y, 0, 0.13, 0.28, '#FFFFFF');
        pushLocal(opq, item, 0.1, y, 0, 0.13, 0.28, '#FFFFFF');
      } else if (item.color === 'hazard') {
        haz.push(item);
      } else if (item.color === 'evacuation') {
        evac.push(item);
      } else {
        pushLocal(opq, item, 0, y, 0, item.width, item.depth, color);
      }
    }

    return {
      opaqueQuads: opq,
      translucentQuads: trn,
      junctionPatches: computeJunctionPatches(ped),
      hazardItems: haz,
      evacItems: evac,
      pedestrianItems: ped,
      crosswalkItems: xwalk,
      labelItems: lbl,
    };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const apply = (ref: React.RefObject<THREE.InstancedMesh | null>, list: TapeQuad[]) => {
      if (!ref.current || list.length === 0) return;
      list.forEach((q, i) => {
        dummy.position.set(q.x, q.y, q.z);
        dummy.rotation.set(-Math.PI / 2, 0, q.rotY);
        dummy.scale.set(q.w, q.d, 1);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(i, dummy.matrix);
        ref.current!.setColorAt(i, color.set(q.color));
      });
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    };

    apply(opaqueRef, opaqueQuads);
    apply(translucentRef, translucentQuads);

    if (junctionRef.current && junctionPatches.length > 0) {
      junctionPatches.forEach((p, i) => {
        dummy.position.set(p.x, JUNCTION_PATCH_Y, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(p.w, p.d, 1);
        dummy.updateMatrix();
        junctionRef.current!.setMatrixAt(i, dummy.matrix);
      });
      junctionRef.current.instanceMatrix.needsUpdate = true;
      junctionRef.current.computeBoundingSphere();
    }
  }, [opaqueQuads, translucentQuads, junctionPatches]);

  return (
    <group name="five-s-floor-tape">
      {opaqueQuads.length > 0 && (
        <instancedMesh
          ref={opaqueRef}
          args={[undefined, undefined, opaqueQuads.length]}
          frustumCulled={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial polygonOffset polygonOffsetFactor={-2} />
        </instancedMesh>
      )}
      {translucentQuads.length > 0 && (
        <instancedMesh
          ref={translucentRef}
          args={[undefined, undefined, translucentQuads.length]}
          frustumCulled={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial transparent opacity={0.45} depthWrite={false} />
        </instancedMesh>
      )}
      {pedestrianItems.map((item) => (
        <PedestrianLaneStrip key={item.id} item={item} />
      ))}
      {junctionPatches.length > 0 && (
        <instancedMesh
          ref={junctionRef}
          name="pedestrian-junction-patches"
          args={[undefined, undefined, junctionPatches.length]}
          frustumCulled={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            color={WALKWAY_SLATE_HEX}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-1}
          />
        </instancedMesh>
      )}
      {evacItems.map((item) => (
        <EvacPathStrip key={item.id} item={item} />
      ))}
      {crosswalkItems.map((item) => (
        <CrosswalkStrip key={item.id} item={item} />
      ))}
      {hazardItems.map((item) => (
        <HazardTapeStrip key={item.id} item={item} />
      ))}
      {labelItems.map((item) => (
        <TapeRectLabel key={`lbl-${item.id}`} item={item} />
      ))}
    </group>
  );
}

export function FloorTape() {
  const showTape = useBakeryStore((s) => s.layers.floorTape);
  if (!showTape) return null;

  return <FloorTapeInner />;
}
