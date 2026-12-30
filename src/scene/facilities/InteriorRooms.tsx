import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useBakeryStore } from '../../store';
import { StaticMeshBatcher } from '../StaticMeshBatcher';
import { getBrushedMetalPbr } from '../pbrTextures';
import {
  getAirCurtainStreakTexture,
  getLabelTexture,
  getMonitorDashboardTexture,
} from './sceneTextures';

const BOTTLE_SPECS: { x: number; color: string; cap: string; h: number }[] = [
  { x: -1.0, color: '#92400E', cap: '#1E293B', h: 0.22 },
  { x: -0.72, color: '#BAE6FD', cap: '#0284C7', h: 0.24 },
  { x: -0.44, color: '#FEF3C7', cap: '#D97706', h: 0.2 },
  { x: -0.16, color: '#DBEAFE', cap: '#2563EB', h: 0.25 },
  { x: 0.14, color: '#92400E', cap: '#1E293B', h: 0.21 },
  { x: 0.42, color: '#DCFCE7', cap: '#16A34A', h: 0.23 },
  { x: 0.7, color: '#BAE6FD', cap: '#0284C7', h: 0.19 },
  { x: 0.98, color: '#F1F5F9', cap: '#EF4444', h: 0.22 },
];

/** Instanced sample bottles on QC Lab wall shelf (24 meshes -> 3 draw calls) */
function InstancedSampleBottles() {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const labelRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    BOTTLE_SPECS.forEach((b, i) => {
      const cy = 0.02 + b.h / 2;

      dummy.position.set(b.x, cy, 0);
      dummy.scale.set(1, b.h, 1);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      bodyRef.current?.setColorAt(i, color.set(b.color));

      dummy.position.set(b.x, cy, 0);
      dummy.scale.set(1, b.h * 0.45, 1);
      dummy.updateMatrix();
      labelRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(b.x, 0.02 + b.h + 0.02, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      capRef.current?.setMatrixAt(i, dummy.matrix);
      capRef.current?.setColorAt(i, color.set(b.cap));
    });

    for (const ref of [bodyRef, labelRef, capRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, BOTTLE_SPECS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.045, 0.045, 1, 8]} />
        <meshStandardMaterial roughness={0.3} metalness={0.08} />
      </instancedMesh>
      <instancedMesh ref={labelRef} args={[undefined, undefined, BOTTLE_SPECS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.047, 0.047, 1, 8]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={capRef} args={[undefined, undefined, BOTTLE_SPECS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.032, 0.032, 0.04, 8]} />
        <meshStandardMaterial roughness={0.45} />
      </instancedMesh>
    </group>
  );
}

/** QC Lab & Mikro interior (X: 29.0..39.0, Z: 36.2..41.0, corridor door at X=34.0, Z=41.2) */
function QcLabRoom() {
  const qcMonitorTex = useMemo(() => getMonitorDashboardTexture('qc'), []);
  const brushedMetal = useMemo(() => getBrushedMetalPbr(3, 1), []);
  const incubatorReadoutTex = useMemo(
    () =>
      getLabelTexture('37.0 °C', 'INCUBATOR', {
        bg: '#0F172A',
        fg: '#22C55E',
        subFg: '#94A3B8',
        width: 160,
        height: 72,
        fontSize: 28,
        subFontSize: 13,
        radius: 6,
      }),
    []
  );

  return (
    <group name="room-qc-lab">
      {/* Main Stainless Steel Lab Bench along North Wall (Z = 36.65, X = 31.2..36.8) */}
      <group position={[34.0, 0, 36.65]}>
        <mesh position={[0, 0.42, 0]} receiveShadow>
          <boxGeometry args={[5.5, 0.84, 0.76]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.45} metalness={0.22} />
        </mesh>
        {[-2.0, -0.66, 0.66, 2.0].map((dx) => (
          <mesh key={dx} position={[dx, 0.44, 0.385]}>
            <boxGeometry args={[1.18, 0.68, 0.02]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.4} metalness={0.18} />
          </mesh>
        ))}
        <mesh position={[0, 0.87, 0.02]} receiveShadow>
          <boxGeometry args={[5.6, 0.06, 0.82]} />
          <meshStandardMaterial
            color="#CBD5E1"
            metalness={0.84}
            roughness={0.28}
            bumpMap={brushedMetal.bumpMap}
            bumpScale={0.022}
            roughnessMap={brushedMetal.roughnessMap}
          />
        </mesh>
        <mesh position={[0, 0.99, -0.37]}>
          <boxGeometry args={[5.6, 0.18, 0.04]} />
          <meshStandardMaterial
            color="#CBD5E1"
            metalness={0.84}
            roughness={0.28}
            bumpMap={brushedMetal.bumpMap}
            bumpScale={0.022}
            roughnessMap={brushedMetal.roughnessMap}
          />
        </mesh>
        <mesh position={[-2.2, 0.905, 0]}>
          <boxGeometry args={[0.66, 0.02, 0.48]} />
          <meshStandardMaterial color="#64748B" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[-2.2, 1.08, -0.24]}>
          <cylinderGeometry args={[0.022, 0.022, 0.34, 8]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Analytical Balance with glass draft shield */}
        <group position={[-1.08, 0.9, 0.04]}>
          <mesh position={[0, 0.045, 0]}>
            <boxGeometry args={[0.32, 0.09, 0.34]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.105, -0.02]}>
            <cylinderGeometry args={[0.075, 0.075, 0.015, 10]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.22, -0.02]}>
            <boxGeometry args={[0.26, 0.26, 0.26]} />
            <meshStandardMaterial
              color="#BAE6FD"
              transparent
              opacity={0.28}
              roughness={0.12}
              metalness={0.15}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.06, 0.172]}>
            <planeGeometry args={[0.16, 0.05]} />
            <meshBasicMaterial color="#38BDF8" />
          </mesh>
        </group>

        {/* Compact Binocular Microscope */}
        <group position={[0.24, 0.9, 0.04]}>
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.22, 0.05, 0.28]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.19, -0.09]} rotation={[0.15, 0, 0]}>
            <boxGeometry args={[0.07, 0.32, 0.07]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.14, 0.02]}>
            <boxGeometry args={[0.16, 0.02, 0.16]} />
            <meshStandardMaterial color="#1E293B" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.26, 0.02]}>
            <cylinderGeometry args={[0.04, 0.04, 0.09, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[-0.03, 0.36, 0.06]} rotation={[0.55, 0, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.14, 8]} />
            <meshStandardMaterial color="#0F172A" roughness={0.4} />
          </mesh>
          <mesh position={[0.03, 0.36, 0.06]} rotation={[0.55, 0, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.14, 8]} />
            <meshStandardMaterial color="#0F172A" roughness={0.4} />
          </mesh>
        </group>

        {/* QC Computer Monitor & Keyboard */}
        <group position={[1.72, 0.9, -0.08]}>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.24, 0.025, 0.18]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.18, -0.03]}>
            <boxGeometry args={[0.05, 0.3, 0.04]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <boxGeometry args={[0.62, 0.38, 0.04]} />
            <meshStandardMaterial color="#1E293B" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.32, 0.024]}>
            <planeGeometry args={[0.56, 0.33]} />
            <meshStandardMaterial
              map={qcMonitorTex}
              emissive="#38BDF8"
              emissiveMap={qcMonitorTex}
              emissiveIntensity={1.7}
              toneMapped={false}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 0.015, 0.22]}>
            <boxGeometry args={[0.42, 0.02, 0.14]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* Wall Shelf with Instanced Sample Bottles on solid East wall (X=38.96, clear of glass windows) */}
      <group position={[38.96, 1.52, 39.15]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[2.45, 0.04, 0.28]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.3} />
        </mesh>
        <InstancedSampleBottles />
      </group>

      {/* Stainless Microbiology Incubator Cabinet (NE corner of QC Lab: X=38.4, Z=37.0) */}
      <group position={[38.4, 0, 37.0]}>
        <mesh position={[0, 0.95, 0]} receiveShadow>
          <boxGeometry args={[0.9, 1.9, 0.82]} />
          <meshStandardMaterial
            color="#CBD5E1"
            metalness={0.8}
            roughness={0.3}
            bumpMap={brushedMetal.bumpMap}
            bumpScale={0.022}
            roughnessMap={brushedMetal.roughnessMap}
          />
        </mesh>
        <mesh position={[0, 1.02, 0.415]}>
          <boxGeometry args={[0.66, 1.15, 0.03]} />
          <meshStandardMaterial color="#0F172A" roughness={0.18} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.02, 0.432]}>
          <planeGeometry args={[0.56, 1.02]} />
          <meshStandardMaterial
            color="#BAE6FD"
            emissive="#38BDF8"
            emissiveIntensity={0.25}
            roughness={0.15}
          />
        </mesh>
        <mesh position={[0, 1.72, 0.418]}>
          <planeGeometry args={[0.42, 0.18]} />
          <meshBasicMaterial map={incubatorReadoutTex} />
        </mesh>
      </group>

      {/* Compact Central Sample Prep Island at Z=38.9 (1.87m clear of corridor door at X=34.0, Z=41.2) */}
      <group position={[34.0, 0, 38.9]}>
        <mesh position={[0, 0.86, 0]} receiveShadow>
          <boxGeometry args={[2.4, 0.06, 0.86]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.82} roughness={0.26} />
        </mesh>
        {[
          [-1.08, -0.34],
          [1.08, -0.34],
          [-1.08, 0.34],
          [1.08, 0.34],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.42, lz]}>
            <boxGeometry args={[0.06, 0.84, 0.06]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[-0.45, 0.91, 0]}>
          <boxGeometry args={[0.5, 0.04, 0.34]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.4} />
        </mesh>
        <mesh position={[0.42, 0.91, 0.04]}>
          <boxGeometry args={[0.42, 0.04, 0.3]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/** Supervisor Office interior (X: 44.8..51.8, Z: 36.2..41.0, single corridor door at X=48.3, Z=41.2) */
function SupervisorOfficeRoom() {
  const spvMonitorTex = useMemo(() => getMonitorDashboardTexture('spv'), []);
  const whiteboardTex = useMemo(
    () =>
      getLabelTexture('TIER MEETING · SHIFT 1', 'OEE TARGET ≥ 85%  |  CCP ZERO DEV', {
        bg: '#FFFFFF',
        fg: '#0F172A',
        subFg: '#0369A1',
        border: '#94A3B8',
        width: 512,
        height: 224,
        fontSize: 30,
        subFontSize: 20,
        radius: 8,
      }),
    []
  );

  return (
    <group name="room-supervisor-office">
      {/* L-Shaped Supervisor Desk + Dual Monitors + Swivel Chair cleanly inside Z=37.2..39.6 */}
      <group position={[48.0, 0, 37.65]}>
        <mesh position={[0, 0.76, 0]} receiveShadow>
          <boxGeometry args={[2.2, 0.06, 0.84]} />
          <meshStandardMaterial color="#D6B28D" roughness={0.55} />
        </mesh>
        <mesh position={[0.78, 0.76, 0.88]} receiveShadow>
          <boxGeometry args={[0.64, 0.06, 0.96]} />
          <meshStandardMaterial color="#D6B28D" roughness={0.55} />
        </mesh>
        <mesh position={[-1.02, 0.38, 0]}>
          <boxGeometry args={[0.08, 0.74, 0.74]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
        </mesh>
        <mesh position={[1.02, 0.38, 0.45]}>
          <boxGeometry args={[0.08, 0.74, 1.72]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
        </mesh>
        <mesh position={[-0.7, 0.36, 0.02]}>
          <boxGeometry args={[0.5, 0.68, 0.62]} />
          <meshStandardMaterial color="#475569" roughness={0.5} />
        </mesh>

        {/* Dual Angled Glowing MES Monitors */}
        {[-0.36, 0.36].map((mx, idx) => (
          <group
            key={idx}
            position={[mx, 0.79, -0.16]}
            rotation={[0, idx === 0 ? 0.14 : -0.14, 0]}
          >
            <mesh position={[0, 0.015, 0]}>
              <boxGeometry args={[0.2, 0.02, 0.16]} />
              <meshStandardMaterial color="#1E293B" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.16, -0.02]}>
              <boxGeometry args={[0.045, 0.28, 0.035]} />
              <meshStandardMaterial color="#1E293B" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[0.62, 0.36, 0.035]} />
              <meshStandardMaterial color="#0F172A" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.3, 0.022]}>
              <planeGeometry args={[0.57, 0.31]} />
              <meshStandardMaterial
                map={spvMonitorTex}
                emissive="#38BDF8"
                emissiveMap={spvMonitorTex}
                emissiveIntensity={1.7}
                toneMapped={false}
                roughness={0.2}
              />
            </mesh>
          </group>
        ))}

        {/* Ergonomic Swivel Office Chair (Z = 38.55, clear of door at Z = 41.2) */}
        <group position={[0, 0, 0.9]}>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.29, 0.31, 0.06, 5]} />
            <meshStandardMaterial color="#1E293B" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.38, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.46, 0]}>
            <boxGeometry args={[0.5, 0.08, 0.48]} />
            <meshStandardMaterial color="#1E3A8A" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.78, 0.21]} rotation={[0.1, 0, 0]}>
            <boxGeometry args={[0.46, 0.56, 0.07]} />
            <meshStandardMaterial color="#1E3A8A" roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* Wall-Mounted Whiteboard on solid East wall X=51.85 (zero doors to Kantin) */}
      <group position={[51.85, 1.48, 38.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[2.4, 1.05, 0.05]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[2.28, 0.94]} />
          <meshBasicMaterial map={whiteboardTex} />
        </mesh>
        <mesh position={[0, -0.54, 0.06]}>
          <boxGeometry args={[1.35, 0.04, 0.09]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>

      {/* Steel Filing Cabinet along West wall (clear of P3K at Z=36.8) */}
      <mesh position={[45.32, 0.68, 38.6]} receiveShadow>
        <boxGeometry args={[0.54, 1.36, 0.62]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.5} roughness={0.42} />
      </mesh>
    </group>
  );
}

