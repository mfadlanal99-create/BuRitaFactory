import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { SafetyItemDef } from '../../types';
import { getBrushedMetalPbr } from '../pbrTextures';
import {
  getLabelTexture,
  getSafetyFloorPadTexture,
  getSafetyPlacardTexture,
  type SafetyPlacardKind,
} from './sceneTextures';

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

interface HazardSignSpec {
  id: string;
  kind: Extract<SafetyPlacardKind, 'high_voltage' | 'hot_surface' | 'noise_genset'>;
  position: [number, number, number];
  rotationY: number;
  withPost?: boolean;
}

const ISO_HAZARD_SIGNS: HazardSignSpec[] = [
  { id: 'hz-boiler', kind: 'hot_surface', position: [16.2, 1.65, -10.72], rotationY: 0, withPost: true },
  { id: 'hz-kettle', kind: 'hot_surface', position: [30.4, 2.0, 35.8], rotationY: Math.PI },
  { id: 'hz-oven', kind: 'hot_surface', position: [35.2, 2.3, 10.6], rotationY: 0, withPost: true },
  { id: 'hz-steamer', kind: 'hot_surface', position: [35.2, 2.3, 24.6], rotationY: 0, withPost: true },
  { id: 'hz-trf', kind: 'high_voltage', position: [48.8, 1.65, -10.72], rotationY: 0, withPost: true },
  { id: 'hz-mdp', kind: 'high_voltage', position: [53.9, 1.65, -10.72], rotationY: 0, withPost: true },
  { id: 'hz-genset', kind: 'noise_genset', position: [56.4, 1.65, -10.72], rotationY: 0, withPost: true },
];

function InstancedTexturedQuads({
  matrices,
  texture,
  polygonOffset = false,
  doubleSide = false,
}: {
  matrices: THREE.Matrix4[];
  texture: THREE.CanvasTexture;
  polygonOffset?: boolean;
  doubleSide?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!ref.current || matrices.length === 0) return;
    matrices.forEach((m, i) => {
      ref.current!.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [matrices]);

  if (matrices.length === 0) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, matrices.length]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={texture}
        side={doubleSide ? THREE.DoubleSide : THREE.FrontSide}
        polygonOffset={polygonOffset}
        polygonOffsetFactor={polygonOffset ? -4 : 0}
      />
    </instancedMesh>
  );
}

