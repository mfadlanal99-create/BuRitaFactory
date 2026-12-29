import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TOOL_COLOR_HEX } from '../../config/constants';
import { FIVE_S_CONFIG } from '../../config/fiveS';
import { useBakeryStore } from '../../store';
import type {
  LocationLabelDef,
  RedTagAreaDef,
  ShadowBoardDef,
  VisualBoardDef,
} from '../../types';
import {
  getLabelTexture,
  getShadowBoardTexture,
  getVisualBoardTexture,
} from '../facilities/sceneTextures';

interface PrimInstance {
  matrix: THREE.Matrix4;
  color: string;
}

function makeMatrix(
  parentPos: [number, number, number],
  parentRotY: number,
  lx: number,
  ly: number,
  lz: number,
  sx: number,
  sy: number,
  sz: number,
  lrx = 0,
  lry = 0,
  lrz = 0
): THREE.Matrix4 {
  const parent = new THREE.Matrix4().compose(
    new THREE.Vector3(parentPos[0], parentPos[1], parentPos[2]),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), parentRotY),
    new THREE.Vector3(1, 1, 1)
  );
  const local = new THREE.Matrix4().compose(
    new THREE.Vector3(lx, ly, lz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(lrx, lry, lrz)),
    new THREE.Vector3(sx, sy, sz)
  );
  return parent.multiply(local);
}

