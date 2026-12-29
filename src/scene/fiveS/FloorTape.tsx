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

  const laneTex = useMemo(
    () => getPedestrianLaneTexture(Math.max(1, Math.round(len / 3.2))),
    [len]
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

/** Instanced 5S floor tape (~120+ tape meshes -> 2 InstancedMeshes + rare hazard/label planes) */
function FloorTapeInner() {
  const opaqueRef = useRef<THREE.InstancedMesh>(null);
  const translucentRef = useRef<THREE.InstancedMesh>(null);

  const {
    opaqueQuads,
    translucentQuads,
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
  }, [opaqueQuads, translucentQuads]);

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
