import { useEffect, useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { FACTORY_DIMENSIONS, MEP_COLORS } from '../../config/constants';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
import type {
  ElectricalPanelDef,
  HvacDiffuserDef,
  RoomClimateTarget,
  UtilityEquipmentDef,
} from '../../types';
import {
  getAhuLabelTexture,
  getCableTrayTexture,
  getClimateBadgeTexture,
  getElectricalPanelTexture,
  getHazardStripeTexture,
  getHvacDuctTexture,
} from './sceneTextures';

const UP_VEC = new THREE.Vector3(0, 1, 0);
const IDENTITY_QUAT = new THREE.Quaternion();
const Y_90_QUAT = new THREE.Quaternion().setFromAxisAngle(UP_VEC, Math.PI / 2);

/** Shared helper to apply matrices to an InstancedMesh and update its bounding sphere */
function applyInstanceMatrices(mesh: THREE.InstancedMesh | null, matrices: THREE.Matrix4[]) {
  if (!mesh) return;
  for (let i = 0; i < matrices.length; i++) {
    mesh.setMatrixAt(i, matrices[i]);
  }
  mesh.count = matrices.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/**
 * A. Orthogonal Above-Ceiling Electrical Cable Trays & Vertical Conduit Drops (Y = 4.65 m)
 * Batched into InstancedMeshes for blazing-fast Mode Ringan performance.
 */
function CableTraysAndConduits({ cutaway }: { cutaway: boolean }) {
  const bedRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const cableRef = useRef<THREE.InstancedMesh>(null);
  const cornerRef = useRef<THREE.InstancedMesh>(null);
  const conduitRef = useRef<THREE.InstancedMesh>(null);
  const glandRef = useRef<THREE.InstancedMesh>(null);
  const rodRef = useRef<THREE.InstancedMesh>(null);

  const trayTex = useMemo(() => getCableTrayTexture(2, 1), []);

  const { beds, rails, cables, corners, conduits, glands, rods } = useMemo(() => {
    const bList: THREE.Matrix4[] = [];
    const rList: THREE.Matrix4[] = [];
    const cbList: THREE.Matrix4[] = [];
    const crList: THREE.Matrix4[] = [];
    const cdList: THREE.Matrix4[] = [];
    const gList: THREE.Matrix4[] = [];
    const rdList: THREE.Matrix4[] = [];

    const topY = cutaway ? 5.05 : FACTORY_DIMENSIONS.hallHeight;
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const railH = 0.095;
    const railT = 0.035;
    const bedH = 0.032;

    for (const tray of FACILITY_CONFIG.cableTrays) {
      const pts = tray.points;
      const w = tray.width;

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const dz = b[2] - a[2];
        const len = Math.hypot(dx, dy, dz);
        if (len < 0.02) continue;

        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const mz = (a[2] + b[2]) * 0.5;

        const isVertical = Math.abs(dy) > 0.1 && Math.abs(dx) < 0.05 && Math.abs(dz) < 0.05;
        if (isVertical) {
          // Vertical galvanized steel conduit drops (dual conduits for wider feeder/SDP trays)
          const dual = w >= 0.25;
          const offsets = dual ? [-0.075, 0.075] : [0];
          const rad = dual ? 0.028 : 0.034;
          for (const off of offsets) {
            cdList.push(
              new THREE.Matrix4().compose(
                pos.set(mx + off, my, mz),
                IDENTITY_QUAT,
                scale.set(rad, len, rad)
              )
            );
            // Bottom gland collar meeting panel top
            const lowY = Math.min(a[1], b[1]);
            gList.push(
              new THREE.Matrix4().compose(
                pos.set(mx + off, lowY + 0.03, mz),
                IDENTITY_QUAT,
                scale.set(rad * 1.65, 0.06, rad * 1.65)
              )
            );
            // Top orange-amber junction collar
            const hiY = Math.max(a[1], b[1]);
            gList.push(
              new THREE.Matrix4().compose(
                pos.set(mx + off, hiY - 0.04, mz),
                IDENTITY_QUAT,
                scale.set(rad * 1.65, 0.06, rad * 1.65)
              )
            );
          }
          // Junction gusset plate where drop meets tray level
          crList.push(
            new THREE.Matrix4().compose(
              pos.set(mx, Math.max(a[1], b[1]) + 0.01, mz),
              IDENTITY_QUAT,
              scale.set(Math.max(w, 0.22) + 0.06, 0.06, Math.max(w, 0.22) + 0.06)
            )
          );
          continue;
        }

        const alongX = Math.abs(dx) >= Math.abs(dz);
        const quat = alongX ? IDENTITY_QUAT : Y_90_QUAT;
        const railOff = Math.max(0.05, w * 0.5 - railT * 0.5);

        // Perforated galvanized tray bed
        bList.push(
          new THREE.Matrix4().compose(
            pos.set(mx, my, mz),
            quat,
            scale.set(len, bedH, w)
          )
        );
        // Dark power cable bundle sitting neatly inside tray bed
        cbList.push(
          new THREE.Matrix4().compose(
            pos.set(mx, my + 0.028, mz),
            quat,
            scale.set(Math.max(0.05, len - 0.04), 0.032, Math.max(0.06, w * 0.58))
          )
        );
        // Twin Safety Orange-Amber (#F97316) side rails
        for (const s of [-1, 1]) {
          const rx = alongX ? mx : mx + s * railOff;
          const rz = alongX ? mz + s * railOff : mz;
          rList.push(
            new THREE.Matrix4().compose(
              pos.set(rx, my + 0.032, rz),
              quat,
              scale.set(len, railH, railT)
            )
          );
        }

        // Threaded trapeze hanger rods & C-channel crossbars along horizontal runs
        if (len >= 2.2) {
          const count = Math.max(1, Math.floor(len / 4.5));
          const rodH = Math.max(0.28, topY - my);
          for (let k = 1; k <= count; k++) {
            const t = k / (count + 1);
            const hx = a[0] + dx * t;
            const hz = a[2] + dz * t;
            // Outdoor spans (north of building wall Z=0) are carried by the utility pipe bridge, not roof hangers
            if (hz < 0.3) continue;
            // Crossbar underneath tray
            gList.push(
              new THREE.Matrix4().compose(
                pos.set(hx, my - 0.035, hz),
                alongX ? Y_90_QUAT : IDENTITY_QUAT,
                scale.set(w + 0.14, 0.03, 0.04)
              )
            );
            // Dual hanger rods
            for (const s of [-1, 1]) {
              const rOff = w * 0.5 + 0.04;
              const rx = alongX ? hx : hx + s * rOff;
              const rz = alongX ? hz + s * rOff : hz;
              rdList.push(
                new THREE.Matrix4().compose(
                  pos.set(rx, my + rodH * 0.5 - 0.02, rz),
                  IDENTITY_QUAT,
                  scale.set(0.015, rodH, 0.015)
                )
              );
            }
          }
        }
      }

      // 90° horizontal miter corner plates at interior horizontal turns
      for (let i = 1; i < pts.length - 1; i++) {
        const pPrev = pts[i - 1];
        const pCurr = pts[i];
        const pNext = pts[i + 1];
        const d1x = pCurr[0] - pPrev[0];
        const d1z = pCurr[2] - pPrev[2];
        const d2x = pNext[0] - pCurr[0];
        const d2z = pNext[2] - pCurr[2];
        const h1 = Math.hypot(d1x, d1z) > 0.1;
        const h2 = Math.hypot(d2x, d2z) > 0.1;
        if (h1 && h2) {
          crList.push(
            new THREE.Matrix4().compose(
              pos.set(pCurr[0], pCurr[1] + 0.008, pCurr[2]),
              IDENTITY_QUAT,
              scale.set(w + 0.08, 0.065, w + 0.08)
            )
          );
        }
      }
    }

    return {
      beds: bList,
      rails: rList,
      cables: cbList,
      corners: crList,
      conduits: cdList,
      glands: gList,
      rods: rdList,
    };
  }, [cutaway]);

  useEffect(() => {
    applyInstanceMatrices(bedRef.current, beds);
    applyInstanceMatrices(railRef.current, rails);
    applyInstanceMatrices(cableRef.current, cables);
    applyInstanceMatrices(cornerRef.current, corners);
    applyInstanceMatrices(conduitRef.current, conduits);
    applyInstanceMatrices(glandRef.current, glands);
    applyInstanceMatrices(rodRef.current, rods);
  }, [beds, rails, cables, corners, conduits, glands, rods]);

  const opacity = cutaway ? 0.78 : 1;

  return (
    <group name="electrical-cable-trays">
      <instancedMesh ref={bedRef} args={[undefined, undefined, beds.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={trayTex}
          color="#E2E8F0"
          metalness={0.62}
          roughness={0.4}
          transparent={cutaway}
          opacity={opacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={railRef} args={[undefined, undefined, rails.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={MEP_COLORS.cableTray}
          metalness={0.28}
          roughness={0.38}
          transparent={cutaway}
          opacity={opacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={cableRef} args={[undefined, undefined, cables.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#1E293B"
          metalness={0.18}
          roughness={0.72}
          transparent={cutaway}
          opacity={opacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={cornerRef} args={[undefined, undefined, corners.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={MEP_COLORS.cableTray}
          metalness={0.45}
          roughness={0.4}
          transparent={cutaway}
          opacity={opacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={conduitRef} args={[undefined, undefined, conduits.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial
          color="#94A3B8"
          metalness={0.78}
          roughness={0.3}
          transparent={cutaway}
          opacity={cutaway ? 0.85 : 1}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={glandRef} args={[undefined, undefined, glands.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#475569"
          metalness={0.75}
          roughness={0.35}
          transparent={cutaway}
          opacity={opacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={rodRef} args={[undefined, undefined, rods.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#64748B"
          metalness={0.75}
          roughness={0.38}
          transparent={cutaway}
          opacity={cutaway ? 0.55 : 1}
          depthWrite={!cutaway}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * B. Wall-Mounted SDP, LVMDP & Machine LCP Electrical Panels
 */
function ElectricalPanelUnit({ panel }: { panel: ElectricalPanelDef }) {
  const frontTex = useMemo(
    () => getElectricalPanelTexture(panel.code, panel.ratingAmp, panel.kind),
    [panel.code, panel.ratingAmp, panel.kind]
  );
  const hazardTex = useMemo(() => getHazardStripeTexture(3, 1), []);

  const dims: [number, number, number] =
    panel.kind === 'lvmdp'
      ? [2.8, 2.2, 1.2]
      : panel.kind === 'sdp'
        ? [0.78, 1.18, 0.34]
        : [0.56, 0.78, 0.28];

  const [sx, sy, sz] = dims;
  const rotY = panel.rotationY ?? 0;
  const showClearance = panel.kind === 'lvmdp' || panel.kind === 'sdp';
  const clearanceW = panel.kind === 'lvmdp' ? 3.2 : 1.15;
  const clearanceD = panel.kind === 'lvmdp' ? 1.45 : 0.95;
  const floorOffsetY = -panel.position[1] + 0.015;
  const pedestalH = panel.kind === 'lcp' ? Math.max(0.2, panel.position[1] - sy * 0.5) : 0;

  return (
    <group name={`panel-${panel.id}`} position={panel.position} rotation={[0, rotY, 0]}>
      {/* Main industrial steel cabinet body */}
      <mesh castShadow={panel.kind === 'lvmdp'}>
        <boxGeometry args={[sx, sy, sz]} />
        <meshStandardMaterial color={MEP_COLORS.sdpPanel} metalness={0.58} roughness={0.38} />
      </mesh>

      {/* Sloped drip-shield top hood overhang */}
      <mesh position={[0, sy * 0.5 + 0.025, 0.02]}>
        <boxGeometry args={[sx + 0.05, 0.05, sz + 0.06]} />
        <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.34} />
      </mesh>

      {/* Front graphic steel door face */}
      <mesh position={[0, 0, sz * 0.5 + 0.008]}>
        <planeGeometry args={[sx * 0.96, sy * 0.95]} />
        <meshStandardMaterial map={frontTex} metalness={0.28} roughness={0.42} />
      </mesh>

      {/* Raised red/yellow rotary main disconnect switch */}
      <group
        position={[
          panel.kind === 'lvmdp' ? sx * 0.3 : 0,
          panel.kind === 'lvmdp' ? -sy * 0.14 : -sy * 0.33,
          sz * 0.5 + 0.022,
        ]}
      >
        <mesh>
          <boxGeometry args={[0.11, 0.11, 0.02]} />
          <meshStandardMaterial color="#FACC15" roughness={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 0.032, 10]} />
          <meshStandardMaterial color="#DC2626" roughness={0.38} />
        </mesh>
        <mesh position={[0, 0, 0.038]}>
          <boxGeometry args={[0.018, 0.075, 0.018]} />
          <meshStandardMaterial color="#DC2626" roughness={0.38} />
        </mesh>
      </group>

      {/* Subtle emissive pilot LEDs (Green Run / Amber Standby) */}
      <mesh position={[-0.045, sy * 0.2, sz * 0.5 + 0.018]}>
        <sphereGeometry args={[0.016, 8, 8]} />
        <meshStandardMaterial
          color="#10B981"
          emissive="#10B981"
          emissiveIntensity={1.6}
          roughness={0.25}
        />
      </mesh>
      <mesh position={[0.045, sy * 0.2, sz * 0.5 + 0.018]}>
        <sphereGeometry args={[0.016, 8, 8]} />
        <meshStandardMaterial
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.85}
          roughness={0.25}
        />
      </mesh>

      {/* Top conduit gland / grounding lug neck meeting vertical cable tray drop */}
      <mesh position={[0, sy * 0.5 + 0.09, 0]}>
        <cylinderGeometry args={[0.052, 0.062, 0.18, 10]} />
        <meshStandardMaterial color="#64748B" metalness={0.8} roughness={0.28} />
      </mesh>

      {/* Plinth base for floor-standing LVMDP */}
      {panel.kind === 'lvmdp' && (
        <mesh position={[0, -sy * 0.5 + 0.07, 0]}>
          <boxGeometry args={[sx + 0.06, 0.14, sz + 0.06]} />
          <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.5} />
        </mesh>
      )}

      {/* Grounded steel mounting pedestal leg for freestanding machine LCPs */}
      {panel.kind === 'lcp' && (
        <group>
          <mesh position={[0, -sy * 0.5 - pedestalH * 0.5, 0]}>
            <boxGeometry args={[0.09, pedestalH, 0.09]} />
            <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.38} />
          </mesh>
          <mesh position={[0, -panel.position[1] + 0.018, 0]}>
            <boxGeometry args={[0.3, 0.036, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.42} />
          </mesh>
        </group>
      )}

      {/* ISO 3864 Yellow/Black Floor Arc-Flash Clearance Marker in front of LVMDP / SDP */}
      {showClearance && (
        <group position={[0, floorOffsetY, sz * 0.5 + clearanceD * 0.5 + 0.06]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[clearanceW, clearanceD]} />
            <meshBasicMaterial map={hazardTex} opacity={0.88} transparent />
          </mesh>
          <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[clearanceW - 0.16, clearanceD - 0.16]} />
            <meshBasicMaterial color="#1E293B" opacity={0.82} transparent />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * C. Above-Ceiling AHU Plant Units (4 units at Y = 5.25 m, Z = 37.5)
 */
function AhuUnit({
  unit,
  cutaway,
  showLabels,
}: {
  unit: UtilityEquipmentDef;
  cutaway: boolean;
  showLabels: boolean;
}) {
  const [sx, sy, sz] = unit.size;
  const accent = unit.color ?? '#10B981';
  const labelTex = useMemo(
    () => getAhuLabelTexture(unit.code, unit.subtitle ?? unit.name),
    [unit.code, unit.subtitle, unit.name]
  );

  // Expand slightly in !cutaway so zero z-fighting with UtilitiesAndPipes.tsx's plain box
  const pad = cutaway ? 0 : 0.06;
  const shellW = sx + pad;
  const shellH = sy + pad;
  const shellD = sz + pad;
  const frameOpacity = cutaway ? 0.5 : 1;
  const bodyOpacity = cutaway ? 0.44 : 1;
  const legH = Math.max(0.2, unit.position[1] - FACTORY_DIMENSIONS.personnelHeight);

  return (
    <group name={`ahu-${unit.id}`} position={unit.position}>
      {/* Steel mezzanine I-beam skid frame beneath AHU */}
      <group position={[0, -0.08, 0]}>
        <mesh position={[0, 0, sz * 0.44]}>
          <boxGeometry args={[sx + 0.3, 0.14, 0.12]} />
          <meshStandardMaterial
            color="#475569"
            metalness={0.74}
            roughness={0.38}
            transparent={cutaway}
            opacity={frameOpacity}
            depthWrite={!cutaway}
          />
        </mesh>
        <mesh position={[0, 0, -sz * 0.44]}>
          <boxGeometry args={[sx + 0.3, 0.14, 0.12]} />
          <meshStandardMaterial
            color="#475569"
            metalness={0.74}
            roughness={0.38}
            transparent={cutaway}
            opacity={frameOpacity}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Cross beams */}
        {[-sx * 0.46, 0, sx * 0.46].map((bx, i) => (
          <mesh key={i} position={[bx, -0.01, 0]}>
            <boxGeometry args={[0.1, 0.12, sz + 0.1]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.72}
              roughness={0.42}
              transparent={cutaway}
              opacity={frameOpacity}
              depthWrite={!cutaway}
            />
          </mesh>
        ))}
        {/* Short support posts down to personnel strip roof (Y = 4.0m) */}
        {[-sx * 0.46, sx * 0.46].map((lx) =>
          [-sz * 0.44, sz * 0.44].map((lz) => (
            <mesh key={`${lx}-${lz}`} position={[lx, -legH * 0.5, lz]}>
              <boxGeometry args={[0.09, legH, 0.09]} />
              <meshStandardMaterial
                color="#475569"
                metalness={0.7}
                roughness={0.4}
                transparent={cutaway}
                opacity={cutaway ? 0.36 : 1}
                depthWrite={!cutaway}
              />
            </mesh>
          ))
        )}
      </group>

      {/* Main insulated light-grey steel AHU housing */}
      <mesh position={[0, shellH * 0.5, 0]}>
        <boxGeometry args={[shellW, shellH, shellD]} />
        <meshStandardMaterial
          color="#E2E8F0"
          metalness={0.32}
          roughness={0.42}
          transparent={cutaway}
          opacity={bodyOpacity}
          depthWrite={!cutaway}
        />
      </mesh>

      {/* Hygienic bottom color accent band */}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[shellW + 0.03, 0.26, shellD + 0.03]} />
        <meshStandardMaterial
          color={accent}
          roughness={0.38}
          transparent={cutaway}
          opacity={cutaway ? 0.72 : 1}
          depthWrite={!cutaway}
        />
      </mesh>

      {/* Top perimeter roof cap rail */}
      <mesh position={[0, shellH + 0.03, 0]}>
        <boxGeometry args={[shellW + 0.06, 0.06, shellD + 0.06]} />
        <meshStandardMaterial
          color="#64748B"
          metalness={0.65}
          roughness={0.36}
          transparent={cutaway}
          opacity={cutaway ? 0.65 : 1}
          depthWrite={!cutaway}
        />
      </mesh>

      {/* Intake louver grille (south +Z face) */}
      <group position={[-shellW * 0.28, shellH * 0.56, shellD * 0.5 + 0.025]}>
        <mesh>
          <boxGeometry args={[shellW * 0.28, shellH * 0.56, 0.04]} />
          <meshStandardMaterial
            color="#1E293B"
            metalness={0.5}
            roughness={0.6}
            transparent={cutaway}
            opacity={cutaway ? 0.72 : 1}
            depthWrite={!cutaway}
          />
        </mesh>
        {[-0.28, -0.14, 0, 0.14, 0.28].map((ly, i) => (
          <mesh key={i} position={[0, ly * shellH * 0.7, 0.022]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[shellW * 0.25, 0.04, 0.03]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.6}
              roughness={0.4}
              transparent={cutaway}
              opacity={cutaway ? 0.75 : 1}
              depthWrite={!cutaway}
            />
          </mesh>
        ))}
      </group>

      {/* Twin inspection access doors with latch bars (south +Z face) */}
      {[0.06, 0.34].map((rx, i) => (
        <group key={i} position={[shellW * rx, shellH * 0.54, shellD * 0.5 + 0.02]}>
          <mesh>
            <boxGeometry args={[shellW * 0.22, shellH * 0.62, 0.025]} />
            <meshStandardMaterial
              color="#CBD5E1"
              metalness={0.4}
              roughness={0.44}
              transparent={cutaway}
              opacity={cutaway ? 0.6 : 1}
              depthWrite={!cutaway}
            />
          </mesh>
          <mesh position={[shellW * 0.075, 0, 0.02]}>
            <boxGeometry args={[0.035, 0.22, 0.025]} />
            <meshStandardMaterial
              color="#0F172A"
              roughness={0.5}
              transparent={cutaway}
              opacity={cutaway ? 0.78 : 1}
              depthWrite={!cutaway}
            />
          </mesh>
        </group>
      ))}

      {/* Fan section circular badge */}
      <mesh position={[shellW * 0.2, shellH * 0.54, shellD * 0.5 + 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.02, 16]} />
        <meshStandardMaterial
          color={accent}
          metalness={0.35}
          roughness={0.38}
          transparent={cutaway}
          opacity={cutaway ? 0.78 : 1}
          depthWrite={!cutaway}
        />
      </mesh>

      {/* North (-Z) supply & return duct collar transitions */}
      <mesh position={[0, 0.1, -shellD * 0.5 - 0.12]}>
        <boxGeometry args={[0.92, 0.52, 0.24]} />
        <meshStandardMaterial
          color={MEP_COLORS.hvacSupply}
          metalness={0.45}
          roughness={0.38}
          transparent={cutaway}
          opacity={cutaway ? 0.65 : 1}
          depthWrite={!cutaway}
        />
      </mesh>
      <mesh position={[-Math.min(1.0, shellW * 0.26), 0.17, -shellD * 0.5 - 0.12]}>
        <boxGeometry args={[0.72, 0.4, 0.24]} />
        <meshStandardMaterial
          color={MEP_COLORS.hvacReturn}
          metalness={0.45}
          roughness={0.42}
          transparent={cutaway}
          opacity={cutaway ? 0.62 : 1}
          depthWrite={!cutaway}
        />
      </mesh>

      {/* Crisp unit nameplate */}
      {showLabels && (
        <mesh position={[0, shellH + 0.48, 0]} userData={{ dynamic: true }}>
          <planeGeometry args={[2.35, 0.58]} />
          <meshBasicMaterial map={labelTex} transparent side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

/**
 * D. Above-Ceiling Rectangular HVAC Ducting (Supply Y=5.35, Return Y=5.42, Exhaust Y=5.30)
 * Batched per duct kind via InstancedMesh + shared flange collar & hanger rod InstancedMeshes.
 */
function HvacDuctNetwork({ cutaway }: { cutaway: boolean }) {
  const supplyRef = useRef<THREE.InstancedMesh>(null);
  const returnRef = useRef<THREE.InstancedMesh>(null);
  const exhaustRef = useRef<THREE.InstancedMesh>(null);
  const flangeRef = useRef<THREE.InstancedMesh>(null);
  const rodRef = useRef<THREE.InstancedMesh>(null);

  const supplyTex = useMemo(() => getHvacDuctTexture('supply', 2), []);
  const returnTex = useMemo(() => getHvacDuctTexture('return', 2), []);
  const exhaustTex = useMemo(() => getHvacDuctTexture('exhaust', 2), []);

  const { supplyMats, returnMats, exhaustMats, flangeMats, rodMats } = useMemo(() => {
    const sList: THREE.Matrix4[] = [];
    const rList: THREE.Matrix4[] = [];
    const eList: THREE.Matrix4[] = [];
    const fList: THREE.Matrix4[] = [];
    const rdList: THREE.Matrix4[] = [];

    const topY = cutaway ? 5.82 : FACTORY_DIMENSIONS.hallHeight;
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();

    const pushByKind = (kind: 'supply' | 'return' | 'exhaust', mat: THREE.Matrix4) => {
      if (kind === 'supply') sList.push(mat);
      else if (kind === 'return') rList.push(mat);
      else eList.push(mat);
    };

    for (const duct of FACILITY_CONFIG.hvacDucts) {
      const pts = duct.points;
      const dw = duct.width;
      const dh = duct.height;

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const dz = b[2] - a[2];
        const len = Math.hypot(dx, dy, dz);
        if (len < 0.02) continue;

        const mx = (a[0] + b[0]) * 0.5;
        const my = (a[1] + b[1]) * 0.5;
        const mz = (a[2] + b[2]) * 0.5;

        const isVertical = Math.abs(dy) > 0.1 && Math.abs(dx) < 0.05 && Math.abs(dz) < 0.05;
        if (isVertical) {
          pushByKind(
            duct.kind,
            new THREE.Matrix4().compose(pos.set(mx, my, mz), IDENTITY_QUAT, scale.set(dw, len, dh))
          );
          // End flanges on vertical exhaust risers
          for (const fy of [Math.min(a[1], b[1]) + 0.06, Math.max(a[1], b[1]) - 0.06]) {
            fList.push(
              new THREE.Matrix4().compose(
                pos.set(mx, fy, mz),
                IDENTITY_QUAT,
                scale.set(dw + 0.08, 0.05, dh + 0.08)
              )
            );
          }
          continue;
        }

        const alongX = Math.abs(dx) >= Math.abs(dz);
        const quat = alongX ? IDENTITY_QUAT : Y_90_QUAT;
        pushByKind(
          duct.kind,
          new THREE.Matrix4().compose(pos.set(mx, my, mz), quat, scale.set(len, dh, dw))
        );

        // Flanged sheet-metal seam collars along run
        const flangeCount = Math.max(1, Math.floor(len / 3.4));
        for (let k = 0; k <= flangeCount; k++) {
          const t = k / flangeCount;
          const fx = a[0] + dx * t;
          const fy = a[1] + dy * t;
          const fz = a[2] + dz * t;
          fList.push(
            new THREE.Matrix4().compose(
              pos.set(fx, fy, fz),
              quat,
              scale.set(0.055, dh + 0.075, dw + 0.075)
            )
          );
        }

        // Hanger drop rods above horizontal ducts
        if (len >= 2.6) {
          const rodCount = Math.max(1, Math.floor(len / 4.8));
          const ductTop = my + dh * 0.5;
          const rodH = Math.max(0.24, topY - ductTop);
          for (let k = 1; k <= rodCount; k++) {
            const t = k / (rodCount + 1);
            const hx = a[0] + dx * t;
            const hz = a[2] + dz * t;
            const rOff = dw * 0.5 + 0.05;
            for (const s of [-1, 1]) {
              const rx = alongX ? hx : hx + s * rOff;
              const rz = alongX ? hz + s * rOff : hz;
              rdList.push(
                new THREE.Matrix4().compose(
                  pos.set(rx, ductTop + rodH * 0.5, rz),
                  IDENTITY_QUAT,
                  scale.set(0.016, rodH, 0.016)
                )
              );
            }
          }
        }
      }

      // Airtight 90° miter corner blocks at every interior vertex
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const cornerSize = Math.max(dw, dh) + 0.03;
        pushByKind(
          duct.kind,
          new THREE.Matrix4().compose(
            pos.set(p[0], p[1], p[2]),
            IDENTITY_QUAT,
            scale.set(cornerSize, dh + 0.02, cornerSize)
          )
        );
      }
    }

    return {
      supplyMats: sList,
      returnMats: rList,
      exhaustMats: eList,
      flangeMats: fList,
      rodMats: rdList,
    };
  }, [cutaway]);

  useEffect(() => {
    applyInstanceMatrices(supplyRef.current, supplyMats);
    applyInstanceMatrices(returnRef.current, returnMats);
    applyInstanceMatrices(exhaustRef.current, exhaustMats);
    applyInstanceMatrices(flangeRef.current, flangeMats);
    applyInstanceMatrices(rodRef.current, rodMats);
  }, [supplyMats, returnMats, exhaustMats, flangeMats, rodMats]);

  const ductOpacity = cutaway ? 0.58 : 1;

  return (
    <group name="hvac-duct-network">
      <instancedMesh ref={supplyRef} args={[undefined, undefined, supplyMats.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={supplyTex}
          color="#FFFFFF"
          metalness={0.42}
          roughness={0.36}
          transparent={cutaway}
          opacity={ductOpacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={returnRef} args={[undefined, undefined, returnMats.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={returnTex}
          color="#E2E8F0"
          metalness={0.45}
          roughness={0.42}
          transparent={cutaway}
          opacity={ductOpacity}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={exhaustRef} args={[undefined, undefined, exhaustMats.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={exhaustTex}
          color="#CBD5E1"
          metalness={0.55}
          roughness={0.38}
          transparent={cutaway}
          opacity={cutaway ? 0.72 : 1}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={flangeRef} args={[undefined, undefined, flangeMats.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#475569"
          metalness={0.72}
          roughness={0.36}
          transparent={cutaway}
          opacity={cutaway ? 0.52 : 1}
          depthWrite={!cutaway}
        />
      </instancedMesh>

      <instancedMesh ref={rodRef} args={[undefined, undefined, rodMats.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#64748B"
          metalness={0.74}
          roughness={0.4}
          transparent={cutaway}
          opacity={cutaway ? 0.42 : 1}
          depthWrite={!cutaway}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * E. Terminal Ceiling Diffusers (HEPA H13, Supply Grilles) & Stainless Exhaust Hoods
 */
function HvacTerminalUnit({ def, cutaway }: { def: HvacDiffuserDef; cutaway: boolean }) {
  const [sx, sz] = def.size;

  if (def.kind === 'hepa') {
    const op = cutaway ? 0.74 : 1;
    return (
      <group name={`hepa-${def.id}`} position={def.position}>
        {/* Vertical plenum riser duct connecting flush 3.5m HEPA diffuser up to Y=5.35m supply main */}
        <mesh position={[0, 1.055, 0]}>
          <boxGeometry args={[sx * 0.45, 1.59, sz * 0.55]} />
          <meshStandardMaterial
            color="#E2E8F0"
            metalness={0.42}
            roughness={0.34}
            transparent={cutaway}
            opacity={op}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Plenum box resting above 3.5m ceiling */}
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[sx, 0.24, sz]} />
          <meshStandardMaterial
            color="#F8FAFC"
            metalness={0.35}
            roughness={0.32}
            transparent={cutaway}
            opacity={op}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Cleanroom cyan-blue HEPA H13 rim frame */}
        <mesh position={[0, 0.015, 0]}>
          <boxGeometry args={[sx + 0.08, 0.04, sz + 0.08]} />
          <meshStandardMaterial
            color="#0EA5E9"
            metalness={0.3}
            roughness={0.35}
            transparent={cutaway}
            opacity={cutaway ? 0.85 : 1}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Crisp white perforated face plate */}
        <mesh position={[0, -0.01, 0]}>
          <boxGeometry args={[sx - 0.04, 0.02, sz - 0.04]} />
          <meshStandardMaterial
            color="#FFFFFF"
            roughness={0.28}
            metalness={0.18}
            transparent={cutaway}
            opacity={op}
            depthWrite={!cutaway}
          />
        </mesh>
      </group>
    );
  }

  if (def.kind === 'supply') {
    const op = cutaway ? 0.7 : 1;
    return (
      <group name={`diffuser-${def.id}`} position={def.position}>
        {/* Vertical plenum riser duct connecting flush 3.5m supply diffuser up to Y=5.35m supply main */}
        <mesh position={[0, 1.07, 0]}>
          <boxGeometry args={[sx * 0.5, 1.56, sz * 0.5]} />
          <meshStandardMaterial
            color="#CBD5E1"
            metalness={0.48}
            roughness={0.36}
            transparent={cutaway}
            opacity={op}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Riser neck resting above 3.5m ceiling */}
        <mesh position={[0, 0.16, 0]}>
          <boxGeometry args={[sx * 0.72, 0.26, sz * 0.72]} />
          <meshStandardMaterial
            color="#CBD5E1"
            metalness={0.5}
            roughness={0.38}
            transparent={cutaway}
            opacity={op}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Outer frame bezel */}
        <mesh position={[0, 0.015, 0]}>
          <boxGeometry args={[sx + 0.06, 0.04, sz + 0.06]} />
          <meshStandardMaterial
            color="#E2E8F0"
            metalness={0.45}
            roughness={0.36}
            transparent={cutaway}
            opacity={op}
            depthWrite={!cutaway}
          />
        </mesh>
        {/* Louvered concentric slat bars */}
        {[-0.2, 0, 0.2].map((off, i) => (
          <mesh key={i} position={[0, -0.01, off * sz]}>
            <boxGeometry args={[sx * 0.84, 0.022, 0.045]} />
            <meshStandardMaterial
              color="#64748B"
              metalness={0.55}
              roughness={0.42}
              transparent={cutaway}
              opacity={op}
              depthWrite={!cutaway}
            />
          </mesh>
        ))}
      </group>
    );
  }

  // Brushed stainless industrial exhaust hood above Kettle F2, Oven R10, Steamer B7
  return (
    <group name={`exhaust-hood-${def.id}`} position={def.position}>
      {/* Lower brushed stainless canopy skirt */}
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[sx, 0.32, sz]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* Tapered trapezoidal upper hood plenum */}
      <mesh position={[0, 0.56, 0]} rotation={[0, Math.PI / 4, 0]} scale={[sx * 0.71, 1, sz * 0.71]}>
        <cylinderGeometry args={[0.38, 1.0, 0.5, 4]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Vertical collar flange connecting into exhaust duct riser above */}
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[0.56, 0.24, 0.48]} />
        <meshStandardMaterial color="#64748B" metalness={0.78} roughness={0.32} />
      </mesh>
      {/* Dark interior recess + angled stainless baffle grease/vapor filter slats */}
      <mesh position={[0, 0.01, 0]}>
        <boxGeometry args={[sx - 0.14, 0.04, sz - 0.14]} />
        <meshStandardMaterial color="#1E293B" metalness={0.45} roughness={0.62} />
      </mesh>
      {[-0.3, -0.1, 0.1, 0.3].map((off, i) => (
        <mesh key={i} position={[0, 0.0, off * sz]} rotation={[0.42, 0, 0]}>
          <boxGeometry args={[sx - 0.24, 0.04, 0.16]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.84} roughness={0.26} />
        </mesh>
      ))}
      {/* Subtle vapor-proof LED lighting strip */}
      <mesh position={[0, -0.015, sz * 0.38]}>
        <boxGeometry args={[sx * 0.65, 0.02, 0.06]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#E0F2FE" emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
}

/** Room climate badge anchor coordinates (verified clear of CCP/OPRP badges) */
const CLIMATE_BADGE_POSITIONS: Record<string, { pos: [number, number, number]; shortName: string }> = {
  'rc-white': { pos: [45.5, 6.25, 4.5], shortName: 'HIGH CARE' },
  'rc-grey': { pos: [24.0, 6.25, 3.4], shortName: 'GREY PRODUKSI' },
  'rc-filling': { pos: [33.4, 4.45, 30.8], shortName: 'DAPUR FILLING' },
  'rc-fg-amb': { pos: [56.0, 5.25, 7.2], shortName: 'FG AMBIENT' },
  'rc-black-rm': { pos: [7.0, 5.25, 7.5], shortName: 'GUDANG RM' },
  'rc-qc-lab': { pos: [34.0, 4.75, 38.6], shortName: 'QC LAB' },
  'rc-fg-cold': { pos: [55.4, 4.75, 22.8], shortName: 'FREEZER FG' },
};

function ClimateSensorBadge({ target }: { target: RoomClimateTarget }) {
  const coldLiveTemp = useBakeryStore((s) =>
    target.id === 'rc-fg-cold' ? s.simSnapshot?.haccpLive?.['OPRP-2']?.value : undefined
  );

  const meta = CLIMATE_BADGE_POSITIONS[target.id] ?? {
    pos: [30, 5.8, 18] as [number, number, number],
    shortName: target.roomName.slice(0, 14),
  };

  // Round live values to 0.5°C step so CanvasTexture stays cached with zero memory churn
  const tempVal =
    coldLiveTemp !== undefined && Number.isFinite(coldLiveTemp)
      ? Math.round(coldLiveTemp * 2) / 2
      : (target.tempMinC + target.tempMaxC) / 2;
  const rhVal = Math.round((target.rhMinPct + target.rhMaxPct) / 2);

  const tempStr = `${tempVal.toFixed(1)}°C`;
  const rhStr = `${rhVal}% RH`;
  const pressureStr =
    target.pressurePa > 0 ? `+${target.pressurePa} Pa` : `${target.pressurePa} Pa`;

  const badgeTex = useMemo(
    () => getClimateBadgeTexture(meta.shortName, tempStr, rhStr, pressureStr, target.ahuCode),
    [meta.shortName, tempStr, rhStr, pressureStr, target.ahuCode]
  );

  return (
    <group position={meta.pos}>
      {/* Subtle vertical tether stem anchoring badge cleanly to its room */}
      <mesh position={[0, -0.45, 0]}>
        <boxGeometry args={[0.025, 0.72, 0.025]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.45} />
      </mesh>
      <Billboard>
        <mesh>
          <planeGeometry args={[3.4, 0.9]} />
          <meshBasicMaterial map={badgeTex} transparent depthWrite={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

/**
 * Combined Above-Ceiling MEP Layer:
 * - Electrical Cable Trays & Vertical Conduits (layers.electricalTray)
 * - Wall-Mounted LVMDP / SDP / Machine LCP Panels (always visible)
 * - 4 AHU Plant Units, Above-Ceiling HVAC Ducting & Diffusers/Exhaust Hoods (layers.hvacDucts)
 * - Floating Room Climate Sensor Badges (layers.hvacDucts && layers.labels)
 */
export function HvacAndElectrical() {
  const showElectricalTray = useBakeryStore((s) => s.layers.electricalTray);
  const showHvacDucts = useBakeryStore((s) => s.layers.hvacDucts);
  const showLabels = useBakeryStore((s) => s.layers.labels);
  const cutaway = useBakeryStore((s) => s.cutaway);

  const ahuUnits = useMemo(
    () => FACILITY_CONFIG.equipmentUnits.filter((u) => u.kind === 'ahu'),
    []
  );

  return (
    <group name="hvac-and-electrical">
      {/* A. Electrical Cable Trays & Vertical Conduit Drops */}
      {showElectricalTray && <CableTraysAndConduits cutaway={cutaway} />}

      {/* B. Wall-Mounted SDP, LVMDP & Machine LCP Panels */}
      <StaticMeshBatcher name="batched-electrical-panels">
        <group name="electrical-panels">
          {FACILITY_CONFIG.electricalPanels.map((panel) => (
            <ElectricalPanelUnit key={panel.id} panel={panel} />
          ))}
        </group>
      </StaticMeshBatcher>

      {/* C, D, E. AHU Units, HVAC Ducting, Terminal Diffusers & Exhaust Hoods */}
      {showHvacDucts && (
        <group name="hvac-system">
          <HvacDuctNetwork cutaway={cutaway} />
          <StaticMeshBatcher name="batched-hvac-units" rebuildKey={cutaway}>
            {ahuUnits.map((unit) => (
              <AhuUnit key={unit.id} unit={unit} cutaway={cutaway} showLabels={showLabels} />
            ))}
            <group name="hvac-diffusers-and-hoods">
              {FACILITY_CONFIG.hvacDiffusers.map((def) => (
                <HvacTerminalUnit key={def.id} def={def} cutaway={cutaway} />
              ))}
            </group>
          </StaticMeshBatcher>
        </group>
      )}

      {/* F. Floating Room Climate Sensor Badges */}
      {showHvacDucts && showLabels && (
        <group name="room-climate-badges">
          {FACILITY_CONFIG.roomClimateTargets.map((target) => (
            <ClimateSensorBadge key={target.id} target={target} />
          ))}
        </group>
      )}
    </group>
  );
}
