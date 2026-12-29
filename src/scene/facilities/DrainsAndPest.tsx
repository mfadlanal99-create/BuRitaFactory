import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { BaitStationDef, IltDef } from '../../types';
import { getBrushedMetalPbr } from '../pbrTextures';
import { getLabelTexture } from './sceneTextures';

interface BoxTransform {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
}

/** Instanced floor drains across entire factory (~150+ grate bars -> 3 draw calls) */
function InstancedFloorDrains() {
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const channelRef = useRef<THREE.InstancedMesh>(null);
  const grateRef = useRef<THREE.InstancedMesh>(null);

  const { frames, channels, grates } = useMemo(() => {
    const fList: BoxTransform[] = [];
    const cList: BoxTransform[] = [];
    const gList: BoxTransform[] = [];

    for (const drain of FACILITY_CONFIG.drains) {
      const dx = drain.position[0];
      const dz = drain.position[2];
      const rotY = drain.rotationY ?? 0;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      fList.push({ x: dx, y: 0.008, z: dz, rotY, sx: drain.length + 0.06, sy: 0.012, sz: drain.width + 0.06 });
      cList.push({ x: dx, y: 0.012, z: dz, rotY, sx: drain.length, sy: 0.01, sz: drain.width });

      const grateCount = Math.max(4, Math.floor(drain.length / 0.22));
      for (let i = 0; i < grateCount; i++) {
        const localX = -drain.length / 2 + (i + 0.5) * (drain.length / grateCount);
        gList.push({
          x: dx + cosR * localX,
          y: 0.017,
          z: dz - sinR * localX,
          rotY,
          sx: 0.04,
          sy: 0.008,
          sz: drain.width - 0.02,
        });
      }

      // Trap end cap
      const capX = drain.length / 2 - 0.14;
      gList.push({
        x: dx + cosR * capX,
        y: 0.017,
        z: dz - sinR * capX,
        rotY,
        sx: 0.24,
        sy: 0.01,
        sz: drain.width - 0.02,
      });
    }

    return { frames: fList, channels: cList, grates: gList };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const fill = (ref: React.RefObject<THREE.InstancedMesh | null>, items: BoxTransform[]) => {
      if (!ref.current) return;
      items.forEach((it, i) => {
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(0, it.rotY, 0);
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(i, dummy.matrix);
      });
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    };
    fill(frameRef, frames);
    fill(channelRef, channels);
    fill(grateRef, grates);
  }, [frames, channels, grates]);

  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);

  return (
    <group>
      <instancedMesh ref={frameRef} args={[undefined, undefined, frames.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#94A3B8"
          metalness={0.85}
          roughness={0.32}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.022}
          roughnessMap={brushedMetal.roughnessMap}
        />
      </instancedMesh>
      <instancedMesh ref={channelRef} args={[undefined, undefined, channels.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1E293B" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={grateRef} args={[undefined, undefined, grates.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.88}
          roughness={0.28}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.022}
          roughnessMap={brushedMetal.roughnessMap}
        />
      </instancedMesh>
    </group>
  );
}

function IltLabel({ ilt }: { ilt: IltDef }) {
  const labelTex = useMemo(
    () =>
      getLabelTexture(ilt.code, undefined, {
        bg: '#1E3A8A',
        fg: '#FFFFFF',
        width: 192,
        height: 64,
        fontSize: 32,
        radius: 8,
      }),
    [ilt.code]
  );

  return (
    <group position={ilt.position} rotation={[0, ilt.rotationY, 0]}>
      <mesh position={[0, 0.24, 0.07]}>
        <planeGeometry args={[0.42, 0.14]} />
        <meshBasicMaterial map={labelTex} />
      </mesh>
    </group>
  );
}

function BaitLabel({ station }: { station: BaitStationDef }) {
  const isOuter = station.perimeter === 'outer';
  const labelTex = useMemo(
    () =>
      getLabelTexture(station.code, undefined, {
        bg: isOuter ? '#1E293B' : '#475569',
        fg: '#F8FAFC',
        width: 160,
        height: 56,
        fontSize: 28,
        radius: 6,
      }),
    [station.code, isOuter]
  );

  return (
    <mesh position={[station.position[0], isOuter ? 0.22 : 0.14, station.position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.36, 0.13]} />
      <meshBasicMaterial map={labelTex} />
    </mesh>
  );
}

/** Instanced ILTs & Bait Stations (no castShadow) */
function InstancedPestControl({ showLabels }: { showLabels: boolean }) {
  const iltFrameRef = useRef<THREE.InstancedMesh>(null);
  const iltBackRef = useRef<THREE.InstancedMesh>(null);
  const iltTubeRef = useRef<THREE.InstancedMesh>(null);
  const baitBoxRef = useRef<THREE.InstancedMesh>(null);
  const baitDotRef = useRef<THREE.InstancedMesh>(null);

  const ilts = FACILITY_CONFIG.ilts;
  const baits = FACILITY_CONFIG.baitStations;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const localVec = new THREE.Vector3();
    const euler = new THREE.Euler();

    if (iltFrameRef.current && iltBackRef.current && iltTubeRef.current) {
      let tubeIdx = 0;
      ilts.forEach((ilt, i) => {
        const [x, y, z] = ilt.position;
        euler.set(0, ilt.rotationY, 0);

        dummy.position.set(x, y, z);
        dummy.rotation.copy(euler);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        iltFrameRef.current!.setMatrixAt(i, dummy.matrix);

        localVec.set(0, 0, 0.045).applyEuler(euler);
        dummy.position.set(x + localVec.x, y + localVec.y, z + localVec.z);
        dummy.rotation.copy(euler);
        dummy.updateMatrix();
        iltBackRef.current!.setMatrixAt(i, dummy.matrix);

        for (const ty of [0.055, -0.055]) {
          localVec.set(0, ty, 0.068).applyEuler(euler);
          dummy.position.set(x + localVec.x, y + localVec.y, z + localVec.z);
          dummy.rotation.set(0, ilt.rotationY, Math.PI / 2);
          dummy.updateMatrix();
          iltTubeRef.current!.setMatrixAt(tubeIdx, dummy.matrix);
          tubeIdx += 1;
        }
      });

      for (const ref of [iltFrameRef, iltBackRef, iltTubeRef]) {
        if (ref.current) {
          ref.current.instanceMatrix.needsUpdate = true;
          ref.current.computeBoundingSphere();
        }
      }
    }

    if (baitBoxRef.current && baitDotRef.current) {
      baits.forEach((st, i) => {
        const isOuter = st.perimeter === 'outer';
        dummy.rotation.set(0, 0, 0);

        dummy.position.set(st.position[0], isOuter ? 0.08 : 0.045, st.position[2]);
        dummy.scale.set(isOuter ? 0.32 : 0.26, isOuter ? 0.16 : 0.09, isOuter ? 0.24 : 0.16);
        dummy.updateMatrix();
        baitBoxRef.current!.setMatrixAt(i, dummy.matrix);
        baitBoxRef.current!.setColorAt(i, color.set(isOuter ? '#1F2937' : '#E2E8F0'));

        dummy.position.set(st.position[0], isOuter ? 0.165 : 0.095, st.position[2]);
        dummy.scale.set(0.08, 0.012, 0.08);
        dummy.updateMatrix();
        baitDotRef.current!.setMatrixAt(i, dummy.matrix);
      });

      baitBoxRef.current.instanceMatrix.needsUpdate = true;
      baitBoxRef.current.computeBoundingSphere();
      if (baitBoxRef.current.instanceColor) baitBoxRef.current.instanceColor.needsUpdate = true;
      baitDotRef.current.instanceMatrix.needsUpdate = true;
      baitDotRef.current.computeBoundingSphere();
    }
  }, [ilts, baits]);

  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);

  return (
    <group>
      <instancedMesh ref={iltFrameRef} args={[undefined, undefined, ilts.length]} frustumCulled={false}>
        <boxGeometry args={[0.68, 0.34, 0.12]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.78}
          roughness={0.32}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.022}
          roughnessMap={brushedMetal.roughnessMap}
        />
      </instancedMesh>
      <instancedMesh ref={iltBackRef} args={[undefined, undefined, ilts.length]} frustumCulled={false}>
        <boxGeometry args={[0.6, 0.24, 0.02]} />
        <meshStandardMaterial color="#0F172A" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={iltTubeRef} args={[undefined, undefined, ilts.length * 2]} frustumCulled={false}>
        <cylinderGeometry args={[0.022, 0.022, 0.56, 8]} />
        <meshStandardMaterial
          color="#7DD3FC"
          emissive="#38BDF8"
          emissiveIntensity={2.4}
          toneMapped={false}
          roughness={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={baitBoxRef} args={[undefined, undefined, baits.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.55} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={baitDotRef} args={[undefined, undefined, baits.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#10B981" roughness={0.4} />
      </instancedMesh>

      {showLabels && ilts.map((ilt) => <IltLabel key={ilt.id} ilt={ilt} />)}
      {showLabels && baits.map((st) => <BaitLabel key={st.id} station={st} />)}
    </group>
  );
}

export function DrainsAndPest() {
  const showPest = useBakeryStore((s) => s.layers.pestControl);
  const showLabels = useBakeryStore((s) => s.layers.labels);

  return (
    <group name="drains-and-pest-control">
      <InstancedFloorDrains />
      {showPest && <InstancedPestControl showLabels={showLabels} />}
    </group>
  );
}
