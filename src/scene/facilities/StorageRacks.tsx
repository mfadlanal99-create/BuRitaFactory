import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MATERIAL_PALETTE } from '../../config/constants';
import { FACILITY_CONFIG } from '../../config/facilities';
import type { StorageRackDef } from '../../types';
import {
  getBrushedMetalPbr,
  getCorrugatedCardboardPbr,
  getWoodPalletPbr,
} from '../pbrTextures';
import { getLabelTexture } from './sceneTextures';

interface BoxInstance {
  pos: [number, number, number];
  rotY: number;
  scale: [number, number, number];
  color: string;
}

function seededRand(seedStart: number) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function RackTempLabel({ rack }: { rack: StorageRackDef }) {
  const [, sz, sy] = rack.size;
  const tempTex = useMemo(
    () =>
      rack.tempLabel
        ? getLabelTexture(rack.tempLabel, rack.code, {
            bg: '#0C4A6E',
            fg: '#FFFFFF',
            subFg: '#BAE6FD',
            width: 280,
            height: 88,
            fontSize: 28,
            subFontSize: 20,
            radius: 10,
          })
        : null,
    [rack.tempLabel, rack.code]
  );

  if (!tempTex) return null;

  return (
    <group position={rack.position} rotation={[0, rack.rotationY ?? 0, 0]}>
      <mesh position={[0, sy + 0.48, sz / 2 + 0.05]}>
        <planeGeometry args={[1.9, 0.58]} />
        <meshBasicMaterial map={tempTex} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function StorageRacks() {
  const uprightRef = useRef<THREE.InstancedMesh>(null);
  const beamRef = useRef<THREE.InstancedMesh>(null);
  const deckRef = useRef<THREE.InstancedMesh>(null);
  const palletRef = useRef<THREE.InstancedMesh>(null);
  const cartonRef = useRef<THREE.InstancedMesh>(null);

  const cardboardPbr = useMemo(() => getCorrugatedCardboardPbr(1, 1), []);
  const palletPbr = useMemo(() => getWoodPalletPbr(1, 1), []);
  const deckMetalPbr = useMemo(() => getBrushedMetalPbr(3, 1), []);

  const { uprights, beams, decks, pallets, cartons } = useMemo(() => {
    const uList: BoxInstance[] = [];
    const bList: BoxInstance[] = [];
    const dList: BoxInstance[] = [];
    const pList: BoxInstance[] = [];
    const cList: BoxInstance[] = [];
    const rand = seededRand(4207);

    for (const rack of FACILITY_CONFIG.storageRacks) {
      const [sx, sz, sy] = rack.size;
      const rotY = rack.rotationY ?? 0;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
        rack.position[0] + lx * cosR + lz * sinR,
        rack.position[1] + ly,
        rack.position[2] - lx * sinR + lz * cosR,
      ];

      const isQuarantine = rack.kind === 'quarantine';
      const beamColor = isQuarantine ? '#DC2626' : '#F97316';
      const uprightColor = isQuarantine ? '#991B1B' : '#1D4ED8';

      // Upright posts
      for (let i = 0; i <= rack.bays; i++) {
        const ux = -sx / 2 + (i * sx) / rack.bays;
        uList.push({ pos: toWorld(ux, sy / 2, -sz / 2), rotY, scale: [0.07, sy, 0.07], color: uprightColor });
        uList.push({ pos: toWorld(ux, sy / 2, sz / 2), rotY, scale: [0.07, sy, 0.07], color: uprightColor });
      }

      // Beams, wire decks, pallets & cartons
      const bayW = sx / rack.bays;
      const levelStep = (sy - 0.5) / Math.max(1, rack.levels - 0.4);

      for (let li = 0; li < rack.levels; li++) {
        const ly = 0.25 + li * levelStep;
        bList.push({ pos: toWorld(0, ly, -sz / 2), rotY, scale: [sx, 0.09, 0.06], color: beamColor });
        bList.push({ pos: toWorld(0, ly, sz / 2), rotY, scale: [sx, 0.09, 0.06], color: beamColor });
        dList.push({ pos: toWorld(0, ly + 0.025, 0), rotY, scale: [sx - 0.06, 0.02, sz - 0.08], color: '#CBD5E1' });

        for (let bi = 0; bi < rack.bays; bi++) {
          if (rand() > rack.palletFillRatio) continue;
          const bx = -sx / 2 + bayW * (bi + 0.5);

          pList.push({
            pos: toWorld(bx, ly + 0.1, 0),
            rotY,
            scale: [bayW * 0.8, 0.12, sz * 0.84],
            color: isQuarantine ? '#EF4444' : '#1E40AF',
          });

          const stackH = 0.48 + rand() * 0.28;
          let cartonColor: string = MATERIAL_PALETTE.carton;
          if (rack.kind === 'cold_rm' || rack.kind === 'fg_freezer') {
            cartonColor = rand() > 0.4 ? '#38BDF8' : '#E0F2FE';
          } else if (rack.kind === 'packaging') {
            cartonColor = rand() > 0.5 ? '#F8FAFC' : '#CBD5E1';
          } else if (rack.kind === 'quarantine') {
            cartonColor = '#FCA5A5';
          } else if (rack.kind === 'dry_rm') {
            cartonColor = rand() > 0.5 ? '#F3DFC1' : '#C8A165';
          } else if (rack.kind === 'fg_ambient') {
            cartonColor = rand() > 0.35 ? '#C8A165' : '#93C5FD';
          }

          cList.push({
            pos: toWorld(bx, ly + 0.16 + stackH / 2, 0),
            rotY,
            scale: [bayW * 0.72, stackH, sz * 0.76],
            color: cartonColor,
          });
        }
      }
    }
    return { uprights: uList, beams: bList, decks: dList, pallets: pList, cartons: cList };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const apply = (
      ref: React.RefObject<THREE.InstancedMesh | null>,
      list: BoxInstance[],
      useColor: boolean
    ) => {
      if (!ref.current) return;
      list.forEach((item, i) => {
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        dummy.updateMatrix();
        ref.current!.setMatrixAt(i, dummy.matrix);
        if (useColor) ref.current!.setColorAt(i, color.set(item.color));
      });
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
      if (useColor && ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    };

    apply(uprightRef, uprights, true);
    apply(beamRef, beams, true);
    apply(deckRef, decks, false);
    apply(palletRef, pallets, true);
    apply(cartonRef, cartons, true);
  }, [uprights, beams, decks, pallets, cartons]);

  return (
    <group name="warehouse-storage-racks">
      {FACILITY_CONFIG.storageRacks.map((rack) => (
        <RackTempLabel key={rack.id} rack={rack} />
      ))}

      <instancedMesh
        ref={uprightRef}
        args={[undefined, undefined, uprights.length]}
        frustumCulled={false}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial metalness={0.55} roughness={0.38} />
      </instancedMesh>

      <instancedMesh ref={beamRef} args={[undefined, undefined, beams.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.42} metalness={0.25} />
      </instancedMesh>

      <instancedMesh
        ref={deckRef}
        args={[undefined, undefined, decks.length]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.75}
          roughness={0.38}
          bumpMap={deckMetalPbr.bumpMap}
          bumpScale={0.022}
          roughnessMap={deckMetalPbr.roughnessMap}
        />
      </instancedMesh>

      <instancedMesh
        ref={palletRef}
        args={[undefined, undefined, pallets.length]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.62}
          metalness={0.06}
          bumpMap={palletPbr.bumpMap}
          bumpScale={0.036}
          roughnessMap={palletPbr.roughnessMap}
        />
      </instancedMesh>

      <instancedMesh
        ref={cartonRef}
        args={[undefined, undefined, cartons.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.78}
          metalness={0.02}
          bumpMap={cardboardPbr.bumpMap}
          bumpScale={0.032}
          roughnessMap={cardboardPbr.roughnessMap}
        />
      </instancedMesh>
    </group>
  );
}