/** Loker Kotor interior (X: 8.2..12.4, Z: 36.2..41.0) with instanced sloped-top lockers */
function LockerRoom() {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const doorRef = useRef<THREE.InstancedMesh>(null);
  const topRef = useRef<THREE.InstancedMesh>(null);

  const westZs = useMemo(() => [36.8, 37.65, 38.5, 39.35, 40.2], []);
  const northXs = useMemo(() => [9.5, 10.32, 11.14, 11.96], []);
  const brushedMetal = useMemo(() => getBrushedMetalPbr(1, 2), []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let idx = 0;

    // 5 West wall sloped-top blue lockers (Z = 36.4..40.6, strictly inside Z = 36.2..41.0)
    westZs.forEach((lz, i) => {
      dummy.position.set(8.5, 0.92, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.52, 1.84, 0.78);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(idx, dummy.matrix);
      bodyRef.current?.setColorAt(idx, color.set('#94A3B8'));

      dummy.position.set(8.5 + 0.268, 0.92, lz);
      dummy.scale.set(0.02, 1.72, 0.7);
      dummy.updateMatrix();
      doorRef.current?.setMatrixAt(idx, dummy.matrix);
      doorRef.current?.setColorAt(idx, color.set(i % 2 === 0 ? '#60A5FA' : '#3B82F6'));

      dummy.position.set(8.5, 1.9, lz);
      dummy.rotation.set(0, 0, -0.22);
      dummy.scale.set(0.54, 0.06, 0.78);
      dummy.updateMatrix();
      topRef.current?.setMatrixAt(i, dummy.matrix);

      idx += 1;
    });

    // 4 North wall clean lockers
    northXs.forEach((lx) => {
      dummy.position.set(lx, 0.92, 36.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.82, 1.84, 0.52);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(idx, dummy.matrix);
      bodyRef.current?.setColorAt(idx, color.set('#CBD5E1'));

      dummy.position.set(lx, 0.92, 36.5 + 0.268);
      dummy.scale.set(0.74, 1.72, 0.02);
      dummy.updateMatrix();
      doorRef.current?.setMatrixAt(idx, dummy.matrix);
      doorRef.current?.setColorAt(idx, color.set('#E0F2FE'));

      idx += 1;
    });

    for (const ref of [bodyRef, doorRef, topRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, [westZs, northXs]);

  return (
    <group name="room-lockers">
      <instancedMesh
        ref={bodyRef}
        args={[undefined, undefined, westZs.length + northXs.length]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          metalness={0.54}
          roughness={0.4}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.022}
          roughnessMap={brushedMetal.roughnessMap}
        />
      </instancedMesh>
      <instancedMesh
        ref={doorRef}
        args={[undefined, undefined, westZs.length + northXs.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.44} />
      </instancedMesh>
      <instancedMesh ref={topRef} args={[undefined, undefined, westZs.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#64748B" metalness={0.5} roughness={0.4} />
      </instancedMesh>

      {/* Wooden Changing Bench at X=10.8, Z=38.5 (cleanly inside X=8.2..12.4, clear of corridor door at X=10.3, Z=41.2) */}
      <group position={[10.8, 0, 38.5]}>
        <mesh position={[0, 0.44, 0]} receiveShadow>
          <boxGeometry args={[0.48, 0.06, 2.0]} />
          <meshStandardMaterial color="#C89D6C" roughness={0.68} />
        </mesh>
        {[-0.78, 0.78].map((lz) => (
          <mesh key={lz} position={[0, 0.21, lz]}>
            <boxGeometry args={[0.42, 0.42, 0.06]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.45} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Toilet interior (X: 14.6..19.0, Z: 36.2..41.0): 2 crisp white cubicles + washbasin counter along Z=36.5 */
function ToiletRoom() {
  const panelRef = useRef<THREE.InstancedMesh>(null);
  const metalRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // Crisp white cubicle partition walls + doors + toilet cisterns (instanced -> 1 DC)
    const whiteBoxes: { pos: [number, number, number]; size: [number, number, number]; col: string }[] = [
      // 3 horizontal partition dividers at Z=37.0, 38.7, 40.4 (raised 0.16m off floor)
      { pos: [15.32, 1.06, 37.0], size: [1.44, 1.8, 0.05], col: '#F8FAFC' },
      { pos: [15.32, 1.06, 38.7], size: [1.44, 1.8, 0.05], col: '#F8FAFC' },
      { pos: [15.32, 1.06, 40.4], size: [1.44, 1.8, 0.05], col: '#F8FAFC' },
      // 2 front cubicle doors at X=16.02
      { pos: [16.02, 1.04, 37.85], size: [0.04, 1.72, 1.44], col: '#FFFFFF' },
      { pos: [16.02, 1.04, 39.55], size: [0.04, 1.72, 1.44], col: '#FFFFFF' },
      // 2 ceramic toilet bases & cisterns
      { pos: [14.78, 0.56, 37.85], size: [0.22, 0.72, 0.42], col: '#F1F5F9' },
      { pos: [15.05, 0.22, 37.85], size: [0.46, 0.42, 0.36], col: '#FFFFFF' },
      { pos: [14.78, 0.56, 39.55], size: [0.22, 0.72, 0.42], col: '#F1F5F9' },
      { pos: [15.05, 0.22, 39.55], size: [0.46, 0.42, 0.36], col: '#FFFFFF' },
    ];

    whiteBoxes.forEach((b, i) => {
      dummy.position.set(b.pos[0], b.pos[1], b.pos[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.size[0], b.size[1], b.size[2]);
      dummy.updateMatrix();
      panelRef.current?.setMatrixAt(i, dummy.matrix);
      panelRef.current?.setColorAt(i, color.set(b.col));
    });

    // Stainless cubicle pilasters, feet & door latches (instanced -> 1 DC)
    const metalBoxes: { pos: [number, number, number]; size: [number, number, number] }[] = [
      { pos: [16.02, 0.98, 37.0], size: [0.07, 1.96, 0.08] },
      { pos: [16.02, 0.98, 38.7], size: [0.07, 1.96, 0.08] },
      { pos: [16.02, 0.98, 40.4], size: [0.07, 1.96, 0.08] },
      { pos: [16.05, 1.0, 38.45], size: [0.04, 0.14, 0.06] },
      { pos: [16.05, 1.0, 40.15], size: [0.04, 0.14, 0.06] },
    ];
    metalBoxes.forEach((m, i) => {
      dummy.position.set(m.pos[0], m.pos[1], m.pos[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(m.size[0], m.size[1], m.size[2]);
      dummy.updateMatrix();
      metalRef.current?.setMatrixAt(i, dummy.matrix);
    });

    if (panelRef.current) {
      panelRef.current.instanceMatrix.needsUpdate = true;
      panelRef.current.computeBoundingSphere();
      if (panelRef.current.instanceColor) panelRef.current.instanceColor.needsUpdate = true;
    }
    if (metalRef.current) {
      metalRef.current.instanceMatrix.needsUpdate = true;
      metalRef.current.computeBoundingSphere();
    }
  }, []);

  return (
    <group name="room-toilet">
      <instancedMesh ref={panelRef} args={[undefined, undefined, 9]} frustumCulled={false} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.34} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={metalRef} args={[undefined, undefined, 5]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.82} roughness={0.28} />
      </instancedMesh>

      {/* Washbasin Counter along North wall Z=36.5 (X=16.7..18.8) */}
      <group position={[17.75, 0, 36.52]}>
        <mesh position={[0, 0.42, 0]} receiveShadow>
          <boxGeometry args={[2.1, 0.84, 0.52]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.86, 0]} receiveShadow>
          <boxGeometry args={[2.14, 0.05, 0.56]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.25} metalness={0.12} />
        </mesh>
        {[-0.52, 0.52].map((bx) => (
          <group key={bx} position={[bx, 0.89, 0.02]}>
            <mesh>
              <boxGeometry args={[0.52, 0.03, 0.36]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.2} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0.12, -0.18]}>
              <cylinderGeometry args={[0.018, 0.018, 0.22, 8]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* Wall Mirror above washbasins */}
        <mesh position={[0, 1.46, -0.25]}>
          <boxGeometry args={[1.9, 0.72, 0.03]} />
          <meshStandardMaterial color="#E0F2FE" metalness={0.65} roughness={0.14} />
        </mesh>
      </group>
    </group>
  );
}

/** Kantin / Cafeteria interior (X: 54.6..59.7, Z: 36.2..41.0, corridor door at X=57.2, Z=41.2) */
function CanteenRoom() {
  const woodRef = useRef<THREE.InstancedMesh>(null);
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 1), []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // 2 light-wood dining tables + 4 benches at X=55.6 & X=58.7, Z=38.65 (1.75m center aisle for door at X=57.2)
    const tableXs = [55.6, 58.7];
    const tableZ = 38.65;
    let wIdx = 0;
    let fIdx = 0;

    for (const tx of tableXs) {
      // Tabletop (1.35m x 0.78m)
      dummy.position.set(tx, 0.75, tableZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.35, 0.055, 0.78);
      dummy.updateMatrix();
      woodRef.current?.setMatrixAt(wIdx, dummy.matrix);
      woodRef.current?.setColorAt(wIdx, color.set('#DEB887'));
      wIdx += 1;

      // 2 benches parallel along north & south sides of table
      for (const bzOff of [-0.6, 0.6]) {
        dummy.position.set(tx, 0.45, tableZ + bzOff);
        dummy.scale.set(1.28, 0.045, 0.3);
        dummy.updateMatrix();
        woodRef.current?.setMatrixAt(wIdx, dummy.matrix);
        woodRef.current?.setColorAt(wIdx, color.set('#D2A679'));
        wIdx += 1;

        // 2 steel bench legs
        for (const lxOff of [-0.48, 0.48]) {
          dummy.position.set(tx + lxOff, 0.22, tableZ + bzOff);
          dummy.scale.set(0.05, 0.44, 0.26);
          dummy.updateMatrix();
          frameRef.current?.setMatrixAt(fIdx, dummy.matrix);
          fIdx += 1;
        }
      }

      // 4 steel table legs
      for (const lxOff of [-0.56, 0.56]) {
        for (const lzOff of [-0.31, 0.31]) {
          dummy.position.set(tx + lxOff, 0.365, tableZ + lzOff);
          dummy.scale.set(0.055, 0.73, 0.055);
          dummy.updateMatrix();
          frameRef.current?.setMatrixAt(fIdx, dummy.matrix);
          fIdx += 1;
        }
      }
    }

    if (woodRef.current) {
      woodRef.current.instanceMatrix.needsUpdate = true;
      woodRef.current.computeBoundingSphere();
      if (woodRef.current.instanceColor) woodRef.current.instanceColor.needsUpdate = true;
    }
    if (frameRef.current) {
      frameRef.current.instanceMatrix.needsUpdate = true;
      frameRef.current.computeBoundingSphere();
    }
  }, []);

  return (
    <group name="room-canteen">
      {/* Instanced light-wood cafeteria tables & benches (2 draw calls) */}
      <instancedMesh ref={woodRef} args={[undefined, undefined, 6]} frustumCulled={false} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.62} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={frameRef} args={[undefined, undefined, 16]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
      </instancedMesh>

      {/* Stainless Pantry Counter & Water Dispenser along Z=36.6 (X=55.45..58.95) */}
      <group position={[57.2, 0, 36.6]}>
        <mesh position={[0, 0.43, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.86, 0.64]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.44} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.88, 0.01]} receiveShadow>
          <boxGeometry args={[3.5, 0.05, 0.68]} />
          <meshStandardMaterial
            color="#CBD5E1"
            metalness={0.84}
            roughness={0.28}
            bumpMap={brushedMetal.bumpMap}
            bumpScale={0.022}
            roughnessMap={brushedMetal.roughnessMap}
          />
        </mesh>
        <mesh position={[0, 0.98, -0.32]}>
          <boxGeometry args={[3.5, 0.16, 0.04]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.84} roughness={0.28} />
        </mesh>

        {/* Stainless Hot/Cold Water Dispenser + Blue 19L Gallon on West end */}
        <group position={[-1.25, 0.91, 0]}>
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry args={[0.36, 0.56, 0.36]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.36, 12]} />
            <meshStandardMaterial
              color="#38BDF8"
              transparent
              opacity={0.55}
              roughness={0.14}
              metalness={0.1}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Stainless Beverage Urn & Tray Station on East end */}
        <mesh position={[0.85, 1.12, -0.04]}>
          <cylinderGeometry args={[0.16, 0.16, 0.44, 12]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[1.32, 1.06, -0.02]}>
          <boxGeometry args={[0.52, 0.32, 0.38]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

/** Subtle downward pale-blue translucent airflow ribbons at all 4 dock doors (single useFrame, no reactive store sub) */
function AirCurtainStreaks() {
  const streakTex = useMemo(() => getAirCurtainStreakTexture(), []);
  const offsetRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rate = useBakeryStore.getState().running ? 0.65 : 0.12;
    offsetRef.current = (offsetRef.current + dt * rate) % 1;
    getAirCurtainStreakTexture().offset.y = offsetRef.current;
  });

  const docks: { pos: [number, number, number]; width: number; height: number; rotY: number }[] = [
    { pos: [0.35, 1.66, 11.0], width: 5.2, height: 3.2, rotY: Math.PI / 2 },
    { pos: [0.35, 1.62, 23.1], width: 3.7, height: 3.0, rotY: Math.PI / 2 },
    { pos: [59.65, 1.66, 13.75], width: 4.9, height: 3.2, rotY: -Math.PI / 2 },
    { pos: [59.65, 1.66, 26.4], width: 4.3, height: 3.1, rotY: -Math.PI / 2 },
  ];

  return (
    <group name="air-curtain-streaks" userData={{ dynamic: true }}>
      {docks.map((d, i) => (
        <mesh key={i} position={d.pos} rotation={[0, d.rotY, 0]}>
          <planeGeometry args={[d.width, d.height]} />
          <meshBasicMaterial
            map={streakTex}
            color="#BAE6FD"
            transparent
            opacity={0.42}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

export function InteriorRooms() {
  return (
    <group name="interior-rooms">
      <StaticMeshBatcher name="batched-interior-rooms">
        <QcLabRoom />
        <SupervisorOfficeRoom />
        <LockerRoom />
        <ToiletRoom />
        <CanteenRoom />
      </StaticMeshBatcher>
      <AirCurtainStreaks />
    </group>
  );
}
