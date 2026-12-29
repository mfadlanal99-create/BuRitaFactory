import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FACILITY_CONFIG } from '../../config/facilities';
import { useBakeryStore } from '../../store';
import type { CrossoverBridgeDef } from '../../types';
import { getBrushedMetalPbr, getDiamondTreadplatePbr } from '../pbrTextures';

const UP_VEC = new THREE.Vector3(0, 1, 0);
const SAFETY_YELLOW = '#FACC15';
const STAINLESS_STEEL = '#CBD5E1';
const STAINLESS_DARK = '#94A3B8';
const ANCHOR_BOLT_COLOR = '#334155';

const STEP_COUNT = 6;
const DECK_THICKNESS = 0.04;
const RAIL_TOP_HEIGHT = 0.96;
const RAIL_MID_HEIGHT = 0.48;
const STAIR_FOOT_RAIL_BASE_Y = 0.14;
const KICKPLATE_HEIGHT = 0.11;
const CROSSOVER_BRIDGES = FACILITY_CONFIG.crossoverBridges ?? [];

function makeParentMatrix(bridge: CrossoverBridgeDef): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(bridge.position[0], bridge.position[1], bridge.position[2]),
    new THREE.Quaternion().setFromAxisAngle(UP_VEC, bridge.rotationY ?? 0),
    new THREE.Vector3(1, 1, 1)
  );
}

function composeLocalBox(
  parent: THREE.Matrix4,
  lx: number,
  ly: number,
  lz: number,
  sx: number,
  sy: number,
  sz: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Matrix4 {
  const local = new THREE.Matrix4().compose(
    new THREE.Vector3(lx, ly, lz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  return parent.clone().multiply(local);
}

/**
 * Box oriented in the local YZ plane (same X for p1 & p2) so X stays strictly bridge-lateral.
 */
function composeLocalSlopeBox(
  parent: THREE.Matrix4,
  lx: number,
  y1: number,
  z1: number,
  y2: number,
  z2: number,
  widthX: number,
  thicknessPerp: number
): THREE.Matrix4 {
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dy, dz);
  const rotX = Math.atan2(dz, dy);
  return composeLocalBox(
    parent,
    lx,
    (y1 + y2) * 0.5,
    (z1 + z2) * 0.5,
    widthX,
    len,
    thicknessPerp,
    rotX,
    0,
    0
  );
}

function composeLocalCylinderSegment(
  parent: THREE.Matrix4,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number
): THREE.Matrix4 {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir.normalize());
  const local = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(radius, len, radius));
  return parent.clone().multiply(local);
}

function composeLocalSphere(
  parent: THREE.Matrix4,
  lx: number,
  ly: number,
  lz: number,
  radius: number
): THREE.Matrix4 {
  const local = new THREE.Matrix4().compose(
    new THREE.Vector3(lx, ly, lz),
    new THREE.Quaternion(),
    new THREE.Vector3(radius, radius, radius)
  );
  return parent.clone().multiply(local);
}

