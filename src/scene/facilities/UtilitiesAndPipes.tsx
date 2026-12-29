import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MEP_COLORS, UTILITY_PIPE_HEX } from '../../config/constants';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { UtilityEquipmentDef } from '../../types';
import { getBrushedMetalPbr, getDiamondTreadplatePbr } from '../pbrTextures';
import { getHazardStripeTexture, getLabelTexture } from './sceneTextures';

interface ColoredMatrix {
  matrix: THREE.Matrix4;
  color: string;
}

interface BaySpec {
  id: string;
  label: string;
  sublabel: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  accent: string;
}

const PAD_HEIGHT = 0.1;
const MIN_Z = 45.6;
const MAX_Z = 50.6;
const ROOF_HANGER_TOP_Y = 5.75;
const CEILING_ESCUTCHEON_Y = 4.3;

const UP_VEC = new THREE.Vector3(0, 1, 0);
const ELBOW_BEND_MULT = 1.35;

/**
 * 4 K3-segregated utility bays (Bay 2 split cleanly around EXIT-09 at X=26.4).
 * 100% clear of EXIT-08 (X=12.0), EXIT-09 (X=26.4), EXIT-11 (X=45.6), and South Evac Spine (Z=51.8).
 */
const UTILITY_BAYS: BaySpec[] = [
  {
    id: 'bay-1',
    label: 'BAY 1 · BOILER',
    sublabel: 'STEAM & BUNDED FUEL',
    minX: 13.8,
    maxX: 19.4,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#DC2626',
  },
  {
    id: 'bay-2a',
    label: 'BAY 2 · UDARA',
    sublabel: 'OIL-FREE COMPRESSOR',
    minX: 20.4,
    maxX: 24.8,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#2563EB',
  },
  {
    id: 'bay-2b',
    label: 'BAY 2 · CHILLER',
    sublabel: 'GLYCOL & BUFFER',
    minX: 28.0,
    maxX: 32.2,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#059669',
  },
  {
    id: 'bay-3',
    label: 'BAY 3 · WTP & HIDRAN',
    sublabel: 'RAW · RO · FIRE TANK & PUMP',
    minX: 33.0,
    maxX: 43.8,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#0284C7',
  },
  {
    id: 'bay-4',
    label: 'BAY 4 · GARDU LISTRIK',
    sublabel: 'TRAFO · LVMDP · GENSET',
    minX: 47.4,
    maxX: 58.6,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#FACC15',
  },
];

function fillMonoInstanced(
  ref: React.RefObject<THREE.InstancedMesh | null>,
  matrices: THREE.Matrix4[]
) {
  if (!ref.current) return;
  matrices.forEach((m, i) => ref.current!.setMatrixAt(i, m));
  ref.current.instanceMatrix.needsUpdate = true;
  ref.current.computeBoundingSphere();
}

function makeAlignedCyl(a: THREE.Vector3, b: THREE.Vector3, radius: number): THREE.Matrix4 {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const pos = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  dir.normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir);
  return new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(radius, len, radius));
}

/** Shared orthogonal pipe geometry builder for utility & fire piping. */
function buildOrthogonalPipeInstances(
  runs: { points: [number, number, number][]; radius: number; color: string }[]
) {
  const segs: ColoredMatrix[] = [];
  const elbows: ColoredMatrix[] = [];
  const flanges: THREE.Matrix4[] = [];
  const escutcheons: THREE.Matrix4[] = [];

  const dummyQuat = new THREE.Quaternion();

  for (const pipe of runs) {
    const pts = pipe.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    if (pts.length < 2) continue;
    const isClosed = pts.length > 3 && pts[0].distanceToSquared(pts[pts.length - 1]) < 1e-4;
    const bendR = pipe.radius * ELBOW_BEND_MULT;

    const isCorner: boolean[] = pts.map((_, idx) => {
      if (idx === 0 || idx === pts.length - 1) {
        if (!isClosed) return false;
        const prev = pts[pts.length - 2];
        const next = pts[1];
        const dIn = new THREE.Vector3().subVectors(pts[idx], prev).normalize();
        const dOut = new THREE.Vector3().subVectors(next, pts[idx]).normalize();
        return Math.abs(dIn.dot(dOut)) < 0.9;
      }
      const dIn = new THREE.Vector3().subVectors(pts[idx], pts[idx - 1]).normalize();
      const dOut = new THREE.Vector3().subVectors(pts[idx + 1], pts[idx]).normalize();
      return Math.abs(dIn.dot(dOut)) < 0.9;
    });

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i].clone();
      const b = pts[i + 1].clone();
      const dir = new THREE.Vector3().subVectors(b, a);
      const totalLen = dir.length();
      if (totalLen < 0.01) continue;
      dir.normalize();

      const trimStart = isCorner[i] ? Math.min(bendR, totalLen * 0.35) : 0;
      const trimEnd = isCorner[i + 1] ? Math.min(bendR, totalLen * 0.35) : 0;
      if (totalLen - trimStart - trimEnd > 0.01) {
        a.addScaledVector(dir, trimStart);
        b.addScaledVector(dir, -trimEnd);
        segs.push({ matrix: makeAlignedCyl(a, b, pipe.radius), color: pipe.color });
      }

      const isVertical = Math.abs(dir.y) > 0.9;

      if (i === 0 && !isClosed) {
        dummyQuat.setFromUnitVectors(UP_VEC, dir);
        const flRad = isVertical ? pipe.radius * 1.95 : pipe.radius * 1.48;
        flanges.push(
          new THREE.Matrix4().compose(
            pts[0].clone(),
            dummyQuat,
            new THREE.Vector3(flRad, isVertical ? 0.055 : 0.08, flRad)
          )
        );
      }
      if (i === pts.length - 2 && !isClosed) {
        dummyQuat.setFromUnitVectors(UP_VEC, dir);
        const flRad = isVertical ? pipe.radius * 1.95 : pipe.radius * 1.48;
        flanges.push(
          new THREE.Matrix4().compose(
            pts[pts.length - 1].clone(),
            dummyQuat,
            new THREE.Vector3(flRad, isVertical ? 0.055 : 0.08, flRad)
          )
        );
      }

      // Ceiling escutcheon collar rings where vertical drops enter production hall below plenum
      if (isVertical && pts[i].z <= 36.2) {
        const yMin = Math.min(pts[i].y, pts[i + 1].y);
        const yMax = Math.max(pts[i].y, pts[i + 1].y);
        if (yMin < CEILING_ESCUTCHEON_Y && yMax > CEILING_ESCUTCHEON_Y) {
          escutcheons.push(
            new THREE.Matrix4().compose(
              new THREE.Vector3(pts[i].x, CEILING_ESCUTCHEON_Y, pts[i].z),
              new THREE.Quaternion(),
              new THREE.Vector3(pipe.radius * 2.2, 0.05, pipe.radius * 2.2)
            )
          );
        }
      }
    }

    const lastCornerIdx = isClosed ? pts.length - 1 : pts.length - 1;
    for (let i = isClosed ? 0 : 1; i < lastCornerIdx; i++) {
      if (!isCorner[i]) continue;
      const prevPt = i === 0 ? pts[pts.length - 2] : pts[i - 1];
      const nextPt = pts[i + 1];
      const dIn = new THREE.Vector3().subVectors(pts[i], prevPt).normalize();
      const dOut = new THREE.Vector3().subVectors(nextPt, pts[i]).normalize();

      const xAxis = dOut.clone().negate();
      const yAxis = dIn.clone();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
      const center = pts[i].clone().addScaledVector(dIn, -bendR).addScaledVector(dOut, bendR);

      const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
      basis.setPosition(center);
      basis.scale(new THREE.Vector3(pipe.radius, pipe.radius, pipe.radius));
      elbows.push({ matrix: basis, color: pipe.color });

      const cInPos = pts[i].clone().addScaledVector(dIn, -bendR);
      dummyQuat.setFromUnitVectors(UP_VEC, dIn);
      flanges.push(
        new THREE.Matrix4().compose(
          cInPos,
          dummyQuat,
          new THREE.Vector3(pipe.radius * 1.3, 0.045, pipe.radius * 1.3)
        )
      );
      const cOutPos = pts[i].clone().addScaledVector(dOut, bendR);
      dummyQuat.setFromUnitVectors(UP_VEC, dOut);
      flanges.push(
        new THREE.Matrix4().compose(
          cOutPos,
          dummyQuat,
          new THREE.Vector3(pipe.radius * 1.3, 0.045, pipe.radius * 1.3)
        )
      );
    }
  }

  return { segs, elbows, flanges, escutcheons };
}

