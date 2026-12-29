import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WORKERS } from '../config/routes';
import { useBakeryStore } from '../store';
import type { WorkerDef } from '../types';

type AnimationArchetype = 'handling' | 'inspecting' | 'monitoring';

interface CompiledWorker {
  worker: WorkerDef;
  archetype: AnimationArchetype;
  hasApron: boolean;
  apronColor: string;
  gloveColor: string;
  baseMat: THREE.Matrix4;
  animTime: number;
}

function getWorkerArchetype(worker: WorkerDef): AnimationArchetype {
  const r = worker.role.toLowerCase();
  if (r.includes('penerimaan') || r.includes('qc') || r.includes('pre-weighing')) {
    return 'inspecting';
  }
  if (r.includes('monitor') || r.includes('mixing') || r.includes('ccp') || r.includes('filling')) {
    return 'monitoring';
  }
  return 'handling';
}

// Reusable scratch objects (zero per-frame allocations)
const M_BODY = new THREE.Matrix4();
const M_TORSO = new THREE.Matrix4();
const M_SHOULDER = new THREE.Matrix4();
const M_ELBOW = new THREE.Matrix4();
const M_HEAD = new THREE.Matrix4();
const M_LOCAL = new THREE.Matrix4();
const M_OUT = new THREE.Matrix4();
const EULER = new THREE.Euler();
const QUAT = new THREE.Quaternion();
const VEC_POS = new THREE.Vector3();
const VEC_SCALE = new THREE.Vector3(1, 1, 1);
const Q_ID = new THREE.Quaternion();
const Q_Z90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

function composeLocal(
  out: THREE.Matrix4,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
) {
  VEC_POS.set(px, py, pz);
  if (rx === 0 && ry === 0 && rz === 0) {
    QUAT.copy(Q_ID);
  } else {
    EULER.set(rx, ry, rz, 'XYZ');
    QUAT.setFromEuler(EULER);
  }
  VEC_SCALE.set(sx, sy, sz);
  out.compose(VEC_POS, QUAT, VEC_SCALE);
}

/**
 * All 18 articulated, animated APD workers rendered via 11 InstancedMeshes
 * (cuts 486 draw calls -> 11 draw calls, 0 shadow draws, 1 consolidated useFrame).
 */