function applyMatrices(mesh: THREE.InstancedMesh | null, matrices: THREE.Matrix4[]) {
  if (!mesh) return;
  for (let i = 0; i < matrices.length; i++) {
    mesh.setMatrixAt(i, matrices[i]);
  }
  mesh.count = matrices.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

function createBridgeBadgeTexture(code: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top Safety Yellow header band
  ctx.fillStyle = SAFETY_YELLOW;
  ctx.fillRect(0, 0, canvas.width, 22);

  // Crisp subtle border
  ctx.strokeStyle = SAFETY_YELLOW;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K3 CROSSOVER', canvas.width / 2, 12);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(code, canvas.width / 2, 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function BridgeAssetBadge({ bridge }: { bridge: CrossoverBridgeDef }) {
  const tex = useMemo(() => createBridgeBadgeTexture(bridge.id), [bridge.id]);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  const deckTopY = bridge.clearanceHeight + DECK_THICKNESS;
  const legX = bridge.deckWidth * 0.5 - 0.028;
  const badgeY = deckTopY + RAIL_MID_HEIGHT;
  const badgeOffsetX = legX + 0.028;

  return (
    <group position={bridge.position} rotation={[0, bridge.rotationY ?? 0, 0]}>
      {/* East (+X) outward badge */}
      <mesh position={[badgeOffsetX - 0.006, badgeY, 0]} castShadow={false}>
        <boxGeometry args={[0.012, 0.165, 0.44]} />
        <meshStandardMaterial color={STAINLESS_DARK} metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[badgeOffsetX + 0.001, badgeY, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.155]} />
        <meshBasicMaterial map={tex} />
      </mesh>

      {/* West (-X) outward badge */}
      <mesh position={[-badgeOffsetX + 0.006, badgeY, 0]} castShadow={false}>
        <boxGeometry args={[0.012, 0.165, 0.44]} />
        <meshStandardMaterial color={STAINLESS_DARK} metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[-badgeOffsetX - 0.001, badgeY, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.42, 0.155]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
}

/**
 * 3D Industrial GMP Food-Grade Stainless Conveyor Crossover Bridges (CB-01..06).
 * InstancedMesh-batched for fast Mode Ringan performance:
 * - Brushed SUS 304 structural frame, 4 legs, diagonal stair stringers & base flange plates
 * - Anti-slip diamond-treadplate top deck & 6 symmetrical stair treads per side
 * - High-contrast Safety Yellow (#FACC15) nosings, tubular handrails, mid-rails, stanchions & kickplates
 * - CanvasTexture asset code badges (zero HTML overhead)
 */
export function CrossoverBridges() {
  const showFiveS = useBakeryStore((s) => s.layers.fiveS);
  const showFloorTape = useBakeryStore((s) => s.layers.floorTape);
  const visible = showFiveS || showFloorTape;

  const frameRef = useRef<THREE.InstancedMesh>(null);
  const treadRef = useRef<THREE.InstancedMesh>(null);
  const boltRef = useRef<THREE.InstancedMesh>(null);
  const yellowBoxRef = useRef<THREE.InstancedMesh>(null);
  const railCylRef = useRef<THREE.InstancedMesh>(null);
  const elbowSphereRef = useRef<THREE.InstancedMesh>(null);

  const treadplatePbr = useMemo(() => getDiamondTreadplatePbr(3, 2), []);
  const brushedPbr = useMemo(() => getBrushedMetalPbr(2, 2), []);

  const instances = useMemo(() => {
    const frameMatrices: THREE.Matrix4[] = [];
    const treadMatrices: THREE.Matrix4[] = [];
    const boltMatrices: THREE.Matrix4[] = [];
    const yellowBoxMatrices: THREE.Matrix4[] = [];
    const railCylMatrices: THREE.Matrix4[] = [];
    const elbowMatrices: THREE.Matrix4[] = [];

    for (const bridge of CROSSOVER_BRIDGES) {
      const parent = makeParentMatrix(bridge);
      const halfSpan = bridge.spanLength * 0.5;
      const halfDeckLen = bridge.deckLength * 0.5;
      const halfW = bridge.deckWidth * 0.5;
      const legX = halfW - 0.028;

      const deckBottomY = bridge.clearanceHeight;
      const deckTopY = deckBottomY + DECK_THICKNESS;
      const flightRun = halfSpan - halfDeckLen;
      const treadRun = flightRun / STEP_COUNT;
      const treadDepth = treadRun + 0.022;
      const treadWidth = bridge.deckWidth - 0.05;

      // 1. Diamond-treadplate top deck
      treadMatrices.push(
        composeLocalBox(
          parent,
          0,
          deckBottomY + DECK_THICKNESS * 0.5,
          0,
          bridge.deckWidth,
          DECK_THICKNESS,
          bridge.deckLength
        )
      );

      // 2. Deck structural side beams & slim cross-channels (preserve >= 1.32m underside clearance)
      for (const sx of [-1, 1]) {
        const xPos = sx * legX;
        frameMatrices.push(
          composeLocalBox(parent, xPos, deckTopY - 0.055, 0, 0.044, 0.09, bridge.deckLength)
        );
        // Kickplates (Safety Yellow toe-boards along both deck edges)
        yellowBoxMatrices.push(
          composeLocalBox(
            parent,
            xPos,
            deckTopY + KICKPLATE_HEIGHT * 0.5,
            0,
            0.016,
            KICKPLATE_HEIGHT,
            bridge.deckLength
          )
        );
      }

      for (const sz of [-1, 1]) {
        // End cross-channel beams beneath deck edge
        frameMatrices.push(
          composeLocalBox(
            parent,
            0,
            deckBottomY - 0.028,
            sz * (halfDeckLen - 0.028),
            bridge.deckWidth - 0.04,
            0.056,
            0.048
          )
        );
        // Safety Yellow anti-slip deck approach edge nosing strip
        yellowBoxMatrices.push(
          composeLocalBox(
            parent,
            0,
            deckTopY + 0.002,
            sz * (halfDeckLen - 0.022),
            bridge.deckWidth - 0.06,
            0.014,
            0.044
          )
        );
      }
      // Subtle center under-deck stiffener rib
      frameMatrices.push(
        composeLocalBox(parent, 0, deckBottomY - 0.02, 0, bridge.deckWidth - 0.04, 0.04, 0.036)
      );

      // 3. Four main stainless vertical legs + base flange anchor plates + corner anchor bolts
      for (const sx of [-1, 1]) {
        const xPos = sx * legX;
        for (const sz of [-1, 1]) {
          const legZ = sz * halfDeckLen;
          frameMatrices.push(
            composeLocalBox(parent, xPos, deckTopY * 0.5, legZ, 0.055, deckTopY, 0.055)
          );
          // Main leg base flange plate flush at Y=0
          frameMatrices.push(composeLocalBox(parent, xPos, 0.008, legZ, 0.14, 0.016, 0.14));
          for (const bx of [-0.046, 0.046]) {
            for (const bz of [-0.046, 0.046]) {
              boltMatrices.push(
                composeLocalBox(parent, xPos + bx, 0.021, legZ + bz, 0.014, 0.01, 0.014)
              );
            }
          }

          // Stair bottom foot anchor plate & bolts
          const footZ = sz * halfSpan;
          frameMatrices.push(composeLocalBox(parent, xPos, 0.007, footZ, 0.11, 0.014, 0.12));
          for (const bx of [-0.034, 0.034]) {
            for (const bz of [-0.038, 0.038]) {
              boltMatrices.push(
                composeLocalBox(parent, xPos + bx, 0.019, footZ + bz, 0.012, 0.01, 0.012)
              );
            }
          }
        }
      }

      // 4. Symmetrical stair flights (6 diamond-treadplate steps + Safety Yellow nosings + stringers)
      for (const side of [-1, 1]) {
        // Horizontal lower tie-bar connecting stair feet (clear of conveyor under deck)
        frameMatrices.push(
          composeLocalBox(
            parent,
            0,
            0.09,
            side * (halfSpan - 0.06),
            bridge.deckWidth - 0.06,
            0.032,
            0.032
          )
        );

        for (let k = 0; k < STEP_COUNT; k++) {
          const stepTopY = ((k + 1) / (STEP_COUNT + 1)) * deckTopY;
          const stepZ = side * (halfSpan - (k + 0.5) * treadRun);

          // Anti-slip diamond-treadplate step
          treadMatrices.push(
            composeLocalBox(parent, 0, stepTopY - 0.015, stepZ, treadWidth, 0.03, treadDepth)
          );

          // High-contrast Safety Yellow anti-slip front step nosing
          const nosingZ = stepZ + side * (treadDepth * 0.5 - 0.018);
          yellowBoxMatrices.push(
            composeLocalBox(
              parent,
              0,
              stepTopY + 0.002,
              nosingZ,
              bridge.deckWidth - 0.06,
              0.014,
              0.038
            )
          );
        }

        // Left & right sloped stainless structural stair stringers + safety yellow handrails
        for (const sx of [-1, 1]) {
          const xPos = sx * legX;

          // Sloped structural stringer channel
          frameMatrices.push(
            composeLocalSlopeBox(
              parent,
              xPos,
              0.045,
              side * (halfSpan + 0.005),
              deckTopY - 0.06,
              side * (halfDeckLen - 0.005),
              0.038,
              0.11
            )
          );

          // Vertical stanchion at stair foot
          const footTop = new THREE.Vector3(xPos, STAIR_FOOT_RAIL_BASE_Y + RAIL_TOP_HEIGHT, side * halfSpan);
          const footBot = new THREE.Vector3(xPos, 0.014, side * halfSpan);
          railCylMatrices.push(composeLocalCylinderSegment(parent, footBot, footTop, 0.018));
          elbowMatrices.push(composeLocalSphere(parent, footTop.x, footTop.y, footTop.z, 0.023));

          // Vertical stanchion at stair midpoint
          const midBaseY = (STAIR_FOOT_RAIL_BASE_Y + deckTopY) * 0.5;
          const midZ = side * (halfDeckLen + flightRun * 0.5);
          railCylMatrices.push(
            composeLocalCylinderSegment(
              parent,
              new THREE.Vector3(xPos, midBaseY - 0.04, midZ),
              new THREE.Vector3(xPos, midBaseY + RAIL_TOP_HEIGHT, midZ),
              0.017
            )
          );

          // Vertical stanchion at deck edge
          const deckPostBot = new THREE.Vector3(xPos, deckTopY - 0.02, side * halfDeckLen);
          const deckPostTop = new THREE.Vector3(xPos, deckTopY + RAIL_TOP_HEIGHT, side * halfDeckLen);
          railCylMatrices.push(composeLocalCylinderSegment(parent, deckPostBot, deckPostTop, 0.018));
          elbowMatrices.push(
            composeLocalSphere(parent, deckPostTop.x, deckPostTop.y, deckPostTop.z, 0.023)
          );

          // Sloped stair top handrail
          railCylMatrices.push(composeLocalCylinderSegment(parent, footTop, deckPostTop, 0.021));

          // Sloped stair mid-rail
          const footMid = new THREE.Vector3(xPos, STAIR_FOOT_RAIL_BASE_Y + RAIL_MID_HEIGHT, side * halfSpan);
          const deckMid = new THREE.Vector3(xPos, deckTopY + RAIL_MID_HEIGHT, side * halfDeckLen);
          railCylMatrices.push(composeLocalCylinderSegment(parent, footMid, deckMid, 0.015));
          elbowMatrices.push(composeLocalSphere(parent, deckMid.x, deckMid.y, deckMid.z, 0.017));
        }
      }

      // 5. Horizontal deck top handrails & mid-rails on both sides
      for (const sx of [-1, 1]) {
        const xPos = sx * legX;
        railCylMatrices.push(
          composeLocalCylinderSegment(
            parent,
            new THREE.Vector3(xPos, deckTopY + RAIL_TOP_HEIGHT, -halfDeckLen),
            new THREE.Vector3(xPos, deckTopY + RAIL_TOP_HEIGHT, halfDeckLen),
            0.021
          )
        );
        railCylMatrices.push(
          composeLocalCylinderSegment(
            parent,
            new THREE.Vector3(xPos, deckTopY + RAIL_MID_HEIGHT, -halfDeckLen),
            new THREE.Vector3(xPos, deckTopY + RAIL_MID_HEIGHT, halfDeckLen),
            0.015
          )
        );
      }
    }

    return {
      frameMatrices,
      treadMatrices,
      boltMatrices,
      yellowBoxMatrices,
      railCylMatrices,
      elbowMatrices,
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    applyMatrices(frameRef.current, instances.frameMatrices);
    applyMatrices(treadRef.current, instances.treadMatrices);
    applyMatrices(boltRef.current, instances.boltMatrices);
    applyMatrices(yellowBoxRef.current, instances.yellowBoxMatrices);
    applyMatrices(railCylRef.current, instances.railCylMatrices);
    applyMatrices(elbowSphereRef.current, instances.elbowMatrices);
  }, [instances, visible]);

  if (!visible || CROSSOVER_BRIDGES.length === 0) return null;

  return (
    <group name="crossover-bridges-layer">
      {/* Brushed SUS 304 structural frame, legs, stringers, base flanges */}
      <instancedMesh
        ref={frameRef}
        args={[undefined, undefined, instances.frameMatrices.length]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={STAINLESS_STEEL}
          metalness={0.85}
          roughness={0.32}
          bumpMap={brushedPbr.bumpMap}
          bumpScale={0.01}
          roughnessMap={brushedPbr.roughnessMap}
        />
      </instancedMesh>

      {/* Anti-slip diamond-treadplate top deck & stair treads */}
      <instancedMesh
        ref={treadRef}
        args={[undefined, undefined, instances.treadMatrices.length]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#B8C4D0"
          metalness={0.78}
          roughness={0.44}
          bumpMap={treadplatePbr.bumpMap}
          bumpScale={0.025}
          roughnessMap={treadplatePbr.roughnessMap}
        />
      </instancedMesh>

      {/* Floor anchor bolts */}
      <instancedMesh
        ref={boltRef}
        args={[undefined, undefined, instances.boltMatrices.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={ANCHOR_BOLT_COLOR} metalness={0.7} roughness={0.45} />
      </instancedMesh>

      {/* Safety Yellow kickplates & anti-slip step/deck edge nosings */}
      <instancedMesh
        ref={yellowBoxRef}
        args={[undefined, undefined, instances.yellowBoxMatrices.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={SAFETY_YELLOW} metalness={0.16} roughness={0.38} />
      </instancedMesh>

      {/* Safety Yellow tubular handrails, mid-rails & vertical stanchions */}
      <instancedMesh
        ref={railCylRef}
        args={[undefined, undefined, instances.railCylMatrices.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial color={SAFETY_YELLOW} metalness={0.18} roughness={0.36} />
      </instancedMesh>

      {/* Welded elbow bends & stanchion caps */}
      <instancedMesh
        ref={elbowSphereRef}
        args={[undefined, undefined, instances.elbowMatrices.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial color={SAFETY_YELLOW} metalness={0.18} roughness={0.36} />
      </instancedMesh>

      {/* Asset code decal plates (CB-01..06) with zero HTML overhead */}
      {CROSSOVER_BRIDGES.map((bridge) => (
        <BridgeAssetBadge key={bridge.id} bridge={bridge} />
      ))}
    </group>
  );
}