/**
 * 100% Orthogonal Above-Ceiling Utility Pipe Rack (Y = 4.85..5.10 m):
 * - Water WTP/RO: Y = 4.85 m
 * - Refrigeration/Glycol: Y = 4.95 m
 * - Compressed Air: Y = 5.02 m
 * - Steam Boiler Header: Y = 5.10 m
 * Suspended neatly from roof structure (Y = 5.75 m) with ceiling escutcheon rings on drops.
 */
function InstancedOrthogonalPipes({ cutaway }: { cutaway: boolean }) {
  const segRef = useRef<THREE.InstancedMesh>(null);
  const elbowRef = useRef<THREE.InstancedMesh>(null);
  const flangeRef = useRef<THREE.InstancedMesh>(null);
  const escutcheonRef = useRef<THREE.InstancedMesh>(null);
  const trapezeBarRef = useRef<THREE.InstancedMesh>(null);
  const trapezeRodRef = useRef<THREE.InstancedMesh>(null);

  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);

  const { segs, elbows, flanges, escutcheons, trapezeBars, trapezeRods } = useMemo(() => {
    const built = buildOrthogonalPipeInstances(
      FACILITY_CONFIG.utilityPipes.map((p) => ({
        points: p.points,
        radius: p.radius,
        color: UTILITY_PIPE_HEX[p.utility],
      }))
    );

    const barList: THREE.Matrix4[] = [];
    const rodList: THREE.Matrix4[] = [];

    // Branch hanger rods along horizontal runs not sitting on shared trapeze spines
    for (const pipe of FACILITY_CONFIG.utilityPipes) {
      const pts = pipe.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dy = Math.abs(b[1] - a[1]);
        const horizLen = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const avgZ = (a[2] + b[2]) / 2;
        const avgY = (a[1] + b[1]) / 2;
        const isEastWest = Math.abs(b[0] - a[0]) > 0.5;
        const onSharedRack =
          (Math.abs(avgZ - 18.6) < 0.25 && isEastWest) ||
          (avgZ >= 34.8 && avgZ <= 35.8 && isEastWest);
        if (dy < 0.1 && !onSharedRack && horizLen >= 3.2 && avgY >= 4.4 && avgY < ROOF_HANGER_TOP_Y - 0.15) {
          const count = Math.max(1, Math.floor(horizLen / 5.5));
          for (let k = 1; k <= count; k++) {
            const t = k / (count + 1);
            const hx = a[0] + (b[0] - a[0]) * t;
            const hy = a[1] + (b[1] - a[1]) * t;
            const hz = a[2] + (b[2] - a[2]) * t;
            // Skip exterior riser section beyond south hall wall
            if (hz > 36.2 && hz < 45.2) continue;
            const clampW = pipe.radius * 2.55;
            barList.push(
              new THREE.Matrix4().compose(
                new THREE.Vector3(hx, hy, hz),
                new THREE.Quaternion(),
                new THREE.Vector3(clampW, clampW * 0.45, clampW)
              )
            );
            if (hz <= 36.2) {
              const rodH = Math.max(0.2, ROOF_HANGER_TOP_Y - hy);
              rodList.push(
                new THREE.Matrix4().compose(
                  new THREE.Vector3(hx, hy + rodH / 2, hz),
                  new THREE.Quaternion(),
                  new THREE.Vector3(0.018, rodH, 0.018)
                )
              );
            }
          }
        }
      }
    }

    // Shared stainless trapeze hangers along Main Compressed Air Spine (Z = 18.6, Y = 5.02)
    for (const sx of [21.0, 26.5, 32.0, 39.5, 44.5, 47.5]) {
      const barY = 4.89;
      const rodH = ROOF_HANGER_TOP_Y - barY;
      barList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(sx, barY, 18.6),
          new THREE.Quaternion(),
          new THREE.Vector3(0.065, 0.055, 0.56)
        )
      );
      barList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(sx, 5.02, 18.6),
          new THREE.Quaternion(),
          new THREE.Vector3(0.05, 0.21, 0.21)
        )
      );
      for (const rz of [18.36, 18.84]) {
        rodList.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(sx, barY + rodH / 2, rz),
            new THREE.Quaternion(),
            new THREE.Vector3(0.018, rodH, 0.018)
          )
        );
      }
    }

    // Shared multi-tier trapeze hangers along South Header (Z = 35.0..35.6)
    // Water Y=4.85 (Z=35.6), Refrigeration Y=4.95 (Z=35.0), Steam Y=5.10 (Z=35.4)
    for (const sx of [11.5, 17.5, 23.0, 28.5, 34.0, 39.5, 45.0, 50.5, 54.0]) {
      const lowerBarY = 4.74;
      const rodH = ROOF_HANGER_TOP_Y - lowerBarY;
      barList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(sx, lowerBarY, 35.3),
          new THREE.Quaternion(),
          new THREE.Vector3(0.07, 0.06, 1.06)
        )
      );
      if (sx >= 17.0 && sx <= 35.0) {
        barList.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(sx, 4.97, 35.3),
            new THREE.Quaternion(),
            new THREE.Vector3(0.065, 0.055, 1.06)
          )
        );
      }
      for (const rz of [34.82, 35.78]) {
        rodList.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(sx, lowerBarY + rodH / 2, rz),
            new THREE.Quaternion(),
            new THREE.Vector3(0.02, rodH, 0.02)
          )
        );
      }
    }

    return {
      ...built,
      trapezeBars: barList,
      trapezeRods: rodList,
    };
  }, []);

  useEffect(() => {
    const color = new THREE.Color();
    if (segRef.current) {
      segs.forEach((s, i) => {
        segRef.current!.setMatrixAt(i, s.matrix);
        segRef.current!.setColorAt(i, color.set(s.color));
      });
      segRef.current.instanceMatrix.needsUpdate = true;
      segRef.current.computeBoundingSphere();
      if (segRef.current.instanceColor) segRef.current.instanceColor.needsUpdate = true;
    }
    if (elbowRef.current) {
      elbows.forEach((e, i) => {
        elbowRef.current!.setMatrixAt(i, e.matrix);
        elbowRef.current!.setColorAt(i, color.set(e.color));
      });
      elbowRef.current.instanceMatrix.needsUpdate = true;
      elbowRef.current.computeBoundingSphere();
      if (elbowRef.current.instanceColor) elbowRef.current.instanceColor.needsUpdate = true;
    }
    fillMonoInstanced(flangeRef, flanges);
    fillMonoInstanced(escutcheonRef, escutcheons);
    fillMonoInstanced(trapezeBarRef, trapezeBars);
    fillMonoInstanced(trapezeRodRef, trapezeRods);
  }, [segs, elbows, flanges, escutcheons, trapezeBars, trapezeRods]);

  return (
    <group name="orthogonal-pipe-rack">
      <instancedMesh ref={segRef} args={[undefined, undefined, segs.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial
          metalness={0.52}
          roughness={0.28}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.016}
          roughnessMap={brushedMetal.roughnessMap}
          transparent={cutaway}
          opacity={cutaway ? 0.72 : 1}
        />
      </instancedMesh>

      <instancedMesh ref={elbowRef} args={[undefined, undefined, elbows.length]} frustumCulled={false}>
        <torusGeometry args={[ELBOW_BEND_MULT, 1.04, 10, 10, Math.PI / 2]} />
        <meshStandardMaterial
          metalness={0.58}
          roughness={0.26}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.016}
          roughnessMap={brushedMetal.roughnessMap}
          transparent={cutaway}
          opacity={cutaway ? 0.72 : 1}
        />
      </instancedMesh>

      <instancedMesh ref={flangeRef} args={[undefined, undefined, flanges.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 12]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.86}
          roughness={0.24}
          transparent={cutaway}
          opacity={cutaway ? 0.72 : 1}
        />
      </instancedMesh>

      {/* Ceiling escutcheon collar rings where vertical drops penetrate ceiling plenum */}
      <instancedMesh
        ref={escutcheonRef}
        args={[undefined, undefined, escutcheons.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 14]} />
        <meshStandardMaterial
          color="#E2E8F0"
          metalness={0.88}
          roughness={0.2}
          transparent={cutaway}
          opacity={cutaway ? 0.75 : 1}
        />
      </instancedMesh>

      <instancedMesh
        ref={trapezeBarRef}
        args={[undefined, undefined, trapezeBars.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#94A3B8"
          metalness={0.84}
          roughness={0.28}
          transparent={cutaway}
          opacity={cutaway ? 0.65 : 1}
        />
      </instancedMesh>

      <instancedMesh
        ref={trapezeRodRef}
        args={[undefined, undefined, trapezeRods.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 6]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.88}
          roughness={0.26}
          transparent={cutaway}
          opacity={cutaway ? 0.55 : 1}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * NFPA Safety Red (#DC2626) Fire Hydrant & Sprinkler Ring Main at Y = 4.45 m:
 * - Orthogonal perimeter ring + cross-main + riser from FPUMP-01 + drops to HYD-01..03
 * - Trapeze hanger clamps & threaded rods up to Y = 5.75 m
 * - Instanced overhead downward brass sprinkler heads along ring & cross-main
 */
function InstancedFirePiping({ cutaway }: { cutaway: boolean }) {
  const segRef = useRef<THREE.InstancedMesh>(null);
  const elbowRef = useRef<THREE.InstancedMesh>(null);
  const flangeRef = useRef<THREE.InstancedMesh>(null);
  const rodRef = useRef<THREE.InstancedMesh>(null);
  const clampRef = useRef<THREE.InstancedMesh>(null);
  const sprBodyRef = useRef<THREE.InstancedMesh>(null);
  const sprDeflectorRef = useRef<THREE.InstancedMesh>(null);

  const { segs, elbows, flanges, rods, clamps, sprBodies, sprDeflectors } = useMemo(() => {
    const built = buildOrthogonalPipeInstances(
      FACILITY_CONFIG.firePipes.map((p) => ({
        points: p.points,
        radius: p.radius,
        color: MEP_COLORS.firePipe,
      }))
    );

    const rodList: THREE.Matrix4[] = [];
    const clampList: THREE.Matrix4[] = [];
    const bodyList: THREE.Matrix4[] = [];
    const deflList: THREE.Matrix4[] = [];

    const addHanger = (x: number, y: number, z: number, r: number) => {
      const clampW = r * 2.5;
      clampList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion(),
          new THREE.Vector3(clampW, 0.06, clampW)
        )
      );
      if (z <= 36.2) {
        const rodH = ROOF_HANGER_TOP_Y - y;
        rodList.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, y + rodH / 2, z),
            new THREE.Quaternion(),
            new THREE.Vector3(0.018, rodH, 0.018)
          )
        );
      }
    };

    const addSprinkler = (x: number, y: number, z: number) => {
      // Pendant body drop
      bodyList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y - 0.14, z),
          new THREE.Quaternion(),
          new THREE.Vector3(0.04, 0.18, 0.04)
        )
      );
      // Brass deflector disk
      deflList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y - 0.24, z),
          new THREE.Quaternion(),
          new THREE.Vector3(0.11, 0.018, 0.11)
        )
      );
    };

    // East-West ring runs (Z=2.0, Z=35.2) and Cross-Main (Z=18.4)
    for (const z of [2.0, 18.4, 35.2]) {
      for (let x = 6; x <= 54; x += 6) {
        addSprinkler(x, 4.45, z);
        if (x % 12 === 6) addHanger(x, 4.45, z, z === 18.4 ? 0.065 : 0.085);
      }
    }
    // North-South side ring runs (X=2.0, X=58.0)
    for (const x of [2.0, 58.0]) {
      for (const z of [6.5, 13.0, 24.0, 30.5]) {
        addSprinkler(x, 4.45, z);
        addHanger(x, 4.45, z, 0.085);
      }
    }

    return {
      segs: built.segs,
      elbows: built.elbows,
      flanges: built.flanges,
      rods: rodList,
      clamps: clampList,
      sprBodies: bodyList,
      sprDeflectors: deflList,
    };
  }, []);

  useEffect(() => {
    fillMonoInstanced(segRef, segs.map((s) => s.matrix));
    fillMonoInstanced(elbowRef, elbows.map((e) => e.matrix));
    fillMonoInstanced(flangeRef, flanges);
    fillMonoInstanced(rodRef, rods);
    fillMonoInstanced(clampRef, clamps);
    fillMonoInstanced(sprBodyRef, sprBodies);
    fillMonoInstanced(sprDeflectorRef, sprDeflectors);
  }, [segs, elbows, flanges, rods, clamps, sprBodies, sprDeflectors]);

  return (
    <group name="nfpa-fire-piping">
      <instancedMesh ref={segRef} args={[undefined, undefined, segs.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial
          color={MEP_COLORS.firePipe}
          metalness={0.35}
          roughness={0.32}
          transparent={cutaway}
          opacity={cutaway ? 0.78 : 1}
        />
      </instancedMesh>
      <instancedMesh ref={elbowRef} args={[undefined, undefined, elbows.length]} frustumCulled={false}>
        <torusGeometry args={[ELBOW_BEND_MULT, 1.04, 10, 10, Math.PI / 2]} />
        <meshStandardMaterial
          color={MEP_COLORS.firePipe}
          metalness={0.4}
          roughness={0.3}
          transparent={cutaway}
          opacity={cutaway ? 0.78 : 1}
        />
      </instancedMesh>
      <instancedMesh ref={flangeRef} args={[undefined, undefined, flanges.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 12]} />
        <meshStandardMaterial
          color="#991B1B"
          metalness={0.55}
          roughness={0.32}
          transparent={cutaway}
          opacity={cutaway ? 0.78 : 1}
        />
      </instancedMesh>
      <instancedMesh ref={clampRef} args={[undefined, undefined, clamps.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#64748B"
          metalness={0.8}
          roughness={0.3}
          transparent={cutaway}
          opacity={cutaway ? 0.65 : 1}
        />
      </instancedMesh>
      <instancedMesh ref={rodRef} args={[undefined, undefined, rods.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 6]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.85}
          roughness={0.28}
          transparent={cutaway}
          opacity={cutaway ? 0.55 : 1}
        />
      </instancedMesh>
      {/* Overhead pendant sprinkler stems & brass deflector disks */}
      <instancedMesh
        ref={sprBodyRef}
        args={[undefined, undefined, sprBodies.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial
          color="#CBD5E1"
          metalness={0.85}
          roughness={0.22}
          transparent={cutaway}
          opacity={cutaway ? 0.85 : 1}
        />
      </instancedMesh>
      <instancedMesh
        ref={sprDeflectorRef}
        args={[undefined, undefined, sprDeflectors.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial
          color="#D97706"
          metalness={0.78}
          roughness={0.25}
          transparent={cutaway}
          opacity={cutaway ? 0.85 : 1}
        />
      </instancedMesh>
    </group>
  );
}

/** Raised concrete bay pads, painted curb/label strips, corner safety bollards, and Bay 4 HV safety fence. */
function UtilityCompoundBays() {
  const hazardTex = useMemo(() => getHazardStripeTexture(6, 1), []);
  const hazardFenceTex = useMemo(() => getHazardStripeTexture(10, 1), []);
  const hazardSideTex = useMemo(() => getHazardStripeTexture(1, 5), []);
  const treadplate = useMemo(() => getDiamondTreadplatePbr(4, 2), []);

  const bayLabelTexes = useMemo(
    () =>
      UTILITY_BAYS.map((bay) =>
        getLabelTexture(bay.label, bay.sublabel, {
          bg: '#0F172A',
          fg: '#FFFFFF',
          subFg: bay.accent === '#FACC15' ? '#FACC15' : '#E2E8F0',
          border: bay.accent,
          width: 448,
          height: 84,
          fontSize: 28,
          subFontSize: 16,
          radius: 8,
        })
      ),
    []
  );

  const hvGateSignTex = useMemo(
    () =>
      getLabelTexture('AWAS TEGANGAN TINGGI', 'KHUSUS PERSONEL BERWENANG', {
        bg: '#FACC15',
        fg: '#0F172A',
        subFg: '#991B1B',
        border: '#0F172A',
        width: 384,
        height: 92,
        fontSize: 24,
        subFontSize: 16,
        radius: 6,
      }),
    []
  );

  const postRef = useRef<THREE.InstancedMesh>(null);
  const collarRef = useRef<THREE.InstancedMesh>(null);
  const domeRef = useRef<THREE.InstancedMesh>(null);
  const fencePostRef = useRef<THREE.InstancedMesh>(null);

  const { bollardCoords, fencePosts } = useMemo(() => {
    const bCoords: [number, number][] = [];
    for (const bay of UTILITY_BAYS) {
      bCoords.push([bay.minX + 0.14, bay.minZ + 0.14]);
      bCoords.push([bay.maxX - 0.14, bay.minZ + 0.14]);
      bCoords.push([bay.minX + 0.14, bay.maxZ - 0.14]);
      bCoords.push([bay.maxX - 0.14, bay.maxZ - 0.14]);
    }

    // Perimeter wire-mesh safety fence posts around Bay 4 (X=47.4..58.6, Z=45.6..50.6)
    const fPosts: [number, number][] = [];
    const fxMin = 47.4;
    const fxMax = 58.6;
    const fzMin = MIN_Z;
    const fzMax = MAX_Z;
    for (const x of [fxMin, 49.6, 51.8, 54.0, 56.3, fxMax]) {
      fPosts.push([x, fzMin]);
    }
    // South face leaves lockable front gate opening X=50.8..52.8
    for (const x of [fxMin, 49.1, 50.8, 52.8, 54.7, 56.6, fxMax]) {
      fPosts.push([x, fzMax]);
    }
    for (const z of [47.25, 48.95]) {
      fPosts.push([fxMin, z]);
      fPosts.push([fxMax, z]);
    }
    return { bollardCoords: bCoords, fencePosts: fPosts };
  }, []);

  useEffect(() => {
    fillMonoInstanced(
      postRef,
      bollardCoords.map(([x, z]) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, 0.48, z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1)
        )
      )
    );
    fillMonoInstanced(
      collarRef,
      bollardCoords.map(([x, z]) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, 0.78, z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1)
        )
      )
    );
    fillMonoInstanced(
      domeRef,
      bollardCoords.map(([x, z]) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, 0.96, z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1)
        )
      )
    );
    fillMonoInstanced(
      fencePostRef,
      fencePosts.map(([x, z]) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, 1.15, z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1)
        )
      )
    );
  }, [bollardCoords, fencePosts]);

  return (
    <group name="utility-compound-bays">
      {/* 5 individual raised concrete bay pads (Bay 1, 2A, 2B, 3, 4) */}
      {UTILITY_BAYS.map((bay, idx) => {
        const w = bay.maxX - bay.minX;
        const d = bay.maxZ - bay.minZ;
        const cx = (bay.minX + bay.maxX) / 2;
        const cz = (bay.minZ + bay.maxZ) / 2;
        const stripW = Math.min(w - 0.5, 4.0);
        const stripD = stripW * (84 / 448);
        return (
          <group key={bay.id}>
            {/* Raised concrete slab */}
            <mesh position={[cx, PAD_HEIGHT / 2, cz]} receiveShadow>
              <boxGeometry args={[w, PAD_HEIGHT, d]} />
              <meshStandardMaterial
                color="#CBD5E1"
                bumpMap={treadplate.bumpMap}
                bumpScale={0.025}
                roughnessMap={treadplate.roughnessMap}
                roughness={0.78}
                metalness={0.14}
              />
            </mesh>
            {/* Accent curb edges on north & south edges */}
            <mesh position={[cx, PAD_HEIGHT + 0.008, bay.minZ + 0.08]}>
              <boxGeometry args={[w, 0.016, 0.16]} />
              <meshStandardMaterial color={bay.accent} roughness={0.45} />
            </mesh>
            <mesh position={[cx, PAD_HEIGHT + 0.008, bay.maxZ - 0.08]}>
              <boxGeometry args={[w, 0.016, 0.16]} />
              <meshStandardMaterial map={bay.id === 'bay-4' ? hazardFenceTex : hazardTex} roughness={0.55} />
            </mesh>
            {/* Bay painted floor label strip facing South overview */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, PAD_HEIGHT + 0.014, bay.maxZ - 0.52]}>
              <planeGeometry args={[stripW, stripD]} />
              <meshBasicMaterial map={bayLabelTexes[idx]} />
            </mesh>
            {/* Front low-profile steel curb sign facing North corridor */}
            <mesh position={[cx, PAD_HEIGHT + 0.18, bay.minZ + 0.04]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[Math.min(w - 0.6, 2.6), 0.36]} />
              <meshBasicMaterial map={bayLabelTexes[idx]} side={THREE.FrontSide} />
            </mesh>
          </group>
        );
      })}

      {/* Bay 4 Perimeter Wire-Mesh Safety Fence (X=47.4..58.6, Z=45.6..50.6) with yellow-black border & lockable gate */}
      <group name="bay-4-hv-fence">
        {/* Yellow-black hazard border around Bay 4 perimeter */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[53.0, 0.018, 45.42]}>
          <planeGeometry args={[11.6, 0.24]} />
          <meshStandardMaterial map={hazardFenceTex} roughness={0.6} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[53.0, 0.018, 50.78]}>
          <planeGeometry args={[11.6, 0.24]} />
          <meshStandardMaterial map={hazardFenceTex} roughness={0.6} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[47.22, 0.018, 48.1]}>
          <planeGeometry args={[0.24, 5.6]} />
          <meshStandardMaterial map={hazardSideTex} roughness={0.6} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[58.78, 0.018, 48.1]}>
          <planeGeometry args={[0.24, 5.6]} />
          <meshStandardMaterial map={hazardSideTex} roughness={0.6} />
        </mesh>

        {/* Wire-mesh fence panels: North, West, East, South-West, South-East */}
        {[
          { x: 53.0, z: MIN_Z, len: 11.2, rotY: 0 },
          { x: 47.4, z: 48.1, len: 5.0, rotY: Math.PI / 2 },
          { x: 58.6, z: 48.1, len: 5.0, rotY: Math.PI / 2 },
          { x: 49.1, z: MAX_Z, len: 3.4, rotY: 0 },
          { x: 55.7, z: MAX_Z, len: 5.8, rotY: 0 },
        ].map((pan, i) => (
          <group key={i} position={[pan.x, 0, pan.z]} rotation={[0, pan.rotY, 0]}>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[pan.len, 2.05, 0.025]} />
              <meshStandardMaterial
                color="#64748B"
                transparent
                opacity={0.28}
                roughness={0.55}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 2.18, 0]}>
              <boxGeometry args={[pan.len, 0.055, 0.055]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[pan.len, 0.04, 0.04]} />
              <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <boxGeometry args={[pan.len, 0.05, 0.05]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
            </mesh>
          </group>
        ))}

        {/* Lockable Double-Leaf Front Gate at X=50.8..52.8, Z=50.6 */}
        <group position={[51.8, 0, MAX_Z]}>
          {/* Left & right yellow-framed gate leaves */}
          {[-0.5, 0.5].map((gx, i) => (
            <group key={i} position={[gx, 1.15, 0]}>
              <mesh>
                <boxGeometry args={[0.94, 2.02, 0.03]} />
                <meshStandardMaterial
                  color="#475569"
                  transparent
                  opacity={0.32}
                  roughness={0.5}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[0, 1.0, 0]}>
                <boxGeometry args={[0.96, 0.06, 0.06]} />
                <meshStandardMaterial color="#FACC15" roughness={0.38} />
              </mesh>
              <mesh position={[0, -1.0, 0]}>
                <boxGeometry args={[0.96, 0.06, 0.06]} />
                <meshStandardMaterial color="#FACC15" roughness={0.38} />
              </mesh>
              <mesh position={[-0.47, 0, 0]}>
                <boxGeometry args={[0.06, 2.06, 0.06]} />
                <meshStandardMaterial color="#FACC15" roughness={0.38} />
              </mesh>
              <mesh position={[0.47, 0, 0]}>
                <boxGeometry args={[0.06, 2.06, 0.06]} />
                <meshStandardMaterial color="#FACC15" roughness={0.38} />
              </mesh>
            </group>
          ))}
          {/* Center metallic hasp & yellow padlock */}
          <mesh position={[0, 1.05, 0.06]}>
            <boxGeometry args={[0.16, 0.14, 0.06]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.96, 0.09]}>
            <boxGeometry args={[0.09, 0.11, 0.05]} />
            <meshStandardMaterial color="#EAB308" metalness={0.4} roughness={0.3} />
          </mesh>
          {/* Warning placard on HV gate */}
          <mesh position={[0, 1.56, 0.05]}>
            <planeGeometry args={[1.38, 0.34]} />
            <meshBasicMaterial map={hvGateSignTex} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* Instanced steel fence posts */}
        <instancedMesh
          ref={fencePostRef}
          args={[undefined, undefined, fencePosts.length]}
          frustumCulled={false}
        >
          <boxGeometry args={[0.075, 2.15, 0.075]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.4} />
        </instancedMesh>
      </group>

      {/* Instanced yellow corner safety bollards (NO castShadow for fast Mode Ringan) */}
      <instancedMesh ref={postRef} args={[undefined, undefined, bollardCoords.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.075, 0.075, 0.94, 10]} />
        <meshStandardMaterial color="#FACC15" roughness={0.35} metalness={0.25} />
      </instancedMesh>
      <instancedMesh ref={collarRef} args={[undefined, undefined, bollardCoords.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.079, 0.079, 0.13, 10]} />
        <meshStandardMaterial color="#1E293B" roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={domeRef} args={[undefined, undefined, bollardCoords.length]} frustumCulled={false}>
        <sphereGeometry args={[0.075, 8, 6]} />
        <meshStandardMaterial color="#FACC15" roughness={0.35} metalness={0.25} />
      </instancedMesh>
    </group>
  );
}