function EmergencyExitSign({ item, cutaway }: { item: SafetyItemDef; cutaway: boolean }) {
  const exitTex = useMemo(
    () =>
      getLabelTexture('EXIT ▸', undefined, {
        bg: '#00873E',
        fg: '#FFFFFF',
        border: '#86EFAC',
        width: 256,
        height: 88,
        fontSize: 44,
        radius: 10,
      }),
    []
  );
  const signY = cutaway && item.position[2] > 43 ? 1.34 : 2.38;

  return (
    <group position={item.position} rotation={[0, item.rotationY, 0]}>
      <mesh position={[0, signY, 0.12]}>
        <planeGeometry args={[0.78, 0.28]} />
        <meshStandardMaterial
          map={exitTex}
          emissive="#22C55E"
          emissiveMap={exitTex}
          emissiveIntensity={1.85}
          toneMapped={false}
          roughness={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/**
 * All Hygiene & Safety fixtures (sinks, hand dryers, bootwashes, air showers, turnstiles,
 * mirrors, eyewashes, APARs, hydrants, P3K boxes, K3 floor pads & ISO 7010 placards)
 * batched into InstancedMeshes to keep draw calls lean.
 */
export function HygieneAndSafety() {
  const cutaway = useBakeryStore((s) => s.cutaway);
  const boxRef = useRef<THREE.InstancedMesh>(null);
  const cylRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);

  const { boxes, cyls, glasses } = useMemo(() => {
    const bList: PrimInstance[] = [];
    const cList: PrimInstance[] = [];
    const gList: PrimInstance[] = [];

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
      color: string,
      lrx = 0,
      lry = 0,
      lrz = 0
    ) => cList.push({ matrix: makeMatrix(p, ry, lx, ly, lz, r, h, r, lrx, lry, lrz), color });

    const addGlass = (
      p: [number, number, number],
      ry: number,
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      color: string
    ) => gList.push({ matrix: makeMatrix(p, ry, lx, ly, lz, sx, sy, sz), color });

    for (const item of [...FACILITY_CONFIG.sinks, ...FACILITY_CONFIG.eyewashes]) {
      const p = item.position;
      const ry = item.rotationY;
      switch (item.kind) {
        case 'sink':
          // Proper Food-Factory Dual-Station Wall-Mounted Stainless Steel Handwash Trough (1.25 m wide)
          // 1. Deep stainless steel trough basin + front apron + under-sink drain shroud
          addBox(p, ry, 0, 0.8, 0.04, 1.24, 0.24, 0.44, '#CBD5E1');
          addBox(p, ry, 0, 0.91, 0.06, 1.12, 0.05, 0.32, '#64748B'); // Recessed trough bowl
          addBox(p, ry, 0, 0.46, -0.02, 0.92, 0.44, 0.28, '#94A3B8'); // Stainless knee-panel shroud
          // 2. Twin knee-operated stainless push paddles
          addBox(p, ry, -0.3, 0.56, 0.14, 0.16, 0.22, 0.04, '#E2E8F0');
          addBox(p, ry, 0.3, 0.56, 0.14, 0.16, 0.22, 0.04, '#E2E8F0');
          // 3. Full-width brushed stainless wall splashback + GMP hygiene blue header bar
          addBox(p, ry, 0, 1.36, -0.17, 1.26, 0.88, 0.04, '#E2E8F0');
          addBox(p, ry, 0, 1.84, -0.16, 1.26, 0.14, 0.05, '#0284C7');
          // 4. Twin chrome swan-neck sensor faucets + horizontal spouts + green IR sensor LEDs
          for (const fx of [-0.32, 0.32]) {
            addCyl(p, ry, fx, 1.08, -0.11, 0.018, 0.32, '#F8FAFC');
            addCyl(p, ry, fx, 1.22, -0.03, 0.016, 0.16, '#F8FAFC', Math.PI / 2);
            addBox(p, ry, fx, 1.02, -0.13, 0.05, 0.04, 0.04, '#10B981');
          }
          // 5. Wall-mounted Soap (Blue), Hand Sanitizer (Green) & Paper Towel Dispenser (White)
          addBox(p, ry, -0.44, 1.48, -0.11, 0.13, 0.24, 0.1, '#2563EB');
          addBox(p, ry, 0, 1.48, -0.11, 0.13, 0.24, 0.1, '#10B981');
          addBox(p, ry, 0.42, 1.48, -0.1, 0.26, 0.32, 0.12, '#F8FAFC');
          // 6. Covered stainless foot-pedal waste bin tucked neatly under right side
          addCyl(p, ry, 0.44, 0.24, 0.04, 0.14, 0.46, '#CBD5E1');
          addBox(p, ry, 0.44, 0.48, 0.04, 0.28, 0.04, 0.28, '#1E293B');
          break;
        case 'hand_dryer':
          addBox(p, ry, 0, 0, 0, 0.28, 0.36, 0.18, '#F8FAFC');
          addBox(p, ry, 0, -0.14, 0.04, 0.18, 0.06, 0.08, '#1E293B');
          break;
        case 'bootwash':
          addBox(p, ry, 0, 0.11, 0, 1.0, 0.22, 1.1, '#CBD5E1');
          addGlass(p, ry, 0, 0.225, 0, 0.82, 0.02, 0.92, '#38BDF8');
          addCyl(p, ry, -0.3, 0.28, 0, 0.065, 0.85, '#2563EB', Math.PI / 2);
          addCyl(p, ry, 0.3, 0.28, 0, 0.065, 0.85, '#2563EB', Math.PI / 2);
          addCyl(p, ry, -0.46, 0.58, 0, 0.025, 0.9, '#FACC15');
          addCyl(p, ry, 0.46, 0.58, 0, 0.025, 0.9, '#FACC15');
          addCyl(p, ry, -0.46, 1.02, 0, 0.025, 0.95, '#FACC15', Math.PI / 2);
          addCyl(p, ry, 0.46, 1.02, 0, 0.025, 0.95, '#FACC15', Math.PI / 2);
          break;
        case 'air_shower':
          addBox(p, ry, -0.65, 1.15, 0, 0.24, 2.3, 1.25, '#E2E8F0');
          addBox(p, ry, 0.65, 1.15, 0, 0.24, 2.3, 1.25, '#E2E8F0');
          addBox(p, ry, 0, 2.25, 0, 1.54, 0.24, 1.28, '#CBD5E1');
          addGlass(p, ry, 0, 1.25, 0.56, 1.05, 1.65, 0.03, '#BAE6FD');
          for (const zOff of [-0.35, 0.35]) {
            addCyl(p, ry, -0.51, 1.45, zOff, 0.045, 0.05, '#38BDF8', 0, 0, Math.PI / 2);
            addCyl(p, ry, 0.51, 1.45, zOff, 0.045, 0.05, '#38BDF8', 0, 0, Math.PI / 2);
          }
          break;
        case 'turnstile':
          addBox(p, ry, -0.48, 0.5, 0, 0.2, 1.0, 0.5, '#CBD5E1');
          addBox(p, ry, 0.48, 0.5, 0, 0.2, 1.0, 0.5, '#CBD5E1');
          addCyl(p, ry, 0, 0.78, 0, 0.025, 0.85, '#E2E8F0', 0, 0, Math.PI / 2);
          addBox(p, ry, 0.48, 1.02, 0.16, 0.07, 0.07, 0.07, '#10B981');
          break;
        case 'mirror_apd':
          addBox(p, ry, 0, 0, 0, 0.72, 1.45, 0.05, '#94A3B8');
          addBox(p, ry, 0, 0, 0.028, 0.62, 1.32, 0.01, '#E0F2FE');
          break;
        case 'eyewash':
          addCyl(p, ry, 0, 0.55, 0, 0.055, 1.1, '#16A34A');
          addCyl(p, ry, 0, 0.03, 0, 0.23, 0.06, '#16A34A');
          addCyl(p, ry, 0, 1.05, 0, 0.21, 0.14, '#FACC15');
          addCyl(p, ry, 0, 1.65, 0, 0.03, 1.1, '#16A34A');
          addCyl(p, ry, 0, 2.2, 0.18, 0.14, 0.14, '#FACC15');
          break;
      }
    }

    for (const item of FACILITY_CONFIG.fireExtinguishers) {
      const p = item.position;
      const ry = item.rotationY;
      addCyl(p, ry, 0, 0.36, 0, 0.11, 0.66, '#DC2626');
      addBox(p, ry, 0, 0.76, 0, 0.08, 0.08, 0.12, '#1E293B');
      addCyl(p, ry, 0, 0.42, 0, 0.114, 0.09, '#FACC15');
    }

    for (const item of FACILITY_CONFIG.hydrants) {
      const p = item.position;
      const ry = item.rotationY;
      addBox(p, ry, 0, 0.75, 0, 0.72, 1.35, 0.28, '#DC2626');
      addGlass(p, ry, 0, 0.82, 0.145, 0.52, 0.68, 0.015, '#E0F2FE');
    }

    for (const item of FACILITY_CONFIG.firstAidKits) {
      const p = item.position;
      const ry = item.rotationY;
      addBox(p, ry, 0, 0, 0, 0.38, 0.44, 0.14, '#FFFFFF');
      addBox(p, ry, 0, 0.02, 0.075, 0.18, 0.06, 0.01, '#16A34A');
      addBox(p, ry, 0, 0.02, 0.075, 0.06, 0.18, 0.01, '#16A34A');
    }

    // Grounded mounting posts for freestanding ISO 7010 hazard warning signs
    for (const hz of ISO_HAZARD_SIGNS) {
      if (!hz.withPost) continue;
      const postH = hz.position[1] - 0.1;
      addCyl([hz.position[0], 0, hz.position[2]], hz.rotationY, 0, postH / 2, -0.04, 0.026, postH, '#475569');
      addCyl([hz.position[0], 0, hz.position[2]], hz.rotationY, 0, 0.03, -0.04, 0.12, 0.06, '#334155');
    }

    return { boxes: bList, cyls: cList, glasses: gList };
  }, []);

  const k3Quads = useMemo(() => {
    const exitPads = FACILITY_CONFIG.emergencyDoors.map((item) =>
      makeMatrix(item.position, item.rotationY, 0, 0.027, 0.48, 1.4, 0.8, 1, -Math.PI / 2)
    );
    const aparPads = FACILITY_CONFIG.fireExtinguishers.map((item) =>
      makeMatrix(item.position, item.rotationY, 0, 0.027, 0.28, 1.0, 1.0, 1, -Math.PI / 2)
    );
    const aparSigns = FACILITY_CONFIG.fireExtinguishers.map((item) => {
      // Clamp wall placard Y cleanly below lowered cutaway walls (wall-pers-south 1.5m, wall-pers-corridor 1.75m)
      let sy = 1.72;
      if (cutaway) {
        if (item.position[2] > 43.5) {
          sy = 1.24;
        } else if (item.position[2] > 41.0) {
          sy = 1.46;
        }
      }
      return makeMatrix(item.position, item.rotationY, 0, sy, -0.15, 0.42, 0.42, 1);
    });
    const hydrantPads = FACILITY_CONFIG.hydrants.map((item) =>
      makeMatrix(item.position, item.rotationY, 0, 0.027, 0.38, 1.2, 1.0, 1, -Math.PI / 2)
    );
    const hydrantSigns = FACILITY_CONFIG.hydrants.map((item) => {
      const sy = cutaway && item.position[2] > 43 ? 1.42 : 1.82;
      return makeMatrix(item.position, item.rotationY, 0, sy, 0.16, 0.46, 0.46, 1);
    });
    const eyewashPads = FACILITY_CONFIG.eyewashes.map((item) =>
      makeMatrix(item.position, item.rotationY, 0, 0.027, 0, 1.0, 1.0, 1, -Math.PI / 2)
    );
    const eyewashSigns = FACILITY_CONFIG.eyewashes.map((item) =>
      makeMatrix(item.position, item.rotationY, 0, 2.3, 0.08, 0.62, 0.38, 1)
    );
    const p3kHeaders = FACILITY_CONFIG.firstAidKits.map((item) =>
      makeMatrix(item.position, item.rotationY, 0, 0.33, 0.08, 0.42, 0.17, 1)
    );
    const highVoltageSigns = ISO_HAZARD_SIGNS.filter((h) => h.kind === 'high_voltage').map((h) =>
      makeMatrix(h.position, h.rotationY, 0, 0, 0, 0.62, 0.62, 1)
    );
    const hotSurfaceSigns = ISO_HAZARD_SIGNS.filter((h) => h.kind === 'hot_surface').map((h) =>
      makeMatrix(h.position, h.rotationY, 0, 0, 0, 0.62, 0.62, 1)
    );
    const noiseGensetSigns = ISO_HAZARD_SIGNS.filter((h) => h.kind === 'noise_genset').map((h) =>
      makeMatrix(h.position, h.rotationY, 0, 0, 0, 0.62, 0.62, 1)
    );
    return {
      exitPads,
      aparPads,
      aparSigns,
      hydrantPads,
      hydrantSigns,
      eyewashPads,
      eyewashSigns,
      p3kHeaders,
      highVoltageSigns,
      hotSurfaceSigns,
      noiseGensetSigns,
    };
  }, [cutaway]);

  const k3Textures = useMemo(
    () => ({
      exitPad: getSafetyFloorPadTexture('exit'),
      aparPad: getSafetyFloorPadTexture('apar'),
      hydrantPad: getSafetyFloorPadTexture('hydrant'),
      eyewashPad: getSafetyFloorPadTexture('eyewash'),
      aparSign: getSafetyPlacardTexture('apar'),
      hydrantSign: getSafetyPlacardTexture('hydrant'),
      eyewashSign: getSafetyPlacardTexture('eyewash'),
      p3kHeader: getSafetyPlacardTexture('p3k'),
      highVoltage: getSafetyPlacardTexture('high_voltage'),
      hotSurface: getSafetyPlacardTexture('hot_surface'),
      noiseGenset: getSafetyPlacardTexture('noise_genset'),
    }),
    []
  );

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
    fill(glassRef, glasses);
  }, [boxes, cyls, glasses]);

  const brushedMetal = useMemo(() => getBrushedMetalPbr(2, 2), []);

  return (
    <group name="hygiene-and-safety">
      <instancedMesh ref={boxRef} args={[undefined, undefined, boxes.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.38}
          metalness={0.48}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.022}
          roughnessMap={brushedMetal.roughnessMap}
        />
      </instancedMesh>
      <instancedMesh ref={cylRef} args={[undefined, undefined, cyls.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial
          roughness={0.36}
          metalness={0.38}
          bumpMap={brushedMetal.bumpMap}
          bumpScale={0.022}
          roughnessMap={brushedMetal.roughnessMap}
        />
      </instancedMesh>
      <instancedMesh ref={glassRef} args={[undefined, undefined, glasses.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          transparent
          opacity={0.38}
          roughness={0.12}
          metalness={0.15}
          depthWrite={false}
        />
      </instancedMesh>
      {/* Instanced K3 floor clearance pads & ISO 7010 / Permenaker wall placards */}
      <InstancedTexturedQuads matrices={k3Quads.exitPads} texture={k3Textures.exitPad} polygonOffset />
      <InstancedTexturedQuads matrices={k3Quads.aparPads} texture={k3Textures.aparPad} polygonOffset />
      <InstancedTexturedQuads matrices={k3Quads.aparSigns} texture={k3Textures.aparSign} doubleSide />
      <InstancedTexturedQuads matrices={k3Quads.hydrantPads} texture={k3Textures.hydrantPad} polygonOffset />
      <InstancedTexturedQuads matrices={k3Quads.hydrantSigns} texture={k3Textures.hydrantSign} doubleSide />
      <InstancedTexturedQuads matrices={k3Quads.eyewashPads} texture={k3Textures.eyewashPad} polygonOffset />
      <InstancedTexturedQuads matrices={k3Quads.eyewashSigns} texture={k3Textures.eyewashSign} doubleSide />
      <InstancedTexturedQuads matrices={k3Quads.p3kHeaders} texture={k3Textures.p3kHeader} doubleSide />
      <InstancedTexturedQuads matrices={k3Quads.highVoltageSigns} texture={k3Textures.highVoltage} doubleSide />
      <InstancedTexturedQuads matrices={k3Quads.hotSurfaceSigns} texture={k3Textures.hotSurface} doubleSide />
      <InstancedTexturedQuads matrices={k3Quads.noiseGensetSigns} texture={k3Textures.noiseGenset} doubleSide />

      {FACILITY_CONFIG.emergencyDoors.map((item) => (
        <EmergencyExitSign key={item.id} item={item} cutaway={cutaway} />
      ))}
    </group>
  );
}
