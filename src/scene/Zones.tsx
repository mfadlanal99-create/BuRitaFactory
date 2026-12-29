import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ROOM_LABELS, ZONES } from '../config/layout';
import { useBakeryStore } from '../store';
import type { RoomLabelDef } from '../types';
import { getLabelTexture } from './facilities/sceneTextures';

function ZoneOverlaysInstanced() {
  const fillRef = useRef<THREE.InstancedMesh>(null);
  const borderRef = useRef<THREE.InstancedMesh>(null);

  const { fills, borders } = useMemo(() => {
    const fList: { x: number; z: number; w: number; d: number; color: string }[] = [];
    const bList: { x: number; z: number; w: number; d: number; color: string }[] = [];
    const borderT = 0.14;

    for (const zone of ZONES) {
      const cx = zone.x + zone.width / 2;
      const cz = zone.z + zone.depth / 2;
      fList.push({ x: cx, z: cz, w: zone.width - 0.12, d: zone.depth - 0.12, color: zone.color });
      bList.push({ x: cx, z: zone.z + borderT / 2, w: zone.width, d: borderT, color: zone.color });
      bList.push({
        x: cx,
        z: zone.z + zone.depth - borderT / 2,
        w: zone.width,
        d: borderT,
        color: zone.color,
      });
      bList.push({ x: zone.x + borderT / 2, z: cz, w: borderT, d: zone.depth, color: zone.color });
      bList.push({
        x: zone.x + zone.width - borderT / 2,
        z: cz,
        w: borderT,
        d: zone.depth,
        color: zone.color,
      });
    }
    return { fills: fList, borders: bList };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (fillRef.current) {
      fills.forEach((f, i) => {
        dummy.position.set(f.x, 0.011, f.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(f.w, f.d, 1);
        dummy.updateMatrix();
        fillRef.current!.setMatrixAt(i, dummy.matrix);
        fillRef.current!.setColorAt(i, color.set(f.color));
      });
      fillRef.current.instanceMatrix.needsUpdate = true;
      fillRef.current.computeBoundingSphere();
      if (fillRef.current.instanceColor) fillRef.current.instanceColor.needsUpdate = true;
    }

    if (borderRef.current) {
      borders.forEach((b, i) => {
        dummy.position.set(b.x, 0.016, b.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(b.w, b.d, 1);
        dummy.updateMatrix();
        borderRef.current!.setMatrixAt(i, dummy.matrix);
        borderRef.current!.setColorAt(i, color.set(b.color));
      });
      borderRef.current.instanceMatrix.needsUpdate = true;
      borderRef.current.computeBoundingSphere();
      if (borderRef.current.instanceColor) borderRef.current.instanceColor.needsUpdate = true;
    }
  }, [fills, borders]);

  return (
    <group>
      <instancedMesh ref={fillRef} args={[undefined, undefined, fills.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          transparent
          opacity={0.085}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </instancedMesh>
      <instancedMesh ref={borderRef} args={[undefined, undefined, borders.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial transparent opacity={0.65} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

function FloorRoomLabel({ item }: { item: RoomLabelDef }) {
  const tex = useMemo(
    () =>
      getLabelTexture(item.label, item.sublabel, {
        bg: 'rgba(255,255,255,0.82)',
        fg: '#0F172A',
        subFg: '#334155',
        border: 'rgba(100,116,139,0.45)',
        width: 512,
        height: item.sublabel ? 128 : 88,
        fontSize: 38,
        subFontSize: 22,
        radius: 14,
      }),
    [item.label, item.sublabel]
  );

  const w = item.id === 'lbl-util' ? 6.8 : Math.min(4.8, Math.max(2.6, item.label.length * 0.23));
  const h = item.sublabel ? w * 0.25 : w * 0.17;

  return (
    <mesh
      position={[item.position[0], 0.045, item.position[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

export function Zones() {
  const showZones = useBakeryStore((s) => s.layers.zones);
  const showLabels = useBakeryStore((s) => s.layers.labels);

  return (
    <group name="hygiene-zones">
      {showZones && <ZoneOverlaysInstanced />}
      {showLabels && ROOM_LABELS.map((item) => <FloorRoomLabel key={item.id} item={item} />)}
    </group>
  );
}
