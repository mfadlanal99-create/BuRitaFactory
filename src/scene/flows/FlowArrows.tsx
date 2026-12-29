import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';

interface CompiledFlowPath {
  id: string;
  color: string;
  curve: THREE.CatmullRomCurve3;
  tubeGeo: THREE.TubeGeometry;
  markerCount: number;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const POS_VEC = new THREE.Vector3();
const TAN_VEC = new THREE.Vector3();
const QUAT = new THREE.Quaternion();
const DUMMY_MAT = new THREE.Matrix4();
const SCALE_ONE = new THREE.Vector3(1, 1, 1);

export function FlowArrows() {
  const showMaterial = useBakeryStore((s) => s.layers.materialFlow);
  const showCooked = useBakeryStore((s) => s.layers.cookedFlow);
  const showPersonnel = useBakeryStore((s) => s.layers.personnelFlow);
  const showWaste = useBakeryStore((s) => s.layers.wasteFlow);

  const compiledPaths = useMemo<CompiledFlowPath[]>(() => {
    const visible = FACILITY_CONFIG.flowPaths.filter((p) => {
      if (p.type === 'material') return showMaterial;
      if (p.type === 'cooked') return showCooked;
      if (p.type === 'personnel') return showPersonnel;
      if (p.type === 'waste') return showWaste;
      return false;
    });

    return visible.map((path) => {
      const pts = path.points.map((p) => new THREE.Vector3(p[0], p[1] + 0.14, p[2]));
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
      const len = curve.getLength();
      const tubeGeo = new THREE.TubeGeometry(curve, Math.max(32, Math.ceil(len * 1.8)), 0.065, 6, false);
      const markerCount = Math.max(3, Math.min(12, Math.floor(len / 5.5)));
      return { id: path.id, color: path.color, curve, tubeGeo, markerCount };
    });
  }, [showMaterial, showCooked, showPersonnel, showWaste]);

  useEffect(() => {
    return () => {
      for (const p of compiledPaths) {
        p.tubeGeo.dispose();
      }
    };
  }, [compiledPaths]);

  const totalMarkers = useMemo(
    () => compiledPaths.reduce((acc, p) => acc + p.markerCount, 0),
    [compiledPaths]
  );

  const coneMeshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = coneMeshRef.current;
    if (!mesh || totalMarkers === 0) return;
    const color = new THREE.Color();
    let idx = 0;
    for (const p of compiledPaths) {
      // Scale linear RGB slightly above 1.08 so selective HDR bloom gives chevrons a crisp subtle accent
      color.set(p.color).multiplyScalar(1.35);
      for (let i = 0; i < p.markerCount; i++) {
        mesh.setColorAt(idx, color);
        idx += 1;
      }
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [compiledPaths, totalMarkers]);

  // Single consolidated useFrame updating all animated flow chevrons via InstancedMesh
  useFrame(({ clock }) => {
    const mesh = coneMeshRef.current;
    if (!mesh || totalMarkers === 0) return;
    const baseT = (clock.getElapsedTime() * 0.12) % 1;
    let idx = 0;

    for (let pi = 0; pi < compiledPaths.length; pi++) {
      const p = compiledPaths[pi];
      const count = p.markerCount;
      for (let i = 0; i < count; i++) {
        const t = (baseT + i / count) % 1;
        p.curve.getPointAt(t, POS_VEC);
        p.curve.getTangentAt(t, TAN_VEC);
        QUAT.setFromUnitVectors(UP_VEC, TAN_VEC.normalize());
        DUMMY_MAT.compose(POS_VEC, QUAT, SCALE_ONE);
        mesh.setMatrixAt(idx, DUMMY_MAT);
        idx += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (compiledPaths.length === 0) return null;

  return (
    <group name="animated-flow-arrows">
      {compiledPaths.map((p) => (
        <mesh key={p.id} geometry={p.tubeGeo}>
          <meshStandardMaterial
            color={p.color}
            transparent
            opacity={0.42}
            roughness={0.35}
            depthWrite={false}
          />
        </mesh>
      ))}
      <instancedMesh
        key={totalMarkers}
        ref={coneMeshRef}
        args={[undefined, undefined, totalMarkers]}
        frustumCulled={false}
      >
        <coneGeometry args={[0.17, 0.42, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
