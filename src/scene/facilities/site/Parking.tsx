import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MASTERPLAN } from '../../../config/masterplan';
import { useBakeryStore } from '../../../store';
import { StaticMeshBatcher } from '../../StaticMeshBatcher';
import { getLabelTexture, getTruckLiveryTexture } from '../sceneTextures';

/** Merge an array of BufferGeometries into one clean non-indexed geometry (disposes inputs). */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    throw new Error('Failed to merge vehicle geometries');
  }
  return merged;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  }
  g.translate(x, y, z);
  return g;
}

function makeCyl(
  rTop: number,
  rBot: number,
  len: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  }
  g.translate(x, y, z);
  return g;
}

/**
 * Extrude a 2D profile defined in (z, y) coordinates along the X axis centered at X = 0.
 * Shape X -> world +Z (front), Shape Y -> world +Y (up), extrusion -> world X (width).
 */
function extrudeSideProfile(
  pts: [number, number][],
  width: number,
  bevel = 0.03
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.02, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.75,
    bevelSegments: 2,
    curveSegments: 4,
  });
  // ExtrudeGeometry extrudes along +Z from 0..innerW. Center it on Z, then rotate -90 deg around Y
  // so Shape X (+X) maps to +Z (forward) and extrusion (+Z) maps to -X/+X (centered).
  g.translate(0, 0, -innerW / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

interface CarGeometries {
  body: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  tires: THREE.BufferGeometry;
  rims: THREE.BufferGeometry;
  headlights: THREE.BufferGeometry;
  taillights: THREE.BufferGeometry;
  plates: THREE.BufferGeometry;
}

/** Build shared multi-part Sedan/Crossover geometry (front +Z, ground Y=0, ~4.42m x 1.80m x 1.48m). */
function buildCarGeometries(): CarGeometries {
  // 1. Sculpted lower body + tapered hood & trunk + narrowed tumblehome cabin + mirrors + shark-fin
  const lowerBody = extrudeSideProfile(
    [
      [2.14, 0.25],
      [2.22, 0.44],
      [2.16, 0.70],
      [1.92, 0.79],
      [1.14, 0.88],
      [-1.36, 0.90],
      [-2.04, 0.86],
      [-2.17, 0.74],
      [-2.20, 0.42],
      [-2.10, 0.25],
    ],
    1.78,
    0.04
  );

  // Upper cabin greenhouse (narrower than lower body for realistic automotive tumblehome)
  const cabin = extrudeSideProfile(
    [
      [1.08, 0.85],
      [0.48, 1.40],
      [-0.78, 1.40],
      [-1.38, 0.88],
    ],
    1.46,
    0.035
  );

  const body = mergeParts([
    lowerBody,
    cabin,
    // Left & right painted wing mirror housings
    makeBox(0.18, 0.10, 0.13, 0.97, 0.96, 0.70, 0, -0.14, 0),
    makeBox(0.18, 0.10, 0.13, -0.97, 0.96, 0.70, 0, 0.14, 0),
    // Roof shark-fin antenna
    makeBox(0.045, 0.09, 0.18, 0, 1.46, -0.58, -0.28, 0, 0),
  ]);

  // 2. Dark glossy tinted windshield, rear glass, and side window band
  const sideGlass = extrudeSideProfile(
    [
      [0.92, 0.92],
      [0.45, 1.34],
      [-0.74, 1.34],
      [-1.20, 0.94],
    ],
    1.495,
    0.008
  );
  const glass = mergeParts([
    sideGlass,
    // Angled front windshield flush with A-pillar
    makeBox(1.36, 0.74, 0.04, 0, 1.13, 0.79, -0.82, 0, 0),
    // Angled rear window flush with C-pillar
    makeBox(1.32, 0.68, 0.04, 0, 1.14, -1.09, 0.86, 0, 0),
  ]);

  // 3. Dark matte bumpers, radiator grille recess, rocker skirts, wheel-well liners, roof rails & mirror stalks
  const trim = mergeParts([
    // Front lower bumper valance & radiator grille recess
    makeBox(1.74, 0.22, 0.12, 0, 0.34, 2.20),
    makeBox(1.06, 0.22, 0.07, 0, 0.56, 2.21),
    // Rear bumper diffuser
    makeBox(1.74, 0.20, 0.12, 0, 0.33, -2.18),
    // Side rocker skirts
    makeBox(0.08, 0.12, 2.02, 0.89, 0.27, 0),
    makeBox(0.08, 0.12, 2.02, -0.89, 0.27, 0),
    // 4 recessed wheel-well arches
    makeCyl(0.38, 0.38, 0.22, 12, 0.80, 0.34, 1.34, 0, 0, Math.PI / 2),
    makeCyl(0.38, 0.38, 0.22, 12, -0.80, 0.34, 1.34, 0, 0, Math.PI / 2),
    makeCyl(0.38, 0.38, 0.22, 12, 0.80, 0.34, -1.32, 0, 0, Math.PI / 2),
    makeCyl(0.38, 0.38, 0.22, 12, -0.80, 0.34, -1.32, 0, 0, Math.PI / 2),
    // Twin roof rails
    makeBox(0.045, 0.045, 1.12, 0.58, 1.44, -0.15),
    makeBox(0.045, 0.045, 1.12, -0.58, 1.44, -0.15),
    // Mirror stalks
    makeBox(0.14, 0.045, 0.05, 0.87, 0.93, 0.72),
    makeBox(0.14, 0.045, 0.05, -0.87, 0.93, 0.72),
  ]);

  // 4. 4 distinct dark rubber tires tucked cleanly into wheel arches
  const wheelCoords: [number, number][] = [
    [0.83, 1.34],
    [-0.83, 1.34],
    [0.83, -1.32],
    [-0.83, -1.32],
  ];
  const tires = mergeParts(
    wheelCoords.map(([wx, wz]) => makeCyl(0.32, 0.32, 0.24, 16, wx, 0.32, wz, 0, 0, Math.PI / 2))
  );

  // 5. Silver alloy wheel rims + chrome front radiator grille slats
  const rimParts: THREE.BufferGeometry[] = [];
  for (const [wx, wz] of wheelCoords) {
    rimParts.push(makeCyl(0.20, 0.20, 0.255, 14, wx, 0.32, wz, 0, 0, Math.PI / 2));
    rimParts.push(makeCyl(0.075, 0.075, 0.275, 10, wx, 0.32, wz, 0, 0, Math.PI / 2));
  }
  // Horizontal chrome grille bars
  rimParts.push(makeBox(0.96, 0.03, 0.03, 0, 0.61, 2.24));
  rimParts.push(makeBox(0.92, 0.03, 0.03, 0, 0.55, 2.24));
  rimParts.push(makeBox(0.86, 0.03, 0.03, 0, 0.49, 2.24));
  const rims = mergeParts(rimParts);

  // 6. Crisp white wrap-around headlights
  const headlights = mergeParts([
    makeBox(0.34, 0.13, 0.08, 0.68, 0.64, 2.18, 0, 0.18, 0),
    makeBox(0.34, 0.13, 0.08, -0.68, 0.64, 2.18, 0, -0.18, 0),
  ]);

  // 7. Red wrap-around taillights + high-mount 3rd brake light
  const taillights = mergeParts([
    makeBox(0.36, 0.13, 0.08, 0.66, 0.72, -2.16, 0, -0.16, 0),
    makeBox(0.36, 0.13, 0.08, -0.66, 0.72, -2.16, 0, 0.16, 0),
    makeBox(0.32, 0.04, 0.04, 0, 1.37, -0.84),
  ]);

  // 8. Front & rear license plates
  const plates = mergeParts([
    makeBox(0.42, 0.11, 0.02, 0, 0.37, 2.26),
    makeBox(0.42, 0.11, 0.02, 0, 0.58, -2.21),
  ]);

  return { body, glass, trim, tires, rims, headlights, taillights, plates };
}

interface MotoGeometries {
  body: THREE.BufferGeometry;
  tires: THREE.BufferGeometry;
  metal: THREE.BufferGeometry;
  seat: THREE.BufferGeometry;
  headlight: THREE.BufferGeometry;
  taillight: THREE.BufferGeometry;
}

/** Build shared multi-part Indonesian commuter scooter/motorcycle geometry (front +Z, ground Y=0). */
function buildMotoGeometries(): MotoGeometries {
  // 1. Sculpted front leg-shield fairing, front mudguard, curved rear body shell & handlebar cowl
  const rearShell = extrudeSideProfile(
    [
      [0.10, 0.34],
      [0.16, 0.64],
      [-0.66, 0.72],
      [-0.82, 0.62],
      [-0.64, 0.42],
      [-0.08, 0.30],
    ],
    0.34,
    0.025
  );
  const frontShield = extrudeSideProfile(
    [
      [0.54, 0.36],
      [0.64, 0.66],
      [0.54, 0.96],
      [0.36, 0.94],
      [0.42, 0.62],
      [0.34, 0.34],
    ],
    0.38,
    0.025
  );
  const body = mergeParts([
    rearShell,
    frontShield,
    // Front wheel mudguard
    makeBox(0.16, 0.06, 0.34, 0, 0.46, 0.64, 0.22, 0, 0),
    // Handlebar nacelle / speedo cowl
    makeBox(0.28, 0.13, 0.18, 0, 1.02, 0.46, -0.15, 0, 0),
  ]);

  // 2. Front & rear dark rubber tires
  const tires = mergeParts([
    makeCyl(0.23, 0.23, 0.105, 14, 0, 0.23, 0.64, 0, 0, Math.PI / 2),
    makeCyl(0.23, 0.23, 0.125, 14, 0, 0.23, -0.60, 0, 0, Math.PI / 2),
  ]);

  // 3. Metallic wheel rims, angled telescopic front fork, handlebars, mirror stalks, grab rail & exhaust
  const metal = mergeParts([
    // Wheel rims
    makeCyl(0.145, 0.145, 0.118, 12, 0, 0.23, 0.64, 0, 0, Math.PI / 2),
    makeCyl(0.145, 0.145, 0.138, 12, 0, 0.23, -0.60, 0, 0, Math.PI / 2),
    // Twin angled telescopic front fork tubes
    makeCyl(0.022, 0.022, 0.72, 8, 0.08, 0.57, 0.56, -0.26, 0, 0),
    makeCyl(0.022, 0.022, 0.72, 8, -0.08, 0.57, 0.56, -0.26, 0, 0),
    // Handlebars
    makeCyl(0.016, 0.016, 0.64, 8, 0, 1.03, 0.43, 0, 0, Math.PI / 2),
    // Twin mirror stalks
    makeCyl(0.009, 0.009, 0.16, 6, 0.22, 1.11, 0.45, 0, 0, -0.25),
    makeCyl(0.009, 0.009, 0.16, 6, -0.22, 1.11, 0.45, 0, 0, 0.25),
    // Rear passenger grab rail
    makeBox(0.28, 0.03, 0.04, 0, 0.79, -0.80),
    makeBox(0.035, 0.03, 0.18, 0.13, 0.78, -0.72),
    makeBox(0.035, 0.03, 0.18, -0.13, 0.78, -0.72),
    // Silver side exhaust muffler (angled up toward rear)
    makeCyl(0.046, 0.038, 0.56, 10, 0.17, 0.34, -0.44, Math.PI / 2 - 0.24, 0, 0),
  ]);

  // 4. Black contoured seat, floorboard, grips, mirrors & rear license flap
  const seat = mergeParts([
    // Contoured stepped two-up seat
    makeBox(0.28, 0.12, 0.72, 0, 0.75, -0.28, -0.06, 0, 0),
    // Floorboard footwell
    makeBox(0.32, 0.08, 0.42, 0, 0.29, 0.20),
    // Rubber handlebar grips
    makeCyl(0.022, 0.022, 0.12, 8, 0.30, 1.03, 0.43, 0, 0, Math.PI / 2),
    makeCyl(0.022, 0.022, 0.12, 8, -0.30, 1.03, 0.43, 0, 0, Math.PI / 2),
    // Mirror heads
    makeBox(0.09, 0.055, 0.025, 0.26, 1.19, 0.45, 0, -0.2, 0),
    makeBox(0.09, 0.055, 0.025, -0.26, 1.19, 0.45, 0, 0.2, 0),
    // Rear mudflap / plate holder
    makeBox(0.14, 0.18, 0.025, 0, 0.46, -0.82, 0.32, 0, 0),
  ]);

  // 5. White LED headlight
  const headlight = mergeParts([makeBox(0.15, 0.11, 0.05, 0, 0.88, 0.59, -0.18, 0, 0)]);

  // 6. Red LED taillight
  const taillight = mergeParts([makeBox(0.16, 0.08, 0.04, 0, 0.68, -0.82)]);

  return { body, tires, metal, seat, headlight, taillight };
}

/**
 * Detailed Parked Reefer Box Truck at Reefer Electric Hookup Bay (X = 111.5, Z = 22.0),
 * backed in facing West (-X) with 380V shore-power umbilical plugged into the East pedestal.
 */
function ParkedReeferTruck({ x, z }: { x: number; z: number }) {
  const liveryTex = useMemo(() => getTruckLiveryTexture('cold_chain'), []);

  // Curved 380V shore-power umbilical cable from pedestal (local X=+3.4) to reefer power inlet
  const shoreCableGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.15, 1.18, 0.12),
      new THREE.Vector3(2.82, 0.62, 0.48),
      new THREE.Vector3(2.35, 0.18, 0.86),
      new THREE.Vector3(1.55, 0.24, 1.14),
      new THREE.Vector3(0.42, 0.72, 1.24),
      new THREE.Vector3(-1.35, 1.05, 1.24),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.036, 8, false);
  }, []);

  // Aerodynamic cab roof wind deflector fairing (facing -X)
  const fairingGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(1.12, 0);
    shape.lineTo(1.12, 0.74);
    shape.quadraticCurveTo(0.42, 0.64, 0, 0.06);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 2.16,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    g.translate(0, 0, -1.08);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      shoreCableGeo.dispose();
      fairingGeo.dispose();
    };
  }, [shoreCableGeo, fairingGeo]);

  // Local frame: center at bay [x, 0, z], truck rear at +2.65, cab nose at -5.85 (facing -X toward apron)
  const wheelCoords: [number, number][] = [
    [1.15, -1.08],
    [1.15, 1.08],
    [0.05, -1.08],
    [0.05, 1.08],
    [-4.35, -1.08],
    [-4.35, 1.08],
  ];

  return (
    <group name="parked-reefer-truck" position={[x, 0, z]}>
      {/* 380V Yellow/Orange Shore-Power Umbilical Cable plugged from pedestal into truck */}
      <mesh geometry={shoreCableGeo}>
        <meshStandardMaterial color="#FACC15" roughness={0.55} metalness={0.15} />
      </mesh>
      {/* Plug connector collar on pedestal & truck inlet */}
      <mesh position={[3.15, 1.18, 0.12]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 0.14, 10]} />
        <meshStandardMaterial color="#DC2626" roughness={0.45} />
      </mesh>
      <mesh position={[-1.35, 1.05, 1.24]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.055, 0.055, 0.12, 10]} />
        <meshStandardMaterial color="#0284C7" roughness={0.4} />
      </mesh>

      {/* Chassis Rails & Under-Body Equipment */}
      {[-0.52, 0.52].map((rz, idx) => (
        <mesh key={`rail-${idx}`} position={[-1.4, 0.72, rz]}>
          <boxGeometry args={[7.8, 0.20, 0.14]} />
          <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.48} />
        </mesh>
      ))}
      {/* Aluminum diesel fuel tank & side underrun bars */}
      <mesh position={[-2.1, 0.62, 0.96]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 1.28, 12]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.3} />
      </mesh>
      <mesh position={[-2.1, 0.62, -0.96]}>
        <boxGeometry args={[0.92, 0.36, 0.42]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} />
      </mesh>
      {[-1.18, 1.18].map((sz, idx) => (
        <mesh key={`guard-${idx}`} position={[-2.0, 0.48, sz]}>
          <boxGeometry args={[2.2, 0.10, 0.05]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.32} />
        </mesh>
      ))}

      {/* Insulated Reefer Box Body (X: -3.05 .. +2.65, length 5.7m) */}
      <mesh position={[-0.2, 2.32, 0]}>
        <boxGeometry args={[5.7, 2.54, 2.44]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.36} metalness={0.12} />
      </mesh>
      {/* Top & bottom aluminum extrusion frames */}
      <mesh position={[-0.2, 3.60, 0]}>
        <boxGeometry args={[5.76, 0.08, 2.50]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[-0.2, 1.04, 0]}>
        <boxGeometry args={[5.76, 0.10, 2.50]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.34} />
      </mesh>
      {/* Corrugated vertical side ribs */}
      {[-2.75, -1.65, -0.55, 0.55, 1.65, 2.48].map((rx, idx) => (
        <group key={`rib-${idx}`}>
          <mesh position={[rx, 2.32, 1.23]}>
            <boxGeometry args={[0.05, 2.46, 0.025]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.2} />
          </mesh>
          <mesh position={[rx, 2.32, -1.23]}>
            <boxGeometry args={[0.05, 2.46, 0.025]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.4} metalness={0.2} />
          </mesh>
        </group>
      ))}
      {/* Livery panels on both sides */}
      <mesh position={[-0.2, 2.32, 1.232]}>
        <planeGeometry args={[5.42, 2.36]} />
        <meshStandardMaterial map={liveryTex} roughness={0.42} metalness={0.05} />
      </mesh>
      <mesh position={[-0.2, 2.32, -1.232]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[5.42, 2.36]} />
        <meshStandardMaterial map={liveryTex} roughness={0.42} metalness={0.05} />
      </mesh>

      {/* Rear Roll-Up / Double Door Seams, Locking Rods & Safety Reflective Chevron Strip (+X end) */}
      <mesh position={[2.67, 2.32, 0]}>
        <boxGeometry args={[0.05, 2.48, 2.38]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.45} metalness={0.25} />
      </mesh>
      {[-0.38, 0.38].map((lz, idx) => (
        <mesh key={`rod-${idx}`} position={[2.71, 2.32, lz]}>
          <cylinderGeometry args={[0.02, 0.02, 2.28, 8]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
      {/* Reflective safety chevron bar & rear underrun bumper */}
      <mesh position={[2.72, 0.72, 0]}>
        <boxGeometry args={[0.06, 0.14, 2.36]} />
        <meshStandardMaterial color="#EF4444" roughness={0.35} />
      </mesh>
      {[-0.82, -0.28, 0.28, 0.82].map((cz, idx) => (
        <mesh key={`chev-${idx}`} position={[2.755, 0.72, cz]}>
          <boxGeometry args={[0.015, 0.12, 0.22]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
        </mesh>
      ))}
      {[-0.96, 0.96].map((tz, idx) => (
        <mesh key={`rtail-${idx}`} position={[2.71, 1.14, tz]}>
          <boxGeometry args={[0.05, 0.13, 0.34]} />
          <meshStandardMaterial color="#DC2626" roughness={0.3} />
        </mesh>
      ))}

      {/* Front-Mounted Thermo-King Refrigeration Unit (-X front of cargo box) */}
      <group position={[-3.36, 3.22, 0]}>
        <mesh>
          <boxGeometry args={[0.72, 0.68, 1.66]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.3} metalness={0.18} />
        </mesh>
        <mesh position={[0.04, 0.36, 0]}>
          <boxGeometry args={[0.62, 0.08, 1.56]} />
          <meshStandardMaterial color="#0284C7" roughness={0.32} />
        </mesh>
        {/* Condenser intake grille */}
        <mesh position={[-0.37, -0.02, 0]}>
          <boxGeometry args={[0.03, 0.42, 1.24]} />
          <meshStandardMaterial color="#1E293B" roughness={0.65} metalness={0.4} />
        </mesh>
        {/* Active Shore-Power Green LED */}
        <mesh position={[-0.37, 0.24, 0.58]}>
          <boxGeometry args={[0.03, 0.07, 0.09]} />
          <meshStandardMaterial
            color="#22C55E"
            emissive="#22C55E"
            emissiveIntensity={2.0}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Aerodynamic Cab (facing -X) */}
      <group position={[-4.35, 0, 0]}>
        {/* Main lower & upper cab body */}
        <mesh position={[0, 1.48, 0]}>
          <boxGeometry args={[2.12, 1.38, 2.32]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.32} metalness={0.18} />
        </mesh>
        <mesh position={[0.10, 2.48, 0]}>
          <boxGeometry args={[1.90, 0.72, 2.24]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.32} metalness={0.18} />
        </mesh>
        {/* Blue fleet accent stripe */}
        <mesh position={[-0.02, 1.32, 0]}>
          <boxGeometry args={[2.15, 0.14, 2.34]} />
          <meshStandardMaterial color="#0284C7" roughness={0.34} />
        </mesh>
        {/* Contoured roof wind deflector fairing */}
        <mesh geometry={fairingGeo} position={[-0.14, 2.84, 0]}>
          <meshStandardMaterial color="#F8FAFC" roughness={0.3} metalness={0.18} />
        </mesh>
        {/* Wrap-around tinted windshield & side door windows */}
        <mesh position={[-0.86, 2.34, 0]} rotation={[0, 0, 0.14]}>
          <boxGeometry args={[0.08, 0.74, 2.04]} />
          <meshStandardMaterial color="#0B1320" roughness={0.08} metalness={0.75} />
        </mesh>
        {[-1.13, 1.13].map((wz, idx) => (
          <mesh key={`cwin-${idx}`} position={[-0.08, 2.34, wz]}>
            <boxGeometry args={[1.28, 0.62, 0.04]} />
            <meshStandardMaterial color="#0B1320" roughness={0.08} metalness={0.75} />
          </mesh>
        ))}
        {/* Chrome radiator grille + dark backing */}
        <mesh position={[-1.08, 1.48, 0]}>
          <boxGeometry args={[0.05, 0.56, 1.42]} />
          <meshStandardMaterial color="#0F172A" roughness={0.6} />
        </mesh>
        {[1.68, 1.55, 1.42, 1.29].map((gy, idx) => (
          <mesh key={`gslat-${idx}`} position={[-1.11, gy, 0]}>
            <boxGeometry args={[0.03, 0.045, 1.32]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.88} roughness={0.2} />
          </mesh>
        ))}
        {/* Front bumper + fog lights + headlights */}
        <mesh position={[-1.12, 0.84, 0]}>
          <boxGeometry args={[0.24, 0.30, 2.38]} />
          <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.5} />
        </mesh>
        {[-0.84, 0.84].map((hz, idx) => (
          <group key={`flamp-${idx}`}>
            <mesh position={[-1.10, 1.12, hz]}>
              <boxGeometry args={[0.06, 0.16, 0.32]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.2} metalness={0.3} />
            </mesh>
            <mesh position={[-1.24, 0.84, hz]}>
              <boxGeometry args={[0.04, 0.09, 0.18]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.25} />
            </mesh>
          </group>
        ))}
        {/* Twin side mirrors on brackets */}
        {[-1.34, 1.34].map((mz, idx) => (
          <group key={`mir-${idx}`} position={[-0.65, 2.24, mz]}>
            <mesh>
              <boxGeometry args={[0.09, 0.42, 0.16]} />
              <meshStandardMaterial color="#1E293B" roughness={0.45} />
            </mesh>
            <mesh position={[0.08, 0.14, mz > 0 ? -0.14 : 0.14]}>
              <boxGeometry args={[0.04, 0.04, 0.28]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        ))}
        {/* Cab entry step bars */}
        {[-1.18, 1.18].map((sz, idx) => (
          <mesh key={`step-${idx}`} position={[-0.1, 0.62, sz]}>
            <boxGeometry args={[0.78, 0.08, 0.12]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Mudflaps behind rear tandem */}
      {[-1.08, 1.08].map((mz, idx) => (
        <mesh key={`flap-${idx}`} position={[1.76, 0.34, mz]}>
          <boxGeometry args={[0.04, 0.46, 0.34]} />
          <meshStandardMaterial color="#0F172A" roughness={0.9} />
        </mesh>
      ))}

      {/* 6 Deep-Dish Wheels */}
      {wheelCoords.map(([wx, wz], idx) => {
        const sideSign = wz >= 0 ? 1 : -1;
        return (
          <group key={`pw-${idx}`} position={[wx, 0.46, wz]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.46, 0.46, 0.30, 16]} />
              <meshStandardMaterial color="#111827" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0, sideSign * 0.14]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.29, 0.29, 0.04, 14]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, sideSign * 0.155]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.11, 0.11, 0.04, 10]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.32} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Segregated Parking Lots (100% Open Vehicular Driveways — ZERO Fences Blocking Entry!):
 * 1. Covered Staff Motorcycle Parking (~120 bikes, X: -12..26, Z: 76..96)
 * 2. Staff & Visitor Car Parking (30 stalls + 2 EV + 2 Accessible, X: 56..96, Z: 76..96)
 * 3. Reefer Truck Electric Hookup Staging Bays on East FG Apron (X = 111.5, Z = 10..34)
 */
export function SiteParking() {
  const showLabels = useBakeryStore((s) => s.layers.labels);

  // Car multi-part InstancedMesh refs (8 draw calls total for ALL cars)
  const carBodyRef = useRef<THREE.InstancedMesh>(null);
  const carGlassRef = useRef<THREE.InstancedMesh>(null);
  const carTrimRef = useRef<THREE.InstancedMesh>(null);
  const carTireRef = useRef<THREE.InstancedMesh>(null);
  const carRimRef = useRef<THREE.InstancedMesh>(null);
  const carHeadRef = useRef<THREE.InstancedMesh>(null);
  const carTailRef = useRef<THREE.InstancedMesh>(null);
  const carPlateRef = useRef<THREE.InstancedMesh>(null);

  // Motorcycle multi-part InstancedMesh refs (6 draw calls total for ALL bikes)
  const motoBodyRef = useRef<THREE.InstancedMesh>(null);
  const motoTireRef = useRef<THREE.InstancedMesh>(null);
  const motoMetalRef = useRef<THREE.InstancedMesh>(null);
  const motoSeatRef = useRef<THREE.InstancedMesh>(null);
  const motoHeadRef = useRef<THREE.InstancedMesh>(null);
  const motoTailRef = useRef<THREE.InstancedMesh>(null);

  const FC = MASTERPLAN.frontCampus;
  const MP = FC.motoParking;
  const CP = FC.carParking;

  const carGeos = useMemo(() => buildCarGeometries(), []);
  const motoGeos = useMemo(() => buildMotoGeometries(), []);

  // Curved EV charging cables (shared geometry for both EV pedestals)
  const evCableGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.20, 1.18, 0.04),
      new THREE.Vector3(0.32, 0.88, 0.14),
      new THREE.Vector3(0.28, 0.42, 0.16),
      new THREE.Vector3(0.22, 0.72, 0.12),
      new THREE.Vector3(0.19, 1.02, 0.14),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.022, 6, false);
  }, []);

  useEffect(() => {
    return () => {
      Object.values(carGeos).forEach((g) => g.dispose());
      Object.values(motoGeos).forEach((g) => g.dispose());
      evCableGeo.dispose();
    };
  }, [carGeos, motoGeos, evCableGeo]);

  const motoSlots = useMemo<{ x: number; z: number; rotY: number; color: string }[]>(() => {
    const palette = ['#1E293B', '#DC2626', '#0284C7', '#F8FAFC', '#334155', '#0F766E', '#B91C1C'];
    const pts: { x: number; z: number; rotY: number; color: string }[] = [];
    let idx = 0;
    for (const rowZ of [81.0, 86.0, 91.5]) {
      for (let x = MP.x + 2.5; x <= MP.x + MP.width - 2.5; x += 2.2) {
        const yawJitter = ((idx * 17) % 9 - 4) * 0.025;
        const baseRot = rowZ === 86.0 ? Math.PI : 0;
        pts.push({
          x,
          z: rowZ,
          rotY: baseRot + yawJitter,
          color: palette[idx % palette.length],
        });
        idx++;
      }
    }
    return pts;
  }, [MP]);

  const carSlots = useMemo<
    { x: number; z: number; rotY: number; sy: number; sz: number; color: string }[]
  >(() => {
    const colors = [
      '#F1F5F9',
      '#475569',
      '#1E3A5F',
      '#CBD5E1',
      '#64748B',
      '#0F172A',
      '#B91C1C',
      '#334155',
      '#0369A1',
    ];
    const list: { x: number; z: number; rotY: number; sy: number; sz: number; color: string }[] = [];
    let idx = 0;
    for (const rowZ of [82.0, 91.0]) {
      for (let x = CP.x + 3.0; x <= CP.x + CP.width - 3.0; x += 3.6) {
        // Leave a few open stalls so parking looks realistic
        if ((idx + 1) % 5 !== 0) {
          const isSuv = idx % 3 === 0;
          const yawJitter = ((idx * 13) % 7 - 3) * 0.012;
          // Row 82 noses face North (-Z) toward curb/EV chargers; Row 91 noses face South (+Z)
          const baseRot = rowZ === 82.0 ? Math.PI : 0;
          list.push({
            x,
            z: rowZ,
            rotY: baseRot + yawJitter,
            sy: isSuv ? 1.12 : 0.96,
            sz: isSuv ? 1.03 : 0.98,
            color: colors[idx % colors.length],
          });
        }
        idx++;
      }
    }
    return list;
  }, [CP]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    const motoMeshes = [
      motoBodyRef.current,
      motoTireRef.current,
      motoMetalRef.current,
      motoSeatRef.current,
      motoHeadRef.current,
      motoTailRef.current,
    ];
    if (motoMeshes.every((m) => m !== null)) {
      motoSlots.forEach((m, i) => {
        dummy.position.set(m.x, 0, m.z);
        dummy.rotation.set(0, m.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        for (const mesh of motoMeshes) {
          mesh!.setMatrixAt(i, dummy.matrix);
        }
        motoBodyRef.current!.setColorAt(i, col.set(m.color));
      });
      for (const mesh of motoMeshes) {
        mesh!.instanceMatrix.needsUpdate = true;
        mesh!.computeBoundingSphere();
      }
      if (motoBodyRef.current!.instanceColor) {
        motoBodyRef.current!.instanceColor.needsUpdate = true;
      }
    }

    const carMeshes = [
      carBodyRef.current,
      carGlassRef.current,
      carTrimRef.current,
      carTireRef.current,
      carRimRef.current,
      carHeadRef.current,
      carTailRef.current,
      carPlateRef.current,
    ];
    if (carMeshes.every((m) => m !== null)) {
      carSlots.forEach((c, i) => {
        dummy.position.set(c.x, 0, c.z);
        dummy.rotation.set(0, c.rotY, 0);
        dummy.scale.set(1, c.sy, c.sz);
        dummy.updateMatrix();
        for (const mesh of carMeshes) {
          mesh!.setMatrixAt(i, dummy.matrix);
        }
        carBodyRef.current!.setColorAt(i, col.set(c.color));
      });
      for (const mesh of carMeshes) {
        mesh!.instanceMatrix.needsUpdate = true;
        mesh!.computeBoundingSphere();
      }
      if (carBodyRef.current!.instanceColor) {
        carBodyRef.current!.instanceColor.needsUpdate = true;
      }
    }
  }, [motoSlots, carSlots]);

  const motoTex = useMemo(
    () =>
      getLabelTexture('PARKIR MOTOR BERATAP', 'KAPASITAS ±120 MOTOR · KARYAWAN', {
        bg: '#0F4C81',
        fg: '#FFFFFF',
        subFg: '#BAE6FD',
        width: 384,
        height: 80,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );

  const carTex = useMemo(
    () =>
      getLabelTexture('PARKIR MOBIL & TAMU', '30 MOBIL · 2 EV · 2 DIFABEL', {
        bg: '#1E293B',
        fg: '#FFFFFF',
        subFg: '#4ADE80',
        width: 384,
        height: 80,
        fontSize: 24,
        subFontSize: 15,
      }),
    []
  );

  const reeferTex = useMemo(
    () =>
      getLabelTexture('PARKIR REEFER LISTRIK', 'SHORE POWER 380V · MESIN MATI', {
        bg: '#0369A1',
        fg: '#FFFFFF',
        subFg: '#FDE047',
        width: 360,
        height: 76,
        fontSize: 22,
        subFontSize: 14,
      }),
    []
  );

  return (
    <group name="site-parking">
      <StaticMeshBatcher name="batched-site-parking">
        {/* ================= 1. COVERED MOTORCYCLE PARKING (X: -12..26, Z: 76..96) ================= */}
        <mesh position={[MP.x + MP.width / 2, -0.015, MP.z + MP.depth / 2]} receiveShadow>
          <boxGeometry args={[MP.width, 0.04, MP.depth]} />
          <meshStandardMaterial color="#475569" roughness={0.88} />
        </mesh>
        {/* 3 Steel Canopy Roofs over motorcycle rows */}
        {[81.0, 86.0, 91.5].map((rz, i) => (
          <group key={`m-canopy-${i}`} position={[MP.x + MP.width / 2, 0, rz]}>
            <mesh position={[0, 2.75, 0]}>
              <boxGeometry args={[MP.width - 2.0, 0.14, 3.2]} />
              <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.42} />
            </mesh>
            {[-14, -5, 5, 14].map((px, j) => (
              <mesh key={j} position={[px, 1.38, 0]}>
                <cylinderGeometry args={[0.09, 0.09, 2.75, 8]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.35} />
              </mesh>
            ))}
          </group>
        ))}

        {/* ================= 2. STAFF & VISITOR CAR PARKING (X: 56..96, Z: 76..96) ================= */}
        <mesh position={[CP.x + CP.width / 2, -0.015, CP.z + CP.depth / 2]} receiveShadow>
          <boxGeometry args={[CP.width, 0.04, CP.depth]} />
          <meshStandardMaterial color="#475569" roughness={0.88} />
        </mesh>
        {/* Painted stall dividers (North entry Z=76 is 100% open to driveway!) */}
        {Array.from({ length: 11 }).map((_, idx) => {
          const sx = CP.x + 1.2 + idx * 3.6;
          return (
            <group key={`car-line-${idx}`}>
              <mesh position={[sx, 0.01, 82.0]}>
                <boxGeometry args={[0.12, 0.01, 5.2]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
              </mesh>
              <mesh position={[sx, 0.01, 91.0]}>
                <boxGeometry args={[0.12, 0.01, 5.2]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.6} />
              </mesh>
            </group>
          );
        })}
        {/* 2 Blue Accessible Bays (West end) & 2 Green EV Charger Bays (East end) */}
        <mesh position={[CP.x + 4.8, 0.012, 82.0]}>
          <boxGeometry args={[6.8, 0.01, 5.0]} />
          <meshStandardMaterial color="#2563EB" roughness={0.65} />
        </mesh>
        <mesh position={[CP.x + CP.width - 4.8, 0.012, 82.0]}>
          <boxGeometry args={[6.8, 0.01, 5.0]} />
          <meshStandardMaterial color="#16A34A" roughness={0.65} />
        </mesh>

        {/* Architectural Cantilevered Steel Carport Shade Canopies over BOTH Car Parking Rows (Row 1 Z=82 & Row 2 Z=91) */}
        {[
          { rz: 82.0, colZOff: -2.45, slope: 0.07 },
          { rz: 91.0, colZOff: 2.45, slope: -0.07 },
        ].map((row, ri) => (
          <group key={`car-canopy-${ri}`} position={[CP.x + CP.width / 2, 0, row.rz]}>
            {/* Insulated cool-roof shade deck casting real shade over parked cars */}
            <mesh position={[0, 3.12, 0]} rotation={[row.slope, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[CP.width - 1.8, 0.12, 5.65]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.45} roughness={0.38} />
            </mesh>
            {/* Corporate navy perimeter fascia trim */}
            <mesh position={[0, 3.08, row.colZOff > 0 ? -2.84 : 2.84]}>
              <boxGeometry args={[CP.width - 1.7, 0.22, 0.1]} />
              <meshStandardMaterial color="#0F4C81" metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[0, 3.08, row.colZOff > 0 ? 2.84 : -2.84]}>
              <boxGeometry args={[CP.width - 1.7, 0.22, 0.1]} />
              <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.38} />
            </mesh>
            {/* Longitudinal steel purlin beams */}
            {[-1.6, 0, 1.6].map((pz, pi) => (
              <mesh key={`cpurl-${pi}`} position={[0, 2.98, pz]}>
                <boxGeometry args={[CP.width - 2.2, 0.1, 0.1]} />
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.34} />
              </mesh>
            ))}
            {/* Heavy cantilevered WF steel columns along rear bumper line (zero door obstruction!) */}
            {[-16.2, -9.0, -1.8, 5.4, 12.6, 16.2].map((cx, ci) => (
              <group key={`ccol-${ci}`} position={[cx, 0, row.colZOff]}>
                {/* Concrete pedestal footing */}
                <mesh position={[0, 0.16, 0]}>
                  <boxGeometry args={[0.38, 0.32, 0.38]} />
                  <meshStandardMaterial color="#64748B" roughness={0.78} />
                </mesh>
                {/* Yellow/black safety bumper guard collar */}
                <mesh position={[0, 0.56, 0]}>
                  <boxGeometry args={[0.26, 0.48, 0.26]} />
                  <meshStandardMaterial color="#FACC15" roughness={0.42} />
                </mesh>
                {/* Vertical steel H-column */}
                <mesh position={[0, 1.62, 0]} castShadow>
                  <boxGeometry args={[0.2, 2.9, 0.24]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
                </mesh>
                {/* Cantilevered roof support arm spanning full 5.4 m depth */}
                <mesh position={[0, 2.96, -row.colZOff]} rotation={[row.slope, 0, 0]} castShadow>
                  <boxGeometry args={[0.16, 0.2, 5.4]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
                </mesh>
                {/* Diagonal steel knee brace */}
                <mesh
                  position={[0, 2.48, row.colZOff > 0 ? -0.78 : 0.78]}
                  rotation={[row.colZOff > 0 ? 0.68 : -0.68, 0, 0]}
                >
                  <boxGeometry args={[0.12, 0.12, 1.55]} />
                  <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.34} />
                </mesh>
              </group>
            ))}
            {/* Under-canopy IP65 LED linear carport neon tubes */}
            {[-12.6, -5.4, 1.8, 9.0, 14.4].map((lx, li) => (
              <mesh key={`cled-${li}`} position={[lx, 2.9, 0]}>
                <boxGeometry args={[2.2, 0.04, 0.1]} />
                <meshStandardMaterial
                  color="#FFFFFF"
                  emissive="#FEFCE8"
                  emissiveIntensity={1.7}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>
        ))}

        {/* 2 Upgraded EV Charging Pedestals (curved cable + glowing green LED screen) */}
        {[CP.x + CP.width - 6.4, CP.x + CP.width - 3.2].map((ex, i) => (
          <group key={`ev-${i}`} position={[ex, 0, 79.0]}>
            {/* Concrete plinth base */}
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[0.56, 0.12, 0.44]} />
              <meshStandardMaterial color="#334155" roughness={0.75} />
            </mesh>
            {/* Main sleek charger column */}
            <mesh position={[0, 0.92, 0]}>
              <boxGeometry args={[0.38, 1.62, 0.26]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.32} metalness={0.2} />
            </mesh>
            {/* Green branded side trims */}
            <mesh position={[0, 0.92, 0]}>
              <boxGeometry args={[0.41, 1.54, 0.18]} />
              <meshStandardMaterial color="#16A34A" roughness={0.35} />
            </mesh>
            {/* Glowing green LED top status bar */}
            <mesh position={[0, 1.75, 0]}>
              <boxGeometry args={[0.38, 0.06, 0.26]} />
              <meshStandardMaterial
                color="#4ADE80"
                emissive="#22C55E"
                emissiveIntensity={1.8}
                toneMapped={false}
              />
            </mesh>
            {/* Glowing backlit LED telemetry screen (facing South +Z toward EV bays) */}
            <mesh position={[0, 1.28, 0.135]}>
              <boxGeometry args={[0.26, 0.34, 0.02]} />
              <meshStandardMaterial
                color="#BBF7D0"
                emissive="#22C55E"
                emissiveIntensity={1.35}
                toneMapped={false}
              />
            </mesh>
            {/* Holstered charging nozzle */}
            <mesh position={[0.19, 1.06, 0.14]} rotation={[0.4, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.028, 0.16, 8]} />
              <meshStandardMaterial color="#1E293B" roughness={0.5} />
            </mesh>
            {/* Curved charging cable */}
            <mesh geometry={evCableGeo}>
              <meshStandardMaterial color="#0F172A" roughness={0.78} />
            </mesh>
          </group>
        ))}

        {/* ================= 3. REEFER ELECTRIC HOOKUP BAYS (EAST FG APRON, X=111.5) ================= */}
        {[14, 22, 30].map((rz, idx) => (
          <group key={`reefer-bay-${idx}`} position={[MASTERPLAN.logistics.reeferParkingX, 0, rz]}>
            <mesh position={[0, 0.01, -2.5]}>
              <boxGeometry args={[6.2, 0.01, 0.14]} />
              <meshStandardMaterial color="#38BDF8" roughness={0.55} />
            </mesh>
            {/* 380V Shore-Power Electrical Pedestal */}
            <mesh position={[3.4, 0.9, 0]}>
              <boxGeometry args={[0.52, 1.8, 0.52]} />
              <meshStandardMaterial color="#0284C7" roughness={0.4} metalness={0.35} />
            </mesh>
            <mesh position={[3.13, 1.48, 0]}>
              <boxGeometry args={[0.03, 0.14, 0.24]} />
              <meshStandardMaterial
                color={rz === 22 ? '#4ADE80' : '#38BDF8'}
                emissive={rz === 22 ? '#22C55E' : '#0EA5E9'}
                emissiveIntensity={rz === 22 ? 1.8 : 0.7}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Parked Reefer Box Truck plugged into 380V shore power at Bay 2 (Z = 22) */}
        <ParkedReeferTruck x={MASTERPLAN.logistics.reeferParkingX} z={22} />
      </StaticMeshBatcher>

      {/* ================= MULTI-PART INSTANCED MOTORCYCLES (6 draw calls total) ================= */}
      <group name="instanced-motorcycles">
        <instancedMesh
          ref={motoBodyRef}
          args={[motoGeos.body, undefined, motoSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial roughness={0.32} metalness={0.4} />
        </instancedMesh>
        <instancedMesh
          ref={motoTireRef}
          args={[motoGeos.tires, undefined, motoSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#111827" roughness={0.9} metalness={0.05} />
        </instancedMesh>
        <instancedMesh
          ref={motoMetalRef}
          args={[motoGeos.metal, undefined, motoSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#CBD5E1" roughness={0.26} metalness={0.82} />
        </instancedMesh>
        <instancedMesh
          ref={motoSeatRef}
          args={[motoGeos.seat, undefined, motoSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#1E293B" roughness={0.78} metalness={0.12} />
        </instancedMesh>
        <instancedMesh
          ref={motoHeadRef}
          args={[motoGeos.headlight, undefined, motoSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color="#FEF9C3"
            emissive="#FEF9C3"
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </instancedMesh>
        <instancedMesh
          ref={motoTailRef}
          args={[motoGeos.taillight, undefined, motoSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={0.8}
            toneMapped={false}
          />
        </instancedMesh>
      </group>

      {/* ================= MULTI-PART INSTANCED CARS (8 draw calls total) ================= */}
      <group name="instanced-cars">
        <instancedMesh
          ref={carBodyRef}
          args={[carGeos.body, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial roughness={0.28} metalness={0.52} />
        </instancedMesh>
        <instancedMesh
          ref={carGlassRef}
          args={[carGeos.glass, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#0B1320" roughness={0.08} metalness={0.78} />
        </instancedMesh>
        <instancedMesh
          ref={carTrimRef}
          args={[carGeos.trim, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#1E293B" roughness={0.72} metalness={0.22} />
        </instancedMesh>
        <instancedMesh
          ref={carTireRef}
          args={[carGeos.tires, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#111827" roughness={0.9} metalness={0.05} />
        </instancedMesh>
        <instancedMesh
          ref={carRimRef}
          args={[carGeos.rims, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#CBD5E1" roughness={0.22} metalness={0.86} />
        </instancedMesh>
        <instancedMesh
          ref={carHeadRef}
          args={[carGeos.headlights, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color="#F8FAFC"
            emissive="#FEF9C3"
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </instancedMesh>
        <instancedMesh
          ref={carTailRef}
          args={[carGeos.taillights, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color="#DC2626"
            emissive="#EF4444"
            emissiveIntensity={0.85}
            toneMapped={false}
          />
        </instancedMesh>
        <instancedMesh
          ref={carPlateRef}
          args={[carGeos.plates, undefined, carSlots.length]}
          frustumCulled={false}
        >
          <meshStandardMaterial color="#F1F5F9" roughness={0.45} metalness={0.1} />
        </instancedMesh>
      </group>

      {/* Parking Signage */}
      {showLabels && (
        <group name="site-parking-labels">
          <mesh position={[MP.x + MP.width / 2, 3.6, MP.z + 1.2]}>
            <planeGeometry args={[4.4, 0.92]} />
            <meshBasicMaterial map={motoTex} />
          </mesh>
          <mesh position={[CP.x + CP.width / 2, 2.8, CP.z + 1.0]}>
            <planeGeometry args={[4.4, 0.92]} />
            <meshBasicMaterial map={carTex} />
          </mesh>
          <mesh position={[MASTERPLAN.logistics.reeferParkingX + 3.2, 2.7, 22]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[4.2, 0.88]} />
            <meshBasicMaterial map={reeferTex} />
          </mesh>
        </group>
      )}
    </group>
  );
}