function ShadowBoardFace({ board, useColorCode }: { board: ShadowBoardDef; useColorCode: boolean }) {
  const tex = useMemo(
    () => getShadowBoardTexture(board.id, board.label, board.colorCode, board.tools, useColorCode),
    [board.id, board.label, board.colorCode, board.tools, useColorCode]
  );

  return (
    <group position={board.position} rotation={[0, board.rotationY, 0]}>
      <mesh position={[0, 0, 0.028]}>
        <planeGeometry args={[1.32, 1.09]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
}

function RedTagSign({ area }: { area: RedTagAreaDef }) {
  const [sx, sz] = area.size;
  const labelTex = useMemo(
    () =>
      getLabelTexture(area.label, `${area.items.length} item tertag`, {
        bg: '#B91C1C',
        fg: '#FFFFFF',
        subFg: '#FEE2E2',
        width: 320,
        height: 92,
        fontSize: 28,
        subFontSize: 20,
        radius: 8,
      }),
    [area.label, area.items.length]
  );

  return (
    <group position={area.position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <planeGeometry args={[sx, sz]} />
        <meshBasicMaterial color="#DC2626" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh position={[-sx / 2 + 0.12, 1.46, -sz / 2 + 0.12]}>
        <planeGeometry args={[0.92, 0.28]} />
        <meshBasicMaterial map={labelTex} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function VisualBoardFace({ board }: { board: VisualBoardDef }) {
  const tex = useMemo(() => getVisualBoardTexture(board), [board]);
  const w = board.kind === 'tier_meeting' || board.kind === 'audit' ? 2.1 : 1.75;
  const h = w * 0.625;

  return (
    <group position={board.position} rotation={[0, board.rotationY, 0]}>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
}

function LocationLabel({ item }: { item: LocationLabelDef }) {
  const tex = useMemo(
    () =>
      getLabelTexture(item.code, item.area, {
        bg: '#FEF08A',
        fg: '#0F172A',
        subFg: '#334155',
        border: '#CA8A04',
        width: 288,
        height: 84,
        fontSize: 32,
        subFontSize: 18,
        radius: 8,
      }),
    [item.code, item.area]
  );

  return (
    <mesh position={item.position} rotation={[0, item.rotationY ?? 0, 0]}>
      <planeGeometry args={[1.15, 0.34]} />
      <meshBasicMaterial map={tex} side={THREE.DoubleSide} />
    </mesh>
  );
}

/** Instanced 3D geometry for all shadow boards, tools, red-tag areas, cleaning stations, and board frames (~100+ DC -> 2 DC) */
function InstancedFiveSGeometry({ useColorCode }: { useColorCode: boolean }) {
  const boxRef = useRef<THREE.InstancedMesh>(null);
  const cylRef = useRef<THREE.InstancedMesh>(null);

  const { boxes, cyls } = useMemo(() => {
    const bList: PrimInstance[] = [];
    const cList: PrimInstance[] = [];

    const addBox = (
      p: [number, number, number],
      ry: number,
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      color: string,
      lrx = 0,
      lry = 0,
      lrz = 0
    ) => bList.push({ matrix: makeMatrix(p, ry, lx, ly, lz, sx, sy, sz, lrx, lry, lrz), color });

    const addCyl = (
      p: [number, number, number],
      ry: number,
      lx: number,
      ly: number,
      lz: number,
      r: number,
      h: number,
      color: string
    ) => cList.push({ matrix: makeMatrix(p, ry, lx, ly, lz, r, h, r), color });

    for (const board of FIVE_S_CONFIG.shadowBoards) {
      const accent = useColorCode ? TOOL_COLOR_HEX[board.colorCode] : '#64748B';
      const count = board.tools.length;
      addBox(board.position, board.rotationY, 0, 0, 0, 1.38, 1.15, 0.05, '#E2E8F0');
      board.tools.forEach((_, i) => {
        const xOff = -0.44 + (count > 1 ? (i * 0.88) / (count - 1) : 0);
        addCyl(board.position, board.rotationY, xOff, 0.04, 0.055, 0.015, 0.62, accent);
        addBox(board.position, board.rotationY, xOff, -0.28, 0.07, 0.14, 0.065, 0.05, accent);
      });
    }

    for (const area of FIVE_S_CONFIG.redTagAreas) {
      const [sx, sz] = area.size;
      addBox(area.position, 0, 0, 0.022, -sz / 2, sx, 0.008, 0.08, '#DC2626');
      addBox(area.position, 0, 0, 0.022, sz / 2, sx, 0.008, 0.08, '#DC2626');
      addBox(area.position, 0, -sx / 2, 0.022, 0, 0.08, 0.008, sz, '#DC2626');
      addBox(area.position, 0, sx / 2, 0.022, 0, 0.08, 0.008, sz, '#DC2626');
      addCyl(area.position, 0, -sx / 2 + 0.12, 0.72, -sz / 2 + 0.12, 0.028, 1.44, '#DC2626');
      area.items.forEach((_, i) => {
        const ix = -sx * 0.22 + i * 0.58;
        addBox(area.position, 0, ix, 0.22, 0.1, 0.45, 0.44, 0.45, i % 2 === 0 ? '#D6CFCB' : '#94A3B8');
        addBox(area.position, 0, ix, 0.32, 0.34, 0.14, 0.2, 0.01, '#EF4444', 0, 0, 0.1);
      });
    }

    for (const st of FIVE_S_CONFIG.cleaningStations) {
      const accent = useColorCode ? TOOL_COLOR_HEX[st.colorCode] : '#64748B';
      addBox(st.position, st.rotationY, 0, 0.45, 0, 1.15, 0.9, 0.55, '#CBD5E1');
      addCyl(st.position, st.rotationY, 0.78, 0.22, 0, 0.16, 0.44, accent);
      addBox(st.position, st.rotationY, 0, 1.08, -0.24, 1.18, 0.12, 0.06, accent);
      addBox(st.position, st.rotationY, -0.35, 1.24, -0.22, 0.1, 0.18, 0.08, '#10B981');
    }

    for (const board of [...FIVE_S_CONFIG.sopBoards, ...FIVE_S_CONFIG.auditBoards]) {
      const w = board.kind === 'tier_meeting' || board.kind === 'audit' ? 2.1 : 1.75;
      const h = w * 0.625;
      addBox(board.position, board.rotationY, 0, 0, 0, w + 0.08, h + 0.08, 0.05, '#94A3B8');
    }

    return { boxes: bList, cyls: cList };
  }, [useColorCode]);

  useEffect(() => {
    const color = new THREE.Color();
    const fill = (ref: React.RefObject<THREE.InstancedMesh | null>, items: PrimInstance[]) => {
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
        <meshStandardMaterial roughness={0.45} metalness={0.35} />
      </instancedMesh>
      <instancedMesh ref={cylRef} args={[undefined, undefined, cyls.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial roughness={0.42} />
      </instancedMesh>
    </group>
  );
}

export function FiveSObjects() {
  const showFiveS = useBakeryStore((s) => s.layers.fiveS);
  const useColorCode = useBakeryStore((s) => s.layers.colorCode);
  const showLabels = useBakeryStore((s) => s.layers.labels);

  if (!showFiveS) return null;

  return (
    <group name="five-s-objects">
      <InstancedFiveSGeometry useColorCode={useColorCode} />
      {FIVE_S_CONFIG.shadowBoards.map((b) => (
        <ShadowBoardFace key={b.id} board={b} useColorCode={useColorCode} />
      ))}
      {FIVE_S_CONFIG.redTagAreas.map((a) => (
        <RedTagSign key={a.id} area={a} />
      ))}
      {FIVE_S_CONFIG.sopBoards.map((b) => (
        <VisualBoardFace key={b.id} board={b} />
      ))}
      {FIVE_S_CONFIG.auditBoards.map((b) => (
        <VisualBoardFace key={b.id} board={b} />
      ))}
      {showLabels &&
        FIVE_S_CONFIG.locationLabels.map((loc) => (
          <LocationLabel key={loc.id} item={loc} />
        ))}
    </group>
  );
}
