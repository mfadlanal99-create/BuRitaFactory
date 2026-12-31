import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACTORY_DIMENSIONS, MATERIAL_PALETTE } from '../config/constants';
import { WALLS } from '../config/layout';
import { MASTERPLAN } from '../config/masterplan';
import { usePerfStore } from '../perfStore';
import { useBakeryStore } from '../store';
import { StaticMeshBatcher } from './StaticMeshBatcher';
import type { WallOpeningDef, WallSegmentDef } from '../types';
import {
  getEpoxyFloorPbr,
  getSandwichPanelPbr,
} from './pbrTextures';
import {
  getAuthorityPlaqueTexture,
  getLabelTexture,
  getSafetyPlacardTexture,
  type AuthorityPlaqueTone,
} from './facilities/sceneTextures';

const CORRIDOR_DOOR_PLAQUES: Record<string, { label: string; tone: AuthorityPlaqueTone }> = {
  'op-corr-loker-m': { label: 'LOKER PRIA', tone: 'public' },
  'op-corr-loker-w': { label: 'LOKER WANITA', tone: 'public' },
  'op-corr-klinik': { label: 'KLINIK P3K', tone: 'public' },
  'op-corr-laundry': { label: 'GALERI SERTIFIKAT', tone: 'public' },
  'op-corr-qc-lab': { label: 'KHUSUS QC LAB', tone: 'restricted' },
  'op-al-black-exit': { label: 'HL-BLACK · RM', tone: 'sterile' },
  'op-al-grey-exit': { label: 'HL-GREY · PRODUKSI', tone: 'sterile' },
  'op-al-fill-exit': { label: 'HL-FILLING', tone: 'sterile' },
  'op-al-white-exit': { label: 'HL-WHITE · HIGH CARE', tone: 'sterile' },
  'op-al-fg-exit': { label: 'HL-FG · DISPATCH', tone: 'sterile' },
};

interface SolidSeg {
  key: string;
  start: number;
  end: number;
}

interface WallTrimInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
}

function getEffectiveWallHeight(wall: WallSegmentDef, cutaway: boolean): number {
  if (!cutaway) return wall.height;
  // Cutaway drops tall exterior south & corridor walls so overview sees right inside all rooms & dual corridors
  if (wall.id === 'wall-pers-south') return 1.5;
  if (wall.id.startsWith('wall-pers-corridor')) return 1.7;
  if (wall.id.startsWith('wall-pers-div') || wall.id.startsWith('wall-pers-hl')) return 2.2;
  if (wall.id === 'wall-hall-south') return 2.5;
  if (wall.id === 'wall-pers-west' || wall.id === 'wall-pers-east') return 2.3;
  if (wall.kind === 'kill_step') return 4.2;
  if (wall.kind === 'exterior') return Math.min(wall.height, 4.4);
  if (wall.kind === 'glass_partition') return Math.min(wall.height, 3.4);
  return Math.min(wall.height, 3.8);
}

function getWallSolids(wall: WallSegmentDef, length: number): { solids: SolidSeg[]; openings: WallOpeningDef[] } {
  const ops = [...(wall.openings ?? [])].sort((a, b) => a.offset - b.offset);
  const segs: SolidSeg[] = [];
  let cursor = 0;
  ops.forEach((op, idx) => {
    if (op.offset - cursor > 0.08) {
      segs.push({ key: `${wall.id}-s-${idx}`, start: cursor, end: op.offset });
    }
    cursor = op.offset + op.width;
  });
  if (length - cursor > 0.08) {
    segs.push({ key: `${wall.id}-s-end`, start: cursor, end: length });
  }
  return { solids: segs, openings: ops };
}

interface DoorPrimInstance {
  matrix: THREE.Matrix4;
  color: string;
}

function makeWallLocalMatrix(
  wall: WallSegmentDef,
  angleY: number,
  opCenter: number,
  lx: number,
  ly: number,
  lz: number,
  sx: number,
  sy: number,
  sz: number,
  extraPivot?: { px: number; pz: number; rotY: number }
): THREE.Matrix4 {
  const wallMat = new THREE.Matrix4().compose(
    new THREE.Vector3(wall.x1, 0, wall.z1),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angleY),
    new THREE.Vector3(1, 1, 1)
  );
  const opMat = new THREE.Matrix4().makeTranslation(opCenter, 0, 0);
  wallMat.multiply(opMat);

  if (extraPivot) {
    const pivMat = new THREE.Matrix4().compose(
      new THREE.Vector3(extraPivot.px, 0, extraPivot.pz),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), extraPivot.rotY),
      new THREE.Vector3(1, 1, 1)
    );
    wallMat.multiply(pivMat);
  }

  const localMat = new THREE.Matrix4().compose(
    new THREE.Vector3(lx, ly, lz),
    new THREE.Quaternion(),
    new THREE.Vector3(sx, sy, sz)
  );
  return wallMat.multiply(localMat);
}