function WorkersInstanced() {
  const bootSoleRef = useRef<THREE.InstancedMesh>(null);
  const bootUpperRef = useRef<THREE.InstancedMesh>(null);
  const legRef = useRef<THREE.InstancedMesh>(null);
  const hipRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const yokeRef = useRef<THREE.InstancedMesh>(null);
  const apronRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const handRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const maskRef = useRef<THREE.InstancedMesh>(null);
  const hairnetRef = useRef<THREE.InstancedMesh>(null);

  const compiled = useMemo<CompiledWorker[]>(() => {
    return WORKERS.map((worker, i) => {
      const baseMat = new THREE.Matrix4();
      composeLocal(baseMat, worker.position[0], worker.position[1], worker.position[2], 0, worker.rotationY, 0);
      const hasApron = worker.zone === 'filling' || worker.zone === 'fg' || worker.zone === 'white';
      const apronColor =
        worker.zone === 'filling' ? '#2563EB' : worker.zone === 'fg' ? '#1E40AF' : '#E0F2FE';
      return {
        worker,
        archetype: getWorkerArchetype(worker),
        hasApron,
        apronColor,
        gloveColor: worker.hasGloves ? '#0EA5E9' : '#E5B893',
        baseMat,
        animTime: i * 1.13,
      };
    });
  }, []);

  const animTimesRef = useRef<number[]>([]);

  const counts = useMemo(() => {
    const n = compiled.length;
    let aprons = 0;
    let masks = 0;
    let hairnets = 0;
    for (const c of compiled) {
      if (c.hasApron) aprons += 1;
      if (c.worker.hasMask) masks += 1;
      if (!c.worker.missingHairnet) hairnets += 1;
    }
    return { n, aprons, masks, hairnets };
  }, [compiled]);

  // Populate static lower body (boots, legs, hips) & per-instance colors once on mount
  useEffect(() => {
    animTimesRef.current = compiled.map((c) => c.animTime);
    const color = new THREE.Color();

    let apronIdx = 0;
    let hairnetIdx = 0;

    compiled.forEach((c, i) => {
      const { worker } = c;
      const bootCol = color.set(worker.bootColor).clone();
      const uniCol = color.set(worker.uniformColor).clone();
      const gloveCol = color.set(c.gloveColor).clone();

      // Left & right boots + legs
      const sides = [-0.095, 0.095];
      sides.forEach((lx, sIdx) => {
        const idx = i * 2 + sIdx;

        composeLocal(M_LOCAL, lx, 0.025, 0.035);
        M_OUT.multiplyMatrices(c.baseMat, M_LOCAL);
        bootSoleRef.current?.setMatrixAt(idx, M_OUT);

        composeLocal(M_LOCAL, lx, 0.14, 0.015);
        M_OUT.multiplyMatrices(c.baseMat, M_LOCAL);
        bootUpperRef.current?.setMatrixAt(idx, M_OUT);
        bootUpperRef.current?.setColorAt(idx, bootCol);

        composeLocal(M_LOCAL, lx, 0.52, -0.01);
        M_OUT.multiplyMatrices(c.baseMat, M_LOCAL);
        legRef.current?.setMatrixAt(idx, M_OUT);
        legRef.current?.setColorAt(idx, uniCol);
      });

      // Hip
      composeLocal(M_LOCAL, 0, 0.78, -0.01);
      M_OUT.multiplyMatrices(c.baseMat, M_LOCAL);
      hipRef.current?.setMatrixAt(i, M_OUT);
      hipRef.current?.setColorAt(i, uniCol);

      // Animated upper body colors
      torsoRef.current?.setColorAt(i, uniCol);
      yokeRef.current?.setColorAt(i, uniCol);

      if (c.hasApron) {
        apronRef.current?.setColorAt(apronIdx, color.set(c.apronColor));
        apronIdx += 1;
      }

      for (let a = 0; a < 4; a++) {
        armRef.current?.setColorAt(i * 4 + a, uniCol);
      }
      handRef.current?.setColorAt(i * 2, gloveCol);
      handRef.current?.setColorAt(i * 2 + 1, gloveCol);

      if (!worker.missingHairnet) {
        hairnetRef.current?.setColorAt(hairnetIdx, color.set(worker.hairnetColor));
        hairnetIdx += 1;
      }
    });

    const allRefs = [
      bootSoleRef,
      bootUpperRef,
      legRef,
      hipRef,
      torsoRef,
      yokeRef,
      apronRef,
      armRef,
      handRef,
      headRef,
      maskRef,
      hairnetRef,
    ];
    for (const ref of allRefs) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, [compiled]);

  // Single consolidated useFrame animating all 18 workers' upper bodies via InstancedMesh matrices
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rate = useBakeryStore.getState().running ? 1.0 : 0.14;
    const step = dt * rate;
    const times = animTimesRef.current;

    let apronIdx = 0;
    let maskIdx = 0;
    let hairnetIdx = 0;

    for (let i = 0; i < compiled.length; i++) {
      const c = compiled[i];
      const t = (times[i] ?? c.animTime) + step;
      times[i] = t;

      const bobY = Math.sin(t * 2.2) * 0.01;
      let torsoRx = 0.02;
      let torsoRy = 0;
      let lShRx = -0.18;
      let lShRz = 0.07;
      let lElRx = -0.32;
      let rShRx = -0.48;
      let rShRz = -0.08;
      let rElRx = -0.55;
      let headRx = 0.04;
      let headRy = 0;

      if (c.archetype === 'handling') {
        torsoRx = 0.06 + Math.sin(t * 2.4) * 0.035;
        lShRx = -0.42 + Math.sin(t * 2.4) * 0.22;
        lShRz = 0.08 + Math.cos(t * 1.2) * 0.04;
        lElRx = -0.58 + Math.cos(t * 2.4) * 0.18;
        rShRx = -0.45 + Math.sin(t * 2.4 + Math.PI * 0.65) * 0.24;
        rShRz = -0.08 - Math.cos(t * 1.2) * 0.04;
        rElRx = -0.62 + Math.cos(t * 2.4 + Math.PI * 0.65) * 0.2;
        headRx = 0.16 + Math.sin(t * 1.2) * 0.04;
        headRy = Math.sin(t * 1.1) * 0.16;
      } else if (c.archetype === 'inspecting') {
        torsoRx = 0.03;
        lShRx = -0.45;
        lShRz = 0.12;
        lElRx = -0.82;
        rShRx = -0.32 + Math.sin(t * 1.9) * 0.16;
        rShRz = -0.1;
        rElRx = -0.7 + Math.cos(t * 1.9) * 0.16;
        headRx = 0.12 + Math.sin(t * 0.9) * 0.08;
        headRy = Math.sin(t * 0.65) * 0.26;
      } else {
        torsoRx = 0.02;
        torsoRy = Math.sin(t * 0.55) * 0.08;
        lShRx = -0.18 + Math.sin(t * 1.1) * 0.06;
        lShRz = 0.07;
        lElRx = -0.32;
        rShRx = -0.48 + Math.sin(t * 1.4) * 0.14;
        rShRz = -0.08;
        rElRx = -0.55 + Math.cos(t * 1.4) * 0.12;
        headRx = 0.04 + Math.sin(t * 0.7) * 0.05;
        headRy = Math.sin(t * 0.6) * 0.28;
      }

      // World body -> torso pivot
      composeLocal(M_LOCAL, 0, 0.84 + bobY, 0, torsoRx, torsoRy, 0);
      M_TORSO.multiplyMatrices(c.baseMat, M_LOCAL);

      // Torso cylinder
      composeLocal(M_LOCAL, 0, 0.25, 0);
      M_OUT.multiplyMatrices(M_TORSO, M_LOCAL);
      torsoRef.current?.setMatrixAt(i, M_OUT);

      // Shoulder yoke
      VEC_POS.set(0, 0.46, 0);
      VEC_SCALE.set(1, 1, 1);
      M_LOCAL.compose(VEC_POS, Q_Z90, VEC_SCALE);
      M_OUT.multiplyMatrices(M_TORSO, M_LOCAL);
      yokeRef.current?.setMatrixAt(i, M_OUT);

      // Zone-coded apron
      if (c.hasApron) {
        composeLocal(M_LOCAL, 0, 0.16, 0.15);
        M_OUT.multiplyMatrices(M_TORSO, M_LOCAL);
        apronRef.current?.setMatrixAt(apronIdx, M_OUT);
        apronIdx += 1;
      }

      // Left arm (shoulder -> upper arm -> elbow -> forearm -> hand)
      composeLocal(M_LOCAL, -0.23, 0.45, 0, lShRx, 0, lShRz);
      M_SHOULDER.multiplyMatrices(M_TORSO, M_LOCAL);
      composeLocal(M_LOCAL, 0, -0.12, 0);
      M_OUT.multiplyMatrices(M_SHOULDER, M_LOCAL);
      armRef.current?.setMatrixAt(i * 4, M_OUT);

      composeLocal(M_LOCAL, 0, -0.24, 0, lElRx, 0, 0);
      M_ELBOW.multiplyMatrices(M_SHOULDER, M_LOCAL);
      composeLocal(M_LOCAL, 0, -0.11, 0, 0, 0, 0, 0.86, 0.92, 0.86);
      M_OUT.multiplyMatrices(M_ELBOW, M_LOCAL);
      armRef.current?.setMatrixAt(i * 4 + 1, M_OUT);

      composeLocal(M_LOCAL, 0, -0.24, 0.015);
      M_OUT.multiplyMatrices(M_ELBOW, M_LOCAL);
      handRef.current?.setMatrixAt(i * 2, M_OUT);

      // Right arm
      composeLocal(M_LOCAL, 0.23, 0.45, 0, rShRx, 0, rShRz);
      M_SHOULDER.multiplyMatrices(M_TORSO, M_LOCAL);
      composeLocal(M_LOCAL, 0, -0.12, 0);
      M_OUT.multiplyMatrices(M_SHOULDER, M_LOCAL);
      armRef.current?.setMatrixAt(i * 4 + 2, M_OUT);

      composeLocal(M_LOCAL, 0, -0.24, 0, rElRx, 0, 0);
      M_ELBOW.multiplyMatrices(M_SHOULDER, M_LOCAL);
      composeLocal(M_LOCAL, 0, -0.11, 0, 0, 0, 0, 0.86, 0.92, 0.86);
      M_OUT.multiplyMatrices(M_ELBOW, M_LOCAL);
      armRef.current?.setMatrixAt(i * 4 + 3, M_OUT);

      composeLocal(M_LOCAL, 0, -0.24, 0.015);
      M_OUT.multiplyMatrices(M_ELBOW, M_LOCAL);
      handRef.current?.setMatrixAt(i * 2 + 1, M_OUT);

      // Head + mask + hairnet
      composeLocal(M_LOCAL, 0, 0.67, 0, headRx, headRy, 0);
      M_HEAD.multiplyMatrices(M_TORSO, M_LOCAL);
      headRef.current?.setMatrixAt(i, M_HEAD);

      if (c.worker.hasMask) {
        composeLocal(M_LOCAL, 0, -0.042, 0.098);
        M_OUT.multiplyMatrices(M_HEAD, M_LOCAL);
        maskRef.current?.setMatrixAt(maskIdx, M_OUT);
        maskIdx += 1;
      }

      if (!c.worker.missingHairnet) {
        composeLocal(M_LOCAL, 0, 0.038, -0.012);
        M_OUT.multiplyMatrices(M_HEAD, M_LOCAL);
        hairnetRef.current?.setMatrixAt(hairnetIdx, M_OUT);
        hairnetIdx += 1;
      }
    }

    if (torsoRef.current) torsoRef.current.instanceMatrix.needsUpdate = true;
    if (yokeRef.current) yokeRef.current.instanceMatrix.needsUpdate = true;
    if (apronRef.current) apronRef.current.instanceMatrix.needsUpdate = true;
    if (armRef.current) armRef.current.instanceMatrix.needsUpdate = true;
    if (handRef.current) handRef.current.instanceMatrix.needsUpdate = true;
    if (headRef.current) headRef.current.instanceMatrix.needsUpdate = true;
    if (maskRef.current) maskRef.current.instanceMatrix.needsUpdate = true;
    if (hairnetRef.current) hairnetRef.current.instanceMatrix.needsUpdate = true;
  });

  // Avoid unused var M_BODY warning
  void M_BODY;

  return (
    <group name="apd-workers">
      <instancedMesh ref={bootSoleRef} args={[undefined, undefined, counts.n * 2]} frustumCulled={false}>
        <boxGeometry args={[0.115, 0.05, 0.24]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.65} />
      </instancedMesh>
      <instancedMesh ref={bootUpperRef} args={[undefined, undefined, counts.n * 2]} frustumCulled={false}>
        <cylinderGeometry args={[0.06, 0.065, 0.26, 8]} />
        <meshStandardMaterial roughness={0.38} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={legRef} args={[undefined, undefined, counts.n * 2]} frustumCulled={false}>
        <cylinderGeometry args={[0.072, 0.06, 0.48, 8]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={hipRef} args={[undefined, undefined, counts.n]} frustumCulled={false}>
        <boxGeometry args={[0.32, 0.14, 0.19]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={torsoRef} args={[undefined, undefined, counts.n]} frustumCulled={false}>
        <cylinderGeometry args={[0.19, 0.165, 0.5, 10]} />
        <meshStandardMaterial roughness={0.66} />
      </instancedMesh>
      <instancedMesh ref={yokeRef} args={[undefined, undefined, counts.n]} frustumCulled={false}>
        <capsuleGeometry args={[0.082, 0.28, 4, 8]} />
        <meshStandardMaterial roughness={0.66} />
      </instancedMesh>
      {counts.aprons > 0 && (
        <instancedMesh ref={apronRef} args={[undefined, undefined, counts.aprons]} frustumCulled={false}>
          <boxGeometry args={[0.29, 0.62, 0.028]} />
          <meshStandardMaterial roughness={0.42} metalness={0.05} />
        </instancedMesh>
      )}
      <instancedMesh ref={armRef} args={[undefined, undefined, counts.n * 4]} frustumCulled={false}>
        <cylinderGeometry args={[0.052, 0.044, 0.24, 7]} />
        <meshStandardMaterial roughness={0.68} />
      </instancedMesh>
      <instancedMesh ref={handRef} args={[undefined, undefined, counts.n * 2]} frustumCulled={false}>
        <capsuleGeometry args={[0.036, 0.055, 4, 6]} />
        <meshStandardMaterial roughness={0.36} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, counts.n]} frustumCulled={false}>
        <sphereGeometry args={[0.135, 10, 8]} />
        <meshStandardMaterial color="#E5B893" roughness={0.68} />
      </instancedMesh>
      {counts.masks > 0 && (
        <instancedMesh ref={maskRef} args={[undefined, undefined, counts.masks]} frustumCulled={false}>
          <cylinderGeometry args={[0.105, 0.092, 0.095, 8, 1, false, -Math.PI * 0.42, Math.PI * 0.84]} />
          <meshStandardMaterial color="#E0F2FE" roughness={0.65} />
        </instancedMesh>
      )}
      {counts.hairnets > 0 && (
        <instancedMesh ref={hairnetRef} args={[undefined, undefined, counts.hairnets]} frustumCulled={false}>
          <sphereGeometry args={[0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial roughness={0.74} />
        </instancedMesh>
      )}
    </group>
  );
}

export function Workers() {
  const showWorkers = useBakeryStore((s) => s.layers.workers);
  if (!showWorkers) return null;
  return <WorkersInstanced />;
}
