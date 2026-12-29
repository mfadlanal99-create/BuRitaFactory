import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACTORY_DIMENSIONS, UTILITY_PIPE_HEX } from '../../config/constants';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { UtilityEquipmentDef } from '../../types';
import { getBrushedMetalPbr, getDiamondTreadplatePbr } from '../pbrTextures';
import { getLabelTexture } from './sceneTextures';

interface ColoredMatrix {
  matrix: THREE.Matrix4;
  color: string;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const ELBOW_BEND_MULT = 1.35;

/**
 * 100% Orthogonal GMP Industrial Overhead Pipe Rack renderer:
 * - Straight cylinder pipe runs (trimmed at 90° corners)
 * - Swept 90° metallic torus elbows at every 90° direction turn
 * - Machined vertical drop flanges & T-junction collars
 * - Shared stainless steel trapeze pipe-rack hangers (C-channel crossbars + dual vertical threaded rods)
 * Batched into 5 InstancedMeshes total.
 */
function InstancedOrthogonalPipes({ cutaway }: { cutaway: boolean }) {
  const segRef = useRef<THREE.InstancedMesh>(null);
  const elbowRef = useRef<THREE.InstancedMesh>(null);
  const flangeRef = useRef<THREE.InstancedMesh>(null);
  const trapezeBarRef = useRef<THREE.InstancedMesh>(null);
  const trapezeRodRef = useRef<THREE.InstancedMesh>(null);

  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);

  const { segs, elbows, flanges, trapezeBars, trapezeRods } = useMemo(() => {
    const sList: ColoredMatrix[] = [];
    const eList: ColoredMatrix[] = [];
    const fList: THREE.Matrix4[] = [];
    const barList: THREE.Matrix4[] = [];
    const rodList: THREE.Matrix4[] = [];

    const topY = cutaway ? 4.18 : FACTORY_DIMENSIONS.hallHeight;
    const dummyPos = new THREE.Vector3();
    const dummyQuat = new THREE.Quaternion();
    const dummyScale = new THREE.Vector3();

    const makeAlignedCyl = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      radius: number
    ): THREE.Matrix4 => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      dummyPos.addVectors(a, b).multiplyScalar(0.5);
      dir.normalize();
      dummyQuat.setFromUnitVectors(UP_VEC, dir);
      dummyScale.set(radius, len, radius);
      return new THREE.Matrix4().compose(dummyPos, dummyQuat, dummyScale);
    };

    for (const pipe of FACILITY_CONFIG.utilityPipes) {
      const color = UTILITY_PIPE_HEX[pipe.utility];
      const pts = pipe.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const bendR = pipe.radius * ELBOW_BEND_MULT;

      // Determine which interior vertices are 90° elbows
      const isCorner: boolean[] = pts.map((_, idx) => {
        if (idx === 0 || idx === pts.length - 1) return false;
        const dIn = new THREE.Vector3().subVectors(pts[idx], pts[idx - 1]).normalize();
        const dOut = new THREE.Vector3().subVectors(pts[idx + 1], pts[idx]).normalize();
        return Math.abs(dIn.dot(dOut)) < 0.9;
      });

      // 1. Straight orthogonal pipe segments (trimmed at 90° corners so torus elbows join flush)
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
          sList.push({ matrix: makeAlignedCyl(a, b, pipe.radius), color });
        }

        // Add subtle machined flange collars at start/end of vertical drops & T-branch starts
        const isVertical = Math.abs(dir.y) > 0.9;
        if (i === 0) {
          const flPos = pts[0].clone();
          dummyQuat.setFromUnitVectors(UP_VEC, dir);
          const flRad = isVertical ? pipe.radius * 1.95 : pipe.radius * 1.48;
          const flH = isVertical ? 0.055 : 0.08;
          fList.push(
            new THREE.Matrix4().compose(flPos, dummyQuat, new THREE.Vector3(flRad, flH, flRad))
          );
        }
        if (i === pts.length - 2) {
          const flPos = pts[pts.length - 1].clone();
          dummyQuat.setFromUnitVectors(UP_VEC, dir);
          const flRad = isVertical ? pipe.radius * 1.95 : pipe.radius * 1.48;
          const flH = isVertical ? 0.055 : 0.08;
          fList.push(
            new THREE.Matrix4().compose(flPos, dummyQuat, new THREE.Vector3(flRad, flH, flRad))
          );
        }

