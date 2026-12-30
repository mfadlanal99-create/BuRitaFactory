import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACTORY_DIMENSIONS, MATERIAL_PALETTE } from '../config/constants';
import { WALLS } from '../config/layout';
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
  'op-corr-loker': { label: 'LOKER', tone: 'public' },
  'op-corr-al-black': { label: 'AKSES RM · BLACK', tone: 'sterile' },
  'op-corr-toilet': { label: 'TOILET', tone: 'public' },
  'op-corr-al-grey': { label: 'AIRLOCK GREY', tone: 'sterile' },
  'op-corr-al-fill': { label: 'AIRLOCK FILLING', tone: 'sterile' },
  'op-corr-qc-lab': { label: 'KHUSUS QC LAB', tone: 'restricted' },
  'op-corr-al-white': { label: 'AIRLOCK WHITE · HIGH CARE', tone: 'sterile' },
  'op-corr-spv': { label: 'KHUSUS SUPERVISOR', tone: 'restricted' },
  'op-corr-al-fg': { label: 'AKSES FG · DISPATCH', tone: 'sterile' },
  'op-corr-canteen': { label: 'KANTIN · NON PRODUKSI', tone: 'public' },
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
  // Cutaway drops tall exterior south & corridor walls so overview sees right inside all rooms & corridor
  if (wall.id === 'wall-pers-south') return 1.5;
  if (wall.id === 'wall-pers-corridor') return 1.75;
  if (wall.id.startsWith('wall-pers-div')) return 2.4;
  if (wall.id === 'wall-hall-south') return 2.6;
  if (wall.id === 'wall-pers-west' || wall.id === 'wall-pers-east') return 2.4;
  if (wall.kind === 'kill_step') return 3.6;
  if (wall.kind === 'exterior') return Math.min(wall.height, 3.9);
  if (wall.kind === 'glass_partition') return Math.min(wall.height, 3.2);
  return Math.min(wall.height, 3.5);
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