/** Instanced door jambs, headers, rapid-roll hoods/bollards, dock seals, swing doors (~120 DC -> 2 DC) */
function InstancedDoorHardware({
  cutaway,
  airlockWhiteOpen,
}: {
  cutaway: boolean;
  airlockWhiteOpen: boolean;
}) {
  const boxRef = useRef<THREE.InstancedMesh>(null);
  const cylRef = useRef<THREE.InstancedMesh>(null);

  const { boxes, cyls } = useMemo(() => {
    const bList: DoorPrimInstance[] = [];
    const cList: DoorPrimInstance[] = [];

    for (const wall of WALLS) {
      const ops = wall.openings ?? [];
      if (ops.length === 0) continue;
      const dx = wall.x2 - wall.x1;
      const dz = wall.z2 - wall.z1;
      const angleY = -Math.atan2(dz, dx);
      const wallHeight = getEffectiveWallHeight(wall, cutaway);
      const isKillStep = wall.kind === 'kill_step';
      const jambColor = isKillStep ? '#991B1B' : '#94A3B8';
      const headerColor = isKillStep ? '#991B1B' : '#64748B';
      const frameT = 0.08;
      const frameD = wall.thickness + 0.06;

      for (const op of ops) {
        const cx = op.offset + op.width / 2;
        const h = Math.min(op.height, wallHeight);
        const w = op.width;

        const addBox = (
          lx: number,
          ly: number,
          lz: number,
          sx: number,
          sy: number,
          sz: number,
          color: string,
          piv?: { px: number; pz: number; rotY: number }
        ) =>
          bList.push({
            matrix: makeWallLocalMatrix(wall, angleY, cx, lx, ly, lz, sx, sy, sz, piv),
            color,
          });

        // Jambs & header lintel trim
        const opJambColor = op.doorType === 'emergency_exit' ? '#15803D' : jambColor;
        const opHeaderColor = op.doorType === 'emergency_exit' ? '#15803D' : headerColor;
        addBox(-w / 2 + frameT / 2, h / 2, 0, frameT, h, frameD, opJambColor);
        addBox(w / 2 - frameT / 2, h / 2, 0, frameT, h, frameD, opJambColor);
        addBox(0, h - frameT / 2, 0, w, frameT, frameD + 0.02, opHeaderColor);

        if (op.doorType === 'rapid_roll') {
          addBox(0, h + 0.14, 0, w + 0.24, 0.28, wall.thickness + 0.24, '#334155');
          addBox(0, h * 0.58, 0, w - frameT * 2, 0.09, 0.04, '#FACC15');
          cList.push({
            matrix: makeWallLocalMatrix(wall, angleY, cx, -w / 2 - 0.18, 0.45, 0.28, 0.055, 0.9, 0.055),
            color: '#FACC15',
          });
          cList.push({
            matrix: makeWallLocalMatrix(wall, angleY, cx, w / 2 + 0.18, 0.45, 0.28, 0.055, 0.9, 0.055),
            color: '#FACC15',
          });
        } else if (op.doorType === 'dock') {
          addBox(0, h - 0.45, 0, w - frameT * 2, 0.9, 0.06, '#CBD5E1');
          addBox(-w / 2 - 0.1, h / 2, -wall.thickness / 2 - 0.18, 0.22, h, 0.36, '#1E293B');
          addBox(w / 2 + 0.1, h / 2, -wall.thickness / 2 - 0.18, 0.22, h, 0.36, '#1E293B');
          addBox(0, h + 0.1, -wall.thickness / 2 - 0.18, w + 0.42, 0.24, 0.36, '#1E293B');
          if (op.hasAirCurtain) {
            addBox(0, h - 0.05, wall.thickness / 2 + 0.2, Math.min(w * 0.72, 2.8), 0.24, 0.26, '#F1F5F9');
          }
        } else if (op.doorType === 'swing_self_close') {
          const isProppedOpen = op.id === 'op-al-white-exit' && airlockWhiteOpen;
          const piv = { px: -w / 2 + frameT, pz: 0, rotY: isProppedOpen ? -Math.PI * 0.36 : 0 };
          addBox((w - frameT * 2) / 2, h / 2, 0, w - frameT * 2 - 0.02, h - frameT, 0.055, '#F8FAFC', piv);
          addBox((w - frameT * 2) / 2, 0.22, 0.032, w - frameT * 2 - 0.04, 0.4, 0.01, '#94A3B8', piv);
          addBox((w - frameT * 2) * 0.82, 1.0, 0.05, 0.04, 0.28, 0.04, '#CBD5E1', piv);
        } else if (op.doorType === 'emergency_exit') {
          const leafW = w - frameT * 2 - 0.02;
          const barY = Math.min(1.02, h - 0.25);
          // Safety Green door leaf (#15803D)
          addBox(0, h / 2, 0, leafW, h - frameT, 0.06, '#15803D');
          // Stainless lower kickplates on both faces
          addBox(0, 0.2, 0.034, leafW - 0.04, 0.36, 0.01, '#94A3B8');
          addBox(0, 0.2, -0.034, leafW - 0.04, 0.36, 0.01, '#94A3B8');
          // Metallic silver horizontal panic crash-bar (Y=1.02) on both faces for clear visibility
          const barW = leafW * 0.78;
          for (const side of [-1, 1]) {
            addBox(0, barY, side * 0.068, barW, 0.068, 0.045, '#E2E8F0');
            addBox(-barW * 0.44, barY, side * 0.045, 0.055, 0.11, 0.05, '#94A3B8');
            addBox(barW * 0.44, barY, side * 0.045, 0.055, 0.11, 0.05, '#94A3B8');
          }
        } else if (op.doorType === 'pass_box') {
          addBox(0, 1.05, 0, w, 1.0, wall.thickness + 0.34, '#CBD5E1');
        } else if (op.doorType === 'pass_through' && !cutaway) {
          addBox(0, h + 0.08, 0, w + 0.18, 0.16, wall.thickness + 0.18, '#B91C1C');
        }
      }
    }

    return { boxes: bList, cyls: cList };
  }, [cutaway, airlockWhiteOpen]);

  useEffect(() => {
    const color = new THREE.Color();
    const fill = (ref: React.RefObject<THREE.InstancedMesh | null>, items: DoorPrimInstance[]) => {
      if (!ref.current) return;
      items.forEach((it, i) => {
        ref.current!.setMatrixAt(i, it.matrix);
        ref.current!.setColorAt(i, color.set(it.color));
      });
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    };
    fill(boxRef, boxes);
    fill(cylRef, cyls);
  }, [boxes, cyls]);

  return (
    <group>
      <instancedMesh ref={boxRef} args={[undefined, undefined, boxes.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.42} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={cylRef} args={[undefined, undefined, cyls.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial roughness={0.35} metalness={0.2} />
      </instancedMesh>
    </group>
  );
}

/** Translucent curtains/portholes & air curtain signage only (opaque door hardware is instanced) */
function DoorOpeningExtras({
  opening,
  wallHeight,
  wallThickness,
  airlockWhiteOpen,
  cutaway,
}: {
  opening: WallOpeningDef;
  wallHeight: number;
  wallThickness: number;
  airlockWhiteOpen: boolean;
  cutaway: boolean;
}) {
  const h = Math.min(opening.height, wallHeight);
  const w = opening.width;
  const frameT = 0.08;
  const isProppedOpen = opening.id === 'op-al-white-exit' && airlockWhiteOpen;
  const plaqueSpec = CORRIDOR_DOOR_PLAQUES[opening.id];

  const plaqueTex = useMemo(
    () => (plaqueSpec ? getAuthorityPlaqueTexture(plaqueSpec.label, plaqueSpec.tone) : null),
    [plaqueSpec]
  );

  const airCurtainTex = useMemo(
    () =>
      opening.doorType === 'dock' && opening.hasAirCurtain
        ? getLabelTexture('AIR CURTAIN', undefined, {
            bg: '#0284C7',
            fg: '#FFFFFF',
            width: 256,
            height: 48,
            fontSize: 22,
            radius: 6,
          })
        : null,
    [opening.doorType, opening.hasAirCurtain]
  );

  const emergencyDoorTex = useMemo(
    () =>
      opening.doorType === 'emergency_exit' ? getSafetyPlacardTexture('emergency_door') : null,
    [opening.doorType]
  );

  if (opening.doorType === 'emergency_exit' && emergencyDoorTex) {
    const decalW = Math.min(0.88, (w - frameT * 2) * 0.72);
    const decalH = decalW * 0.42;
    const decalY = Math.min(1.26, h - decalH / 2 - 0.08);
    return (
      <group>
        {/* Safety porthole window when wall height allows */}
        {h > 1.72 && (
          <mesh position={[0, Math.min(1.66, h - 0.26), 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.074, 12]} />
            <meshStandardMaterial
              color="#BAE6FD"
              transparent
              opacity={0.45}
              roughness={0.12}
              metalness={0.15}
              depthWrite={false}
            />
          </mesh>
        )}
        {/* Crisp "PINTU DARURAT · DORONG" decal on both faces */}
        <mesh position={[0, decalY, 0.036]}>
          <planeGeometry args={[decalW, decalH]} />
          <meshBasicMaterial map={emergencyDoorTex} />
        </mesh>
        <mesh position={[0, decalY, -0.036]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[decalW, decalH]} />
          <meshBasicMaterial map={emergencyDoorTex} />
        </mesh>
      </group>
    );
  }

  if (opening.doorType === 'rapid_roll') {
    return (
      <mesh position={[0, h * 0.78, 0]}>
        <boxGeometry args={[w - frameT * 2, h * 0.42, 0.03]} />
        <meshStandardMaterial
          color="#93C5FD"
          transparent
          opacity={0.48}
          roughness={0.25}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>
    );
  }

  if (opening.doorType === 'dock' && airCurtainTex) {
    return (
      <mesh position={[0, h - 0.05, wallThickness / 2 + 0.335]}>
        <planeGeometry args={[1.4, 0.18]} />
        <meshBasicMaterial map={airCurtainTex} />
      </mesh>
    );
  }

  if (opening.doorType === 'swing_self_close') {
    const plaqueW = Math.min(1.26, Math.max(0.98, w * 0.96));
    const plaqueH = plaqueW * 0.25;
    // Clamp below cutaway corridor wall top (1.75m) when cutaway is active; above door lintel when full height
    const plaqueY = cutaway ? Math.min(1.52, wallHeight - plaqueH / 2 - 0.04) : Math.max(2.3, opening.height + 0.2);
    const plaqueZ = wallThickness / 2 + 0.055;

    return (
      <group>
        <group
          position={[-w / 2 + frameT, 0, 0]}
          rotation={[0, isProppedOpen ? -Math.PI * 0.36 : 0, 0]}
        >
          <mesh
            position={[(w - frameT * 2) * 0.55, Math.min(1.5, h * 0.68), 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.17, 0.17, 0.068, 12]} />
            <meshStandardMaterial
              color="#BAE6FD"
              transparent
              opacity={0.42}
              roughness={0.12}
              metalness={0.15}
              depthWrite={false}
            />
          </mesh>
        </group>
        {plaqueTex && (
          <group position={[0, plaqueY, 0]}>
            {/* South face (facing Koridor Personel Umum) */}
            <mesh position={[0, 0, plaqueZ]}>
              <planeGeometry args={[plaqueW, plaqueH]} />
              <meshBasicMaterial map={plaqueTex} />
            </mesh>
            {/* North face (facing room interior) */}
            <mesh position={[0, 0, -plaqueZ]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[plaqueW, plaqueH]} />
              <meshBasicMaterial map={plaqueTex} />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  if (opening.doorType === 'pass_box') {
    return (
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[w - 0.16, 0.72, wallThickness + 0.36]} />
        <meshStandardMaterial
          color="#BAE6FD"
          transparent
          opacity={0.32}
          roughness={0.12}
          metalness={0.15}
          depthWrite={false}
        />
      </mesh>
    );
  }

  return null;
}

function WallSegmentMesh({
  wall,
  cutaway,
  airlockWhiteOpen,
}: {
  wall: WallSegmentDef;
  cutaway: boolean;
  airlockWhiteOpen: boolean;
}) {
  const dx = wall.x2 - wall.x1;
  const dz = wall.z2 - wall.z1;
  const length = Math.hypot(dx, dz);
  const angleY = -Math.atan2(dz, dx);
  const height = getEffectiveWallHeight(wall, cutaway);
  const isKillStep = wall.kind === 'kill_step';
  const isGlass = wall.kind === 'glass_partition';

  const panelPbr = useMemo(
    () =>
      getSandwichPanelPbr(
        isKillStep ? '#FEE2E2' : MATERIAL_PALETTE.wallSandwich,
        Math.max(1, Math.round(length / 4))
      ),
    [isKillStep, length]
  );

  const killSignTex = useMemo(
    () =>
      isKillStep
        ? getLabelTexture('KILL-STEP BARRIER', 'DILARANG LINTAS PERSONEL', {
            bg: '#991B1B',
            fg: '#FFFFFF',
            subFg: '#FEE2E2',
            border: '#FCA5A5',
            width: 512,
            height: 112,
            fontSize: 34,
            subFontSize: 20,
          })
        : null,
    [isKillStep]
  );

  const { solids, openings } = useMemo(() => getWallSolids(wall, length), [wall, length]);
  const wallColor = isKillStep ? '#FEF2F2' : '#FFFFFF';

  return (
    <group position={[wall.x1, 0, wall.z1]} rotation={[0, angleY, 0]}>
      {/* Solid wall pieces (coving & coping caps are instanced globally in WallTrimsInstanced) */}
      {solids.map((seg) => {
        const segLen = seg.end - seg.start;
        const cx = (seg.start + seg.end) / 2;

        if (isGlass) {
          const lowerH = Math.min(1.05, height);
          const upperH = Math.max(0, height - lowerH - 0.14);
          return (
            <group key={seg.key} position={[cx, 0, 0]}>
              <mesh position={[0, lowerH / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[segLen, lowerH, wall.thickness]} />
                <meshStandardMaterial color="#F1F5F9" roughness={0.45} metalness={0.05} />
              </mesh>
              {upperH > 0.1 && (
                <>
                  <mesh position={[0, lowerH + upperH / 2, 0]}>
                    <boxGeometry args={[segLen, upperH, 0.035]} />
                    <meshStandardMaterial
                      color="#BAE6FD"
                      transparent
                      opacity={0.28}
                      roughness={0.12}
                      metalness={0.15}
                      depthWrite={false}
                    />
                  </mesh>
                  <mesh position={[0, height - 0.07, 0]}>
                    <boxGeometry args={[segLen, 0.14, wall.thickness]} />
                    <meshStandardMaterial color="#94A3B8" metalness={0.6} roughness={0.35} />
                  </mesh>
                </>
              )}
            </group>
          );
        }

        return (
          <group key={seg.key} position={[cx, 0, 0]}>
            <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[segLen, height, wall.thickness]} />
              <meshStandardMaterial
                map={panelPbr.map}
                bumpMap={panelPbr.bumpMap}
                bumpScale={0.024}
                roughnessMap={panelPbr.roughnessMap}
                color={wallColor}
                roughness={0.5}
                metalness={0.06}
              />
            </mesh>
            {/* Prominent red kill-step mid accent stripe */}
            {isKillStep && (
              <mesh position={[0, Math.min(2.6, height * 0.72), 0]}>
                <boxGeometry args={[segLen, 0.24, wall.thickness + 0.03]} />
                <meshStandardMaterial color="#B91C1C" roughness={0.35} metalness={0.15} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Door openings & lintels */}
      {openings.map((op) => {
        const cx = op.offset + op.width / 2;
        const lintelH = Math.max(0, height - op.height);
        return (
          <group key={op.id} position={[cx, 0, 0]}>
            {lintelH > 0.05 && (
              <mesh position={[0, op.height + lintelH / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[op.width, lintelH, wall.thickness]} />
                <meshStandardMaterial
                  map={isGlass ? null : panelPbr.map}
                  bumpMap={isGlass ? null : panelPbr.bumpMap}
                  bumpScale={0.024}
                  roughnessMap={isGlass ? null : panelPbr.roughnessMap}
                  color={isKillStep ? '#FEE2E2' : wallColor}
                  roughness={0.5}
                />
              </mesh>
            )}
            <DoorOpeningExtras
              opening={op}
              wallHeight={height}
              wallThickness={wall.thickness}
              airlockWhiteOpen={airlockWhiteOpen}
              cutaway={cutaway}
            />
          </group>
        );
      })}

      {/* Kill-step barrier warning signs on both faces */}
      {isKillStep && killSignTex && (
        <>
          <mesh position={[15.5, 2.7, wall.thickness / 2 + 0.03]}>
            <planeGeometry args={[2.8, 0.62]} />
            <meshBasicMaterial map={killSignTex} />
          </mesh>
          <mesh position={[15.5, 2.7, -wall.thickness / 2 - 0.03]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.8, 0.62]} />
            <meshBasicMaterial map={killSignTex} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Instanced sanitary coving plinths & top coping caps across all non-glass solid wall segments */
function WallTrimsInstanced({ cutaway }: { cutaway: boolean }) {
  const covingRef = useRef<THREE.InstancedMesh>(null);
  const copingRef = useRef<THREE.InstancedMesh>(null);

  const { covings, copings } = useMemo(() => {
    const covList: WallTrimInstance[] = [];
    const copList: WallTrimInstance[] = [];

    for (const wall of WALLS) {
      if (wall.kind === 'glass_partition') continue;
      const dx = wall.x2 - wall.x1;
      const dz = wall.z2 - wall.z1;
      const length = Math.hypot(dx, dz);
      const angleY = -Math.atan2(dz, dx);
      const cosA = dx / length;
      const sinA = dz / length;
      const height = getEffectiveWallHeight(wall, cutaway);
      const isKillStep = wall.kind === 'kill_step';
      const capColor = isKillStep ? '#B91C1C' : '#94A3B8';

      const { solids } = getWallSolids(wall, length);
      for (const seg of solids) {
        const segLen = seg.end - seg.start;
        const cx = (seg.start + seg.end) / 2;
        const wx = wall.x1 + cosA * cx;
        const wz = wall.z1 + sinA * cx;

        covList.push({
          x: wx,
          y: 0.07,
          z: wz,
          rotY: angleY,
          sx: segLen,
          sy: 0.14,
          sz: wall.thickness + 0.1,
          color: MATERIAL_PALETTE.wallCoving,
        });
        copList.push({
          x: wx,
          y: height + 0.035,
          z: wz,
          rotY: angleY,
          sx: segLen,
          sy: 0.07,
          sz: wall.thickness + 0.05,
          color: capColor,
        });
      }
    }

    return { covings: covList, copings: copList };
  }, [cutaway]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (covingRef.current) {
      covings.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(item.sx, item.sy, item.sz);
        dummy.updateMatrix();
        covingRef.current!.setMatrixAt(i, dummy.matrix);
      });
      covingRef.current.instanceMatrix.needsUpdate = true;
      covingRef.current.computeBoundingSphere();
    }

    if (copingRef.current) {
      copings.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.scale.set(item.sx, item.sy, item.sz);
        dummy.updateMatrix();
        copingRef.current!.setMatrixAt(i, dummy.matrix);
        copingRef.current!.setColorAt(i, color.set(item.color));
      });
      copingRef.current.instanceMatrix.needsUpdate = true;
      copingRef.current.computeBoundingSphere();
      if (copingRef.current.instanceColor) copingRef.current.instanceColor.needsUpdate = true;
    }
  }, [covings, copings]);

  return (
    <group>
      <instancedMesh
        ref={covingRef}
        args={[undefined, undefined, covings.length]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={MATERIAL_PALETTE.wallCoving} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={copingRef} args={[undefined, undefined, copings.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.4} metalness={0.4} />
      </instancedMesh>
    </group>
  );
}

/** Instanced exterior structural steel I-beam pilasters with bolted baseplates (2 draw calls) */
function InstancedWallColumns({ cutaway }: { cutaway: boolean }) {
  const flangeRef = useRef<THREE.InstancedMesh>(null);
  const plateRef = useRef<THREE.InstancedMesh>(null);
  const { lengthX, hallDepthZ, personnelDepthZ, hallHeight, personnelHeight, warehouseHeight } =
    FACTORY_DIMENSIONS;

  const { steelParts, basePlates } = useMemo(() => {
    const steel: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    const plates: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    const whColH = cutaway ? 4.4 : warehouseHeight;
    const procColH = cutaway ? 4.4 : hallHeight;
    const persColH = cutaway ? 1.6 : personnelHeight;

    const addIBeam = (x: number, z: number, h: number, axis: 'x' | 'z') => {
      if (axis === 'z') {
        // Faces North/South: flange parallel to X, web along Z
        steel.push({ x, y: h / 2, z, sx: 0.1, sy: h, sz: 0.28 }); // web
        steel.push({ x, y: h / 2, z: z + (z < 30 ? -0.13 : 0.13), sx: 0.32, sy: h, sz: 0.06 }); // outer flange
        plates.push({ x, y: 0.62, z, sx: 0.44, sy: 0.07, sz: 0.38 }); // bolted baseplate on plinth
        plates.push({ x, y: h - 0.05, z, sx: 0.38, sy: 0.08, sz: 0.34 }); // top capital
      } else {
        // Faces West/East: flange parallel to Z, web along X
        steel.push({ x, y: h / 2, z, sx: 0.28, sy: h, sz: 0.1 }); // web
        steel.push({ x: x + (x < 42 ? -0.13 : 0.13), y: h / 2, z, sx: 0.06, sy: h, sz: 0.32 }); // outer flange
        plates.push({ x, y: 0.62, z, sx: 0.38, sy: 0.07, sz: 0.44 }); // bolted baseplate on plinth
        plates.push({ x, y: h - 0.05, z, sx: 0.34, sy: 0.08, sz: 0.38 }); // top capital
      }
    };

    // North wall pilasters (Z = 0) — skip/offset any column that would block a North emergency exit or waste door!
    const northDoorRanges: [number, number][] = [
      [3.1, 5.4],
      [23.1, 25.4],
      [41.6, 43.9],
      [47.8, 50.0],
      [53.8, 56.0],
      [61.6, 63.9],
      [78.1, 80.4],
    ];
    for (let x = 0; x <= lengthX; x += 6) {
      if (northDoorRanges.some(([a, b]) => x >= a && x <= b)) continue;
      const h = x <= 18 || x >= 70 ? whColH : procColH;
      addIBeam(x, -0.18, h, 'z');
    }
    // West & East high-bay warehouse wall pilasters (Z = 6..48)
    for (let z = 6; z <= hallDepthZ; z += 6) {
      addIBeam(-0.18, z, whColH, 'x');
      addIBeam(lengthX + 0.18, z, whColH, 'x');
    }
    // South 2-story amenity facade pilasters (Z = 60)
    for (let x = 0; x <= lengthX; x += 12) {
      if (x === 36 || x === 48) continue; // Framed by double-height entrance portal
      addIBeam(x, hallDepthZ + personnelDepthZ + 0.18, persColH, 'z');
    }
    return { steelParts: steel, basePlates: plates };
  }, [cutaway, lengthX, hallDepthZ, personnelDepthZ, hallHeight, personnelHeight, warehouseHeight]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (flangeRef.current) {
      steelParts.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(c.sx, c.sy, c.sz);
        dummy.updateMatrix();
        flangeRef.current!.setMatrixAt(i, dummy.matrix);
      });
      flangeRef.current.instanceMatrix.needsUpdate = true;
      flangeRef.current.computeBoundingSphere();
    }
    if (plateRef.current) {
      basePlates.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.updateMatrix();
        plateRef.current!.setMatrixAt(i, dummy.matrix);
      });
      plateRef.current.instanceMatrix.needsUpdate = true;
      plateRef.current.computeBoundingSphere();
    }
  }, [steelParts, basePlates]);

  return (
    <group>
      <instancedMesh
        ref={flangeRef}
        args={[undefined, undefined, steelParts.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.34} />
      </instancedMesh>
      <instancedMesh
        ref={plateRef}
        args={[undefined, undefined, basePlates.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.32} />
      </instancedMesh>
    </group>
  );
}

/**
 * Real-world International Food-Manufacturing Exterior Architecture:
 * - 0.6 m dark architectural concrete plinth skirt around perimeter
 * - Corrugated/ribbed cladding trim bands & corporate fascia stripes
 * - Galvanized roof gutter fascia & rainwater downspouts
 * - Realistic West RM (x3) & East FG/Crate (x5) Loading Dock hardware (bumpers, inflatable shelters, levelers, wheel guides, traffic lights)
 * - Bold modern corporate 2-story Amenity South Facade (curtain-wall mullions, vertical fin louvers, double-height lobby portal, cantilevered canopy & corporate signage)
 */
function ExteriorArchitecture({
  cutaway,
  amenityFloorView,
}: {
  cutaway: boolean;
  amenityFloorView: 'full' | 'floor2' | 'floor1';
}) {
  const { lengthX, hallDepthZ, personnelDepthZ, totalDepthZ } = FACTORY_DIMENSIONS;
  const H = MASTERPLAN.building.heights;
  const whH = cutaway ? 4.4 : H.warehouseRoof;
  const procH = cutaway ? 4.4 : H.processRoof;
  const amenH = cutaway ? 1.55 : H.amenityRoof;

  const corporateSignTex = useMemo(
    () =>
      getLabelTexture('PT BU RITA FOOD INDONESIA', 'MODERN BAKERY & STEAMED BUN MANUFACTURING PLANT', {
        bg: '#0F4C81',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        border: '#38BDF8',
        width: 1024,
        height: 160,
        fontSize: 52,
        subFontSize: 22,
        radius: 8,
      }),
    []
  );

  // Exterior wall plinth segments split cleanly around ALL docks, emergency exits & entrance doors
  const northDoorSpans: [number, number][] = [
    [3.3, 5.2],
    [23.3, 25.2],
    [41.8, 43.7],
    [48.0, 49.8],
    [54.0, 55.8],
    [61.8, 63.7],
    [78.3, 80.2],
  ];
  const northPlinthSegs: [number, number][] = [
    [0, 3.3],
    [5.2, 23.3],
    [25.2, 41.8],
    [43.7, 48.0],
    [49.8, 54.0],
    [55.8, 61.8],
    [63.7, 78.3],
    [80.2, 84.0],
  ];
  const westPlinthSegs: [number, number][] = [
    [0, 8.1],
    [11.9, 22.1],
    [25.9, 34.1],
    [37.9, 44.3],
    [46.2, 59.8],
  ];
  const eastPlinthSegs: [number, number][] = [
    [3.2, 5.6],
    [9.4, 13.6],
    [17.4, 25.6],
    [29.4, 32.6],
    [36.4, 41.9],
    [45.1, 59.8],
  ];
  const southPlinthSegs: [number, number][] = [
    [0, 26.3],
    [28.3, 39.6],
    [44.4, 56.3],
    [58.3, 84.0],
  ];

  const downspoutXsNorth = [2, 14, 26, 38, 51.8, 60.5, 74, 82];
  const downspoutZsSide = [4, 18, 31, 46, 58];

  // Vertical corrugated cladding rib coordinates along North facade (every 2 m, strictly clear of doors)
  const northRibXs = useMemo(() => {
    const arr: number[] = [];
    for (let x = 1; x < lengthX; x += 2) {
      if (x % 6 === 0) continue; // pilaster occupies every 6 m
      if (northDoorSpans.some(([a, b]) => x >= a && x <= b)) continue;
      arr.push(x);
    }
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lengthX]);

  // Curtain-wall fin louver X positions on South Amenity facade (flanking the central lobby portal)
  const finLouverXs = useMemo(() => {
    const arr: number[] = [];
    for (let x = 2; x <= 34; x += 2) arr.push(x);
    for (let x = 50; x <= 82; x += 2) arr.push(x);
    return arr;
  }, []);

  const renderDockHardware = (
    dock: { id: string; z: number; width: number; height: number },
    side: 'west' | 'east',
    idx: number
  ) => {
    const isWest = side === 'west';
    const dir = isWest ? -1 : 1; // Outward normal direction along X
    const wallX = isWest ? 0 : lengthX;
    const w = dock.width;
    const h = Math.min(dock.height, whH - 0.25);
    const greenActive = idx % 2 === 0;

    return (
      <group key={dock.id} position={[wallX, 0, dock.z]}>
        {/* Inflatable / Vinyl Dock Shelter Frame + Compressible Air Cushions */}
        <mesh position={[dir * 0.34, h / 2, -w / 2 - 0.22]}>
          <boxGeometry args={[0.42, h + 0.24, 0.38]} />
          <meshStandardMaterial color="#0F172A" roughness={0.62} metalness={0.1} />
        </mesh>
        <mesh position={[dir * 0.34, h / 2, w / 2 + 0.22]}>
          <boxGeometry args={[0.42, h + 0.24, 0.38]} />
          <meshStandardMaterial color="#0F172A" roughness={0.62} metalness={0.1} />
        </mesh>
        <mesh position={[dir * 0.36, h + 0.16, 0]}>
          <boxGeometry args={[0.46, 0.42, w + 0.84]} />
          <meshStandardMaterial color="#0F172A" roughness={0.62} metalness={0.1} />
        </mesh>
        {/* High-visibility yellow truck-alignment guide stripes on shelter cushions */}
        <mesh position={[dir * 0.56, h * 0.46, -w / 2 - 0.22]}>
          <boxGeometry args={[0.04, h * 0.72, 0.1]} />
          <meshStandardMaterial color="#FACC15" roughness={0.42} />
        </mesh>
        <mesh position={[dir * 0.56, h * 0.46, w / 2 + 0.22]}>
          <boxGeometry args={[0.04, h * 0.72, 0.1]} />
          <meshStandardMaterial color="#FACC15" roughness={0.42} />
        </mesh>

        {/* Sloped Galvanized Rain-Hood Canopy above Dock Shelter */}
        <mesh
          position={[dir * 0.72, h + 0.56, 0]}
          rotation={[0, 0, isWest ? 0.18 : -0.18]}
        >
          <boxGeometry args={[1.15, 0.08, w + 1.1]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.65} roughness={0.35} />
        </mesh>

        {/* Heavy Ribbed Black Rubber Dock Bumpers (pair flanking leveler) */}
        {[-w / 2 + 0.18, w / 2 - 0.18].map((bz, bi) => (
          <group key={bi} position={[dir * 0.28, 0.96, bz]}>
            <mesh>
              <boxGeometry args={[0.24, 0.52, 0.28]} />
              <meshStandardMaterial color="#18181B" roughness={0.85} />
            </mesh>
            {/* Steel backing plate */}
            <mesh position={[-dir * 0.11, 0, 0]}>
              <boxGeometry args={[0.04, 0.6, 0.34]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        ))}

        {/* Steel Dock Leveler Pit Plate & Hinged Lip */}
        <mesh position={[dir * 0.38, 0.06, 0]}>
          <boxGeometry args={[0.75, 0.06, w - 0.36]} />
          <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.42} />
        </mesh>
        <mesh position={[dir * 0.82, 0.045, 0]}>
          <boxGeometry args={[0.28, 0.04, w - 0.42]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.45} roughness={0.45} />
        </mesh>

        {/* Yellow Steel Wheel-Guide Rails on Apron (extending 4.2 m outward) */}
        {[-w / 2 + 0.15, w / 2 - 0.15].map((gz, gi) => (
          <group key={gi}>
            {/* Main longitudinal guide pipe */}
            <mesh position={[dir * 2.55, 0.2, gz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.08, 0.08, 3.6, 8]} />
              <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
            </mesh>
            {/* Flared outer entry tip */}
            <mesh
              position={[dir * 4.55, 0.2, gz + (gi === 0 ? -0.18 : 0.18)]}
              rotation={[0, gi === 0 ? (isWest ? -0.35 : 0.35) : isWest ? 0.35 : -0.35, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.08, 0.08, 0.72, 8]} />
              <meshStandardMaterial color="#FACC15" metalness={0.35} roughness={0.38} />
            </mesh>
            {/* Anchor floor stanchions */}
            {[1.0, 2.5, 4.1].map((sx, si) => (
              <mesh key={si} position={[dir * sx, 0.11, gz]}>
                <boxGeometry args={[0.14, 0.22, 0.14]} />
                <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.4} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Red / Green Dock Status Traffic Light beside exterior jamb */}
        <group position={[dir * 0.24, Math.min(2.75, h - 0.35), w / 2 + 0.56]}>
          <mesh>
            <boxGeometry args={[0.18, 0.44, 0.2]} />
            <meshStandardMaterial color="#0F172A" roughness={0.45} metalness={0.4} />
          </mesh>
          {/* Red upper lens */}
          <mesh position={[dir * 0.1, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.04, 10]} />
            <meshStandardMaterial
              color="#EF4444"
              emissive="#EF4444"
              emissiveIntensity={greenActive ? 0.25 : 2.1}
              toneMapped={false}
            />
          </mesh>
          {/* Green lower lens */}
          <mesh position={[dir * 0.1, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.04, 10]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={greenActive ? 2.1 : 0.25}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    );
  };

  return (
    <group name="exterior-architecture">
      <StaticMeshBatcher
        name="batched-exterior-architecture"
        rebuildKey={`${cutaway}-${amenityFloorView}`}
      >
        {/* ================= 1. 0.6 m DARK ARCHITECTURAL CONCRETE PLINTH SKIRT ================= */}
        {/* North plinth split cleanly around all 5 emergency exits & 2 waste doors (Z = -0.18) */}
        {northPlinthSegs.map(([x0, x1], idx) => (
          <group key={`npl-${idx}`}>
            <mesh position={[(x0 + x1) / 2, 0.3, -0.18]} receiveShadow>
              <boxGeometry args={[x1 - x0, 0.6, 0.16]} />
              <meshStandardMaterial color="#475569" roughness={0.82} />
            </mesh>
            <mesh position={[(x0 + x1) / 2, 0.62, -0.2]}>
              <boxGeometry args={[x1 - x0 + 0.04, 0.06, 0.2]} />
              <meshStandardMaterial color="#334155" roughness={0.72} />
            </mesh>
          </group>
        ))}
        {/* West plinth split around RM docks */}
        {westPlinthSegs.map(([z0, z1], idx) => (
          <group key={`wpl-${idx}`}>
            <mesh position={[-0.18, 0.3, (z0 + z1) / 2]} receiveShadow>
              <boxGeometry args={[0.16, 0.6, z1 - z0]} />
              <meshStandardMaterial color="#475569" roughness={0.82} />
            </mesh>
            <mesh position={[-0.2, 0.62, (z0 + z1) / 2]}>
              <boxGeometry args={[0.2, 0.06, z1 - z0 + 0.04]} />
              <meshStandardMaterial color="#334155" roughness={0.72} />
            </mesh>
          </group>
        ))}
        {/* East plinth split around FG docks */}
        {eastPlinthSegs.map(([z0, z1], idx) => (
          <group key={`epl-${idx}`}>
            <mesh position={[lengthX + 0.18, 0.3, (z0 + z1) / 2]} receiveShadow>
              <boxGeometry args={[0.16, 0.6, z1 - z0]} />
              <meshStandardMaterial color="#475569" roughness={0.82} />
            </mesh>
            <mesh position={[lengthX + 0.2, 0.62, (z0 + z1) / 2]}>
              <boxGeometry args={[0.2, 0.06, z1 - z0 + 0.04]} />
              <meshStandardMaterial color="#334155" roughness={0.72} />
            </mesh>
          </group>
        ))}
        {/* South plinth split around Amenity doors & lobby */}
        {southPlinthSegs.map(([x0, x1], idx) => (
          <group key={`spl-${idx}`}>
            <mesh position={[(x0 + x1) / 2, 0.3, totalDepthZ + 0.18]} receiveShadow>
              <boxGeometry args={[x1 - x0, 0.6, 0.16]} />
              <meshStandardMaterial color="#475569" roughness={0.82} />
            </mesh>
            <mesh position={[(x0 + x1) / 2, 0.62, totalDepthZ + 0.2]}>
              <boxGeometry args={[x1 - x0 + 0.04, 0.06, 0.2]} />
              <meshStandardMaterial color="#334155" roughness={0.72} />
            </mesh>
          </group>
        ))}

        {/* ================= 2. CORRUGATED CLADDING TRIM BANDS & VERTICAL RIBS ================= */}
        {/* Corporate Navy & Slate Horizontal Architectural Cladding Bands */}
        {/* North Facade Bands */}
        <mesh position={[lengthX / 2, cutaway ? 3.85 : 4.5, -0.17]}>
          <boxGeometry args={[lengthX + 0.36, 0.34, 0.08]} />
          <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.3} />
        </mesh>
        {!cutaway && (
          <>
            <mesh position={[9, whH - 0.55, -0.18]}>
              <boxGeometry args={[18.3, 0.9, 0.1]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.35} />
            </mesh>
            <mesh position={[44, procH - 0.45, -0.18]}>
              <boxGeometry args={[52.0, 0.72, 0.1]} />
              <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.3} />
            </mesh>
            <mesh position={[77, whH - 0.55, -0.18]}>
              <boxGeometry args={[14.3, 0.9, 0.1]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.35} />
            </mesh>
            {/* West & East High-Bay Parapet Fascia Bands */}
            <mesh position={[-0.18, whH - 0.55, hallDepthZ / 2]}>
              <boxGeometry args={[0.1, 0.9, hallDepthZ + 0.3]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.35} />
            </mesh>
            <mesh position={[lengthX + 0.18, whH - 0.55, hallDepthZ / 2]}>
              <boxGeometry args={[0.1, 0.9, hallDepthZ + 0.3]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.35} />
            </mesh>
          </>
        )}
        {/* West & East Mid Corporate Navy Stripe */}
        <mesh position={[-0.17, cutaway ? 3.85 : 4.5, hallDepthZ / 2]}>
          <boxGeometry args={[0.08, 0.34, hallDepthZ + 0.2]} />
          <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.3} />
        </mesh>
        <mesh position={[lengthX + 0.17, cutaway ? 3.85 : 4.5, hallDepthZ / 2]}>
          <boxGeometry args={[0.08, 0.34, hallDepthZ + 0.2]} />
          <meshStandardMaterial color="#0F4C81" roughness={0.38} metalness={0.3} />
        </mesh>

        {/* Subtle Vertical Corrugated Architectural Cladding Ribs on North Facade */}
        {northRibXs.map((rx) => {
          const rh = rx <= 18 || rx >= 70 ? whH - 0.7 : procH - 0.7;
          return (
            <mesh key={`nrib-${rx}`} position={[rx, 0.65 + rh / 2, -0.155]}>
              <boxGeometry args={[0.06, rh, 0.04]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.45} metalness={0.32} />
            </mesh>
          );
        })}

        {/* ================= 3. GALVANIZED ROOF GUTTER FASCIA & RAINWATER DOWNSPOUTS ================= */}
        {!cutaway && (
          <>
            {/* Continuous Galvanized Box Gutters along North, West, East, and South Amenity eaves */}
            <mesh position={[9, whH + 0.08, -0.34]}>
              <boxGeometry args={[18.5, 0.22, 0.24]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[44, procH + 0.08, -0.34]}>
              <boxGeometry args={[52.0, 0.22, 0.24]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[77, whH + 0.08, -0.34]}>
              <boxGeometry args={[14.5, 0.22, 0.24]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[-0.34, whH + 0.08, hallDepthZ / 2]}>
              <boxGeometry args={[0.24, 0.22, hallDepthZ + 0.5]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[lengthX + 0.34, whH + 0.08, hallDepthZ / 2]}>
              <boxGeometry args={[0.24, 0.22, hallDepthZ + 0.5]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
            </mesh>
            <mesh position={[lengthX / 2, H.amenityRoof + 0.08, totalDepthZ + 0.34]}>
              <boxGeometry args={[lengthX + 0.9, 0.22, 0.24]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.32} />
            </mesh>
          </>
        )}
        {/* North Galvanized Downspouts */}
        {downspoutXsNorth.map((dx, i) => {
          const dh = dx <= 18 || dx >= 70 ? whH : procH;
          return (
            <group key={`nds-${i}`} position={[dx, 0, -0.28]}>
              <mesh position={[0, dh / 2 + 0.1, 0]}>
                <cylinderGeometry args={[0.07, 0.07, dh - 0.15, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.72} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.12, -0.09]} rotation={[0.6, 0, 0]}>
                <cylinderGeometry args={[0.075, 0.075, 0.24, 8]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.3} />
              </mesh>
            </group>
          );
        })}
        {/* West & East Galvanized Downspouts */}
        {downspoutZsSide.map((dz, i) => {
          const dh = dz > hallDepthZ ? amenH : whH;
          return (
            <group key={`sds-${i}`}>
              <mesh position={[-0.28, dh / 2 + 0.1, dz]}>
                <cylinderGeometry args={[0.07, 0.07, dh - 0.15, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.72} roughness={0.3} />
              </mesh>
              <mesh position={[lengthX + 0.28, dh / 2 + 0.1, dz]}>
                <cylinderGeometry args={[0.07, 0.07, dh - 0.15, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.72} roughness={0.3} />
              </mesh>
            </group>
          );
        })}

        {/* ================= 4. LOADING DOCK HARDWARE (3 WEST RM + 5 EAST FG/CRATE) ================= */}
        {MASTERPLAN.docks.rm.map((d, i) => renderDockHardware(d, 'west', i))}
        {MASTERPLAN.docks.fg.map((d, i) => renderDockHardware(d, 'east', i))}

        {/* ================= 5. MODERN CORPORATE 2-STORY AMENITY SOUTH FACADE (Z = 60) ================= */}
        {/* Cantilevered Steel-and-Glass Lobby Entrance Canopy (always visible at Z = 60..64.2) */}
        <group position={[42, 0, totalDepthZ]}>
          {/* Steel canopy outrigger fascia frame */}
          <mesh position={[0, 3.18, 2.05]}>
            <boxGeometry args={[14.2, 0.22, 4.1]} />
            <meshStandardMaterial color="#1E293B" metalness={0.68} roughness={0.3} />
          </mesh>
          {/* Translucent laminated glass canopy deck */}
          <mesh position={[0, 3.31, 2.05]}>
            <boxGeometry args={[13.6, 0.06, 3.7]} />
            <meshStandardMaterial
              color="#BAE6FD"
              transparent
              opacity={0.46}
              roughness={0.12}
              metalness={0.2}
              depthWrite={false}
            />
          </mesh>
          {/* Corporate blue accent edge trim */}
          <mesh position={[0, 3.18, 4.12]}>
            <boxGeometry args={[14.25, 0.08, 0.08]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.28} metalness={0.4} />
          </mesh>
          {/* Recessed warm soffit downlights under canopy */}
          {[-4.5, -1.5, 1.5, 4.5].map((lx, li) => (
            <mesh key={li} position={[lx, 3.06, 2.1]}>
              <cylinderGeometry args={[0.14, 0.14, 0.03, 10]} />
              <meshStandardMaterial
                color="#FEF9C3"
                emissive="#FEF3C7"
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
          ))}
          {/* Diagonal steel tension tie-rods anchoring canopy back to 2nd floor */}
          {!cutaway &&
            [-6.4, -2.2, 2.2, 6.4].map((rx, ri) => (
              <mesh key={ri} position={[rx, 4.25, 1.65]} rotation={[0.62, 0, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 3.6, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
              </mesh>
            ))}
          {/* Canopy support steel portal piers flanking entrance */}
          {[-6.8, 6.8].map((px, pi) => (
            <mesh key={pi} position={[px, 1.6, 0.35]}>
              <boxGeometry args={[0.38, 3.2, 0.45]} />
              <meshStandardMaterial color="#1E293B" metalness={0.62} roughness={0.32} />
            </mesh>
          ))}
        </group>

        {/* Full 2nd-Story Amenity Envelope, Curtain-Wall Mullions, Vertical Fin Louvers & Double-Height Lobby Portal */}
        {!cutaway && amenityFloorView !== 'floor1' && (
          <group name="amenity-second-story-facade">
            {/* 2nd-Story West & East Amenity End Walls (X=0 & X=84, Z=48..60, Y=3.2..6.8) */}
            <mesh position={[0, 5.0, hallDepthZ + personnelDepthZ / 2]}>
              <boxGeometry args={[0.28, 3.6, personnelDepthZ]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.48} metalness={0.12} />
            </mesh>
            <mesh position={[lengthX, 5.0, hallDepthZ + personnelDepthZ / 2]}>
              <boxGeometry args={[0.28, 3.6, personnelDepthZ]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.48} metalness={0.12} />
            </mesh>
            {/* 2nd-Story West & East Ribbon Windows (Z = 49.4..56.4 — leaves solid South masonry panel at Z = 58.2 for Floor 2 Fire Escape Exit Doors!) */}
            <mesh position={[-0.16, 5.1, 52.9]}>
              <boxGeometry args={[0.06, 1.5, 7.0]} />
              <meshStandardMaterial
                color="#0284C7"
                transparent
                opacity={0.5}
                roughness={0.12}
                metalness={0.35}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[lengthX + 0.16, 5.1, 52.9]}>
              <boxGeometry args={[0.06, 1.5, 7.0]} />
              <meshStandardMaterial
                color="#0284C7"
                transparent
                opacity={0.5}
                roughness={0.12}
                metalness={0.35}
                depthWrite={false}
              />
            </mesh>

            {/* ================= K3 EXTERIOR FIRE ESCAPE STAIRCASES FROM FLOOR 2 (NFPA 101 / Permen PU 26/2008) ================= */}
            {/* Dual independent galvanized steel fire-escape stairs at West (X=0, clearing over West canopy) & East (X=84) ends */}
            {[
              { id: 'west', wallX: 0, dir: -1, stairCenterX: -3.3, bridgeLen: 2.6 },
              { id: 'east', wallX: lengthX, dir: 1, stairCenterX: lengthX + 0.9, bridgeLen: 0 },
            ].map((esc) => {
              const stepCount = 16;
              const landingY = H.amenityFloor2Y; // 3.4 m
              const landingZ = 58.2;
              const runStartZ = 57.2;
              const runLenZ = 5.8;
              return (
                <group key={`f2-fire-escape-${esc.id}`}>
                  {/* Fire-rated green emergency exit door on Floor 2 end wall + stainless panic bar + glowing EXIT sign */}
                  <mesh position={[esc.wallX + esc.dir * 0.16, landingY + 1.1, landingZ]}>
                    <boxGeometry args={[0.08, 2.2, 1.18]} />
                    <meshStandardMaterial color="#15803D" roughness={0.42} />
                  </mesh>
                  <mesh position={[esc.wallX + esc.dir * 0.22, landingY + 1.02, landingZ]}>
                    <boxGeometry args={[0.04, 0.08, 0.84]} />
                    <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.22} />
                  </mesh>
                  <mesh position={[esc.wallX + esc.dir * 0.22, landingY + 2.42, landingZ]}>
                    <boxGeometry args={[0.06, 0.24, 0.68]} />
                    <meshStandardMaterial color="#16A34A" emissive="#22C55E" emissiveIntensity={1.2} />
                  </mesh>
                  {/* West bridge catwalk clearing over the 2.85 m West pedestrian canopy */}
                  {esc.bridgeLen > 0 && (
                    <group>
                      <mesh position={[esc.wallX - esc.bridgeLen / 2, landingY - 0.06, landingZ]}>
                        <boxGeometry args={[esc.bridgeLen + 0.3, 0.12, 1.4]} />
                        <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.42} />
                      </mesh>
                      {/* Bridge safety yellow handrails (North & South) */}
                      {[-0.66, 0.66].map((rz, rzi) => (
                        <mesh key={rzi} position={[esc.wallX - esc.bridgeLen / 2, landingY + 1.04, landingZ + rz]}>
                          <boxGeometry args={[esc.bridgeLen + 0.3, 0.05, 0.05]} />
                          <meshStandardMaterial color="#FACC15" roughness={0.38} />
                        </mesh>
                      ))}
                    </group>
                  )}
                  {/* Upper Steel Landing Platform (Y = 3.4 m) + Support Columns */}
                  <mesh position={[esc.stairCenterX, landingY - 0.06, landingZ]}>
                    <boxGeometry args={[1.45, 0.12, 1.85]} />
                    <meshStandardMaterial color="#64748B" metalness={0.68} roughness={0.4} />
                  </mesh>
                  {/* Upper landing safety yellow guardrails (outer side & South end) */}
                  <mesh position={[esc.stairCenterX + esc.dir * 0.7, landingY + 1.04, landingZ]}>
                    <boxGeometry args={[0.05, 0.05, 1.85]} />
                    <meshStandardMaterial color="#FACC15" roughness={0.38} />
                  </mesh>
                  <mesh position={[esc.stairCenterX, landingY + 1.04, landingZ + 0.9]}>
                    <boxGeometry args={[1.45, 0.05, 0.05]} />
                    <meshStandardMaterial color="#FACC15" roughness={0.38} />
                  </mesh>
                  {/* 4 Galvanized Steel Support Columns down to concrete footing */}
                  {[-0.66, 0.66].map((cx, ci) =>
                    [-0.85, 0.85].map((cz, czi) => (
                      <mesh key={`col-${ci}-${czi}`} position={[esc.stairCenterX + cx, landingY / 2, landingZ + cz]}>
                        <boxGeometry args={[0.1, landingY, 0.1]} />
                        <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.35} />
                      </mesh>
                    ))
                  )}
                  {/* Twin Steel Stringer Beams descending Northward from Z=57.2 (Y=3.4) to Z=51.4 (Y=0) */}
                  {[-0.66, 0.66].map((sx, si) => (
                    <group key={`str-${si}`} position={[esc.stairCenterX + sx, 0, 0]}>
                      <mesh
                        position={[0, landingY / 2, runStartZ - runLenZ / 2]}
                        rotation={[-Math.atan2(landingY, runLenZ), 0, 0]}
                      >
                        <boxGeometry args={[0.08, 0.24, Math.hypot(landingY, runLenZ)]} />
                        <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.35} />
                      </mesh>
                      {/* Sloped K3 Safety Yellow Top Handrail */}
                      <mesh
                        position={[0, landingY / 2 + 1.05, runStartZ - runLenZ / 2]}
                        rotation={[-Math.atan2(landingY, runLenZ), 0, 0]}
                      >
                        <boxGeometry args={[0.05, 0.05, Math.hypot(landingY, runLenZ)]} />
                        <meshStandardMaterial color="#FACC15" roughness={0.38} />
                      </mesh>
                    </group>
                  ))}
                  {/* 16 Anti-Slip Galvanized Grating Treads */}
                  {Array.from({ length: stepCount }).map((_, ti) => {
                    const frac = (ti + 0.5) / stepCount;
                    const sy = landingY * (1 - frac);
                    const sz = runStartZ - runLenZ * frac;
                    return (
                      <mesh key={`step-${ti}`} position={[esc.stairCenterX, sy, sz]}>
                        <boxGeometry args={[1.28, 0.045, 0.34]} />
                        <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.45} />
                      </mesh>
                    );
                  })}
                  {/* Concrete Bottom Discharge Pad with High-Contrast Green/Yellow Safety Border */}
                  <mesh position={[esc.stairCenterX, 0.04, runStartZ - runLenZ - 0.7]}>
                    <boxGeometry args={[1.7, 0.08, 1.5]} />
                    <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
                  </mesh>
                  <mesh position={[esc.stairCenterX, 0.085, runStartZ - runLenZ - 0.7]}>
                    <boxGeometry args={[1.5, 0.01, 1.3]} />
                    <meshStandardMaterial color="#15803D" roughness={0.6} />
                  </mesh>
                </group>
              );
            })}

            {/* South 2nd-Story Spandrel Backing Band (Y = 3.2..4.1 & Y = 5.9..6.8) */}
            <mesh position={[17.5, 3.65, totalDepthZ]}>
              <boxGeometry args={[35, 0.9, 0.28]} />
              <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.28} />
            </mesh>
            <mesh position={[66.5, 3.65, totalDepthZ]}>
              <boxGeometry args={[35, 0.9, 0.28]} />
              <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.28} />
            </mesh>
            {/* Upper Corporate Navy Parapet Fascia across entire 84 m South Facade */}
            <mesh position={[lengthX / 2, 6.35, totalDepthZ + 0.08]}>
              <boxGeometry args={[lengthX + 0.6, 0.95, 0.36]} />
              <meshStandardMaterial color="#0F4C81" roughness={0.36} metalness={0.28} />
            </mesh>

            {/* 2nd-Story Continuous Curtain-Wall Low-E Glazing (West wing X=1..35 & East wing X=49..83) */}
            <mesh position={[18, 5.0, totalDepthZ + 0.06]}>
              <boxGeometry args={[33.6, 1.82, 0.08]} />
              <meshStandardMaterial
                color="#0EA5E9"
                transparent
                opacity={0.44}
                roughness={0.1}
                metalness={0.35}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[66, 5.0, totalDepthZ + 0.06]}>
              <boxGeometry args={[33.6, 1.82, 0.08]} />
              <meshStandardMaterial
                color="#0EA5E9"
                transparent
                opacity={0.44}
                roughness={0.1}
                metalness={0.35}
                depthWrite={false}
              />
            </mesh>

            {/* Horizontal Aluminum Curtain-Wall Transoms */}
            {[4.1, 5.0, 5.9].map((ty, ti) => (
              <group key={`trans-${ti}`}>
                <mesh position={[18, ty, totalDepthZ + 0.14]}>
                  <boxGeometry args={[34.2, 0.09, 0.14]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.3} />
                </mesh>
                <mesh position={[66, ty, totalDepthZ + 0.14]}>
                  <boxGeometry args={[34.2, 0.09, 0.14]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.3} />
                </mesh>
              </group>
            ))}

            {/* Vertical Architectural Sun-Shading Fin Louvers & Mullions */}
            {finLouverXs.map((fx) => (
              <group key={`fin-${fx}`}>
                {/* Dark curtain-wall mullion */}
                <mesh position={[fx, 5.0, totalDepthZ + 0.14]}>
                  <boxGeometry args={[0.08, 2.7, 0.14]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.3} />
                </mesh>
                {/* Projecting champagne/anodized aluminum architectural sun fin */}
                {fx % 4 === 2 && (
                  <mesh position={[fx, 4.95, totalDepthZ + 0.34]}>
                    <boxGeometry args={[0.06, 2.65, 0.36]} />
                    <meshStandardMaterial color="#CBD5E1" metalness={0.58} roughness={0.28} />
                  </mesh>
                )}
              </group>
            ))}

            {/* Recessed Double-Height Glass Entrance Lobby Portal (X = 35..49, Y = 0..6.8) */}
            <group position={[42, 0, totalDepthZ]}>
              {/* Bold dark charcoal architectural portal surround */}
              <mesh position={[-6.8, 3.4, 0.28]}>
                <boxGeometry args={[0.62, 6.8, 0.56]} />
                <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.34} />
              </mesh>
              <mesh position={[6.8, 3.4, 0.28]}>
                <boxGeometry args={[0.62, 6.8, 0.56]} />
                <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.34} />
              </mesh>
              <mesh position={[0, 6.55, 0.3]}>
                <boxGeometry args={[14.25, 0.52, 0.62]} />
                <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.34} />
              </mesh>
              {/* Double-height lobby glazing above entrance doors */}
              <mesh position={[0, 4.75, -0.02]}>
                <boxGeometry args={[12.8, 3.1, 0.08]} />
                <meshStandardMaterial
                  color="#38BDF8"
                  transparent
                  opacity={0.42}
                  roughness={0.08}
                  metalness={0.35}
                  depthWrite={false}
                />
              </mesh>
              {/* Lobby curtain-wall mullions */}
              {[-4.2, -2.1, 0, 2.1, 4.2].map((mx, mi) => (
                <mesh key={mi} position={[mx, 4.75, 0.04]}>
                  <boxGeometry args={[0.08, 3.1, 0.14]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.3} />
                </mesh>
              ))}
              {/* Automatic glass sliding entrance doors (slid open to invite seamless walk-in!) */}
              <mesh position={[-1.8, 1.3, 0.02]}>
                <boxGeometry args={[1.1, 2.52, 0.06]} />
                <meshStandardMaterial
                  color="#BAE6FD"
                  transparent
                  opacity={0.45}
                  roughness={0.1}
                  metalness={0.2}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[1.8, 1.3, 0.02]}>
                <boxGeometry args={[1.1, 2.52, 0.06]} />
                <meshStandardMaterial
                  color="#BAE6FD"
                  transparent
                  opacity={0.45}
                  roughness={0.1}
                  metalness={0.2}
                  depthWrite={false}
                />
              </mesh>
            </group>
          </group>
        )}
      </StaticMeshBatcher>

      {/* Corporate Signage Fascia ("PT BU RITA FOOD INDONESIA") above South Lobby Portal */}
      {!cutaway && amenityFloorView !== 'floor1' && (
        <mesh position={[42, 6.32, totalDepthZ + 0.64]}>
          <planeGeometry args={[12.8, 2.0]} />
          <meshBasicMaterial map={corporateSignTex} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Zone-specific Walk-On Cleanroom Ceilings, Multi-Tier Roof Decks & IP65 LED Light Strips.
 * - Warehouses (Black X=0..18, FG X=70..84): 9.0 m clear height, roof 9.3 m
 * - Grey Process (X=18..52): 6.0 m walk-on cleanroom ceiling (opaque from below!), plenum 6.0..8.8 m
 * - White High Care (X=52..70): 6.5 m walk-on cleanroom ceiling (opaque from below!), plenum 6.5..8.8 m
 * - 2-Story Amenity (X=0..84, Z=48..60): Floor 1 ceiling Y=3.2 m, Floor 2 roof Y=6.8 m
 */
function RoofAndLights({
  amenityFloorView,
}: {
  amenityFloorView: 'full' | 'floor2' | 'floor1';
}) {
  const { lengthX, hallDepthZ, personnelDepthZ } = FACTORY_DIMENSIONS;
  const H = MASTERPLAN.building.heights;
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const housingRef = useRef<THREE.InstancedMesh>(null);
  const diffuserRef = useRef<THREE.InstancedMesh>(null);
  const purlinRef = useRef<THREE.InstancedMesh>(null);

  const ceilingTilePbr = useMemo(() => getEpoxyFloorPbr('#F4F7FA', 24, 14), []);
  const personnelCeilingPbr = useMemo(() => getEpoxyFloorPbr('#F1F5F9', 24, 4), []);
  const rooftopHvacSign = useMemo(
    () =>
      getLabelTexture('SENTRAL AHU & OUTDOOR AC', 'ATAP TIMUR · VRF · AHU · CHILLER', {
        bg: '#0C4A6E',
        fg: '#FFFFFF',
        subFg: '#7DD3FC',
        border: '#38BDF8',
        width: 520,
        height: 92,
        fontSize: 26,
        subFontSize: 16,
      }),
    []
  );

  const lightPositions = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    // Black & FG High-Bay LEDs (Y = 8.85 m)
    for (const x of [6, 13, 74, 80]) {
      for (let z = 6; z <= 42; z += 9) {
        pts.push([x, H.warehouseClear - 0.12, z]);
      }
    }
    // Grey Walk-On Ceiling LEDs (Y = 5.94 m)
    for (let x = 22; x <= 48; x += 8.5) {
      for (let z = 6; z <= 42; z += 9) {
        pts.push([x, H.greyClear - 0.05, z]);
      }
    }
    // White High-Care Walk-On Ceiling LEDs (Y = 6.44 m)
    for (const x of [56, 62, 67]) {
      for (let z = 6; z <= 42; z += 9) {
        pts.push([x, H.whiteClear - 0.05, z]);
      }
    }
    return pts;
  }, [H]);

  const purlins = useMemo(() => {
    const list: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    for (let x = 6; x < lengthX; x += 6) {
      const y = x < 18 || x > 70 ? H.warehouseRoof - 0.18 : H.processRoof - 0.14;
      list.push({ x, y, z: hallDepthZ / 2, sx: 0.2, sy: 0.28, sz: hallDepthZ - 0.4 });
    }
    for (let z = 6; z <= hallDepthZ - 6; z += 8) {
      list.push({ x: lengthX / 2, y: H.processRoof - 0.05, z, sx: lengthX - 0.4, sy: 0.12, sz: 0.14 });
    }
    return list;
  }, [lengthX, hallDepthZ, H]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (housingRef.current && diffuserRef.current) {
      lightPositions.forEach(([x, y, z], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        housingRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y - 0.045, z);
        dummy.updateMatrix();
        diffuserRef.current!.setMatrixAt(i, dummy.matrix);
      });
      housingRef.current.instanceMatrix.needsUpdate = true;
      housingRef.current.computeBoundingSphere();
      diffuserRef.current.instanceMatrix.needsUpdate = true;
      diffuserRef.current.computeBoundingSphere();
    }
    if (purlinRef.current) {
      purlins.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.updateMatrix();
        purlinRef.current!.setMatrixAt(i, dummy.matrix);
      });
      purlinRef.current.instanceMatrix.needsUpdate = true;
      purlinRef.current.computeBoundingSphere();
    }
  }, [lightPositions, purlins]);

  return (
    <group name="walk-on-ceilings-and-roof">
      {/* Walk-on Cleanroom Ceiling: Grey Zone (X: 18..52, underside strictly Y = 6.00 m — completely conceals plenum MEP) */}
      <mesh position={[35, H.greyClear + 0.08, hallDepthZ / 2]} receiveShadow>
        <boxGeometry args={[34, 0.16, hallDepthZ]} />
        <meshStandardMaterial
          map={ceilingTilePbr.map}
          bumpMap={ceilingTilePbr.bumpMap}
          bumpScale={0.01}
          roughnessMap={ceilingTilePbr.roughnessMap}
          roughness={0.56}
          metalness={0.06}
        />
      </mesh>
      {/* Walk-on Cleanroom Ceiling: White High Care (X: 52..70, underside strictly Y = 6.50 m — fits 5m Spiral Cooler & conceals plenum MEP) */}
      <mesh position={[61, H.whiteClear + 0.08, hallDepthZ / 2]} receiveShadow>
        <boxGeometry args={[18, 0.16, hallDepthZ]} />
        <meshStandardMaterial
          map={ceilingTilePbr.map}
          bumpMap={ceilingTilePbr.bumpMap}
          bumpScale={0.01}
          roughnessMap={ceilingTilePbr.roughnessMap}
          color="#F8FAFC"
          roughness={0.5}
          metalness={0.06}
        />
      </mesh>
      {/* Amenity Floor 1 Ceiling / Floor 2 Structural Slab (Z: 48..60, Y = 3.20..3.40 m) — hidden when viewing Floor 1 */}
      {amenityFloorView !== 'floor1' && (
        <mesh position={[lengthX / 2, H.amenityFloor1Clear + 0.1, hallDepthZ + personnelDepthZ / 2]}>
          <boxGeometry args={[lengthX, 0.2, personnelDepthZ]} />
          <meshStandardMaterial
            map={personnelCeilingPbr.map}
            roughness={0.6}
            metalness={0.05}
          />
        </mesh>
      )}

      {/* High-Bay Warehouse Roofs, Standing-Seam Pitched Profiles, Ridge Vents, Exhaust Cowls & Solar Array */}
      <StaticMeshBatcher name="batched-roof-architecture" rebuildKey={amenityFloorView}>
        {/* Base Structural Roof Decks (100% weather-tight seal) */}
        <mesh position={[9, H.warehouseRoof + 0.14, hallDepthZ / 2]}>
          <boxGeometry args={[18.4, 0.28, hallDepthZ + 0.6]} />
          <meshStandardMaterial color={MATERIAL_PALETTE.roofPanel} roughness={0.58} metalness={0.28} />
        </mesh>
        <mesh position={[77, H.warehouseRoof + 0.14, hallDepthZ / 2]}>
          <boxGeometry args={[14.4, 0.28, hallDepthZ + 0.6]} />
          <meshStandardMaterial color={MATERIAL_PALETTE.roofPanel} roughness={0.58} metalness={0.28} />
        </mesh>
        <mesh position={[44, H.processRoof + 0.14, hallDepthZ / 2]}>
          <boxGeometry args={[52.2, 0.28, hallDepthZ + 0.6]} />
          <meshStandardMaterial color={MATERIAL_PALETTE.roofPanel} roughness={0.58} metalness={0.26} />
        </mesh>

        {/* ================= WATERTIGHT UPPER ENVELOPE / CLERESTORY CLOSURES (Z=48, Z=0, X=18, X=70) ================= */}
        {/* 1. South Upper Production Hall Wall at Z = 48 (seals Y = 6.0..9.35 above Amenity roof — ZERO front roof holes!) */}
        {/* West High-Bay Warehouse Upper South Wall (X: 0..18, Y: 6.0..9.35) */}
        <mesh position={[9, 7.68, hallDepthZ]}>
          <boxGeometry args={[18.2, 3.36, 0.3]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.48} metalness={0.14} />
        </mesh>
        <mesh position={[9, 9.0, hallDepthZ + 0.16]}>
          <boxGeometry args={[18.3, 0.72, 0.08]} />
          <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.38} />
        </mesh>
        {/* East High-Bay Warehouse Upper South Wall (X: 70..84, Y: 6.0..9.35) */}
        <mesh position={[77, 7.68, hallDepthZ]}>
          <boxGeometry args={[14.2, 3.36, 0.3]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.48} metalness={0.14} />
        </mesh>
        <mesh position={[77, 9.0, hallDepthZ + 0.16]}>
          <boxGeometry args={[14.3, 0.72, 0.08]} />
          <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.38} />
        </mesh>
        {/* Central Process Hall Upper South Clerestory Wall (X: 18..70, Y: 6.0..9.12) */}
        <mesh position={[44, 7.56, hallDepthZ]}>
          <boxGeometry args={[52.2, 3.12, 0.3]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.48} metalness={0.14} />
        </mesh>
        {/* Architectural Clerestory Ribbon Glazing & Mullions on South Upper Production Wall */}
        <mesh position={[44, 8.02, hallDepthZ + 0.16]}>
          <boxGeometry args={[48.0, 0.78, 0.06]} />
          <meshStandardMaterial color="#0369A1" roughness={0.16} metalness={0.42} />
        </mesh>
        <mesh position={[44, 8.44, hallDepthZ + 0.18]}>
          <boxGeometry args={[48.4, 0.09, 0.12]} />
          <meshStandardMaterial color="#1E293B" metalness={0.62} roughness={0.32} />
        </mesh>
        <mesh position={[44, 7.6, hallDepthZ + 0.18]}>
          <boxGeometry args={[48.4, 0.09, 0.12]} />
          <meshStandardMaterial color="#1E293B" metalness={0.62} roughness={0.32} />
        </mesh>
        {Array.from({ length: 17 }, (_, i) => 20 + i * 3).map((mx) => (
          <mesh key={`clere-m-${mx}`} position={[mx, 8.02, hallDepthZ + 0.18]}>
            <boxGeometry args={[0.08, 0.86, 0.12]} />
            <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.32} />
          </mesh>
        ))}
        {/* South Process Roof Continuous Eave Fascia Apron (closes pitched eave seamlessly) */}
        <mesh position={[44, H.processRoof + 0.16, hallDepthZ + 0.18]}>
          <boxGeometry args={[52.4, 0.56, 0.12]} />
          <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.4} />
        </mesh>

        {/* 2. North Process Roof Eave Fascia Apron (Z = 0, seals gap between wall top & pitched roof eave) */}
        <mesh position={[44, H.processRoof + 0.16, -0.18]}>
          <boxGeometry args={[52.4, 0.56, 0.12]} />
          <meshStandardMaterial color="#1E293B" roughness={0.38} metalness={0.4} />
        </mesh>

        {/* 3. High-Bay Step-Down Enclosure Walls at X = 18 & X = 70 (Y = 6.0..9.55, Z = 0..48) */}
        <mesh position={[18, 7.78, hallDepthZ / 2]}>
          <boxGeometry args={[0.28, 3.56, hallDepthZ + 0.2]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.48} metalness={0.2} />
        </mesh>
        <mesh position={[70, 7.78, hallDepthZ / 2]}>
          <boxGeometry args={[0.28, 3.56, hallDepthZ + 0.2]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.48} metalness={0.2} />
        </mesh>

        {/* 4. Architectural Vertical Cladding Ribs on Upper South Production Wall (Z = 48) */}
        {Array.from({ length: 21 }, (_, i) => 2 + i * 4).map((rx) => {
          const isWh = rx <= 18 || rx >= 70;
          return (
            <mesh key={`s-up-rib-${rx}`} position={[rx, isWh ? 7.85 : 7.1, hallDepthZ + 0.16]}>
              <boxGeometry args={[0.08, isWh ? 2.1 : 1.0, 0.05]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.44} metalness={0.35} />
            </mesh>
          );
        })}

        {/* Low-Slope Pitched Gable Standing-Seam Roof Planes on Process Hall (X=18..70, ridge along Z=24) */}
        <mesh
          position={[44, H.processRoof + 0.68, hallDepthZ * 0.25]}
          rotation={[-0.036, 0, 0]}
        >
          <boxGeometry args={[51.8, 0.12, hallDepthZ * 0.505]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.46} metalness={0.38} />
        </mesh>
        <mesh
          position={[44, H.processRoof + 0.68, hallDepthZ * 0.75]}
          rotation={[0.036, 0, 0]}
        >
          <boxGeometry args={[51.8, 0.12, hallDepthZ * 0.505]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.46} metalness={0.38} />
        </mesh>
        {/* Standing-Seam Ribs across Process Hall Roof */}
        {Array.from({ length: 17 }, (_, i) => 20 + i * 3).map((sx) => (
          <group key={`seam-p-${sx}`}>
            <mesh
              position={[sx, H.processRoof + 0.76, hallDepthZ * 0.25]}
              rotation={[-0.036, 0, 0]}
            >
              <boxGeometry args={[0.08, 0.09, hallDepthZ * 0.49]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.38} metalness={0.55} />
            </mesh>
            <mesh
              position={[sx, H.processRoof + 0.76, hallDepthZ * 0.75]}
              rotation={[0.036, 0, 0]}
            >
              <boxGeometry args={[0.08, 0.09, hallDepthZ * 0.49]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.38} metalness={0.55} />
            </mesh>
          </group>
        ))}

        {/* Raised Louvered Industrial Ridge Vent along Process Hall Center Ridge (Z = 24) */}
        <group position={[44, H.processRoof + 1.15, hallDepthZ / 2]}>
          <mesh position={[0, 0.18, 0]}>
            <boxGeometry args={[42.0, 0.52, 1.5]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.54, 0]}>
            <boxGeometry args={[42.6, 0.12, 2.05]} />
            <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.6} />
          </mesh>
          {/* Louvered vent accent strips on both sides of ridge monitor */}
          <mesh position={[0, 0.2, 0.77]}>
            <boxGeometry args={[41.2, 0.28, 0.04]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.38} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.2, -0.77]}>
            <boxGeometry args={[41.2, 0.28, 0.04]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.38} metalness={0.6} />
          </mesh>
        </group>

        {/* Perimeter Parapet Coping Walls on High-Bay Warehouses */}
        {[
          { x: 9, w: 18.4, y: H.warehouseRoof + 0.52 },
          { x: 77, w: 14.4, y: H.warehouseRoof + 0.52 },
        ].map((wh, idx) => (
          <group key={`parapet-${idx}`}>
            <mesh position={[wh.x, wh.y, -0.18]}>
              <boxGeometry args={[wh.w, 0.56, 0.24]} />
              <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.45} />
            </mesh>
            <mesh position={[wh.x, wh.y, hallDepthZ + 0.18]}>
              <boxGeometry args={[wh.w, 0.56, 0.24]} />
              <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.45} />
            </mesh>
            <mesh position={[wh.x - wh.w / 2 + 0.12, wh.y, hallDepthZ / 2]}>
              <boxGeometry args={[0.24, 0.56, hallDepthZ + 0.6]} />
              <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.45} />
            </mesh>
            <mesh position={[wh.x + wh.w / 2 - 0.12, wh.y, hallDepthZ / 2]}>
              <boxGeometry args={[0.24, 0.56, hallDepthZ + 0.6]} />
              <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.45} />
            </mesh>
          </group>
        ))}

        {/* Rooftop Exhaust Turbine Cowls (Whirlybirds / Industrial Mushroom Exhausts) */}
        {[
          [24, H.processRoof + 0.85, 11],
          [34, H.processRoof + 0.85, 11],
          [44, H.processRoof + 0.85, 11],
          [54, H.processRoof + 0.85, 11],
          [64, H.processRoof + 0.85, 11],
          [24, H.processRoof + 0.85, 37],
          [34, H.processRoof + 0.85, 37],
          [44, H.processRoof + 0.85, 37],
          [54, H.processRoof + 0.85, 37],
          [64, H.processRoof + 0.85, 37],
        ].map(([cx, cy, cz], ci) => (
          <group key={`cowl-${ci}`} position={[cx, cy, cz]}>
            {/* Square roof curb */}
            <mesh position={[0, 0.16, 0]}>
              <boxGeometry args={[0.76, 0.32, 0.76]} />
              <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.55} />
            </mesh>
            {/* Cylindrical throat neck */}
            <mesh position={[0, 0.44, 0]}>
              <cylinderGeometry args={[0.28, 0.32, 0.3, 12]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.32} metalness={0.75} />
            </mesh>
            {/* Ribbed turbine dome head */}
            <mesh position={[0, 0.74, 0]}>
              <cylinderGeometry args={[0.38, 0.42, 0.38, 12]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.28} metalness={0.8} />
            </mesh>
            <mesh position={[0, 0.96, 0]}>
              <coneGeometry args={[0.4, 0.14, 12]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.32} metalness={0.75} />
            </mesh>
          </group>
        ))}

        {/* ================= ROOFTOP CENTRAL AHU & OUTDOOR AC MECHANICAL DECK (EAST HIGH-BAY ROOF) ================= */}
        {/* Roof deck top = H.warehouseRoof + 0.28 = 9.58 m; X: 70..84, Z: 2..46 (Right side when viewed from South Entrance) */}
        <group name="east-roof-hvac-mechanical-deck">
          {/* 1. Structural Galvanized Steel Dunnage Frame (Y = 9.58..9.68 m) */}
          {[75.0, 77.5, 80.0, 81.4].map((dx, di) => (
            <mesh key={`dun-lon-${di}`} position={[dx, 9.63, 24.8]}>
              <boxGeometry args={[0.18, 0.1, 42.8]} />
              <meshStandardMaterial color="#64748B" metalness={0.72} roughness={0.36} />
            </mesh>
          ))}
          {Array.from({ length: 13 }, (_, i) => 4.0 + i * 3.5).map((dz, di) => (
            <mesh key={`dun-x-${di}`} position={[78.2, 9.63, dz]}>
              <boxGeometry args={[6.8, 0.1, 0.16]} />
              <meshStandardMaterial color="#64748B" metalness={0.72} roughness={0.36} />
            </mesh>
          ))}

          {/* Raised Vibration-Isolated Equipment Plinths (Y = 9.58..9.72 m) under 5 AHUs, Chiller & VRF Bank */}
          {[6.0, 12.0, 18.0, 24.0, 30.0].map((az, ai) => (
            <mesh key={`ahu-plinth-${ai}`} position={[77.5, 9.65, az]} receiveShadow>
              <boxGeometry args={[4.0, 0.14, 2.4]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.76} metalness={0.18} />
            </mesh>
          ))}
          <mesh position={[77.5, 9.65, 35.5]} receiveShadow>
            <boxGeometry args={[4.2, 0.14, 2.8]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.76} metalness={0.18} />
          </mesh>
          <mesh position={[78.5, 9.65, 41.72]} receiveShadow>
            <boxGeometry args={[1.8, 0.14, 8.0]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.76} metalness={0.18} />
          </mesh>

          {/* 2. Anti-Slip Galvanized Maintenance Catwalk along West Side (X = 72.2, Z = 4..44) + Yellow Toe-Boards */}
          <mesh position={[72.2, 9.64, 24.0]} receiveShadow>
            <boxGeometry args={[1.6, 0.08, 40.2]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.48} />
          </mesh>
          {/* Catwalk cross-spurs to North ladder landing & South VRF service aisle */}
          <mesh position={[77.2, 9.64, 3.2]} receiveShadow>
            <boxGeometry args={[10.8, 0.08, 1.3]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.48} />
          </mesh>
          <mesh position={[74.8, 9.64, 41.7]} receiveShadow>
            <boxGeometry args={[3.6, 0.08, 7.6]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.48} />
          </mesh>
          {/* Yellow Safety Toe-Boards along Catwalk Edges */}
          <mesh position={[71.36, 9.74, 24.0]}>
            <boxGeometry args={[0.06, 0.12, 40.2]} />
            <meshStandardMaterial color="#FACC15" roughness={0.45} metalness={0.25} />
          </mesh>
          <mesh position={[73.04, 9.74, 24.0]}>
            <boxGeometry args={[0.06, 0.12, 40.2]} />
            <meshStandardMaterial color="#FACC15" roughness={0.45} metalness={0.25} />
          </mesh>

          {/* 3. Perimeter Rooftop Safety Handrails (1.1 m tall, Y = 9.58..10.68 m) around Mechanical Zone */}
          {/* West Rail (X = 70.8, Z = 2.4..46.4) & East Rail (X = 83.2, Z = 2.4..46.4) */}
          {[70.8, 83.2].map((rx, ri) => (
            <group key={`hr-we-${ri}`}>
              <mesh position={[rx, 10.68, 24.4]}>
                <boxGeometry args={[0.06, 0.06, 44.0]} />
                <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
              </mesh>
              <mesh position={[rx, 10.16, 24.4]}>
                <boxGeometry args={[0.045, 0.045, 44.0]} />
                <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
              </mesh>
              {Array.from({ length: 19 }, (_, pi) => 2.4 + pi * (44.0 / 18)).map((pz, pi) => (
                <mesh key={`hr-p-${pi}`} position={[rx, 10.13, pz]}>
                  <boxGeometry args={[0.055, 1.1, 0.055]} />
                  <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
                </mesh>
              ))}
            </group>
          ))}
          {/* South Rail (Z = 46.4, X = 70.8..83.2) */}
          <mesh position={[77.0, 10.68, 46.4]}>
            <boxGeometry args={[12.4, 0.06, 0.06]} />
            <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
          </mesh>
          <mesh position={[77.0, 10.16, 46.4]}>
            <boxGeometry args={[12.4, 0.045, 0.045]} />
            <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
          </mesh>
          {[73.3, 75.8, 78.3, 80.8].map((px, pi) => (
            <mesh key={`hr-sp-${pi}`} position={[px, 10.13, 46.4]}>
              <boxGeometry args={[0.055, 1.1, 0.055]} />
              <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
            </mesh>
          ))}
          {/* North Rail (Z = 2.4, X = 70.8..81.5 — leaves clean 1.7 m entry gap at X = 81.5..83.2 for caged ladder!) */}
          <mesh position={[76.15, 10.68, 2.4]}>
            <boxGeometry args={[10.7, 0.06, 0.06]} />
            <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
          </mesh>
          <mesh position={[76.15, 10.16, 2.4]}>
            <boxGeometry args={[10.7, 0.045, 0.045]} />
            <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
          </mesh>
          {[73.5, 76.2, 78.8, 81.5].map((px, pi) => (
            <mesh key={`hr-np-${pi}`} position={[px, 10.13, 2.4]}>
              <boxGeometry args={[0.055, 1.1, 0.055]} />
              <meshStandardMaterial color="#FACC15" roughness={0.42} metalness={0.35} />
            </mesh>
          ))}

          {/* 4. Caged Vertical Galvanized Steel Roof-Access Ladder on North Exterior Parapet (X = 82.2, Z = -0.36) */}
          <group position={[82.2, 0, -0.36]}>
            {/* Twin vertical steel side rails extending 1.1 m above parapet for safe step-over */}
            {[-0.22, 0.22].map((rx, ri) => (
              <group key={`lad-r-${ri}`}>
                <mesh position={[rx, 5.45, 0]}>
                  <boxGeometry args={[0.05, 10.9, 0.05]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.32} />
                </mesh>
                {/* Step-over grab arch onto roof deck */}
                <mesh position={[rx, 10.9, 0.34]}>
                  <boxGeometry args={[0.05, 0.05, 0.72]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.32} />
                </mesh>
                <mesh position={[rx, 10.25, 0.68]}>
                  <boxGeometry args={[0.05, 1.32, 0.05]} />
                  <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.32} />
                </mesh>
              </group>
            ))}
            {/* Horizontal ladder rungs (every 0.36 m from Y = 0.36 to 9.72 m) */}
            {Array.from({ length: 27 }, (_, i) => 0.36 + i * 0.36).map((ry, ri) => (
              <mesh key={`lad-rg-${ri}`} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.018, 0.018, 0.44, 6]} />
                <meshStandardMaterial color="#E2E8F0" metalness={0.75} roughness={0.32} />
              </mesh>
            ))}
            {/* Safety cage hoops (Y = 2.4..10.5 m) facing North (-Z) */}
            {Array.from({ length: 10 }, (_, i) => 2.4 + i * 0.9).map((hy, hi) => (
              <mesh key={`lad-hp-${hi}`} position={[0, hy, -0.36]} rotation={[Math.PI / 2, 0, Math.PI]}>
                <torusGeometry args={[0.36, 0.022, 6, 12, Math.PI]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.34} />
              </mesh>
            ))}
            {/* 3 Vertical cage flat-bar straps */}
            {[-0.36, 0, 0.36].map((sx, si) => (
              <mesh key={`lad-st-${si}`} position={[sx, 6.45, si === 1 ? -0.72 : -0.36]}>
                <boxGeometry args={[0.03, 8.2, 0.03]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.34} />
              </mesh>
            ))}
          </group>

          {/* 5. 6-Unit Central VRF Outdoor AC Condenser Bank (X = 78.5, Z = 38.6..44.85, Y = 9.65 m) */}
          {[38.6, 39.85, 41.1, 42.35, 43.6, 44.85].map((vz, vi) => (
            <group key={`roof-vrf-${vi}`} position={[78.5, 9.72, vz]}>
              {/* Vibration-isolator rubber/steel base rails */}
              <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[1.08, 0.1, 1.06]} />
                <meshStandardMaterial color="#475569" roughness={0.68} metalness={0.4} />
              </mesh>
              {/* Powder-coated VRF condenser cabinet */}
              <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.96, 1.68, 1.02]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.22} />
              </mesh>
              {/* Dark finned heat-exchanger coil intake louvers (West & East faces) */}
              <mesh position={[-0.49, 0.98, 0]}>
                <boxGeometry args={[0.03, 1.18, 0.86]} />
                <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.48} />
              </mesh>
              <mesh position={[0.49, 0.98, 0]}>
                <boxGeometry args={[0.03, 1.18, 0.86]} />
                <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.48} />
              </mesh>
              {/* Twin top axial discharge fan shrouds */}
              {[-0.24, 0.24].map((fz, fi) => (
                <group key={`rvf-${fi}`} position={[0, 1.85, fz]}>
                  <mesh>
                    <cylinderGeometry args={[0.21, 0.23, 0.14, 12]} />
                    <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
                  </mesh>
                  <mesh position={[0, 0.05, 0]}>
                    <cylinderGeometry args={[0.18, 0.18, 0.02, 10]} />
                    <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
                  </mesh>
                </group>
              ))}
              {/* Red local waterproof electrical isolator switch on West service face */}
              <mesh position={[-0.51, 0.86, 0.36]}>
                <boxGeometry args={[0.08, 0.22, 0.16]} />
                <meshStandardMaterial color="#DC2626" roughness={0.4} />
              </mesh>
            </group>
          ))}

          {/* Insulated Refrigerant Manifold Header Pipe & Support Stanchions along West Side of VRF Bank */}
          <mesh position={[76.85, 11.18, 41.72]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 7.6, 10]} />
            <meshStandardMaterial color="#0EA5E9" metalness={0.55} roughness={0.32} />
          </mesh>
          <mesh position={[76.85, 10.94, 41.72]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 7.6, 10]} />
            <meshStandardMaterial color="#38BDF8" metalness={0.55} roughness={0.32} />
          </mesh>
          {/* Vertical insulated refrigerant drop-leg into East Roof plenum */}
          <mesh position={[76.85, 10.35, 37.95]}>
            <cylinderGeometry args={[0.085, 0.085, 1.65, 10]} />
            <meshStandardMaterial color="#0EA5E9" metalness={0.55} roughness={0.32} />
          </mesh>
          {[38.4, 40.6, 42.8, 45.0].map((sz, si) => (
            <mesh key={`vrf-sup-${si}`} position={[76.85, 10.45, sz]}>
              <boxGeometry args={[0.08, 1.68, 0.08]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
            </mesh>
          ))}

          {/* 6. Rooftop Mechanical Deck Signage Frame (South End of East Roof, facing South Entrance) */}
          <mesh position={[74.2, 10.85, 47.2]}>
            <boxGeometry args={[0.12, 2.5, 0.12]} />
            <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.34} />
          </mesh>
          <mesh position={[79.8, 10.85, 47.2]}>
            <boxGeometry args={[0.12, 2.5, 0.12]} />
            <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.34} />
          </mesh>
          <mesh position={[77.0, 11.55, 47.2]}>
            <boxGeometry args={[6.6, 1.24, 0.1]} />
            <meshStandardMaterial color="#0C4A6E" metalness={0.5} roughness={0.38} />
          </mesh>
        </group>

        {/* 2-Story Amenity Block Upper Roof with Parapet Trim (Y = 6.8 m) — hidden when inspecting Floor 1 or Floor 2 */}
        {amenityFloorView === 'full' && (
          <>
            <mesh position={[lengthX / 2, H.amenityRoof + 0.14, hallDepthZ + personnelDepthZ / 2]}>
              <boxGeometry args={[lengthX + 0.8, 0.28, personnelDepthZ + 0.6]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.54} metalness={0.22} />
            </mesh>
            <mesh position={[lengthX / 2, H.amenityRoof + 0.36, hallDepthZ + personnelDepthZ + 0.16]}>
              <boxGeometry args={[lengthX + 0.84, 0.24, 0.24]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.5} />
            </mesh>
          </>
        )}
      </StaticMeshBatcher>

      {/* Crisp Rooftop Signage Panel on East High-Bay Mechanical Deck (South & North facing) */}
      {showLabels && (
        <group name="east-roof-hvac-signage">
          <mesh position={[77.0, 11.55, 47.27]}>
            <planeGeometry args={[6.4, 1.14]} />
            <meshBasicMaterial map={rooftopHvacSign} />
          </mesh>
          <mesh position={[77.0, 11.55, 47.13]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[6.4, 1.14]} />
            <meshBasicMaterial map={rooftopHvacSign} />
          </mesh>
        </group>
      )}

      {/* Instanced structural roof rafters & purlins */}
      <instancedMesh ref={purlinRef} args={[undefined, undefined, purlins.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.36} />
      </instancedMesh>

      {/* Translucent daylight skylight ribs along Process Hall roof */}
      {[28, 42, 60].map((x) => (
        <mesh key={`sky-${x}`} position={[x, H.processRoof + 0.82, hallDepthZ / 2]}>
          <boxGeometry args={[2.4, 0.08, hallDepthZ - 10]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.38}
            roughness={0.18}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Instanced IP65 Shatterproof LED ceiling light strips */}
      <instancedMesh
        ref={housingRef}
        args={[undefined, undefined, lightPositions.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[2.8, 0.09, 0.28]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.5} roughness={0.35} />
      </instancedMesh>
      <instancedMesh
        ref={diffuserRef}
        args={[undefined, undefined, lightPositions.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[2.68, 0.04, 0.22]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#F8FAFC"
          emissiveIntensity={1.75}
          toneMapped={false}
          roughness={0.16}
        />
      </instancedMesh>
    </group>
  );
}

export function Building() {
  const cutaway = useBakeryStore((s) => s.cutaway);
  const walkMode = useBakeryStore((s) => s.walkMode);
  const amenityFloorView = useBakeryStore((s) => s.amenityFloorView);
  const effectiveFloorView = walkMode ? 'full' : amenityFloorView;
  const violationGameActive = useBakeryStore((s) => s.violationGameActive);
  const foundViolationIds = useBakeryStore((s) => s.foundViolationIds);
  const lightingMode = usePerfStore((s) => s.lightingMode);
  const airlockWhiteOpen = violationGameActive && !foundViolationIds.includes('viol-03');
  const horizonGroundColor =
    lightingMode === 'night' ? '#162033' : lightingMode === 'dusk' ? '#B8C7D9' : '#DCE4EE';

  const { lengthX, hallDepthZ, personnelDepthZ, totalDepthZ, killStepX } = FACTORY_DIMENSIONS;
  const effectiveCutaway = cutaway && !walkMode;

  const hallFloorPbr = useMemo(() => getEpoxyFloorPbr(MATERIAL_PALETTE.floorEpoxy, 21, 12), []);
  const persFloorPbr = useMemo(
    () => getEpoxyFloorPbr(MATERIAL_PALETTE.floorPersonnel, 21, 3),
    []
  );

  return (
    <group name="factory-building">
      {/* Outer industrial horizon ground plane (expanded for 2.4 ha international campus) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[33, -0.06, 30]} receiveShadow>
        <planeGeometry args={[520, 460]} />
        <meshStandardMaterial color={horizonGroundColor} roughness={0.94} metalness={0.0} />
      </mesh>

      {/* 1.0 m Vegetation-Free Gravel Pest-Control Perimeter Strip around entire 84x60 m building (BRCGS / ISO 22002-1) */}
      <mesh position={[lengthX / 2, -0.008, totalDepthZ / 2]} receiveShadow>
        <boxGeometry args={[lengthX + 2.2, 0.03, totalDepthZ + 2.2]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.9} />
      </mesh>

      {/* Main Production Hall Epoxy Floor (X: 0..84, Z: 0..48) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[lengthX / 2, 0, hallDepthZ / 2]} receiveShadow>
        <planeGeometry args={[lengthX, hallDepthZ]} />
        <meshStandardMaterial
          map={hallFloorPbr.map}
          bumpMap={hallFloorPbr.bumpMap}
          bumpScale={0.018}
          roughnessMap={hallFloorPbr.roughnessMap}
          roughness={0.3}
          metalness={0.14}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* 2-Story Amenity Ground Floor (X: 0..84, Z: 48..60) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[lengthX / 2, 0, hallDepthZ + personnelDepthZ / 2]}
        receiveShadow
      >
        <planeGeometry args={[lengthX, personnelDepthZ]} />
        <meshStandardMaterial
          map={persFloorPbr.map}
          bumpMap={persFloorPbr.bumpMap}
          bumpScale={0.018}
          roughnessMap={persFloorPbr.roughnessMap}
          roughness={0.3}
          metalness={0.14}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* Concrete Loading Dock Apron Pads (West RM x3, East FG x4 + Crate Door) */}
      <mesh position={[-3.5, 0.01, 24]} receiveShadow>
        <boxGeometry args={[7.0, 0.04, 42]} />
        <meshStandardMaterial color="#B8C2CE" roughness={0.86} />
      </mesh>
      <mesh position={[lengthX + 3.5, 0.01, 25]} receiveShadow>
        <boxGeometry args={[7.0, 0.04, 44]} />
        <meshStandardMaterial color="#B8C2CE" roughness={0.86} />
      </mesh>

      {/* All Walls from config */}
      <StaticMeshBatcher
        name="batched-building-walls"
        rebuildKey={`${effectiveCutaway}-${airlockWhiteOpen}`}
      >
        {WALLS.map((wall) => (
          <WallSegmentMesh
            key={wall.id}
            wall={wall}
            cutaway={effectiveCutaway}
            airlockWhiteOpen={airlockWhiteOpen}
          />
        ))}
      </StaticMeshBatcher>

      {/* Instanced coving plinths, coping caps, wall pilasters & door hardware */}
      <WallTrimsInstanced cutaway={effectiveCutaway} />
      <InstancedWallColumns cutaway={effectiveCutaway} />
      <InstancedDoorHardware cutaway={effectiveCutaway} airlockWhiteOpen={airlockWhiteOpen} />

      {/* Exterior industrial architecture: plinths, cladding trims, gutters/downspouts, loading dock hardware & 2-story corporate South facade */}
      <ExteriorArchitecture cutaway={effectiveCutaway} amenityFloorView={effectiveFloorView} />

      {/* Kill-step red floor threshold strip at X = 52 m */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[killStepX, 0.012, hallDepthZ / 2]}>
        <planeGeometry args={[0.48, hallDepthZ - 0.6]} />
        <meshStandardMaterial color="#B91C1C" roughness={0.45} />
      </mesh>

      {/* Wooden-pallet stop line at X = 18 m (Black -> Grey boundary) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, 0.012, hallDepthZ / 2]}>
        <planeGeometry args={[0.32, hallDepthZ - 0.6]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.45} />
      </mesh>

      {/* Walk-on cleanroom ceilings, roof decks & LED lights (ALWAYS solid in Walk mode or when cutaway === false) */}
      {!effectiveCutaway && <RoofAndLights amenityFloorView={effectiveFloorView} />}
    </group>
  );
}
