import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MEP_COLORS, UTILITY_PIPE_HEX } from '../../config/constants';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { UtilityEquipmentDef } from '../../types';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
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
const MIN_Z = -15.8;
const MAX_Z = -10.8;
const ROOF_HANGER_TOP_Y = 5.75;
const CEILING_ESCUTCHEON_Y = 3.5;

const UP_VEC = new THREE.Vector3(0, 1, 0);
const ELBOW_BEND_MULT = 1.35;

/**
 * Open-Air WET UTILITY PAD (X=13.8..32.2, Z=-15.8..-10.8):
 * Cooling Tower, Chiller, WTP & Fire Tank Farm strictly grouped on the West side,
 * >20 m away from Boiler Room & >32 m away from Trafo/LVMDP inside the dry enclosed building.
 */
const UTILITY_BAYS: BaySpec[] = [
  {
    id: 'bay-wet-cool',
    label: 'ZONA BASAH · COOLING',
    sublabel: 'COOLING TOWER & CHILLER',
    minX: 13.8,
    maxX: 21.8,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#059669',
  },
  {
    id: 'bay-wet-wtp',
    label: 'ZONA BASAH · WTP & HIDRAN',
    sublabel: 'SAND · CARBON · RO · UV · FIRE 50 m³',
    minX: 22.2,
    maxX: 32.2,
    minZ: MIN_Z,
    maxZ: MAX_Z,
    accent: '#0284C7',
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
      if (isVertical && pts[i].z >= 0.2 && pts[i].z <= 36.2) {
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
            // Skip outdoor pipe bridge spans north of building wall (Z < 0.2)
            if (hz < 0.2 || hz > 36.2) continue;
            const clampW = pipe.radius * 2.55;
            barList.push(
              new THREE.Matrix4().compose(
                new THREE.Vector3(hx, hy, hz),
                new THREE.Quaternion(),
                new THREE.Vector3(clampW, clampW * 0.45, clampW)
              )
            );
            if (hz >= 0.2 && hz <= 36.2) {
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
      // Pendant drop stem from fire main (Y=4.45m) down through 3.50m ceiling to 3.44m
      const dropLen = Math.max(0.18, y - 3.44);
      bodyList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y - dropLen * 0.5, z),
          new THREE.Quaternion(),
          new THREE.Vector3(0.036, dropLen, 0.036)
        )
      );
      // Brass deflector disk flush just below 3.50m cleanroom ceiling (Y=3.43m)
      deflList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, 3.43, z),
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