/** Instanced exterior structural wall columns / pilasters (32 columns -> 1 draw call) */
function InstancedWallColumns({ cutaway }: { cutaway: boolean }) {
  const colRef = useRef<THREE.InstancedMesh>(null);
  const { lengthX, hallDepthZ, personnelDepthZ, hallHeight, personnelHeight } = FACTORY_DIMENSIONS;

  const columns = useMemo(() => {
    const list: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    const hallColH = cutaway ? 3.9 : hallHeight;
    const persColH = cutaway ? 1.55 : personnelHeight;

    // North wall pilasters (Z = 0)
    for (let x = 0; x <= lengthX; x += 6) {
      list.push({ x, y: hallColH / 2, z: -0.14, sx: 0.28, sy: hallColH, sz: 0.24 });
    }
    // West & East hall wall pilasters (Z = 6..30)
    for (let z = 6; z <= hallDepthZ; z += 6) {
      list.push({ x: -0.14, y: hallColH / 2, z, sx: 0.24, sy: hallColH, sz: 0.28 });
      list.push({ x: lengthX + 0.14, y: hallColH / 2, z, sx: 0.24, sy: hallColH, sz: 0.28 });
    }
    // South personnel facade pilasters (Z = 44)
    for (let x = 0; x <= lengthX; x += 10) {
      list.push({
        x,
        y: persColH / 2,
        z: hallDepthZ + personnelDepthZ + 0.14,
        sx: 0.26,
        sy: persColH,
        sz: 0.22,
      });
    }
    return list;
  }, [cutaway, lengthX, hallDepthZ, personnelDepthZ, hallHeight, personnelHeight]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (!colRef.current) return;
    columns.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      colRef.current!.setMatrixAt(i, dummy.matrix);
    });
    colRef.current.instanceMatrix.needsUpdate = true;
    colRef.current.computeBoundingSphere();
  }, [columns]);

  return (
    <instancedMesh ref={colRef} args={[undefined, undefined, columns.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#94A3B8" metalness={0.55} roughness={0.38} />
    </instancedMesh>
  );
}

/** Roof deck, instanced structural roof purlins/trusses & HDR shatterproof LED ceiling light strips */
function RoofAndLights() {
  const { lengthX, hallDepthZ, personnelDepthZ, ceilingHeight, hallHeight, personnelHeight } =
    FACTORY_DIMENSIONS;
  const housingRef = useRef<THREE.InstancedMesh>(null);
  const diffuserRef = useRef<THREE.InstancedMesh>(null);
  const purlinRef = useRef<THREE.InstancedMesh>(null);

  const ceilingTilePbr = useMemo(() => getEpoxyFloorPbr('#F4F7FA', 20, 12), []);
  const personnelCeilingPbr = useMemo(() => getEpoxyFloorPbr('#F1F5F9', 20, 3), []);

  const lightPositions = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    for (let x = 6; x <= 56; x += 10) {
      for (let z = 6; z <= 32; z += 8.5) {
        pts.push([x, ceilingHeight - 0.045, z]);
      }
    }
    return pts;
  }, [ceilingHeight]);

  const purlins = useMemo(() => {
    const list: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    // Cross steel roof rafters every 6m along X
    for (let x = 6; x < lengthX; x += 6) {
      list.push({ x, y: hallHeight - 0.12, z: hallDepthZ / 2, sx: 0.18, sy: 0.24, sz: hallDepthZ - 0.4 });
    }
    // Longitudinal roof purlins along Z
    for (let z = 4; z <= hallDepthZ - 4; z += 5.6) {
      list.push({ x: lengthX / 2, y: hallHeight - 0.04, z, sx: lengthX - 0.4, sy: 0.1, sz: 0.12 });
    }
    return list;
  }, [lengthX, hallDepthZ, hallHeight]);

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
    <group>
      {/* Suspended Cleanroom Ceiling at Y = 3.50 m (underside strictly 3.50 m, conceals all MEP in plenum 3.5..6.0 m) */}
      <mesh
        position={[lengthX / 2, ceilingHeight + 0.04, hallDepthZ / 2]}
        receiveShadow
      >
        <boxGeometry args={[lengthX, 0.08, hallDepthZ]} />
        <meshStandardMaterial
          map={ceilingTilePbr.map}
          bumpMap={ceilingTilePbr.bumpMap}
          bumpScale={0.012}
          roughnessMap={ceilingTilePbr.roughnessMap}
          roughness={0.58}
          metalness={0.06}
        />
      </mesh>
      {/* Suspended Cleanroom Ceiling for Personnel Strip (Z: 36..44, underside at Y = 3.50 m) */}
      <mesh
        position={[lengthX / 2, ceilingHeight + 0.04, hallDepthZ + personnelDepthZ / 2]}
        receiveShadow
      >
        <boxGeometry args={[lengthX, 0.08, personnelDepthZ]} />
        <meshStandardMaterial
          map={personnelCeilingPbr.map}
          bumpMap={personnelCeilingPbr.bumpMap}
          bumpScale={0.012}
          roughnessMap={personnelCeilingPbr.roughnessMap}
          roughness={0.62}
          metalness={0.05}
        />
      </mesh>

      {/* Main production hall roof */}
      <mesh position={[lengthX / 2, hallHeight + 0.14, hallDepthZ / 2]} castShadow receiveShadow>
        <boxGeometry args={[lengthX + 0.6, 0.28, hallDepthZ + 0.6]} />
        <meshStandardMaterial color={MATERIAL_PALETTE.roofPanel} roughness={0.62} metalness={0.2} />
      </mesh>
      {/* Instanced structural steel roof rafters & purlins */}
      <instancedMesh ref={purlinRef} args={[undefined, undefined, purlins.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.36} />
      </instancedMesh>
      {/* Translucent skylight ribs along north-south */}
      {[18, 30, 44].map((x) => (
        <mesh key={`sky-${x}`} position={[x, hallHeight + 0.3, hallDepthZ / 2]}>
          <boxGeometry args={[2.4, 0.08, hallDepthZ - 6]} />
          <meshStandardMaterial
            color="#E0F2FE"
            transparent
            opacity={0.42}
            roughness={0.18}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
      ))}
      {/* Personnel strip lower roof */}
      <mesh
        position={[lengthX / 2, personnelHeight + 0.12, hallDepthZ + personnelDepthZ / 2]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[lengthX + 0.6, 0.24, personnelDepthZ + 0.5]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.6} metalness={0.2} />
      </mesh>
      {/* Instanced shatterproof IP65 covered LED ceiling strips (HDR selective bloom) */}
      <instancedMesh
        ref={housingRef}
        args={[undefined, undefined, lightPositions.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[2.6, 0.09, 0.28]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.5} roughness={0.35} />
      </instancedMesh>
      <instancedMesh
        ref={diffuserRef}
        args={[undefined, undefined, lightPositions.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[2.48, 0.04, 0.22]} />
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
  const violationGameActive = useBakeryStore((s) => s.violationGameActive);
  const foundViolationIds = useBakeryStore((s) => s.foundViolationIds);
  const lightingMode = usePerfStore((s) => s.lightingMode);
  const airlockWhiteOpen = violationGameActive && !foundViolationIds.includes('viol-03');
  const horizonGroundColor =
    lightingMode === 'night' ? '#162033' : lightingMode === 'dusk' ? '#B8C7D9' : '#DCE4EE';

  const hallFloorPbr = useMemo(() => getEpoxyFloorPbr(MATERIAL_PALETTE.floorEpoxy, 15, 9), []);
  const persFloorPbr = useMemo(
    () => getEpoxyFloorPbr(MATERIAL_PALETTE.floorPersonnel, 13, 2),
    []
  );

  return (
    <group name="factory-building">
      {/* Outer industrial horizon ground plane (blends seamlessly into active mood fog) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[30, -0.05, 22]} receiveShadow>
        <planeGeometry args={[360, 320]} />
        <meshStandardMaterial color={horizonGroundColor} roughness={0.94} metalness={0.0} />
      </mesh>

      {/* Perimeter sidewalk curb around building */}
      <mesh position={[30, -0.005, 22]} receiveShadow>
        <boxGeometry args={[62.4, 0.03, 46.4]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.78} />
      </mesh>

      {/* Main Production Hall Epoxy Floor (X: 0..60, Z: 0..36) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[30, 0, 18]} receiveShadow>
        <planeGeometry args={[60, 36]} />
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

      {/* Personnel Strip Floor (X: 8..60, Z: 36..44) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[34, 0, 40]} receiveShadow>
        <planeGeometry args={[52, 8]} />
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

      {/* TPS Waste Floor (X: 0..8, Z: 36..44) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4, 0, 40]} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color={MATERIAL_PALETTE.floorWaste} roughness={0.78} />
      </mesh>

      {/* West & East Loading Dock Aprons */}
      <mesh position={[-3.2, 0.01, 14.5]} receiveShadow>
        <boxGeometry args={[6.4, 0.04, 24]} />
        <meshStandardMaterial color="#B8C2CE" roughness={0.86} />
      </mesh>
      <mesh position={[63.2, 0.01, 17.5]} receiveShadow>
        <boxGeometry args={[6.4, 0.04, 24]} />
        <meshStandardMaterial color="#B8C2CE" roughness={0.86} />
      </mesh>

      {/* All Walls from config */}
      <StaticMeshBatcher
        name="batched-building-walls"
        rebuildKey={`${cutaway}-${airlockWhiteOpen}`}
      >
        {WALLS.map((wall) => (
          <WallSegmentMesh
            key={wall.id}
            wall={wall}
            cutaway={cutaway}
            airlockWhiteOpen={airlockWhiteOpen}
          />
        ))}
      </StaticMeshBatcher>

      {/* Instanced coving plinths, coping caps, wall pilasters & door hardware */}
      <WallTrimsInstanced cutaway={cutaway} />
      <InstancedWallColumns cutaway={cutaway} />
      <InstancedDoorHardware cutaway={cutaway} airlockWhiteOpen={airlockWhiteOpen} />

      {/* Subtle kill-step floor red threshold strip right at X=36 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[36, 0.012, 18]}>
        <planeGeometry args={[0.45, 35.6]} />
        <meshStandardMaterial color="#B91C1C" roughness={0.45} />
      </mesh>

      {/* Roof & shatterproof LED lights only when cutaway === false */}
      {!cutaway && <RoofAndLights />}
    </group>
  );
}