        // Individual ceiling hanger rods along North-South branch runs (not on Main Spine Z=18.6 or South Header Z=35.0..35.6)
        const isHorizontal = Math.abs(dir.y) < 0.1;
        const avgZ = (pts[i].z + pts[i + 1].z) / 2;
        const avgY = (pts[i].y + pts[i + 1].y) / 2;
        const onSharedRack =
          Math.abs(avgZ - 18.6) < 0.25 || (avgZ >= 34.8 && avgZ <= 35.8 && Math.abs(dir.x) > 0.9);
        if (isHorizontal && !onSharedRack && totalLen >= 3.2 && avgY >= 2.8 && avgY < topY - 0.2) {
          const count = Math.max(1, Math.floor(totalLen / 5.5));
          for (let k = 1; k <= count; k++) {
            const t = k / (count + 1);
            const hx = pts[i].x + (pts[i + 1].x - pts[i].x) * t;
            const hy = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
            const hz = pts[i].z + (pts[i + 1].z - pts[i].z) * t;
            // Clamp collar around pipe
            const clampW = pipe.radius * 2.55;
            barList.push(
              new THREE.Matrix4().compose(
                new THREE.Vector3(hx, hy, hz),
                new THREE.Quaternion(),
                new THREE.Vector3(clampW, clampW * 0.45, clampW)
              )
            );
            // Single threaded drop rod up to ceiling
            const rodH = Math.max(0.25, topY - hy);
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

      // 2. Crisp 90° Torus Elbow Fittings at every interior corner
      for (let i = 1; i < pts.length - 1; i++) {
        if (!isCorner[i]) continue;
        const dIn = new THREE.Vector3().subVectors(pts[i], pts[i - 1]).normalize();
        const dOut = new THREE.Vector3().subVectors(pts[i + 1], pts[i]).normalize();

        // TorusGeometry(ELBOW_BEND_MULT, 1.04, ..., Math.PI/2) starts at (+R,0,0) with tangent (0,+1,0)
        // Center C = P - dIn * bendR + dOut * bendR; basis X = -dOut, Y = dIn, Z = X x Y
        const xAxis = dOut.clone().negate();
        const yAxis = dIn.clone();
        const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
        const center = pts[i]
          .clone()
          .addScaledVector(dIn, -bendR)
          .addScaledVector(dOut, bendR);

        const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
        basis.setPosition(center);
        basis.scale(new THREE.Vector3(pipe.radius, pipe.radius, pipe.radius));
        eList.push({ matrix: basis, color });

        // Twin stainless elbow coupling collars at the two ends of each 90° bend
        const cInPos = pts[i].clone().addScaledVector(dIn, -bendR);
        dummyQuat.setFromUnitVectors(UP_VEC, dIn);
        fList.push(
          new THREE.Matrix4().compose(
            cInPos,
            dummyQuat,
            new THREE.Vector3(pipe.radius * 1.28, 0.045, pipe.radius * 1.28)
          )
        );
        const cOutPos = pts[i].clone().addScaledVector(dOut, bendR);
        dummyQuat.setFromUnitVectors(UP_VEC, dOut);
        fList.push(
          new THREE.Matrix4().compose(
            cOutPos,
            dummyQuat,
            new THREE.Vector3(pipe.radius * 1.28, 0.045, pipe.radius * 1.28)
          )
        );
      }
    }

    // 3. Shared Stainless Steel Trapeze Pipe-Rack Hangers along Main Spine (Z=18.6, Air Y=3.30)
    const spineXs = [21.0, 26.5, 32.0, 39.5, 44.5, 47.5];
    for (const sx of spineXs) {
      const barY = 3.17;
      const rodH = Math.max(0.3, topY - barY);
      // C-channel horizontal crossbar spanning Z = 18.34..18.86
      barList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(sx, barY, 18.6),
          new THREE.Quaternion(),
          new THREE.Vector3(0.065, 0.055, 0.56)
        )
      );
      // Pipe U-clamp saddle on Air pipe
      barList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(sx, 3.3, 18.6),
          new THREE.Quaternion(),
          new THREE.Vector3(0.05, 0.21, 0.21)
        )
      );
      // Dual vertical threaded drop rods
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

    // 4. Shared Multi-Tier Stainless Trapeze Pipe-Rack Hangers along South Header (Z=35.0..35.6)
    // Supports Water (Y=3.00 @ Z=35.6), Refrigeration (Y=3.15 @ Z=35.0), and Steam (Y=3.45 @ Z=35.4)
    const southXs = [11.5, 17.5, 23.0, 28.5, 34.0, 39.5, 45.0, 50.5, 54.0];
    for (const sx of southXs) {
      const lowerBarY = 2.88;
      const rodH = Math.max(0.35, topY - lowerBarY);
      // Lower C-channel crossbar spanning Z = 34.78..35.82 (1.04m)
      barList.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(sx, lowerBarY, 35.3),
          new THREE.Quaternion(),
          new THREE.Vector3(0.07, 0.06, 1.06)
        )
      );
      // Upper tier C-channel crossbar where Steam header runs (X = 17.5..35.2)
      if (sx >= 17.0 && sx <= 35.0) {
        barList.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(sx, 3.31, 35.3),
            new THREE.Quaternion(),
            new THREE.Vector3(0.065, 0.055, 1.06)
          )
        );
      }
      // Dual vertical threaded drop rods at Z = 34.82 & Z = 35.78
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
      segs: sList,
      elbows: eList,
      flanges: fList,
      trapezeBars: barList,
      trapezeRods: rodList,
    };
  }, [cutaway]);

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

    const fillMono = (ref: React.RefObject<THREE.InstancedMesh | null>, list: THREE.Matrix4[]) => {
      if (!ref.current) return;
      list.forEach((m, i) => ref.current!.setMatrixAt(i, m));
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    };

    fillMono(flangeRef, flanges);
    fillMono(trapezeBarRef, trapezeBars);
    fillMono(trapezeRodRef, trapezeRods);
  }, [segs, elbows, flanges, trapezeBars, trapezeRods]);

  return (
    <group name="orthogonal-pipe-rack">
      {/* Straight orthogonal pipe segments */}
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

      {/* Crisp 90° swept metallic elbow fittings */}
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

      {/* Machined stainless steel drop flanges & coupling collars */}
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

      {/* Shared stainless steel trapeze C-channel crossbars & pipe clamps */}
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

      {/* Dual vertical threaded drop rods */}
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

function EquipmentUnit({ unit, cutaway }: { unit: UtilityEquipmentDef; cutaway: boolean }) {
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const [sx, sz, sy] = unit.size;
  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);
  const treadplate = useMemo(() => getDiamondTreadplatePbr(3, 2), []);
  const labelTex = useMemo(
    () =>
      getLabelTexture(unit.label ?? unit.code, unit.code, {
        bg: 'rgba(15,23,42,0.88)',
        fg: '#FFFFFF',
        subFg: '#CBD5E1',
        width: 320,
        height: 96,
        fontSize: 30,
        subFontSize: 20,
        radius: 10,
      }),
    [unit.label, unit.code]
  );

  if (unit.kind === 'ahu' && cutaway) {
    return null;
  }

  return (
    <group position={unit.position}>
      {unit.kind === 'boiler' && (
        <group>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[sx, 0.28, sz]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.76}
              roughness={0.38}
              bumpMap={treadplate.bumpMap}
              bumpScale={0.034}
              roughnessMap={treadplate.roughnessMap}
            />
          </mesh>
          <mesh position={[0, 1.25, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.88, 0.88, sx * 0.84, 16]} />
            <meshStandardMaterial
              color={unit.color ?? '#475569'}
              metalness={0.72}
              roughness={0.32}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.024}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
          <mesh position={[-sx * 0.42, 1.25, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.78, 0.78, 0.22, 14]} />
            <meshStandardMaterial color="#DC2626" roughness={0.4} />
          </mesh>
          <mesh position={[sx * 0.28, 2.9, -0.35]}>
            <cylinderGeometry args={[0.2, 0.24, 2.8, 12]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.85}
              roughness={0.28}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.022}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
        </group>
      )}

      {unit.kind === 'compressor' && (
        <group>
          <mesh position={[-0.45, 0.75, 0]} castShadow>
            <boxGeometry args={[sx * 0.56, 1.5, sz * 0.85]} />
            <meshStandardMaterial color={unit.color ?? '#2563EB'} metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[0.78, 1.05, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.42, 1.9, 12]} />
            <meshStandardMaterial color="#1D4ED8" metalness={0.55} roughness={0.3} />
          </mesh>
          <mesh position={[0.78, 2.0, 0]}>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color="#1D4ED8" metalness={0.55} roughness={0.3} />
          </mesh>
        </group>
      )}

      {unit.kind === 'chiller' && (
        <group>
          <mesh position={[0, sy / 2, 0]} castShadow>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, sy * 0.2, 0]}>
            <boxGeometry args={[sx + 0.04, 0.45, sz + 0.04]} />
            <meshStandardMaterial color={unit.color ?? '#059669'} roughness={0.4} />
          </mesh>
          {[-0.9, 0.9].map((fx, i) => (
            <mesh key={i} position={[fx, sy + 0.06, 0]}>
              <cylinderGeometry args={[0.58, 0.62, 0.14, 14]} />
              <meshStandardMaterial color="#1E293B" roughness={0.6} />
            </mesh>
          ))}
        </group>
      )}

      {unit.kind === 'wtp' && (
        <group>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[sx, 0.28, sz]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.8}
              roughness={0.34}
              bumpMap={treadplate.bumpMap}
              bumpScale={0.034}
              roughnessMap={treadplate.roughnessMap}
            />
          </mesh>
          {[-0.9, 0.0].map((px, i) => (
            <mesh key={i} position={[px, 1.18, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.38, 1.9, 12]} />
              <meshStandardMaterial
                color="#0284C7"
                roughness={0.3}
                metalness={0.28}
                bumpMap={brushedMetal.bumpMap}
                bumpScale={0.022}
                roughnessMap={brushedMetal.roughnessMap}
              />
            </mesh>
          ))}
          <mesh position={[0.98, 1.05, 0]} castShadow>
            <boxGeometry args={[0.95, 1.65, 1.1]} />
            <meshStandardMaterial
              color="#CBD5E1"
              metalness={0.84}
              roughness={0.3}
              bumpMap={brushedMetal.bumpMap}
              bumpScale={0.024}
              roughnessMap={brushedMetal.roughnessMap}
            />
          </mesh>
        </group>
      )}

      {unit.kind === 'genset' && (
        <group>
          <mesh position={[0, sy / 2, 0]} castShadow>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color={unit.color ?? '#D97706'} roughness={0.42} metalness={0.25} />
          </mesh>
          <mesh position={[0, sy * 0.55, sz / 2 + 0.02]}>
            <boxGeometry args={[sx * 0.68, sy * 0.45, 0.04]} />
            <meshStandardMaterial color="#1E293B" roughness={0.65} />
          </mesh>
          <mesh position={[-sx * 0.25, sy + 0.45, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.9, 10]} />
            <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
      )}

      {unit.kind === 'electrical_panel' && (
        <group>
          <mesh position={[0, sy / 2, 0]} castShadow>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color="#64748B" metalness={0.5} roughness={0.4} />
          </mesh>
          {[-0.8, 0, 0.8].map((bx, i) => (
            <mesh key={i} position={[bx, sy * 0.54, sz / 2 + 0.02]}>
              <boxGeometry args={[0.68, sy * 0.72, 0.03]} />
              <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {unit.kind === 'ahu' && (
        <group>
          <mesh position={[0, sy / 2, 0]} castShadow>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial color="#F1F5F9" metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, sy * 0.25, 0]}>
            <boxGeometry args={[sx + 0.04, 0.35, sz + 0.04]} />
            <meshStandardMaterial color={unit.color ?? '#10B981'} roughness={0.4} />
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
        <mesh position={[0, unit.kind === 'boiler' ? 2.65 : sy + 0.55, 0]} rotation={[0, 0, 0]}>
          <planeGeometry args={[unit.kind === 'tps_bin' ? 1.25 : 2.1, unit.kind === 'tps_bin' ? 0.38 : 0.62]} />
          <meshBasicMaterial map={labelTex} transparent side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

export function UtilitiesAndPipes() {
  const showUtilities = useBakeryStore((s) => s.layers.utilities);
  const cutaway = useBakeryStore((s) => s.cutaway);

  return (
    <group name="utilities-and-pipes">
      {showUtilities && <InstancedOrthogonalPipes cutaway={cutaway} />}
      {FACILITY_CONFIG.equipmentUnits.map((unit) => (
        <EquipmentUnit key={unit.id} unit={unit} cutaway={cutaway} />
      ))}
    </group>
  );
}