/** Raised concrete bay pads for Open-Air Wet Utility Zone (Cooling Tower, Chiller, WTP & Fire). */
function UtilityCompoundBays() {
  const hazardTex = useMemo(() => getHazardStripeTexture(6, 1), []);
  const treadplate = useMemo(() => getDiamondTreadplatePbr(4, 2), []);

  const bayLabelTexes = useMemo(
    () =>
      UTILITY_BAYS.map((bay) =>
        getLabelTexture(bay.label, bay.sublabel, {
          bg: '#0F172A',
          fg: '#FFFFFF',
          subFg: '#E2E8F0',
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

  const postRef = useRef<THREE.InstancedMesh>(null);
  const collarRef = useRef<THREE.InstancedMesh>(null);
  const domeRef = useRef<THREE.InstancedMesh>(null);

  const bollardCoords = useMemo(() => {
    const bCoords: [number, number][] = [];
    for (const bay of UTILITY_BAYS) {
      bCoords.push([bay.minX + 0.14, bay.minZ + 0.14]);
      bCoords.push([bay.maxX - 0.14, bay.minZ + 0.14]);
      bCoords.push([bay.minX + 0.14, bay.maxZ - 0.14]);
      bCoords.push([bay.maxX - 0.14, bay.maxZ - 0.14]);
    }
    return bCoords;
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
  }, [bollardCoords]);

  return (
    <group name="utility-compound-bays">
      {UTILITY_BAYS.map((bay, idx) => {
        const w = bay.maxX - bay.minX;
        const d = bay.maxZ - bay.minZ;
        const cx = (bay.minX + bay.maxX) / 2;
        const cz = (bay.minZ + bay.maxZ) / 2;
        const stripW = Math.min(w - 0.5, 4.4);
        const stripD = stripW * (84 / 448);
        return (
          <group key={bay.id}>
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
            <mesh position={[cx, PAD_HEIGHT + 0.008, bay.minZ + 0.08]}>
              <boxGeometry args={[w, 0.016, 0.16]} />
              <meshStandardMaterial color={bay.accent} roughness={0.45} />
            </mesh>
            <mesh position={[cx, PAD_HEIGHT + 0.008, bay.maxZ - 0.08]}>
              <boxGeometry args={[w, 0.016, 0.16]} />
              <meshStandardMaterial map={hazardTex} roughness={0.55} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, PAD_HEIGHT + 0.014, bay.maxZ - 0.52]}>
              <planeGeometry args={[stripW, stripD]} />
              <meshBasicMaterial map={bayLabelTexes[idx]} />
            </mesh>
          </group>
        );
      })}

      {/* Instanced yellow corner safety bollards */}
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

/**
 * Integrated Enclosed Utility & Engineering Building (X=35.8..70.0, Z=-16.4..-10.8)
 * Houses dry, hazardous & technical equipment in 2-hour fire-rated separated rooms under one roof:
 * 1. Ruang Boiler (35.8..42.2) — enclosed + combustion louvers + red fire door
 * 2. Ruang Kompresor (42.2..47.6) — enclosed dust-free + F5 filtered intake & exhaust louvers
 * 3A. Ruang Trafo 630 kVA (47.6..51.0) — HV oil pit + cross-vent louvers + warning sign
 * 3B. Ruang Panel LVMDP (51.0..54.0) — AC-cooled dust-free switchgear room
 * 3C. Ruang Genset 500 kVA (54.0..58.6) — acoustic room + radiator louver
 * 4. Office Maintenance (58.6..63.4) — glass window, desks, monitors, whiteboard, AC unit
 * 5. Workshop & Sparepart (63.4..70.0) — roll-up door, workbench, tool chest, racks, hoist
 */
function IntegratedUtilityEngineeringBuilding({ cutaway }: { cutaway: boolean }) {
  const hazardTex = useMemo(() => getHazardStripeTexture(3, 1), []);
  const masterSignTex = useMemo(
    () =>
      getLabelTexture(
        'GEDUNG UTILITAS & TEKNIK TERPADU',
        'BOILER · KOMPRESOR · TRAFO · LVMDP · GENSET · OFFICE MAINTENANCE · WORKSHOP',
        {
          bg: '#0F172A',
          fg: '#FACC15',
          subFg: '#E2E8F0',
          border: '#F59E0B',
          width: 1024,
          height: 112,
          fontSize: 34,
          subFontSize: 18,
        }
      ),
    []
  );
  const hvWarnTex = useMemo(
    () =>
      getLabelTexture('AWAS TEGANGAN TINGGI', 'KHUSUS PERSONEL BERWENANG', {
        bg: '#FACC15',
        fg: '#0F172A',
        subFg: '#991B1B',
        border: '#0F172A',
        width: 384,
        height: 92,
        fontSize: 23,
        subFontSize: 15,
      }),
    []
  );

  const roomSigns = useMemo(
    () => [
      {
        x: 39.0,
        w: 4.0,
        tex: getLabelTexture('RUANG BOILER', 'TAHAN API · VENTILASI', {
          bg: '#7F1D1D',
          fg: '#FFFFFF',
          subFg: '#FECACA',
          border: '#EF4444',
          width: 384,
          height: 84,
          fontSize: 26,
          subFontSize: 15,
        }),
      },
      {
        x: 44.9,
        w: 4.0,
        tex: getLabelTexture('RUANG KOMPRESOR', 'BEBAS DEBU · FILTER F5', {
          bg: '#1E3A8A',
          fg: '#FFFFFF',
          subFg: '#BFDBFE',
          border: '#3B82F6',
          width: 384,
          height: 84,
          fontSize: 24,
          subFontSize: 15,
        }),
      },
      {
        x: 50.8,
        w: 4.8,
        tex: getLabelTexture('RUANG TRAFO & LVMDP', '20 kV / 400 V · TERKUNCI', {
          bg: '#422006',
          fg: '#FACC15',
          subFg: '#FEF08A',
          border: '#F59E0B',
          width: 448,
          height: 84,
          fontSize: 24,
          subFontSize: 15,
        }),
      },
      {
        x: 56.3,
        w: 3.8,
        tex: getLabelTexture('RUANG GENSET', 'AKUSTIK · 500 kVA', {
          bg: '#78350F',
          fg: '#FFFFFF',
          subFg: '#FDE68A',
          border: '#D97706',
          width: 384,
          height: 84,
          fontSize: 25,
          subFontSize: 15,
        }),
      },
      {
        x: 61.0,
        w: 4.0,
        tex: getLabelTexture('OFFICE MAINTENANCE', 'CMMS & ENGINEERING', {
          bg: '#0C4A6E',
          fg: '#FFFFFF',
          subFg: '#BAE6FD',
          border: '#38BDF8',
          width: 384,
          height: 84,
          fontSize: 23,
          subFontSize: 15,
        }),
      },
      {
        x: 66.7,
        w: 4.4,
        tex: getLabelTexture('WORKSHOP & SPAREPART', 'BENGKEL TEKNIK', {
          bg: '#1E293B',
          fg: '#FACC15',
          subFg: '#E2E8F0',
          border: '#F59E0B',
          width: 448,
          height: 84,
          fontSize: 24,
          subFontSize: 15,
        }),
      },
    ],
    []
  );

  // Fire-rated internal partition wall X coordinates
  const partitions = [42.2, 47.6, 51.0, 54.0, 58.6, 63.4];
  const minX = 35.8;
  const maxX = 70.0;
  const width = maxX - minX;
  const cx = (minX + maxX) / 2;
  const minZ = -16.4;
  const maxZ = -10.8;
  const depth = maxZ - minZ;
  const cz = (minZ + maxZ) / 2;
  const wallH = 3.55;

  return (
    <group name="integrated-utility-engineering-building">
      {/* Raised Concrete Foundation Slab */}
      <mesh position={[cx, 0.08, cz]} receiveShadow>
        <boxGeometry args={[width, 0.16, depth]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
      </mesh>
      <mesh position={[cx, 0.168, maxZ - 0.08]}>
        <boxGeometry args={[width, 0.016, 0.16]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.5} />
      </mesh>

      {/* Rear (North) Exterior Solid Wall */}
      <mesh position={[cx, wallH / 2 + 0.16, minZ + 0.1]}>
        <boxGeometry args={[width, wallH, 0.2]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.55} />
      </mesh>
      {/* West & East Exterior End Walls */}
      {[minX + 0.1, maxX - 0.1].map((ex, i) => (
        <mesh key={i} position={[ex, wallH / 2 + 0.16, cz]}>
          <boxGeometry args={[0.2, wallH, depth]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.55} />
        </mesh>
      ))}

      {/* 2-Hour Fire-Rated Internal Concrete Partition Walls */}
      {partitions.map((px) => (
        <mesh key={px} position={[px, wallH / 2 + 0.16, cz]}>
          <boxGeometry args={[0.22, wallH, depth - 0.1]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.7} />
        </mesh>
      ))}

      {/* Front (South) Facade — low sill wall in cutaway mode so interiors read clearly, full enclosure when !cutaway */}
      {!cutaway ? (
        <group userData={{ dynamic: true }}>
          {/* Full-height enclosed South wall segments */}
          <mesh position={[cx, 1.94, maxZ - 0.1]}>
            <boxGeometry args={[width, 3.55, 0.18]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.55} />
          </mesh>
          {/* Dedicated Exterior Lockable Doors per Room */}
          {/* Boiler Red Fire-Rated Double Door */}
          <mesh position={[37.8, 1.24, maxZ - 0.01]}>
            <boxGeometry args={[1.6, 2.16, 0.06]} />
            <meshStandardMaterial color="#DC2626" roughness={0.42} metalness={0.25} />
          </mesh>
          {/* Compressor Sealed Dust-Proof Steel Door + Window */}
          <mesh position={[44.0, 1.24, maxZ - 0.01]}>
            <boxGeometry args={[1.2, 2.16, 0.06]} />
            <meshStandardMaterial color="#2563EB" roughness={0.42} metalness={0.25} />
          </mesh>
          {/* Trafo HV Locked Door */}
          <mesh position={[49.3, 1.24, maxZ - 0.01]}>
            <boxGeometry args={[1.3, 2.16, 0.06]} />
            <meshStandardMaterial color="#FACC15" roughness={0.4} metalness={0.25} />
          </mesh>
          {/* LVMDP Switchgear Door */}
          <mesh position={[52.5, 1.24, maxZ - 0.01]}>
            <boxGeometry args={[1.2, 2.16, 0.06]} />
            <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.3} />
          </mesh>
          {/* Genset Acoustic Double Door */}
          <mesh position={[56.3, 1.24, maxZ - 0.01]}>
            <boxGeometry args={[1.8, 2.16, 0.06]} />
            <meshStandardMaterial color="#D97706" roughness={0.42} metalness={0.25} />
          </mesh>
          {/* Office Maintenance Personnel Door + Glass Window */}
          <mesh position={[59.8, 1.18, maxZ - 0.01]}>
            <boxGeometry args={[0.92, 2.04, 0.06]} />
            <meshStandardMaterial color="#0284C7" roughness={0.38} metalness={0.2} />
          </mesh>
          <mesh position={[61.9, 1.65, maxZ]}>
            <boxGeometry args={[2.1, 1.35, 0.04]} />
            <meshStandardMaterial color="#0F172A" transparent opacity={0.48} roughness={0.14} metalness={0.45} />
          </mesh>
          {/* Workshop Openable Roll-Up Service Door */}
          <mesh position={[66.8, 1.48, maxZ - 0.01]}>
            <boxGeometry args={[3.2, 2.58, 0.08]} />
            <meshStandardMaterial color="#475569" metalness={0.62} roughness={0.38} />
          </mesh>

          {/* Ventilation Louvers (Boiler combustion, Compressor F5 dust-filter, Trafo cross-vent, Genset radiator) */}
          {[
            { x: 40.8, y: 2.35, w: 1.5, h: 0.72, color: '#334155' }, // Boiler combustion intake
            { x: 46.2, y: 2.2, w: 1.6, h: 0.85, color: '#1E3A8A' }, // Compressor F5 dust-filtered intake
            { x: 46.2, y: 1.0, w: 1.4, h: 0.52, color: '#1E3A8A' }, // Compressor lower intake
            { x: 49.3, y: 2.75, w: 1.8, h: 0.6, color: '#1E293B' }, // Trafo upper exhaust
            { x: 56.3, y: 2.72, w: 2.4, h: 0.72, color: '#1E293B' }, // Genset acoustic radiator discharge
          ].map((lv, i) => (
            <group key={i} position={[lv.x, lv.y, maxZ + 0.02]}>
              <mesh>
                <boxGeometry args={[lv.w, lv.h, 0.06]} />
                <meshStandardMaterial color={lv.color} roughness={0.5} metalness={0.45} />
              </mesh>
              <mesh position={[0, 0.08, 0.04]}>
                <boxGeometry args={[lv.w - 0.1, 0.04, 0.04]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.45} />
              </mesh>
              <mesh position={[0, -0.08, 0.04]}>
                <boxGeometry args={[lv.w - 0.1, 0.04, 0.04]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.45} />
              </mesh>
            </group>
          ))}

          {/* High-Voltage Warning Sign on Trafo / LVMDP doors */}
          <mesh position={[49.3, 1.58, maxZ + 0.04]}>
            <planeGeometry args={[1.18, 0.28]} />
            <meshBasicMaterial map={hvWarnTex} />
          </mesh>

          {/* Split AC Outdoor Unit for Office Maintenance */}
          <mesh position={[62.9, 2.35, maxZ + 0.18]}>
            <boxGeometry args={[0.72, 0.52, 0.28]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.42} />
          </mesh>

          {/* Closed Building Roof Slab (cutaway OFF only) */}
          <mesh position={[cx, 3.8, cz]}>
            <boxGeometry args={[width + 0.5, 0.18, depth + 0.4]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.42} />
          </mesh>
          <mesh position={[cx, 3.7, maxZ + 0.2]}>
            <boxGeometry args={[width + 0.54, 0.09, 0.1]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.38} />
          </mesh>

          {/* Boiler & Genset Roof Flue/Exhaust Stacks protruding above closed roof */}
          <mesh position={[38.2, 4.7, -14.2]}>
            <cylinderGeometry args={[0.2, 0.22, 1.8, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.32} />
          </mesh>
          <mesh position={[55.6, 4.5, -14.0]}>
            <cylinderGeometry args={[0.14, 0.16, 1.4, 10]} />
            <meshStandardMaterial color="#64748B" metalness={0.8} roughness={0.3} />
          </mesh>

          {/* Master Unified Building Header Signboard */}
          <group position={[cx, 4.38, maxZ + 0.12]}>
            <mesh>
              <boxGeometry args={[12.8, 0.96, 0.09]} />
              <meshStandardMaterial color="#0F172A" />
            </mesh>
            <mesh position={[0, 0, 0.052]}>
              <planeGeometry args={[12.5, 0.86]} />
              <meshBasicMaterial map={masterSignTex} />
            </mesh>
          </group>
        </group>
      ) : (
        /* Low front parapet curb in cutaway mode so every room's equipment & interior is 100% visible */
        <mesh position={[cx, 0.44, maxZ - 0.1]} userData={{ dynamic: true }}>
          <boxGeometry args={[width, 0.56, 0.16]} />
          <meshStandardMaterial color="#64748B" roughness={0.62} />
        </mesh>
      )}

      {/* Per-room crisp signboards on top of South wall / parapet edge */}
      {roomSigns.map((rs, i) => (
        <group key={i} position={[rs.x, cutaway ? 2.95 : 3.32, maxZ + 0.04]} userData={{ dynamic: true }}>
          <mesh>
            <boxGeometry args={[rs.w, 0.56, 0.05]} />
            <meshStandardMaterial color="#0F172A" />
          </mesh>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[rs.w - 0.1, 0.48]} />
            <meshBasicMaterial map={rs.tex} />
          </mesh>
        </group>
      ))}

      {/* Safety Bollards & Hazard Stripe at Workshop Roll-Up Door */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[66.8, 0.172, maxZ - 0.05]}>
        <planeGeometry args={[3.3, 0.36]} />
        <meshBasicMaterial map={hazardTex} />
      </mesh>
      {[64.95, 68.65].map((bx, i) => (
        <mesh key={i} position={[bx, 0.62, maxZ + 0.25]}>
          <cylinderGeometry args={[0.075, 0.075, 0.92, 10]} />
          <meshStandardMaterial color="#FACC15" roughness={0.38} metalness={0.22} />
        </mesh>
      ))}

      {/* Interior Props: Office Maintenance (X=58.6..63.4) */}
      <group position={[61.0, 0.16, -13.6]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <planeGeometry args={[4.5, 5.2]} />
          <meshStandardMaterial color="#E0F2FE" roughness={0.5} />
        </mesh>
        {/* Desk + Dual Monitors */}
        <mesh position={[-0.5, 0.38, -1.3]}>
          <boxGeometry args={[2.2, 0.72, 0.8]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.5} />
        </mesh>
        {[-0.85, -0.15].map((mx, i) => (
          <mesh key={i} position={[mx, 0.96, -1.5]}>
            <boxGeometry args={[0.52, 0.32, 0.04]} />
            <meshStandardMaterial color="#0F172A" emissive="#38BDF8" emissiveIntensity={0.35} />
          </mesh>
        ))}
        {/* Filing Cabinet & Whiteboard */}
        <mesh position={[1.55, 0.72, -1.4]}>
          <boxGeometry args={[0.72, 1.44, 0.56]} />
          <meshStandardMaterial color="#64748B" metalness={0.45} roughness={0.45} />
        </mesh>
        <mesh position={[-0.5, 1.48, -2.62]}>
          <boxGeometry args={[1.8, 0.9, 0.04]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
        </mesh>
      </group>

      {/* Interior Props: Workshop & Sparepart (X=63.4..70.0) */}
      <group position={[66.7, 0.16, -13.6]}>
        {/* Steel Workbench + Wood Top */}
        <mesh position={[-1.4, 0.46, -1.45]}>
          <boxGeometry args={[2.4, 0.92, 0.82]} />
          <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.45} />
        </mesh>
        <mesh position={[-1.4, 0.94, -1.45]}>
          <boxGeometry args={[2.46, 0.06, 0.88]} />
          <meshStandardMaterial color="#92400E" roughness={0.7} />
        </mesh>
        {/* Red Tool Chest */}
        <mesh position={[0.4, 0.5, -1.5]}>
          <boxGeometry args={[0.9, 1.0, 0.56]} />
          <meshStandardMaterial color="#DC2626" metalness={0.35} roughness={0.4} />
        </mesh>
        {/* Spare-part Shelving Rack */}
        <mesh position={[2.0, 1.08, -1.65]}>
          <boxGeometry args={[2.0, 2.16, 0.6]} />
          <meshStandardMaterial color="#1E3A8A" metalness={0.45} roughness={0.5} />
        </mesh>
        {/* Drill Press / Lathe */}
        <mesh position={[1.45, 0.78, 0.35]}>
          <boxGeometry args={[0.66, 1.56, 0.66]} />
          <meshStandardMaterial color="#0F766E" metalness={0.4} roughness={0.48} />
        </mesh>
        {/* Yellow Overhead Hoist I-Beam */}
        <mesh position={[0.1, 2.38, 0]}>
          <boxGeometry args={[0.2, 0.22, 4.4]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.5} roughness={0.38} />
        </mesh>
      </group>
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
          {/* Twin vertical FRP Sand Filter & Activated Carbon Filter vessels with multiport valves */}
          {[-0.86, -0.18].map((px, i) => (
            <group key={i} position={[px, 0, -0.22]}>
              <mesh position={[0, 1.14, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.28, 1.82, 12]} />
                <meshStandardMaterial color={i === 0 ? '#0284C7' : '#0369A1'} roughness={0.3} metalness={0.25} />
              </mesh>
              <mesh position={[0, 2.08, 0]}>
                <sphereGeometry args={[0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={i === 0 ? '#0284C7' : '#0369A1'} roughness={0.3} />
              </mesh>
              {/* Multiport top control valve */}
              <mesh position={[0, 2.38, 0]}>
                <boxGeometry args={[0.22, 0.16, 0.22]} />
                <meshStandardMaterial color="#1E293B" roughness={0.45} />
              </mesh>
            </group>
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
          {/* Chemical Dosing Tank (Chlorine / Antiscalant) + metering pump */}
          <mesh position={[-0.78, 0.62, 0.56]}>
            <cylinderGeometry args={[0.24, 0.24, 0.86, 12]} />
            <meshStandardMaterial color="#FACC15" roughness={0.38} />
          </mesh>
          <mesh position={[-0.78, 1.12, 0.56]}>
            <boxGeometry args={[0.16, 0.16, 0.16]} />
            <meshStandardMaterial color="#1E293B" roughness={0.45} />
          </mesh>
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
          {/* Interconnecting stainless feed manifold pipe */}
          <mesh position={[-0.1, 2.38, -0.22]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 1.68, 8]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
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
        <mesh position={[0, labelY, labelZ]} userData={{ dynamic: true }}>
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

const PIPE_RACK_RUNS = [
  { x: 19.5, startZ: -13.2, pipeY: 4.95, isBuilding: false }, // Refrigeration (CHL-01)
  { x: 28.0, startZ: -13.0, pipeY: 4.85, isBuilding: false }, // Water RO (TANK-RO)
  { x: 31.5, startZ: -14.4, pipeY: 4.45, isBuilding: false }, // Fire Main (FPUMP-01)
  { x: 38.2, startZ: -13.2, pipeY: 5.1, isBuilding: true }, // Steam (BOIL-01)
  { x: 44.9, startZ: -13.2, pipeY: 5.02, isBuilding: true }, // Compressed Air (CMP-01)
  { x: 52.5, startZ: -13.8, pipeY: 4.65, isBuilding: true }, // Cable Tray (MDP-01)
] as const;

/**
 * Full-span industrial galvanized steel overhead pipe rack supporting all 6 exterior utility runs
 * from the Utility Building / Wet Utility Pad (Z=-13.0..-14.4) continuously across the North
 * Logistics Road (Z=-10.3..-3.7, 4.20 m clear headroom) into the Production North Wall (Z=0.0).
 */
function NorthUtilityPipeBridge({ cutaway }: { cutaway: boolean }) {
  const clearanceTex = useMemo(
    () =>
      getLabelTexture('MAX 4.2 M', 'TINGGI BEBAS TRUK', {
        bg: '#FACC15',
        fg: '#0F172A',
        subFg: '#991B1B',
        border: '#0F172A',
        width: 256,
        height: 80,
        fontSize: 30,
        subFontSize: 16,
        radius: 6,
      }),
    []
  );

  return (
    <group name="north-utility-pipe-bridge">
      {/* Main east-west dual-chord pipe-rack bridge spine (Z=-10.3 & Z=-3.7, X=18.2..53.8) */}
      {[-10.3, -3.7].map((bz, idx) => (
        <group key={idx}>
          {/* Lower chord I-beam (4.20 m clear headroom below) */}
          <mesh position={[36.0, 4.28, bz]}>
            <boxGeometry args={[36.0, 0.16, 0.16]} />
            <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
          </mesh>
          {/* Upper tie chord */}
          <mesh position={[36.0, 5.22, bz]}>
            <boxGeometry args={[36.0, 0.12, 0.12]} />
            <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Clear headroom warning placards facing approaching trucks */}
      <mesh position={[18.18, 4.74, -8.55]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.6, 0.5]} />
        <meshBasicMaterial map={clearanceTex} />
      </mesh>
      <mesh position={[53.82, 4.74, -5.45]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.6, 0.5]} />
        <meshBasicMaterial map={clearanceTex} />
      </mesh>

      {/* Per-run full-span steel pipe-rack runway (startZ -> Z=0.0 Production North Wall) */}
      {PIPE_RACK_RUNS.map((run) => {
        const railY = run.pipeY - 0.12;
        const spanLen = -run.startZ;
        const midZ = run.startZ * 0.5;
        const sleeperZs: number[] = [];
        for (let z = run.startZ + 0.5; z <= -0.35; z += 1.8) {
          sleeperZs.push(Number(z.toFixed(2)));
        }
        const hangerH = Math.max(0.12, railY - 4.28);
        const hangerMidY = 4.28 + hangerH * 0.5;

        return (
          <group key={run.x} position={[run.x, 0, 0]}>
            {/* Twin portal H-frame columns at Z=-10.3 and Z=-3.7 (inner road span remains Z=-10.11..-3.89) */}
            {[-10.3, -3.7].map((bz, bIdx) => (
              <group key={bIdx} position={[0, 0, bz]}>
                {[-0.34, 0.34].map((xOff, lIdx) => (
                  <group key={lIdx} position={[xOff, 0, 0]}>
                    {/* Concrete pedestal (<=0.38 m deep so zero intrusion into road lanes) */}
                    <mesh position={[0, 0.12, 0]}>
                      <boxGeometry args={[0.3, 0.24, 0.38]} />
                      <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
                    </mesh>
                    {/* Main galvanized H-column leg */}
                    <mesh position={[0, 2.73, 0]}>
                      <boxGeometry args={[0.14, 4.98, 0.14]} />
                      <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.34} />
                    </mesh>
                    {/* Yellow safety bumper sleeve near road level */}
                    <mesh position={[0, 0.66, 0]}>
                      <boxGeometry args={[0.165, 0.78, 0.165]} />
                      <meshStandardMaterial color="#FACC15" roughness={0.38} metalness={0.18} />
                    </mesh>
                  </group>
                ))}
                {/* Cross-tie beams linking twin legs at lower & upper chords */}
                <mesh position={[0, 4.28, 0]}>
                  <boxGeometry args={[0.84, 0.14, 0.14]} />
                  <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.34} />
                </mesh>
                <mesh position={[0, 5.22, 0]}>
                  <boxGeometry args={[0.84, 0.12, 0.12]} />
                  <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.34} />
                </mesh>
                {/* 45-degree knee braces stiffening portal corners */}
                <mesh position={[-0.22, 4.02, 0]} rotation={[0, 0, -Math.PI / 4]}>
                  <boxGeometry args={[0.07, 0.56, 0.08]} />
                  <meshStandardMaterial color="#64748B" metalness={0.75} roughness={0.34} />
                </mesh>
                <mesh position={[0.22, 4.02, 0]} rotation={[0, 0, Math.PI / 4]}>
                  <boxGeometry args={[0.07, 0.56, 0.08]} />
                  <meshStandardMaterial color="#64748B" metalness={0.75} roughness={0.34} />
                </mesh>
              </group>
            ))}

            {/* Continuous twin longitudinal steel C-channel rails from utility origin -> Production North Wall (Z=0.0) */}
            {[-0.34, 0.34].map((xOff, rIdx) => (
              <mesh key={rIdx} position={[xOff, railY, midZ]}>
                <boxGeometry args={[0.1, 0.12, spanLen]} />
                <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
              </mesh>
            ))}

            {/* Cross-beam pipe sleepers & central U-bolt saddle blocks every ~1.8 m */}
            {sleeperZs.map((sz) => (
              <group key={sz} position={[0, 0, sz]}>
                <mesh position={[0, railY - 0.02, 0]}>
                  <boxGeometry args={[0.8, 0.08, 0.08]} />
                  <meshStandardMaterial color="#475569" metalness={0.76} roughness={0.34} />
                </mesh>
                {/* Pipe saddle cushion / clamp block directly under pipe centerline */}
                <mesh position={[0, run.pipeY - 0.06, 0]}>
                  <boxGeometry args={[0.22, 0.08, 0.14]} />
                  <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.36} />
                </mesh>
              </group>
            ))}

            {/* Vertical truss hanger struts linking Y=4.28 chord to runway rails at Z=-10.3, -7.0, -3.7 */}
            {[-10.3, -7.0, -3.7].map((hz) => (
              <group key={hz} position={[0, 0, hz]}>
                {[-0.34, 0.34].map((xOff, hIdx) => (
                  <mesh key={hIdx} position={[xOff, hangerMidY, 0]}>
                    <boxGeometry args={[0.07, hangerH, 0.07]} />
                    <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
                  </mesh>
                ))}
              </group>
            ))}

            {/* Utility-side riser stanchion / roof-penetration collar */}
            {run.isBuilding ? (
              <group>
                {/* Front utility-wall stanchion posts anchored cleanly down to foundation slab (Z=-11.0) */}
                {[-0.34, 0.34].map((xOff, pIdx) => (
                  <mesh key={pIdx} position={[xOff, railY * 0.5, -11.0]}>
                    <boxGeometry args={[0.09, railY, 0.09]} />
                    <meshStandardMaterial color="#475569" metalness={0.76} roughness={0.34} />
                  </mesh>
                ))}
                {/* Steel roof-penetration flange collar (visible when utility building roof is closed) */}
                {!cutaway && (
                  <group userData={{ dynamic: true }}>
                    <mesh position={[0, 3.9, run.startZ]}>
                      <boxGeometry args={[0.62, 0.14, 0.62]} />
                      <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.36} />
                    </mesh>
                    {[-0.34, 0.34].map((xOff, pIdx) => (
                      <mesh
                        key={pIdx}
                        position={[xOff, 3.85 + (railY - 3.85) * 0.5, run.startZ]}
                      >
                        <boxGeometry args={[0.09, Math.max(0.2, railY - 3.85), 0.09]} />
                        <meshStandardMaterial color="#475569" metalness={0.76} roughness={0.34} />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            ) : (
              /* Open-air wet-pad riser guide stanchion anchored down to concrete pad (Y=0.1) */
              <group position={[0, 0, run.startZ + 0.35]}>
                {[-0.34, 0.34].map((xOff, pIdx) => (
                  <mesh key={pIdx} position={[xOff, 0.1 + (railY - 0.1) * 0.5, 0]}>
                    <boxGeometry args={[0.09, Math.max(0.2, railY - 0.1), 0.09]} />
                    <meshStandardMaterial color="#475569" metalness={0.76} roughness={0.34} />
                  </mesh>
                ))}
                <mesh position={[0, railY * 0.5, 0]}>
                  <boxGeometry args={[0.78, 0.07, 0.08]} />
                  <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
                </mesh>
              </group>
            )}

            {/* Production Building North Wall anchor backing plate, gussets & penetration collar (Z=0.0) */}
            <group position={[0, run.pipeY, -0.14]}>
              <mesh position={[0, -0.06, 0.08]}>
                <boxGeometry args={[0.96, 0.55, 0.06]} />
                <meshStandardMaterial color="#475569" metalness={0.76} roughness={0.34} />
              </mesh>
              <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.2, 0.2, 0.14, 12]} />
                <meshStandardMaterial color="#334155" metalness={0.74} roughness={0.36} />
              </mesh>
              {[-0.34, 0.34].map((xOff, gIdx) => (
                <mesh key={gIdx} position={[xOff, -0.26, -0.16]} rotation={[Math.PI / 4, 0, 0]}>
                  <boxGeometry args={[0.08, 0.42, 0.08]} />
                  <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}
    </group>
  );
}

export function UtilitiesAndPipes() {
  const showUtilities = useBakeryStore((s) => s.layers.utilities);
  const showFirePiping = useBakeryStore((s) => s.layers.firePiping);
  const cutaway = useBakeryStore((s) => s.cutaway);

  return (
    <group name="utilities-and-pipes">
      <StaticMeshBatcher name="batched-utilities">
        <UtilityCompoundBays />
        <IntegratedUtilityEngineeringBuilding cutaway={cutaway} />
        <NorthUtilityPipeBridge cutaway={cutaway} />
        {FACILITY_CONFIG.equipmentUnits.map((unit) => (
          <EquipmentUnit key={unit.id} unit={unit} />
        ))}
      </StaticMeshBatcher>
      {showUtilities && <InstancedOrthogonalPipes cutaway={cutaway} />}
      {showFirePiping && <InstancedFirePiping cutaway={cutaway} />}
    </group>
  );
}