function TankLadder({ radius, height }: { radius: number; height: number }) {
  const rungs = Math.max(4, Math.floor(height / 0.38));
  return (
    <group position={[0, 0, radius + 0.08]}>
      <mesh position={[-0.18, height / 2, 0]}>
        <boxGeometry args={[0.035, height, 0.04]} />
        <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.32} />
      </mesh>
      <mesh position={[0.18, height / 2, 0]}>
        <boxGeometry args={[0.035, height, 0.04]} />
        <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.32} />
      </mesh>
      {Array.from({ length: rungs }).map((_, i) => (
        <mesh key={i} position={[0, 0.25 + i * 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, 0.36, 6]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
    </group>
  );
}

function EquipmentUnit({ unit }: { unit: UtilityEquipmentDef }) {
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const [sx, sz, sy] = unit.size;
  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);
  const treadplate = useMemo(() => getDiamondTreadplatePbr(3, 2), []);
  const hazardTex = useMemo(() => getHazardStripeTexture(4, 1), []);

  const labelTex = useMemo(
    () =>
      getLabelTexture(unit.label ?? unit.code, unit.subtitle ?? unit.code, {
        bg: 'rgba(15,23,42,0.9)',
        fg: '#FFFFFF',
        subFg: '#CBD5E1',
        width: 340,
        height: 92,
        fontSize: 28,
        subFontSize: 16,
        radius: 10,
      }),
    [unit.label, unit.subtitle, unit.code]
  );

  const fireTankBandTex = useMemo(
    () =>
      unit.kind === 'water_tank_fire'
        ? getLabelTexture('AIR PEMADAM', 'FIRE TANK · 50 m³', {
            bg: '#DC2626',
            fg: '#FFFFFF',
            subFg: '#FEE2E2',
            border: '#FFFFFF',
            width: 320,
            height: 88,
            fontSize: 30,
            subFontSize: 18,
            radius: 4,
          })
        : null,
    [unit.kind]
  );

  // Skip AHUs & LVMDP panel: rendered exclusively in HvacAndElectrical.tsx
  if (unit.kind === 'ahu' || unit.kind === 'panel') {
    return null;
  }

  const baseY = unit.kind === 'tps_bin' ? unit.position[1] : unit.position[1] + PAD_HEIGHT;
  const pos: [number, number, number] = [unit.position[0], baseY, unit.position[2]];

  const isTank =
    unit.kind === 'water_tank_raw' ||
    unit.kind === 'water_tank_ro' ||
    unit.kind === 'water_tank_fire';
  const labelW =
    unit.kind === 'tps_bin' ? 1.25 : isTank || unit.kind === 'fuel_tank' || unit.kind === 'fire_pump' ? 1.62 : 1.92;
  const labelH =
    unit.kind === 'tps_bin' ? 0.38 : isTank || unit.kind === 'fuel_tank' || unit.kind === 'fire_pump' ? 0.45 : 0.52;
  const labelZ =
    unit.kind === 'tps_bin'
      ? 0
      : unit.kind === 'water_tank_fire'
        ? 1.08
        : unit.kind === 'water_tank_raw'
          ? 1.04
          : unit.kind === 'water_tank_ro'
            ? 1.0
            : sz / 2 + 0.16;
  const labelY =
    unit.kind === 'tps_bin'
      ? sy + 0.45
      : isTank
        ? 0.88
        : unit.kind === 'boiler'
          ? 2.28
          : unit.kind === 'fuel_tank'
            ? 1.92
            : unit.kind === 'compressor'
              ? 2.08
              : unit.kind === 'chiller'
                ? 2.15
                : unit.kind === 'wtp'
                  ? 2.05
                  : unit.kind === 'fire_pump'
                    ? 2.25
                    : unit.kind === 'transformer'
                      ? 2.32
                      : unit.kind === 'genset'
                        ? 2.32
                        : Math.min(2.25, sy + 0.4);

  return (
    <group position={pos}>
      {unit.kind === 'boiler' && (
        <group>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[sx, 0.28, sz]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.76}
              roughness={0.38}
              bumpMap={treadplate.bumpMap}
              bumpScale={0.032}
              roughnessMap={treadplate.roughnessMap}
            />
          </mesh>
          {/* Main insulated horizontal boiler drum */}
          <mesh position={[0.08, 1.25, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.84, 0.84, sx * 0.78, 16]} />
            <meshStandardMaterial
              color={unit.color ?? '#475569'}
              metalness={0.72}
              roughness={0.32}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.024}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
          {/* Boiler stiffening rings */}
          {[-0.6, 0.1, 0.8].map((rx, i) => (
            <mesh key={i} position={[rx, 1.25, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.88, 0.88, 0.08, 16]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
            </mesh>
          ))}
          {/* Front burner unit (Safety Red) + control cabinet */}
          <mesh position={[-sx * 0.39, 1.25, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.66, 0.72, 0.26, 14]} />
            <meshStandardMaterial color="#DC2626" roughness={0.38} />
          </mesh>
          <mesh position={[-sx * 0.48, 1.18, 0.22]}>
            <boxGeometry args={[0.24, 0.52, 0.42]} />
            <meshStandardMaterial color="#1E293B" roughness={0.45} />
          </mesh>
          {/* Top steam header stub & safety relief valve */}
          <mesh position={[0, 2.15, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.42, 10]} />
            <meshStandardMaterial color="#EF4444" metalness={0.45} roughness={0.32} />
          </mesh>
          {/* Tall stainless chimney flue with conical rain cap */}
          <mesh position={[sx * 0.28, 3.05, -0.35]}>
            <cylinderGeometry args={[0.2, 0.24, 2.8, 12]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.85}
              roughness={0.26}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.02}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
          <mesh position={[sx * 0.28, 4.55, -0.35]}>
            <coneGeometry args={[0.32, 0.18, 12]} />
            <meshStandardMaterial color="#64748B" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      )}

      {unit.kind === 'fuel_tank' && (
        <group>
          {/* Raised concrete bundwall containment curb with hazard striping */}
          <mesh position={[0, 0.2, -0.92]}>
            <boxGeometry args={[1.44, 0.4, 0.14]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.2, 0.92]}>
            <boxGeometry args={[1.44, 0.4, 0.14]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
          <mesh position={[-0.65, 0.2, 0]}>
            <boxGeometry args={[0.14, 0.4, 1.72]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
          <mesh position={[0.65, 0.2, 0]}>
            <boxGeometry args={[0.14, 0.4, 1.72]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
          {/* Hazard stripe rim capping the 4 open bundwall containment curbs */}
          <mesh position={[0, 0.415, -0.92]}>
            <boxGeometry args={[1.46, 0.04, 0.16]} />
            <meshStandardMaterial map={hazardTex} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.415, 0.92]}>
            <boxGeometry args={[1.46, 0.04, 0.16]} />
            <meshStandardMaterial map={hazardTex} roughness={0.55} />
          </mesh>
          <mesh position={[-0.65, 0.415, 0]}>
            <boxGeometry args={[0.16, 0.04, 1.72]} />
            <meshStandardMaterial map={hazardTex} roughness={0.55} />
          </mesh>
          <mesh position={[0.65, 0.415, 0]}>
            <boxGeometry args={[0.16, 0.04, 1.72]} />
            <meshStandardMaterial map={hazardTex} roughness={0.55} />
          </mesh>
          {/* Double-wall steel containment floor */}
          <mesh position={[0, 0.05, 0]}>
            <boxGeometry args={[1.22, 0.1, 1.72]} />
            <meshStandardMaterial color="#475569" roughness={0.7} />
          </mesh>
          {/* Vertical cylindrical solar/gas fuel tank inside bundwall */}
          <mesh position={[0, 1.02, 0]} castShadow>
            <cylinderGeometry args={[0.48, 0.48, 1.56, 16]} />
            <meshStandardMaterial color={unit.color ?? '#B45309'} metalness={0.38} roughness={0.38} />
          </mesh>
          <mesh position={[0, 1.8, 0]}>
            <sphereGeometry args={[0.48, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={unit.color ?? '#B45309'} metalness={0.38} roughness={0.38} />
          </mesh>
          {/* Fill hatch, vent riser & sight gauge */}
          <mesh position={[0, 2.28, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.12, 10]} />
            <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.28, 2.22, -0.22]}>
            <cylinderGeometry args={[0.04, 0.04, 0.55, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.05, 0.5]}>
            <boxGeometry args={[0.08, 1.15, 0.04]} />
            <meshStandardMaterial color="#FACC15" roughness={0.4} />
          </mesh>
        </group>
      )}

      {unit.kind === 'compressor' && (
        <group>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[sx, 0.16, sz]} />
            <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.42} />
          </mesh>
          {/* Oil-free screw compressor enclosure */}
          <mesh position={[-0.78, 0.88, 0]} castShadow>
            <boxGeometry args={[sx * 0.44, 1.44, sz * 0.82]} />
            <meshStandardMaterial color={unit.color ?? '#2563EB'} metalness={0.35} roughness={0.38} />
          </mesh>
          <mesh position={[-0.78, 0.88, sz * 0.42]}>
            <boxGeometry args={[sx * 0.32, 0.9, 0.04]} />
            <meshStandardMaterial color="#1E293B" roughness={0.62} />
          </mesh>
          {/* Refrigerated air dryer cabinet */}
          <mesh position={[0.2, 0.72, 0]}>
            <boxGeometry args={[0.62, 1.12, sz * 0.7]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.42} roughness={0.36} />
          </mesh>
          <mesh position={[0.2, 0.95, sz * 0.36]}>
            <boxGeometry args={[0.42, 0.28, 0.03]} />
            <meshStandardMaterial color="#0284C7" roughness={0.35} />
          </mesh>
          {/* Vertical blue air receiver tank */}
          <mesh position={[1.05, 1.06, 0]} castShadow>
            <cylinderGeometry args={[0.44, 0.44, 1.8, 14]} />
            <meshStandardMaterial color="#1D4ED8" metalness={0.55} roughness={0.28} />
          </mesh>
          <mesh position={[1.05, 1.96, 0]}>
            <sphereGeometry args={[0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#1D4ED8" metalness={0.55} roughness={0.28} />
          </mesh>
          {/* Interconnecting yellow air line */}
          <mesh position={[0.62, 1.38, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 0.7, 8]} />
            <meshStandardMaterial color="#FACC15" metalness={0.4} roughness={0.3} />
          </mesh>
        </group>
      )}

      {unit.kind === 'chiller' && (
        <group>
          <mesh position={[0, 0.09, 0]}>
            <boxGeometry args={[sx, 0.18, sz]} />
            <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.42} />
          </mesh>
          {/* Main chiller cabinet */}
          <mesh position={[-0.48, 1.12, 0]} castShadow>
            <boxGeometry args={[sx * 0.66, sy * 0.86, sz * 0.84]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.38} roughness={0.38} />
          </mesh>
          <mesh position={[-0.48, 0.48, 0]}>
            <boxGeometry args={[sx * 0.67, 0.36, sz * 0.86]} />
            <meshStandardMaterial color={unit.color ?? '#059669'} roughness={0.4} />
          </mesh>
          {/* Side condenser louvers */}
          <mesh position={[-0.48, 1.24, sz * 0.43]}>
            <boxGeometry args={[sx * 0.56, 0.92, 0.04]} />
            <meshStandardMaterial color="#1E293B" roughness={0.62} />
          </mesh>
          {/* Dual top condenser fan shrouds & blades */}
          {[-1.08, 0.12].map((fx, i) => (
            <group key={i} position={[fx, sy * 0.93 + 0.16, 0]}>
              <mesh>
                <cylinderGeometry args={[0.52, 0.56, 0.16, 14]} />
                <meshStandardMaterial color="#1E293B" roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.085, 0]}>
                <cylinderGeometry args={[0.42, 0.42, 0.03, 12]} />
                <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
              </mesh>
            </group>
          ))}
          {/* Adjacent insulated glycol buffer tank */}
          <mesh position={[1.28, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.44, 0.44, 1.9, 14]} />
            <meshStandardMaterial
              color="#CBD5E1"
              metalness={0.78}
              roughness={0.28}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.02}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
          <mesh position={[1.28, 2.1, 0]}>
            <sphereGeometry args={[0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[1.28, 1.15, 0]}>
            <cylinderGeometry args={[0.455, 0.455, 0.16, 14]} />
            <meshStandardMaterial color="#10B981" roughness={0.35} />
          </mesh>
        </group>
      )}

      {unit.kind === 'water_tank_raw' && (
        <group>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.92, 0.94, 0.2, 16]} />
            <meshStandardMaterial color="#64748B" roughness={0.78} />
          </mesh>
          {/* FRP raw water tank 30 m³ */}
          <mesh position={[0, 1.62, 0]} castShadow>
            <cylinderGeometry args={[0.84, 0.84, 2.86, 18]} />
            <meshStandardMaterial color={unit.color ?? '#0369A1'} roughness={0.36} metalness={0.18} />
          </mesh>
          <mesh position={[0, 3.05, 0]}>
            <sphereGeometry args={[0.84, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={unit.color ?? '#0369A1'} roughness={0.36} metalness={0.18} />
          </mesh>
          {/* Reinforcing hoop ribs */}
          {[0.85, 1.62, 2.4].map((ry, i) => (
            <mesh key={i} position={[0, ry, 0]}>
              <cylinderGeometry args={[0.87, 0.87, 0.08, 18]} />
              <meshStandardMaterial color="#0C4A6E" roughness={0.45} />
            </mesh>
          ))}
          {/* Top manhole hatch */}
          <mesh position={[0, 3.9, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.14, 12]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.65} roughness={0.3} />
          </mesh>
          <TankLadder radius={0.85} height={3.05} />
        </group>
      )}

      {unit.kind === 'wtp' && (
        <group>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[sx, 0.24, sz]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.8}
              roughness={0.34}
              bumpMap={treadplate.bumpMap}
              bumpScale={0.03}
              roughnessMap={treadplate.roughnessMap}
            />
          </mesh>
          {/* Twin vertical multimedia/carbon vessels */}
          {[-0.86, -0.18].map((px, i) => (
            <mesh key={i} position={[px, 1.14, -0.22]} castShadow>
              <cylinderGeometry args={[0.28, 0.28, 1.82, 12]} />
              <meshStandardMaterial color="#0284C7" roughness={0.3} metalness={0.25} />
            </mesh>
          ))}
          {/* Twin vertical brushed stainless RO membrane vessels */}
          {[0.38, 0.72].map((px, i) => (
            <mesh key={i} position={[px, 1.16, -0.2]}>
              <cylinderGeometry args={[0.12, 0.12, 1.85, 12]} />
              <meshStandardMaterial
                color="#E2E8F0"
                metalness={0.88}
                roughness={0.2}
                bumpMap={brushedMetal.bumpMap}
                bumpScale={0.018}
                roughnessMap={brushedMetal.roughnessMap}
              />
            </mesh>
          ))}
          {/* Horizontal stainless UV sterilizer cylinder with blue status glow */}
          <mesh position={[0.2, 1.48, 0.42]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.13, 0.13, 1.18, 12]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.18} />
          </mesh>
          <mesh position={[0.2, 1.56, 0.56]}>
            <boxGeometry args={[0.28, 0.08, 0.04]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#0EA5E9"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
          {/* Control PLC cabinet */}
          <mesh position={[1.05, 1.0, 0.24]}>
            <boxGeometry args={[0.52, 1.45, 0.62]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.3} />
          </mesh>
        </group>
      )}

      {unit.kind === 'water_tank_ro' && (
        <group>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.88, 0.9, 0.2, 16]} />
            <meshStandardMaterial color="#64748B" roughness={0.78} />
          </mesh>
          {/* Food-grade brushed SUS 304 RO tank 20 m³ */}
          <mesh position={[0, 1.52, 0]} castShadow>
            <cylinderGeometry args={[0.8, 0.8, 2.66, 18]} />
            <meshStandardMaterial
              color={unit.color ?? '#CBD5E1'}
              metalness={0.88}
              roughness={0.22}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.022}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
          <mesh position={[0, 2.85, 0]}>
            <coneGeometry args={[0.82, 0.42, 18]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.86} roughness={0.24} />
          </mesh>
          {[0.8, 1.55, 2.3].map((ry, i) => (
            <mesh key={i} position={[0, ry, 0]}>
              <cylinderGeometry args={[0.825, 0.825, 0.06, 18]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, 1.55, 0]}>
            <cylinderGeometry args={[0.828, 0.828, 0.2, 18]} />
            <meshStandardMaterial color="#2563EB" roughness={0.38} />
          </mesh>
          <mesh position={[0, 3.24, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.14, 12]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.24} />
          </mesh>
          <TankLadder radius={0.81} height={2.82} />
        </group>
      )}

      {unit.kind === 'water_tank_fire' && (
        <group>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.96, 0.98, 0.2, 16]} />
            <meshStandardMaterial color="#64748B" roughness={0.78} />
          </mesh>
          {/* Large Fire Reserve Tank 50 m³ */}
          <mesh position={[0, 1.72, 0]} castShadow>
            <cylinderGeometry args={[0.88, 0.88, 3.06, 18]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.34} metalness={0.28} />
          </mesh>
          {/* Prominent NFPA Red bands */}
          <mesh position={[0, 1.85, 0]}>
            <cylinderGeometry args={[0.9, 0.9, 0.85, 18]} />
            <meshStandardMaterial color="#DC2626" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.9, 0.9, 0.24, 18]} />
            <meshStandardMaterial color="#DC2626" roughness={0.35} />
          </mesh>
          <mesh position={[0, 3.25, 0]}>
            <coneGeometry args={[0.9, 0.42, 18]} />
            <meshStandardMaterial color="#DC2626" roughness={0.36} />
          </mesh>
          {/* "AIR PEMADAM / FIRE TANK" sign on South face */}
          {fireTankBandTex && (
            <mesh position={[0, 1.85, 0.93]}>
              <planeGeometry args={[1.38, 0.38]} />
              <meshBasicMaterial map={fireTankBandTex} side={THREE.DoubleSide} />
            </mesh>
          )}
          {/* Suction pipe flange toward FPUMP-01 */}
          <mesh position={[0.98, 0.52, -0.3]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.45, 10]} />
            <meshStandardMaterial color="#DC2626" metalness={0.45} roughness={0.3} />
          </mesh>
          <TankLadder radius={0.89} height={3.2} />
        </group>
      )}

      {unit.kind === 'fire_pump' && (
        <group position={[-0.14, 0, 0]}>
          {/* Open-front red-trimmed Fire Pump House skid & canopy */}
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[1.18, 0.16, 1.66]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.76} />
          </mesh>
          {/* 4 red corner structural canopy columns */}
          {[
            [-0.52, -0.75],
            [0.52, -0.75],
            [-0.52, 0.75],
            [0.52, 0.75],
          ].map(([cx, cz], i) => (
            <mesh key={i} position={[cx, 1.08, cz]}>
              <boxGeometry args={[0.07, 1.92, 0.07]} />
              <meshStandardMaterial color="#DC2626" metalness={0.45} roughness={0.35} />
            </mesh>
          ))}
          {/* Sloped roof canopy with bold red fascia trim */}
          <mesh position={[0, 2.08, 0]} castShadow>
            <boxGeometry args={[1.32, 0.12, 1.84]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.42} metalness={0.28} />
          </mesh>
          <mesh position={[0, 2.08, 0.92]}>
            <boxGeometry args={[1.34, 0.18, 0.05]} />
            <meshStandardMaterial color="#DC2626" roughness={0.36} />
          </mesh>
          <mesh position={[0, 2.08, -0.92]}>
            <boxGeometry args={[1.34, 0.18, 0.05]} />
            <meshStandardMaterial color="#DC2626" roughness={0.36} />
          </mesh>
          {/* Back controller wall panel */}
          <mesh position={[0, 1.12, -0.68]}>
            <boxGeometry args={[0.92, 0.92, 0.14]} />
            <meshStandardMaterial color="#B91C1C" roughness={0.38} />
          </mesh>
          {/* Electric Main Fire Pump (red motor + casing) */}
          <mesh position={[-0.24, 0.42, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.56, 12]} />
            <meshStandardMaterial color="#DC2626" metalness={0.4} roughness={0.35} />
          </mesh>
          {/* Diesel Backup Pump (amber/orange engine block) */}
          <mesh position={[0.24, 0.46, 0.1]}>
            <boxGeometry args={[0.34, 0.46, 0.62]} />
            <meshStandardMaterial color="#D97706" roughness={0.42} metalness={0.28} />
          </mesh>
          {/* Vertical Jockey Pump (stainless/blue multistage) */}
          <mesh position={[0.0, 0.56, -0.25]}>
            <cylinderGeometry args={[0.09, 0.09, 0.78, 10]} />
            <meshStandardMaterial color="#2563EB" metalness={0.55} roughness={0.28} />
          </mesh>
          {/* Red discharge manifold header */}
          <mesh position={[0, 0.76, 0.42]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.88, 10]} />
            <meshStandardMaterial color="#DC2626" metalness={0.48} roughness={0.3} />
          </mesh>
        </group>
      )}

      {unit.kind === 'transformer' && (
        <group>
          {/* Concrete oil-catch containment plinth */}
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[sx, 0.24, sz]} />
            <meshStandardMaterial color="#64748B" roughness={0.82} />
          </mesh>
          {/* Main steel oil-cooled transformer tank */}
          <mesh position={[0, 1.08, 0]} castShadow>
            <boxGeometry args={[1.42, 1.66, 1.48]} />
            <meshStandardMaterial color={unit.color ?? '#475569'} metalness={0.62} roughness={0.36} />
          </mesh>
          {/* Cooling radiator fin banks on left & right sides */}
          {[-0.86, 0.86].map((sideX, sIdx) => (
            <group key={sIdx} position={[sideX, 1.06, 0]}>
              {[-0.48, -0.16, 0.16, 0.48].map((fz, i) => (
                <mesh key={i} position={[0, 0, fz]}>
                  <boxGeometry args={[0.26, 1.32, 0.09]} />
                  <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.36} />
                </mesh>
              ))}
            </group>
          ))}
          {/* Elevated cylindrical oil conservator tank */}
          <mesh position={[0.18, 2.24, -0.42]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.26, 0.26, 1.24, 14]} />
            <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.34} />
          </mesh>
          {/* 3 ceramic brown HV bushings on top */}
          {[-0.42, 0, 0.42].map((bx, i) => (
            <group key={i} position={[bx, 2.18, 0.28]}>
              <mesh>
                <cylinderGeometry args={[0.07, 0.1, 0.56, 10]} />
                <meshStandardMaterial color="#7C2D12" roughness={0.28} metalness={0.18} />
              </mesh>
              <mesh position={[0, 0.14, 0]}>
                <cylinderGeometry args={[0.12, 0.12, 0.05, 10]} />
                <meshStandardMaterial color="#9A3412" roughness={0.28} />
              </mesh>
              <mesh position={[0, 0.31, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.12, 8]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {unit.kind === 'electrical_panel' && (
        <group>
          {/* Steel plinth base */}
          <mesh position={[0, 0.09, 0]}>
            <boxGeometry args={[sx, 0.18, sz]} />
            <meshStandardMaterial color="#1E293B" roughness={0.6} />
          </mesh>
          {/* Main multi-bay LVMDP cabinet */}
          <mesh position={[0, sy / 2 + 0.06, 0]} castShadow>
            <boxGeometry args={[sx, sy - 0.12, sz]} />
            <meshStandardMaterial color="#64748B" metalness={0.5} roughness={0.38} />
          </mesh>
          {/* 4 hinged door bays with meter strips, handles & R/S/T indicator LEDs */}
          {[-0.96, -0.32, 0.32, 0.96].map((bx, i) => (
            <group key={i} position={[bx, sy * 0.54, sz / 2 + 0.02]}>
              <mesh>
                <boxGeometry args={[0.56, sy * 0.76, 0.03]} />
                <meshStandardMaterial color="#334155" metalness={0.46} roughness={0.42} />
              </mesh>
              <mesh position={[0, sy * 0.24, 0.02]}>
                <boxGeometry args={[0.38, 0.16, 0.015]} />
                <meshStandardMaterial color="#0F172A" roughness={0.3} />
              </mesh>
              <mesh position={[0.2, 0, 0.025]}>
                <boxGeometry args={[0.04, 0.2, 0.03]} />
                <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
              </mesh>
              {/* Subtle R/S/T status indicators */}
              {['#EF4444', '#FACC15', '#22C55E'].map((led, lIdx) => (
                <mesh key={lIdx} position={[-0.12 + lIdx * 0.12, sy * 0.35, 0.024]}>
                  <boxGeometry args={[0.045, 0.045, 0.02]} />
                  <meshStandardMaterial
                    color={led}
                    emissive={led}
                    emissiveIntensity={1.4}
                    toneMapped={false}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {unit.kind === 'genset' && (
        <group>
          {/* Heavy dark skid base */}
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[sx, 0.24, sz]} />
            <meshStandardMaterial color="#1E293B" metalness={0.62} roughness={0.48} />
          </mesh>
          {/* Acoustic enclosure hood */}
          <mesh position={[0, sy / 2 + 0.08, 0]} castShadow>
            <boxGeometry args={[sx * 0.96, sy - 0.14, sz * 0.92]} />
            <meshStandardMaterial color={unit.color ?? '#D97706'} roughness={0.4} metalness={0.25} />
          </mesh>
          {/* Side intake & radiator louvers */}
          <mesh position={[0, sy * 0.56, sz * 0.47]}>
            <boxGeometry args={[sx * 0.68, sy * 0.46, 0.04]} />
            <meshStandardMaterial color="#1E293B" roughness={0.65} />
          </mesh>
          <mesh position={[0, sy * 0.56, -sz * 0.47]}>
            <boxGeometry args={[sx * 0.68, sy * 0.46, 0.04]} />
            <meshStandardMaterial color="#1E293B" roughness={0.65} />
          </mesh>
          {/* AMF/ATS control window panel */}
          <mesh position={[-sx * 0.32, sy * 0.58, sz * 0.48]}>
            <boxGeometry args={[0.56, 0.44, 0.04]} />
            <meshStandardMaterial color="#0F172A" roughness={0.25} />
          </mesh>
          {/* Roof exhaust silencer + stack */}
          <mesh position={[-0.45, sy + 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.24, 0.24, 1.55, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.34} />
          </mesh>
          <mesh position={[-1.35, sy + 0.68, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.95, 10]} />
            <meshStandardMaterial color="#64748B" metalness={0.82} roughness={0.3} />
          </mesh>
        </group>
      )}

      {unit.kind === 'tps_bin' && (
        <group>
          <mesh position={[0, sy / 2, 0]} castShadow>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color={unit.color ?? '#16A34A'} roughness={0.48} metalness={0.12} />
          </mesh>
          <mesh position={[0, sy + 0.06, 0]}>
            <boxGeometry args={[sx + 0.06, 0.12, sz + 0.06]} />
            <meshStandardMaterial color="#1E293B" roughness={0.6} />
          </mesh>
        </group>
      )}

      {showLabels && (
        <mesh position={[0, labelY, labelZ]}>
          <planeGeometry args={[labelW, labelH]} />
          <meshBasicMaterial
            map={labelTex}
            transparent
            side={unit.kind === 'tps_bin' ? THREE.DoubleSide : THREE.FrontSide}
          />
        </mesh>
      )}
    </group>
  );
}

export function UtilitiesAndPipes() {
  const showUtilities = useBakeryStore((s) => s.layers.utilities);
  const showFirePiping = useBakeryStore((s) => s.layers.firePiping);
  const cutaway = useBakeryStore((s) => s.cutaway);

  return (
    <group name="utilities-and-pipes">
      <UtilityCompoundBays />
      {showUtilities && <InstancedOrthogonalPipes cutaway={cutaway} />}
      {showFirePiping && <InstancedFirePiping cutaway={cutaway} />}
      {FACILITY_CONFIG.equipmentUnits.map((unit) => (
        <EquipmentUnit key={unit.id} unit={unit} />
      ))}
    </group>
  );
}
