import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MASTERPLAN } from '../../../config/masterplan';
import { useBakeryStore } from '../../../store';
import { StaticMeshBatcher } from '../../StaticMeshBatcher';
import { getConcretePaverPbr, getLawnPbr } from '../../pbrTextures';
import { getLabelTexture } from '../sceneTextures';

/**
 * All vehicular asphalt surfaces from Roads.tsx & Parking.tsx (Single Source of Truth for tree/planter clearance).
 */
const ASPHALT_ZONES: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] = [
  // Main Boulevard asphalt (X: 30..54, Z: 66..100)
  { minX: 30, maxX: 54, minZ: 66, maxZ: 100 },
  // Front Cross-Driveway asphalt (X: -12..96, Z: 71.4..77.6)
  { minX: -12, maxX: 96, minZ: 71.4, maxZ: 77.6 },
  // Bus Drop-Off asphalt (X: 26..58, Z: 62.4..66.8)
  { minX: 26, maxX: 58, minZ: 62.4, maxZ: 66.8 },
  // Moto Parking asphalt (X: -12..26, Z: 76..96)
  { minX: -12, maxX: 26, minZ: 76, maxZ: 96 },
  // Car Parking asphalt (X: 56..96, Z: 76..96)
  { minX: 56, maxX: 96, minZ: 76, maxZ: 96 },
  // West RM Apron asphalt (X: -52..0, Z: -13..46)
  { minX: -52, maxX: 0, minZ: -13, maxZ: 46 },
  // North Service Road asphalt (X: -50..116, Z: -13..-3)
  { minX: -50, maxX: 116, minZ: -13, maxZ: -3 },
  // East FG Apron asphalt (X: 84..116, Z: -13..48)
  { minX: 84, maxX: 116, minZ: -13, maxZ: 48 },
];

/** Returns true if point (x, z) falls inside any asphalt surface expanded by `margin` meters. */
function isOnAsphalt(x: number, z: number, margin = 0): boolean {
  for (const a of ASPHALT_ZONES) {
    if (
      x >= a.minX - margin &&
      x <= a.maxX + margin &&
      z >= a.minZ - margin &&
      z <= a.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * All pedestrian walkways (Single Source of Truth for tree/planter clearance).
 */
const WALKWAY_ZONES: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] = [
  // Main Front Promenade Sidewalk (X: -2.4..110, Z: 60..62.4)
  { minX: -2.4, maxX: 110.0, minZ: 60.0, maxZ: 62.4 },
  // West & East Main Gate Boulevard Sidewalks
  { minX: 27.8, maxX: 29.8, minZ: 75.0, maxZ: 100.0 },
  { minX: 54.1, maxX: 55.9, minZ: 75.0, maxZ: 100.0 },
  // West & East Covered Staff Walkways (Moto -> West Entrance, Car -> East Entrance)
  { minX: 10.6, maxX: 13.4, minZ: 62.2, maxZ: 75.8 },
  { minX: 70.6, maxX: 73.4, minZ: 62.2, maxZ: 75.8 },
  // Main Gate Turnstile Link
  { minX: 28.8, maxX: 33.4, minZ: 98.0, maxZ: 99.6 },
  // Boulevard -> Moto & Car Parking Walkway Links
  { minX: 12.0, maxX: 29.8, minZ: 69.4, maxZ: 71.2 },
  { minX: 54.0, maxX: 72.0, minZ: 69.4, maxZ: 71.2 },
  // Motorcycle Parking -> AP-1 Assembly Point Pedestrian Walkway
  { minX: -20.4, maxX: -12.0, minZ: 85.0, maxZ: 87.0 },
  // Smoking Area Pedestrian Walkways (N-S & E-W)
  { minX: 96.2, maxX: 98.2, minZ: 62.4, maxZ: 91.0 },
  { minX: 98.2, maxX: 103.4, minZ: 89.0, maxZ: 91.0 },
  // Operational Walkways: Utility/WTP Front, Crosswalk Spur, North Hall, West RM, West Amenity Link
  { minX: 10.0, maxX: 117.0, minZ: -23.4, maxZ: -21.4 },
  { minX: 46.8, maxX: 49.2, minZ: -21.4, maxZ: -12.6 },
  { minX: 0.0, maxX: 84.0, minZ: -2.4, maxZ: -0.6 },
  { minX: -42.5, maxX: 0.5, minZ: 46.4, maxZ: 48.6 },
  { minX: -2.4, maxX: -0.2, minZ: 48.6, maxZ: 60.0 },
  // East Musholah Staff Sidewalk, Musholah Front Link & East Perimeter Musholah -> WTP Walkway
  { minX: 84.0, maxX: 117.0, minZ: 48.4, maxZ: 50.4 },
  { minX: 94.0, maxX: 96.0, minZ: 50.4, maxZ: 60.0 },
  { minX: 115.0, maxX: 117.0, minZ: -23.4, maxZ: 50.4 },
];

/** Returns true if point (x, z) falls inside any pedestrian walkway expanded by `margin` meters. */
function isOnWalkway(x: number, z: number, margin = 0): boolean {
  for (const w of WALKWAY_ZONES) {
    if (
      x >= w.minX - margin &&
      x <= w.maxX + margin &&
      z >= w.minZ - margin &&
      z <= w.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/** Merge BufferGeometries into one clean non-indexed geometry (disposes inputs). */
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
  if (!merged) throw new Error('Failed to merge landscape geometries');
  return merged;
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

/**
 * Revit-grade Ketapang Kencana (Terminalia mantaly) tiered umbrella tree:
 * - Sculpted tapered trunk with root flare + 4 angled primary structural limbs
 * - 3 layered tiered flat-umbrella foliage tiers (lower deep green, mid emerald, upper sunlit crown)
 */
function buildKetapangGeometries() {
  const trunkParts: THREE.BufferGeometry[] = [
    // Root flare collar
    makeCyl(0.22, 0.34, 0.55, 8, 0, 0.27, 0),
    // Main tapered trunk
    makeCyl(0.11, 0.22, 4.4, 8, 0, 2.5, 0),
  ];
  // 4 radiating primary structural limbs at Y = 2.6..4.0
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.35;
    const dx = Math.cos(ang) * 0.65;
    const dz = Math.sin(ang) * 0.65;
    trunkParts.push(
      makeCyl(0.035, 0.07, 1.55, 6, dx, 3.05, dz, Math.sin(ang) * 0.95, 0, -Math.cos(ang) * 0.95)
    );
  }

  const lowerCanopyParts: THREE.BufferGeometry[] = [];
  const midCanopyParts: THREE.BufferGeometry[] = [];
  const topCanopyParts: THREE.BufferGeometry[] = [];

  // Tier 1 (lowest wide umbrella tier at Y = 2.95)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const g = new THREE.IcosahedronGeometry(0.92, 1);
    g.scale(1.25, 0.38, 1.25);
    g.translate(Math.cos(a) * 1.15, 2.95 + (i % 2) * 0.08, Math.sin(a) * 1.15);
    lowerCanopyParts.push(g);
  }
  const c1 = new THREE.IcosahedronGeometry(1.15, 1);
  c1.scale(1.2, 0.38, 1.2);
  c1.translate(0, 3.02, 0);
  lowerCanopyParts.push(c1);

  // Tier 2 (middle tiered umbrella at Y = 4.05)
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.4;
    const g = new THREE.IcosahedronGeometry(0.82, 1);
    g.scale(1.2, 0.38, 1.2);
    g.translate(Math.cos(a) * 0.86, 4.05 + (i % 2) * 0.06, Math.sin(a) * 0.86);
    midCanopyParts.push(g);
  }
  const c2 = new THREE.IcosahedronGeometry(1.0, 1);
  c2.scale(1.15, 0.4, 1.15);
  c2.translate(0, 4.12, 0);
  midCanopyParts.push(c2);

  // Tier 3 (sunlit top crown at Y = 5.05)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI * 2) / 4 + 0.25;
    const g = new THREE.IcosahedronGeometry(0.62, 1);
    g.scale(1.15, 0.42, 1.15);
    g.translate(Math.cos(a) * 0.48, 5.0, Math.sin(a) * 0.48);
    topCanopyParts.push(g);
  }
  const c3 = new THREE.IcosahedronGeometry(0.75, 1);
  c3.scale(1.1, 0.46, 1.1);
  c3.translate(0, 5.22, 0);
  topCanopyParts.push(c3);

  return {
    trunk: mergeParts(trunkParts),
    lower: mergeParts(lowerCanopyParts),
    mid: mergeParts(midCanopyParts),
    top: mergeParts(topCanopyParts),
  };
}

/**
 * Revit-grade Palem Raja (Royal Palm) flanking Main Gate, Flag Plaza & Lobby:
 * - Ringed grey-brown concrete-like palm trunk with slight mid-swell
 * - Sleek emerald crownshaft
 * - 8 gracefully arched pinnate fronds radiating in 2 tiers
 */
function buildPalmGeometries() {
  const trunk = mergeParts([
    makeCyl(0.26, 0.34, 1.4, 10, 0, 0.7, 0),
    makeCyl(0.24, 0.28, 2.2, 10, 0, 2.5, 0),
    makeCyl(0.18, 0.24, 2.1, 10, 0, 4.65, 0),
  ]);

  const crownShaft = makeCyl(0.17, 0.19, 1.15, 10, 0, 6.2, 0);

  const frondParts: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 2; tier++) {
    const count = 6;
    const yBase = tier === 0 ? 6.62 : 6.82;
    const pitch = tier === 0 ? 0.42 : -0.18;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + tier * 0.52;
      // Inner rising frond segment
      const inner = new THREE.BoxGeometry(0.46, 0.06, 1.35);
      inner.rotateX(pitch - 0.18);
      inner.translate(0, yBase + 0.18, 0.65);
      inner.rotateY(a);
      frondParts.push(inner);
      // Outer drooping arched frond tip
      const outer = new THREE.BoxGeometry(0.32, 0.05, 1.25);
      outer.rotateX(pitch + 0.46);
      outer.translate(0, yBase - 0.06, 1.72);
      outer.rotateY(a);
      frondParts.push(outer);
    }
  }

  return {
    trunk,
    crownShaft,
    fronds: mergeParts(frondParts),
  };
}

/**
 * Revit-grade Tapered Architectural Campus Streetlight Pole:
 * - Concrete pedestal footing + bolted steel baseplate + tapered octagonal shaft + curved mast arm + LED luminaire
 */
function buildStreetLightGeometries() {
  const pole = mergeParts([
    // Concrete cylindrical pedestal footing
    makeCyl(0.22, 0.26, 0.45, 8, 0, 0.22, 0),
    // Steel base flange plate
    makeBox(0.36, 0.05, 0.36, 0, 0.47, 0),
    // Tapered steel mast shaft (6.2 m tall)
    makeCyl(0.065, 0.115, 6.0, 8, 0, 3.48, 0),
    // Curved luminaire arm extending +1.35 m along +X
    makeCyl(0.042, 0.05, 1.45, 6, 0.66, 6.52, 0, 0, 0, -Math.PI / 2 + 0.22),
    // Cobra-head aluminum luminaire housing
    makeBox(0.68, 0.12, 0.28, 1.38, 6.66, 0),
  ]);

  const lens = makeBox(0.56, 0.04, 0.22, 1.38, 6.59, 0);
  return { pole, lens };
}

/**
 * Revit-grade Safety Bollard (Yellow steel with black reflective band & bolted base flange)
 */
function buildBollardGeometry() {
  return mergeParts([
    makeCyl(0.11, 0.11, 0.04, 10, 0, 0.02, 0),
    makeCyl(0.065, 0.065, 0.86, 10, 0, 0.47, 0),
    makeCyl(0.06, 0.065, 0.05, 10, 0, 0.92, 0),
  ]);
}

function applyMatrices(mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) {
  if (!mesh) return;
  for (let i = 0; i < mats.length; i++) {
    mesh.setMatrixAt(i, mats[i]);
  }
  mesh.count = mats.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/**
 * Revit BIM-Grade International Campus Landscape, Pedestrian Network, Covered Walkways,
 * Street Lighting, Multi-Tiered Procedural Trees, Palms, Hedges, Perimeter Fence & Assembly Points.
 */
export function SiteLandscape() {
  const showLabels = useBakeryStore((s) => s.layers.labels);

  const kTrunkRef = useRef<THREE.InstancedMesh>(null);
  const kLowerRef = useRef<THREE.InstancedMesh>(null);
  const kMidRef = useRef<THREE.InstancedMesh>(null);
  const kTopRef = useRef<THREE.InstancedMesh>(null);

  const pTrunkRef = useRef<THREE.InstancedMesh>(null);
  const pShaftRef = useRef<THREE.InstancedMesh>(null);
  const pFrondRef = useRef<THREE.InstancedMesh>(null);

  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampLensRef = useRef<THREE.InstancedMesh>(null);

  const bollardRef = useRef<THREE.InstancedMesh>(null);

  const C = MASTERPLAN.campus;
  const FC = MASTERPLAN.frontCampus;

  const ketapangGeo = useMemo(() => buildKetapangGeometries(), []);
  const palmGeo = useMemo(() => buildPalmGeometries(), []);
  const lampGeo = useMemo(() => buildStreetLightGeometries(), []);
  const bollardGeo = useMemo(() => buildBollardGeometry(), []);
  const lawnPbr = useMemo(() => getLawnPbr(24, 18), []);
  const paverPbr = useMemo(() => getConcretePaverPbr(16, 4), []);

  useEffect(() => {
    return () => {
      ketapangGeo.trunk.dispose();
      ketapangGeo.lower.dispose();
      ketapangGeo.mid.dispose();
      ketapangGeo.top.dispose();
      palmGeo.trunk.dispose();
      palmGeo.crownShaft.dispose();
      palmGeo.fronds.dispose();
      lampGeo.pole.dispose();
      lampGeo.lens.dispose();
      bollardGeo.dispose();
    };
  }, [ketapangGeo, palmGeo, lampGeo, bollardGeo]);

  // Ketapang Kencana shade trees across campus green buffers & front lawn (strictly >= 1.5 m clear of all asphalt)
  const ketapangTrees = useMemo<[number, number, number, number][]>(() => {
    const pts: [number, number, number, number][] = [];
    // North outer green buffer (along Z = -38.6)
    for (let x = -48; x <= 114; x += 13) {
      pts.push([x, -38.6, 0.96 + ((Math.abs(x) * 7) % 3) * 0.12, (x * 0.7) % 6.28]);
    }
    // South welcome lawn flanking Main Gate & Parking
    for (const [tx, tz, sc] of [
      [-46, 96.5, 1.08],
      [-36, 96.5, 1.02],
      [-24, 96.5, 1.05],
      [100, 96.5, 1.04],
      [112, 96.5, 1.1],
      [-46, 78, 1.0],
      [-46, 64, 1.05],
      [-22, 66.5, 0.96],
      [-6, 67.4, 0.98],
      [4, 67.4, 0.95],
      [20, 67.4, 0.96],
      [64, 67.4, 0.96],
      [80, 67.4, 0.98],
      [90, 67.4, 0.95],
      [113, 60, 1.02],
      [113, 74, 1.05],
    ]) {
      pts.push([tx, tz, sc, (tx * 1.1 + tz) % 6.28]);
    }
    // Keep trees strictly clear of asphalt, pedestrian walkways, AP-1 (-24, 86) & Smoking Area (106, 90)
    return pts.filter(
      ([x, z]) =>
        !isOnAsphalt(x, z, 1.5) &&
        !isOnWalkway(x, z, 1.5) &&
        Math.hypot(x - -24.0, z - 86.0) > 6.5 &&
        Math.hypot(x - 106.0, z - 90.0) > 5.5
    );
  }, []);

  // Ceremonial Royal Palms (Palem Raja) strictly on green lawn/planter zones (>= 1.5 m clear of all asphalt & walkways)
  const palmTrees = useMemo<[number, number, number, number][]>(() => {
    const candidates: [number, number, number, number][] = [
      // Framing outer green flanks of Main Gate Boulevard frontage (south of parking lots Z = 96, clear of boulevard walkways)
      [25.8, 97.8, 1.08, 0.3],
      [58.0, 97.8, 1.08, 1.1],
      [20.5, 97.8, 1.02, 2.0],
      [63.5, 97.8, 1.02, 2.8],
      // Outer green flanks of Moto & Car Parking lots (strictly clear of Moto->AP-1 & Smoking Area walkways)
      [-15.5, 80.5, 1.0, 0.5],
      [100.5, 84.5, 1.0, 2.4],
      // Framing Lobby & Bus Drop-Off green lawn (clear of Bus Drop-Off, Cross-Driveway, Boulevard Links & AP-1)
      [21.5, 67.6, 1.02, 0.7],
      [62.5, 67.6, 1.02, 1.8],
      [16.0, 67.6, 0.98, 1.2],
      [68.0, 67.6, 0.98, 3.1],
    ];
    return candidates.filter(([x, z]) => !isOnAsphalt(x, z, 1.5) && !isOnWalkway(x, z, 1.5));
  }, []);

  // Tall Architectural Campus Street Lights — ONLY along outer perimeter & open parking lots (ZERO poles piercing pedestrian canopies!)
  const streetLights = useMemo<[number, number, number][]>(() => {
    return [
      // Open Motorcycle Parking outer perimeter (South verge Z=97.6 pointing North over parking + West outer edge X=-14.2)
      [-8, 97.6, Math.PI / 2],
      [4, 97.6, Math.PI / 2],
      [16, 97.6, Math.PI / 2],
      [-14.2, 81, 0],
      [-14.2, 91, 0],
      // Open Car Parking outer perimeter (South verge Z=97.6 pointing North over parking + East outer edge X=98.2)
      [62, 97.6, Math.PI / 2],
      [75, 97.6, Math.PI / 2],
      [88, 97.6, Math.PI / 2],
      [98.2, 81, Math.PI],
      [98.2, 91, Math.PI],
      // Outer North Service Ring Road (along Z = -13.4 on North grass verge pointing South onto road, clear of canopies)
      [-34, -13.4, -Math.PI / 2],
      [-12, -13.4, -Math.PI / 2],
      [14, -13.4, -Math.PI / 2],
      [36, -13.4, -Math.PI / 2],
      [64, -13.4, -Math.PI / 2],
      [94, -13.4, -Math.PI / 2],
      [112.5, -13.4, -Math.PI / 2],
      // Outer West & East Perimeter Fence lighting (strictly clear of East perimeter Musholah->WTP canopy at Z=-23.4..50.4!)
      [-51.2, 4, 0],
      [-51.2, 20, 0],
      [-51.2, 56, 0],
      [-51.2, 82, 0],
      [117.2, 56, Math.PI],
      [117.2, 72, Math.PI],
      [117.2, 88, Math.PI],
    ];
  }, []);

  // Pedestrian Safety Bollards protecting Lobby Entrance, Crosswalks & Operational Sidewalk Curbs
  const bollards = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [];
    // Lobby front apron bollards (X: 35..49, Z = 62.3)
    for (let x = 35.5; x <= 48.5; x += 1.85) {
      pts.push([x, 62.3]);
    }
    // Flanking covered walkway entries at Z = 75.8 & Z = 62.3
    for (const wx of [10.4, 13.6, 70.4, 73.6]) {
      pts.push([wx, 62.3]);
      pts.push([wx, 75.8]);
    }
    // Protecting East Musholah sidewalk corner
    for (let x = 86; x <= 95; x += 2.2) {
      pts.push([x, 62.3]);
    }
    // North Service Road Zebra Crosswalk protective bollards (X = 48.0, North & South landings)
    for (const bx of [46.2, 49.8]) {
      pts.push([bx, -12.6]);
      pts.push([bx, -3.4]);
    }
    // West RM Protected Sidewalk North edge bollards (Z = 46.4, separating pedestrians from West RM Truck Apron)
    for (let x = -41.0; x <= -1.5; x += 3.5) {
      pts.push([x, 46.4]);
    }
    // Flanking West RM Driver Lounge Zebra Crosswalk at X = -42.5
    pts.push([-43.8, 46.4]);
    pts.push([-41.2, 46.4]);
    // East FG / Musholah Staff Sidewalk North edge bollards (Z = 48.4, separating from East FG Apron all the way to East perimeter)
    for (let bx = 85.0; bx <= 114.5; bx += 3.0) {
      pts.push([bx, 48.4]);
    }
    // East Perimeter Musholah -> WTP Walkway West edge bollards (X = 114.85, separating from East FG truck apron & North Service Road)
    for (let bz = -13.0; bz <= 46.0; bz += 3.5) {
      pts.push([114.85, bz]);
    }
    return pts;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    const kMats = ketapangTrees.map(([x, z, s, ry]) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    });
    applyMatrices(kTrunkRef.current, kMats);
    applyMatrices(kLowerRef.current, kMats);
    applyMatrices(kMidRef.current, kMats);
    applyMatrices(kTopRef.current, kMats);

    const pMats = palmTrees.map(([x, z, s, ry]) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    });
    applyMatrices(pTrunkRef.current, pMats);
    applyMatrices(pShaftRef.current, pMats);
    applyMatrices(pFrondRef.current, pMats);

    const lMats = streetLights.map(([x, z, ry]) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    });
    applyMatrices(lampPoleRef.current, lMats);
    applyMatrices(lampLensRef.current, lMats);

    const bMats = bollards.map(([x, z]) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    });
    applyMatrices(bollardRef.current, bMats);
  }, [ketapangTrees, palmTrees, streetLights, bollards]);

  const apTextures = useMemo(
    () =>
      FC.assemblyPoints.map((ap) => ({
        ...ap,
        tex: getLabelTexture(ap.label, ap.sub, {
          bg: '#15803D',
          fg: '#FFFFFF',
          subFg: '#FEF08A',
          border: '#FFFFFF',
          width: 320,
          height: 84,
          fontSize: 26,
          subFontSize: 16,
        }),
      })),
    [FC.assemblyPoints]
  );

  // Fence segments around 170 x 140 m perimeter leaving open gates at West Logistics (Z=27..41) & South Main Gate (X=30..54)
  const fenceSegs: { x: number; z: number; sx: number; sz: number; alongX: boolean; len: number }[] = [
    { x: C.centerX, z: C.minZ, sx: C.width, sz: 0.24, alongX: true, len: C.width },
    { x: C.maxX, z: C.centerZ, sx: 0.24, sz: C.depth, alongX: false, len: C.depth },
    { x: C.minX, z: -6.5, sx: 0.24, sz: 67, alongX: false, len: 67 },
    { x: C.minX, z: 70.5, sx: 0.24, sz: 59, alongX: false, len: 59 },
    { x: -11, z: C.maxZ, sx: 82, sz: 0.24, alongX: true, len: 82 },
    { x: 86, z: C.maxZ, sx: 64, sz: 0.24, alongX: true, len: 64 },
  ];

  // Revit-grade Raised Concrete Sidewalk (+0.14 m) with chamfered granite curbs & yellow tactile guiding strip
  const renderRaisedSidewalk = (opts: {
    key: string;
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    tactileAlongX: boolean;
    curbNorth?: boolean;
    curbSouth?: boolean;
    curbEast?: boolean;
    curbWest?: boolean;
    tactile?: boolean;
  }) => {
    const w = opts.x1 - opts.x0;
    const d = opts.z1 - opts.z0;
    const cx = (opts.x0 + opts.x1) / 2;
    const cz = (opts.z0 + opts.z1) / 2;
    const showTactile = opts.tactile ?? true;
    return (
      <group key={opts.key}>
        <mesh position={[cx, 0.07, cz]} receiveShadow>
          <boxGeometry args={[w, 0.14, d]} />
          <meshStandardMaterial
            map={paverPbr.map}
            bumpMap={paverPbr.bumpMap}
            bumpScale={0.015}
            roughnessMap={paverPbr.roughnessMap}
            roughness={0.76}
          />
        </mesh>
        {opts.curbNorth && (
          <mesh position={[cx, 0.08, opts.z0 - 0.07]}>
            <boxGeometry args={[w + 0.14, 0.16, 0.14]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
        )}
        {opts.curbSouth && (
          <mesh position={[cx, 0.08, opts.z1 + 0.07]}>
            <boxGeometry args={[w + 0.14, 0.16, 0.14]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
        )}
        {opts.curbWest && (
          <mesh position={[opts.x0 - 0.07, 0.08, cz]}>
            <boxGeometry args={[0.14, 0.16, d + 0.14]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
        )}
        {opts.curbEast && (
          <mesh position={[opts.x1 + 0.07, 0.08, cz]}>
            <boxGeometry args={[0.14, 0.16, d + 0.14]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
        )}
        {showTactile && (
          <mesh position={[cx, 0.146, cz]}>
            <boxGeometry
              args={[
                opts.tactileAlongX ? Math.max(0.4, w - 0.6) : 0.28,
                0.012,
                opts.tactileAlongX ? 0.28 : Math.max(0.4, d - 0.6),
              ]}
            />
            <meshStandardMaterial color="#FACC15" roughness={0.6} />
          </mesh>
        )}
      </group>
    );
  };

  // Revit-grade Tubular Steel Pedestrian Safety Guardrail (top rail, mid rail & stanchions every ~3 m)
  const renderGuardrail = (opts: {
    key: string;
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    alongX: boolean;
  }) => {
    const len = opts.alongX ? Math.abs(opts.x1 - opts.x0) : Math.abs(opts.z1 - opts.z0);
    const cx = (opts.x0 + opts.x1) / 2;
    const cz = (opts.z0 + opts.z1) / 2;
    const postCount = Math.max(2, Math.round(len / 3.0));
    const step = len / postCount;
    return (
      <group key={opts.key}>
        {/* Top handrail */}
        <mesh position={[cx, 1.05, cz]}>
          <boxGeometry args={[opts.alongX ? len : 0.055, 0.055, opts.alongX ? 0.055 : len]} />
          <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
        </mesh>
        {/* Mid safety rail */}
        <mesh position={[cx, 0.62, cz]}>
          <boxGeometry args={[opts.alongX ? len : 0.042, 0.042, opts.alongX ? 0.042 : len]} />
          <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.36} />
        </mesh>
        {/* Vertical stanchions */}
        {Array.from({ length: postCount + 1 }, (_, i) => {
          const offset = -len / 2 + i * step;
          const px = opts.alongX ? cx + offset : cx;
          const pz = opts.alongX ? cz : cz + offset;
          return (
            <group key={`gr-p-${i}`} position={[px, 0, pz]}>
              <mesh position={[0, 0.16, 0]}>
                <boxGeometry args={[0.14, 0.06, 0.14]} />
                <meshStandardMaterial color="#64748B" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.6, 0]}>
                <boxGeometry args={[0.055, 0.94, 0.055]} />
                <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
              </mesh>
            </group>
          );
        })}
      </group>
    );
  };

  // Revit-grade Covered Steel-and-Polycarbonate Pedestrian Walkway renderer (with H-columns, concrete footings, rafters, handrails & tactile paving)
  const renderCoveredWalkway = (centerX: number, keyPrefix: string) => {
    const zStart = 62.2;
    const zEnd = 75.8;
    const zMid = (zStart + zEnd) / 2;
    const len = zEnd - zStart;
    const postZs = [62.6, 65.8, 69.0, 72.2, 75.4];
    return (
      <group key={keyPrefix} position={[centerX, 0, 0]}>
        {/* Raised +0.14 m concrete pedestrian deck with chamfered granite kerbstones */}
        <mesh position={[0, 0.07, zMid]} receiveShadow>
          <boxGeometry args={[2.8, 0.14, len]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.76} />
        </mesh>
        {/* Left & Right chamfered granite curbs */}
        {[-1.46, 1.46].map((cx, ci) => (
          <mesh key={`curb-${ci}`} position={[cx, 0.08, zMid]}>
            <boxGeometry args={[0.14, 0.16, len + 0.1]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.8} />
          </mesh>
        ))}
        {/* Yellow tactile guiding block strip along walkway centerline */}
        <mesh position={[0, 0.146, zMid]}>
          <boxGeometry args={[0.32, 0.012, len - 0.6]} />
          <meshStandardMaterial color="#FACC15" roughness={0.62} />
        </mesh>
        {/* Tubular Steel Pedestrian Guardrails along both sides (top rail, mid rail, stanchions) */}
        {[-1.32, 1.32].map((rx, ri) => (
          <group key={`rail-${ri}`}>
            <mesh position={[rx, 1.05, zMid]}>
              <boxGeometry args={[0.05, 0.05, len - 0.6]} />
              <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
            </mesh>
            <mesh position={[rx, 0.62, zMid]}>
              <boxGeometry args={[0.04, 0.04, len - 0.6]} />
              <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.36} />
            </mesh>
          </group>
        ))}
        {/* Structural Steel Portal Frames (WF Columns + Concrete Pedestal Footings + Roof Rafters) */}
        {postZs.map((pz, pi) => (
          <group key={`pframe-${pi}`} position={[0, 0, pz]}>
            {[-1.26, 1.26].map((px, pxi) => (
              <group key={`col-${pxi}`} position={[px, 0, 0]}>
                {/* Concrete pedestal base & steel baseplate */}
                <mesh position={[0, 0.22, 0]}>
                  <boxGeometry args={[0.26, 0.2, 0.26]} />
                  <meshStandardMaterial color="#64748B" roughness={0.78} />
                </mesh>
                {/* Structural steel H-column */}
                <mesh position={[0, 1.56, 0]} castShadow>
                  <boxGeometry args={[0.14, 2.68, 0.14]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.32} />
                </mesh>
              </group>
            ))}
            {/* Overhead transverse roof rafter beam */}
            <mesh position={[0, 2.86, 0]}>
              <boxGeometry args={[3.0, 0.12, 0.12]} />
              <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.32} />
            </mesh>
            {/* Under-canopy IP65 LED linear batten */}
            <mesh position={[0, 2.78, 0]}>
              <boxGeometry args={[0.9, 0.04, 0.1]} />
              <meshStandardMaterial
                color="#FFFFFF"
                emissive="#FEF9C3"
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
        {/* Longitudinal Canopy Side Fascia Beams & Gutters */}
        {[-1.44, 1.44].map((fx, fi) => (
          <mesh key={`fas-${fi}`} position={[fx, 2.94, zMid]}>
            <boxGeometry args={[0.12, 0.2, len + 0.4]} />
            <meshStandardMaterial color="#0F4C81" metalness={0.48} roughness={0.36} />
          </mesh>
        ))}
        {/* Pitched Translucent Polycarbonate Canopy Roof Deck */}
        <mesh position={[-0.74, 3.06, zMid]} rotation={[0, 0, 0.12]}>
          <boxGeometry args={[1.55, 0.05, len + 0.3]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.56}
            roughness={0.14}
            metalness={0.18}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0.74, 3.06, zMid]} rotation={[0, 0, -0.12]}>
          <boxGeometry args={[1.55, 0.05, len + 0.3]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.56}
            roughness={0.14}
            metalness={0.18}
            depthWrite={false}
          />
        </mesh>
        {/* Central aluminum ridge cap */}
        <mesh position={[0, 3.16, zMid]}>
          <boxGeometry args={[0.14, 0.08, len + 0.36]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.28} />
        </mesh>
      </group>
    );
  };

  // Universal Revit-grade Weatherproof Steel-and-Polycarbonate Pedestrian Canopy (protects workers from rain + built-in LED neon strips!)
  const renderPedestrianCanopy = (opts: {
    key: string;
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    alongX: boolean;
    height?: number;
    /** Single-row outer columns only (wall-anchored on inner side so building emergency doors are 100% unobstructed!) */
    outerColumnSide?: 'neg' | 'pos' | 'both';
  }) => {
    const h = opts.height ?? 2.86;
    const len = opts.alongX ? Math.abs(opts.x1 - opts.x0) : Math.abs(opts.z1 - opts.z0);
    const width = opts.alongX ? Math.abs(opts.z1 - opts.z0) : Math.abs(opts.x1 - opts.x0);
    const cx = (opts.x0 + opts.x1) / 2;
    const cz = (opts.z0 + opts.z1) / 2;
    const bayCount = Math.max(1, Math.round(len / 4.2));
    const step = len / bayCount;
    const halfW = width * 0.5;
    const colOff = Math.max(0.65, halfW - 0.14);
    const colSides: number[] =
      opts.outerColumnSide === 'neg'
        ? [-colOff]
        : opts.outerColumnSide === 'pos'
          ? [colOff]
          : [-colOff, colOff];

    return (
      <group key={opts.key} position={[cx, 0, cz]} rotation={[0, opts.alongX ? Math.PI / 2 : 0, 0]}>
        {/* Structural Steel WF Portal Frames (Concrete pedestals + H-columns + roof rafters + continuous LED neon batten) */}
        {Array.from({ length: bayCount + 1 }, (_, i) => -len / 2 + i * step).map((lz, pi) => (
          <group key={`pf-${pi}`} position={[0, 0, lz]}>
            {colSides.map((lx, pxi) => (
              <group key={`c-${pxi}`} position={[lx, 0, 0]}>
                <mesh position={[0, 0.22, 0]} receiveShadow>
                  <boxGeometry args={[0.24, 0.2, 0.24]} />
                  <meshStandardMaterial color="#64748B" roughness={0.76} />
                </mesh>
                <mesh position={[0, h * 0.52, 0]} castShadow>
                  <boxGeometry args={[0.13, h - 0.16, 0.13]} />
                  <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
                </mesh>
              </group>
            ))}
            {/* Transverse steel rafter beam */}
            <mesh position={[0, h, 0]} castShadow>
              <boxGeometry args={[width + 0.34, 0.11, 0.11]} />
              <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
            </mesh>
            {/* Ceiling-mounted linear IP65 LED Neon Tube Fixture (replaces tall streetlight poles along walkways!) */}
            {pi < bayCount && (
              <group position={[0, h - 0.055, step * 0.5]}>
                <mesh position={[0, 0.025, 0]}>
                  <boxGeometry args={[0.12, 0.04, Math.min(2.4, step * 0.62)]} />
                  <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
                </mesh>
                <mesh position={[0, -0.01, 0]}>
                  <boxGeometry args={[0.08, 0.032, Math.min(2.3, step * 0.58)]} />
                  <meshStandardMaterial
                    color="#FFFFFF"
                    emissive="#FEFCE8"
                    emissiveIntensity={2.1}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            )}
          </group>
        ))}

        {/* Longitudinal Corporate-Navy Gutter Fascia Beams */}
        {[-(halfW + 0.16), halfW + 0.16].map((fx, fi) => (
          <mesh key={`g-${fi}`} position={[fx, h + 0.08, 0]} castShadow>
            <boxGeometry args={[0.11, 0.18, len + 0.36]} />
            <meshStandardMaterial color="#0F4C81" metalness={0.48} roughness={0.36} />
          </mesh>
        ))}

        {/* Pitched Translucent Laminated Polycarbonate Weather Roof Deck */}
        <mesh position={[-(halfW * 0.52), h + 0.19, 0]} rotation={[0, 0, 0.12]} castShadow>
          <boxGeometry args={[halfW + 0.24, 0.045, len + 0.3]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.58}
            roughness={0.14}
            metalness={0.2}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[halfW * 0.52, h + 0.19, 0]} rotation={[0, 0, -0.12]} castShadow>
          <boxGeometry args={[halfW + 0.24, 0.045, len + 0.3]} />
          <meshStandardMaterial
            color="#BAE6FD"
            transparent
            opacity={0.58}
            roughness={0.14}
            metalness={0.2}
            depthWrite={false}
          />
        </mesh>
        {/* Central Anodized Aluminum Ridge Cap */}
        <mesh position={[0, h + 0.27, 0]}>
          <boxGeometry args={[0.14, 0.075, len + 0.36]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.78} roughness={0.26} />
        </mesh>
      </group>
    );
  };

  return (
    <group name="site-landscape">
      <StaticMeshBatcher name="batched-site-landscape">
        {/* Campus Base Manicured Architectural Lawn Pad (170 x 140 m) */}
        <mesh position={[C.centerX, -0.04, C.centerZ]} receiveShadow>
          <boxGeometry args={[C.width, 0.03, C.depth]} />
          <meshStandardMaterial
            map={lawnPbr.map}
            bumpMap={lawnPbr.bumpMap}
            bumpScale={0.02}
            roughnessMap={lawnPbr.roughnessMap}
            roughness={0.92}
          />
        </mesh>

        {/* ================= REVIT-GRADE FRONT PEDESTRIAN NETWORK (100% COVERED CANOPIES) ================= */}
        {/* Raised +0.14 m Main Front Promenade Sidewalk along Amenity South Facade (Z = 60..62.4, X = -2.4..110 — seamlessly meets West Amenity Link!) */}
        <mesh position={[53.8, 0.07, 61.2]} receiveShadow>
          <boxGeometry args={[112.4, 0.14, 2.4]} />
          <meshStandardMaterial
            map={paverPbr.map}
            bumpMap={paverPbr.bumpMap}
            bumpScale={0.015}
            roughnessMap={paverPbr.roughnessMap}
            roughness={0.76}
          />
        </mesh>
        {/* Weatherproof Canopies along Main Front Promenade West & East Wings (wall-mounted on North side so Amenity doors stay 100% clear!) */}
        {renderPedestrianCanopy({
          key: 'canopy-promenade-west',
          x0: -2.4,
          x1: 34.4,
          z0: 60.15,
          z1: 62.35,
          alongX: true,
          outerColumnSide: 'neg',
        })}
        {renderPedestrianCanopy({
          key: 'canopy-promenade-east',
          x0: 49.6,
          x1: 96.0,
          z0: 60.15,
          z1: 62.35,
          alongX: true,
          outerColumnSide: 'neg',
        })}
        {/* Weatherproof Canopies along West & East Main Gate Boulevard Sidewalks */}
        {renderPedestrianCanopy({
          key: 'canopy-boulevard-west',
          x0: 27.8,
          x1: 29.8,
          z0: 75.4,
          z1: 98.2,
          alongX: false,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-boulevard-east',
          x0: 54.1,
          x1: 55.9,
          z0: 75.4,
          z1: 98.2,
          alongX: false,
        })}
        {/* Granite Curbstone Edge along South edge of Main Sidewalk */}
        <mesh position={[53.8, 0.08, 62.42]}>
          <boxGeometry args={[112.4, 0.16, 0.16]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        {/* Continuous Yellow Tactile Guiding Strip along Main Front Sidewalk */}
        <mesh position={[53.8, 0.146, 61.3]}>
          <boxGeometry args={[110, 0.012, 0.3]} />
          <meshStandardMaterial color="#FACC15" roughness={0.6} />
        </mesh>

        {/* Raised Pedestrian Sidewalks flanking Main Gate Boulevard (strictly clear of parking asphalt) */}
        {[
          { sx: 28.8, width: 2.0, kerbDir: 1 },
          { sx: 55.0, width: 1.8, kerbDir: -1 },
        ].map((bw, si) => (
          <group key={`bwalk-${si}`} position={[bw.sx, 0, 87.5]}>
            <mesh position={[0, 0.07, 0]} receiveShadow>
              <boxGeometry args={[bw.width, 0.14, 25.0]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.76} />
            </mesh>
            <mesh position={[0, 0.146, 0]}>
              <boxGeometry args={[0.28, 0.012, 24.0]} />
              <meshStandardMaterial color="#FACC15" roughness={0.6} />
            </mesh>
            {/* Inner boulevard kerb */}
            <mesh position={[bw.kerbDir * (bw.width / 2 + 0.06), 0.08, 0]}>
              <boxGeometry args={[0.14, 0.16, 25.0]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Zebra Crosswalks across Front Cross-Driveway & Bus Drop-Off (reflective thermoplastic white stripes) */}
        {[
          { x: 12, z: 74.5, width: 3.4, len: 3.2, stripes: 6 },
          { x: 72, z: 74.5, width: 3.4, len: 3.2, stripes: 6 },
          { x: 42, z: 65.2, width: 4.8, len: 3.2, stripes: 6 },
          // Direct Zebra Crosswalks continuing West & East Main Gate Boulevard Sidewalks across Cross-Driveway!
          { x: 28.8, z: 74.5, width: 2.6, len: 5.8, stripes: 5 },
          { x: 55.0, z: 74.5, width: 2.6, len: 5.8, stripes: 5 },
          // Operational North Service Road Zebra Crosswalk (X = 48.0, Z = -12.0..-4.0)
          { x: 48.0, z: -8.0, width: 3.2, len: 7.4, stripes: 6 },
          // West RM Driver Lounge Zebra Crosswalk (X = -42.5, Z = 43.2..46.0)
          { x: -42.5, z: 44.6, width: 2.2, len: 2.6, stripes: 5 },
        ].map((cw, cwi) => (
          <group key={`zebra-${cwi}`} position={[cw.x, 0.016, cw.z]}>
            {Array.from(
              { length: cw.stripes },
              (_, si) => -cw.width / 2 + 0.28 + si * ((cw.width - 0.56) / Math.max(1, cw.stripes - 1))
            ).map((off, si) => (
              <mesh key={si} position={[off, 0, 0]}>
                <boxGeometry args={[0.32, 0.014, cw.len]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.55} />
              </mesh>
            ))}
          </group>
        ))}

        {/* ================= OPERATIONAL ZONE PEDESTRIAN WALKWAYS (REVIT-GRADE) ================= */}
        {/* 1. Front of Utility, Maintenance & Workshop Building (Z = -23.4..-21.4, X = 10..104) */}
        {renderRaisedSidewalk({
          key: 'walk-utility-front',
          x0: 10,
          x1: 104,
          z0: -23.4,
          z1: -21.4,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: false,
          curbWest: true,
          curbEast: false,
        })}
        {/* South granite curbs of Utility Sidewalk split around the Maintenance Crosswalk Spur (X = 46.8..49.2) */}
        <mesh position={[28.4, 0.08, -21.33]}>
          <boxGeometry args={[36.8, 0.16, 0.14]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        <mesh position={[76.6, 0.08, -21.33]}>
          <boxGeometry args={[54.8, 0.16, 0.14]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        {/* Extension linking Utility/WTP Sidewalk East end (X = 104) past AP-2 to East Perimeter Walkway (X = 115) */}
        {renderRaisedSidewalk({
          key: 'walk-utility-ap2-link',
          x0: 104,
          x1: 115,
          z0: -23.4,
          z1: -21.4,
          tactileAlongX: true,
          curbNorth: true,
        })}
        {/* North-South Sidewalk Spur connecting Maintenance Building front door to North Service Road Zebra Crosswalk */}
        {renderRaisedSidewalk({
          key: 'walk-utility-crosswalk-spur',
          x0: 46.8,
          x1: 49.2,
          z0: -21.4,
          z1: -12.6,
          tactileAlongX: false,
          curbWest: true,
          curbEast: true,
        })}
        {renderGuardrail({
          key: 'gr-utility-spur-w',
          x0: 46.88,
          x1: 46.88,
          z0: -21.2,
          z1: -13.2,
          alongX: false,
        })}
        {renderGuardrail({
          key: 'gr-utility-spur-e',
          x0: 49.12,
          x1: 49.12,
          z0: -21.2,
          z1: -13.2,
          alongX: false,
        })}

        {/* 2. West RM Protected Sidewalk (Z = 46.4..48.6, X = -42.5..0.5) linking Driver Lounge, EXIT-06 & SW Amenity */}
        {renderRaisedSidewalk({
          key: 'walk-west-rm',
          x0: -42.5,
          x1: 0.5,
          z0: 46.4,
          z1: 48.6,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
          curbWest: true,
          curbEast: true,
        })}
        {/* Concrete landing connecting EXIT-06 (X = 0, Z = 45.25) onto West RM Protected Sidewalk */}
        {renderRaisedSidewalk({
          key: 'walk-exit06-landing',
          x0: -1.1,
          x1: 0.3,
          z0: 44.6,
          z1: 46.4,
          tactileAlongX: false,
          curbWest: true,
          tactile: false,
        })}
        {/* Continuous Tubular Steel Guardrail along North edge of West RM Sidewalk (separating from Truck Apron) */}
        {renderGuardrail({
          key: 'gr-west-rm-north',
          x0: -41.0,
          x1: -1.2,
          z0: 46.46,
          z1: 46.46,
          alongX: true,
        })}

        {/* 3. North Production Hall Service Sidewalk (Z = -2.4..-0.6, X = 0..84) linking EXIT-01..05 to North Crosswalk */}
        {renderRaisedSidewalk({
          key: 'walk-north-hall',
          x0: 0,
          x1: 84,
          z0: -2.4,
          z1: -0.6,
          tactileAlongX: true,
          curbNorth: false,
          curbWest: true,
          curbEast: true,
        })}
        {/* North curbs of North Hall Sidewalk split around the North Zebra Crosswalk landing (X = 46.8..49.2) */}
        <mesh position={[23.4, 0.08, -2.47]}>
          <boxGeometry args={[46.8, 0.16, 0.14]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        <mesh position={[66.6, 0.08, -2.47]}>
          <boxGeometry args={[34.8, 0.16, 0.14]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        {/* Crosswalk landing connecting North Hall Sidewalk to South edge of North Zebra Crosswalk (Z = -3.6..-2.4) */}
        {renderRaisedSidewalk({
          key: 'walk-north-hall-crosswalk-landing',
          x0: 46.8,
          x1: 49.2,
          z0: -3.6,
          z1: -2.4,
          tactileAlongX: false,
          curbWest: true,
          curbEast: true,
          tactile: false,
        })}
        {/* Safety guardrails along North Hall Service Sidewalk separating exits from North Service Road */}
        {renderGuardrail({
          key: 'gr-north-hall-w',
          x0: 0.4,
          x1: 46.4,
          z0: -2.36,
          z1: -2.36,
          alongX: true,
        })}
        {renderGuardrail({
          key: 'gr-north-hall-e',
          x0: 49.6,
          x1: 83.6,
          z0: -2.36,
          z1: -2.36,
          alongX: true,
        })}

        {/* 4. East FG / Musholah Staff Sidewalk (Z = 48.4..50.4, X = 84..115) linking East Amenity, EXIT-07 & Musholah to East Perimeter Walkway */}
        {renderRaisedSidewalk({
          key: 'walk-east-musholah',
          x0: 84,
          x1: 115,
          z0: 48.4,
          z1: 50.4,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
        })}
        {/* Continuous Guardrail along North edge of East FG / Musholah Sidewalk (separating from East FG Apron) */}
        {renderGuardrail({
          key: 'gr-east-musholah-north',
          x0: 84.3,
          x1: 114.9,
          z0: 48.46,
          z1: 48.46,
          alongX: true,
        })}
        {/* 5. East Perimeter Protected Walkway hugging inside East fence (X = 115..117, Z = -23.4..50.4) linking Musholah straight North to WTP Walkway */}
        {renderRaisedSidewalk({
          key: 'walk-east-perimeter-ns',
          x0: 115,
          x1: 117,
          z0: -23.4,
          z1: 50.4,
          tactileAlongX: false,
          curbNorth: true,
          curbSouth: true,
          curbEast: true,
        })}
        {/* West granite curb along East Perimeter Walkway between WTP & Musholah E-W junctions (Z = -21.4..48.4) */}
        <mesh position={[114.93, 0.08, 13.5]}>
          <boxGeometry args={[0.14, 0.16, 69.8]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.8} />
        </mesh>
        {/* Continuous Guardrail along West edge of East Perimeter Walkway (separating pedestrians from East FG truck lanes) */}
        {renderGuardrail({
          key: 'gr-east-perimeter-west',
          x0: 115.06,
          x1: 115.06,
          z0: -21.0,
          z1: 48.4,
          alongX: false,
        })}
        {/* Connecting Sidewalk along West facade of Musholah Al-Barokah down to Main Front Promenade (Z = 50.4..60.0) */}
        {renderRaisedSidewalk({
          key: 'walk-musholah-front-link',
          x0: 94.0,
          x1: 96.0,
          z0: 50.4,
          z1: 60.0,
          tactileAlongX: false,
          curbWest: true,
          curbEast: true,
        })}

        {/* ================= WEATHERPROOF RAIN CANOPIES FOR ALL OPERATIONAL OUTDOOR WALKWAYS ================= */}
        {/* Canopy 1: Front of Utility, Maintenance, Workshop, Fire Pump, WTP & AP-2 to East Perimeter Corner (X = 10.2..116.8, Z = -23.4..-21.4) */}
        {renderPedestrianCanopy({
          key: 'canopy-utility-front',
          x0: 10.2,
          x1: 116.8,
          z0: -23.4,
          z1: -21.4,
          alongX: true,
        })}
        {/* Canopy 2: Maintenance Building Front Door Spur to North Service Road Zebra Crosswalk */}
        {renderPedestrianCanopy({
          key: 'canopy-utility-spur',
          x0: 46.8,
          x1: 49.2,
          z0: -21.2,
          z1: -12.8,
          alongX: false,
        })}
        {/* Continuous Connecting Sidewalk hugging West Amenity Wall (X = -2.4..-0.2, Z = 48.6..60.0) linking West RM Walkway seamlessly to Main Front Promenade */}
        {renderRaisedSidewalk({
          key: 'walk-west-amenity-link',
          x0: -2.4,
          x1: -0.2,
          z0: 48.6,
          z1: 60.0,
          tactileAlongX: false,
          curbWest: true,
        })}
        {/* Canopy 3: North Production Hall Service Sidewalk protecting EXIT-01..05 (outer North columns ONLY so all 5 green emergency doors swing 100% free!) */}
        {renderPedestrianCanopy({
          key: 'canopy-north-hall',
          x0: 0.4,
          x1: 83.6,
          z0: -2.4,
          z1: -0.6,
          alongX: true,
          height: 2.75,
          outerColumnSide: 'pos',
        })}
        {/* Canopy 4: West Raw Material Apron Protected Sidewalk (Driver Lounge -> EXIT-06 -> West Amenity) */}
        {renderPedestrianCanopy({
          key: 'canopy-west-rm',
          x0: -42.2,
          x1: -0.2,
          z0: 46.4,
          z1: 48.6,
          alongX: true,
        })}
        {/* Canopy 4b: Continuous Covered Walkway hugging West Amenity Wall (Z = 48.6..60.2) connecting West RM directly to Main Front Promenade! */}
        {renderPedestrianCanopy({
          key: 'canopy-west-amenity-link',
          x0: -2.4,
          x1: -0.2,
          z0: 48.6,
          z1: 60.2,
          alongX: false,
          outerColumnSide: 'neg',
        })}
        {/* Canopy 5: East FG / Musholah Protected Sidewalk (EXIT-07 -> Musholah -> East Perimeter Corner) */}
        {renderPedestrianCanopy({
          key: 'canopy-east-musholah',
          x0: 84.2,
          x1: 116.8,
          z0: 48.4,
          z1: 50.4,
          alongX: true,
        })}
        {/* Canopy 5b: East Perimeter Protected Walkway (Musholah East Corner -> WTP NE Walkway, hugging inside East fence) */}
        {renderPedestrianCanopy({
          key: 'canopy-east-perimeter-ns',
          x0: 115.0,
          x1: 117.0,
          z0: -21.4,
          z1: 48.4,
          alongX: false,
        })}
        {/* Canopy 6: Musholah West Frontage Covered Link down to Main Front Promenade */}
        {renderPedestrianCanopy({
          key: 'canopy-musholah-front-link',
          x0: 94.0,
          x1: 96.0,
          z0: 50.6,
          z1: 60.0,
          alongX: false,
        })}

        {/* ================= FRONT GATE -> PARKING, AP-1 & SMOKING AREA COVERED PEDESTRIAN CONNECTORS ================= */}
        {/* 1. Main Gate Turnstile (X=32.4) -> West Boulevard Sidewalk (X=28.8) covered link */}
        {renderRaisedSidewalk({
          key: 'walk-gate-turnstile-link',
          x0: 28.8,
          x1: 33.4,
          z0: 98.0,
          z1: 99.6,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-gate-turnstile-link',
          x0: 28.8,
          x1: 33.4,
          z0: 98.0,
          z1: 99.6,
          alongX: true,
        })}
        {/* 2. West Boulevard Sidewalk (X=28.8, across crosswalk) -> West Moto Parking Walkway (X=12.0) */}
        {renderRaisedSidewalk({
          key: 'walk-boulevard-to-moto',
          x0: 12.0,
          x1: 29.8,
          z0: 69.4,
          z1: 71.2,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-boulevard-to-moto',
          x0: 12.0,
          x1: 29.8,
          z0: 69.4,
          z1: 71.2,
          alongX: true,
        })}
        {/* 3. East Boulevard Sidewalk (X=55.0, across crosswalk) -> East Car Parking Walkway (X=72.0) */}
        {renderRaisedSidewalk({
          key: 'walk-boulevard-to-car',
          x0: 54.0,
          x1: 72.0,
          z0: 69.4,
          z1: 71.2,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-boulevard-to-car',
          x0: 54.0,
          x1: 72.0,
          z0: 69.4,
          z1: 71.2,
          alongX: true,
        })}
        {/* 4. Motorcycle Parking -> AP-1 Assembly Point (-24, 86) covered pedestrian path */}
        {renderRaisedSidewalk({
          key: 'walk-moto-to-ap1',
          x0: -20.4,
          x1: -12.0,
          z0: 85.0,
          z1: 87.0,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-moto-to-ap1',
          x0: -20.4,
          x1: -12.0,
          z0: 85.0,
          z1: 87.0,
          alongX: true,
        })}
        {/* 5. Covered Pedestrian Walkway to Smoking Area (East Promenade/Musholah -> East edge of Car Parking -> Smoking Area 106, 90) */}
        {renderRaisedSidewalk({
          key: 'walk-to-smoking-ns',
          x0: 96.2,
          x1: 98.2,
          z0: 62.4,
          z1: 91.0,
          tactileAlongX: false,
          curbWest: true,
          curbEast: true,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-to-smoking-ns',
          x0: 96.2,
          x1: 98.2,
          z0: 62.4,
          z1: 91.0,
          alongX: false,
        })}
        {renderRaisedSidewalk({
          key: 'walk-to-smoking-ew',
          x0: 98.2,
          x1: 103.4,
          z0: 89.0,
          z1: 91.0,
          tactileAlongX: true,
          curbNorth: true,
          curbSouth: true,
        })}
        {renderPedestrianCanopy({
          key: 'canopy-to-smoking-ew',
          x0: 98.2,
          x1: 103.4,
          z0: 89.0,
          z1: 91.0,
          alongX: true,
        })}

        {/* Revit-Grade Covered Steel-and-Polycarbonate Staff Walkways (Moto -> West Entrance & Car -> East Entrance) */}
        {renderCoveredWalkway(12, 'walk-west')}
        {renderCoveredWalkway(72, 'walk-east')}

        {/* Manicured Ornamental Hedge Planters with Concrete Kerbs flanking Front Plaza (strictly off asphalt) */}
        {[
          { x: 2.0, z: 65.0, sx: 14.0, sz: 1.4 },
          { x: 20.5, z: 65.0, sx: 9.0, sz: 1.4 },
          { x: 63.5, z: 65.0, sx: 9.0, sz: 1.4 },
          { x: 82.0, z: 65.0, sx: 12.0, sz: 1.4 },
          { x: 18.0, z: 97.8, sx: 12.0, sz: 1.2 },
          { x: 66.0, z: 97.8, sx: 12.0, sz: 1.2 },
        ].map((hg, hi) => (
          <group key={`hedge-${hi}`} position={[hg.x, 0, hg.z]}>
            {/* Concrete planter kerb */}
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <boxGeometry args={[hg.sx + 0.24, 0.28, hg.sz + 0.24]} />
              <meshStandardMaterial color="#CBD5E1" roughness={0.78} />
            </mesh>
            {/* Dark soil bed */}
            <mesh position={[0, 0.29, 0]}>
              <boxGeometry args={[hg.sx, 0.04, hg.sz]} />
              <meshStandardMaterial color="#451A03" roughness={0.95} />
            </mesh>
            {/* Sculpted trimmed boxwood hedge */}
            <mesh position={[0, 0.56, 0]} castShadow>
              <boxGeometry args={[hg.sx - 0.12, 0.54, hg.sz - 0.12]} />
              <meshStandardMaterial color="#15803D" roughness={0.86} />
            </mesh>
          </group>
        ))}

        {/* ================= REVIT-GRADE PERIMETER SECURITY FENCE (PRECAST POSTS + COPING + PALISADE) ================= */}
        {fenceSegs.map((f, idx) => {
          const postCount = Math.max(2, Math.floor(f.len / 6));
          const step = f.len / postCount;
          return (
            <group key={`fence-${idx}`}>
              {/* Lower concrete plinth wall */}
              <mesh position={[f.x, 0.45, f.z]}>
                <boxGeometry args={[f.sx, 0.9, f.sz]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.82} />
              </mesh>
              {/* Chamfered concrete wall coping cap */}
              <mesh position={[f.x, 0.93, f.z]}>
                <boxGeometry args={[f.alongX ? f.sx : f.sx + 0.1, 0.08, f.alongX ? f.sz + 0.1 : f.sz]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.72} />
              </mesh>
              {/* Upper galvanized palisade security mesh */}
              <mesh position={[f.x, 1.62, f.z]}>
                <boxGeometry args={[f.alongX ? f.sx : 0.08, 1.32, f.alongX ? 0.08 : f.sz]} />
                <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.38} transparent opacity={0.76} />
              </mesh>
              {/* Top horizontal steel security rail */}
              <mesh position={[f.x, 2.3, f.z]}>
                <boxGeometry args={[f.alongX ? f.sx : 0.12, 0.08, f.alongX ? 0.12 : f.sz]} />
                <meshStandardMaterial color="#1E293B" metalness={0.72} roughness={0.32} />
              </mesh>
              {/* Precast concrete/steel fence pilasters every 6 m */}
              {Array.from({ length: postCount + 1 }, (_, pi) => {
                const offset = -f.len / 2 + pi * step;
                const px = f.alongX ? f.x + offset : f.x;
                const pz = f.alongX ? f.z : f.z + offset;
                return (
                  <group key={`fp-${pi}`} position={[px, 0, pz]}>
                    <mesh position={[0, 1.18, 0]}>
                      <boxGeometry args={[0.28, 2.36, 0.28]} />
                      <meshStandardMaterial color="#94A3B8" roughness={0.75} />
                    </mesh>
                    <mesh position={[0, 2.4, 0]}>
                      <boxGeometry args={[0.34, 0.08, 0.34]} />
                      <meshStandardMaterial color="#475569" roughness={0.65} />
                    </mesh>
                  </group>
                );
              })}
            </group>
          );
        })}

        {/* Assembly Points (AP-1 Front Lawn & AP-2 NE Park — strictly OFF truck roads!) */}
        {FC.assemblyPoints.map((ap) => (
          <group key={ap.id} position={[ap.x, 0, ap.z]}>
            <mesh position={[0, 0.03, 0]}>
              <boxGeometry args={[7.2, 0.06, 5.4]} />
              <meshStandardMaterial color="#15803D" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.065, 0]}>
              <boxGeometry args={[6.4, 0.01, 4.6]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.072, 0]}>
              <boxGeometry args={[6.0, 0.01, 4.2]} />
              <meshStandardMaterial color="#16A34A" roughness={0.7} />
            </mesh>
            {/* Flanged Stainless Signpost */}
            <mesh position={[0, 0.12, -2.6]}>
              <cylinderGeometry args={[0.22, 0.26, 0.24, 10]} />
              <meshStandardMaterial color="#64748B" roughness={0.75} />
            </mesh>
            <mesh position={[0, 1.72, -2.6]}>
              <cylinderGeometry args={[0.07, 0.07, 3.2, 10]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.78} roughness={0.26} />
            </mesh>
          </group>
        ))}
      </StaticMeshBatcher>

      {/* Instanced Multi-Tiered Ketapang Kencana Shade Trees (4 draw calls total!) */}
      <instancedMesh ref={kTrunkRef} args={[ketapangGeo.trunk, undefined, ketapangTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#6B4226" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={kLowerRef} args={[ketapangGeo.lower, undefined, ketapangTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#14532D" roughness={0.86} />
      </instancedMesh>
      <instancedMesh ref={kMidRef} args={[ketapangGeo.mid, undefined, ketapangTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#15803D" roughness={0.84} />
      </instancedMesh>
      <instancedMesh ref={kTopRef} args={[ketapangGeo.top, undefined, ketapangTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#22C55E" roughness={0.82} />
      </instancedMesh>

      {/* Instanced Royal Palms (Palem Raja) flanking Main Gate & Plaza (3 draw calls total!) */}
      <instancedMesh ref={pTrunkRef} args={[palmGeo.trunk, undefined, palmTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#9CA3AF" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={pShaftRef} args={[palmGeo.crownShaft, undefined, palmTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#15803D" roughness={0.72} />
      </instancedMesh>
      <instancedMesh ref={pFrondRef} args={[palmGeo.fronds, undefined, palmTrees.length]} frustumCulled={false}>
        <meshStandardMaterial color="#16A34A" roughness={0.78} />
      </instancedMesh>

      {/* Instanced Tapered Architectural Campus Streetlight Poles & LED Luminaires (2 draw calls total!) */}
      <instancedMesh ref={lampPoleRef} args={[lampGeo.pole, undefined, streetLights.length]} frustumCulled={false}>
        <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.34} />
      </instancedMesh>
      <instancedMesh ref={lampLensRef} args={[lampGeo.lens, undefined, streetLights.length]} frustumCulled={false}>
        <meshStandardMaterial
          color="#FEF9C3"
          emissive="#FEF3C7"
          emissiveIntensity={1.65}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Instanced Yellow-Steel Safety Bollards (1 draw call total!) */}
      <instancedMesh ref={bollardRef} args={[bollardGeo, undefined, bollards.length]} frustumCulled={false}>
        <meshStandardMaterial color="#FACC15" metalness={0.42} roughness={0.35} />
      </instancedMesh>

      {/* Assembly Point Signs */}
      {showLabels &&
        apTextures.map((ap) => (
          <mesh key={ap.id} position={[ap.x, 3.25, ap.z - 2.55]}>
            <planeGeometry args={[2.8, 0.74]} />
            <meshBasicMaterial map={ap.tex} />
          </mesh>
        ))}
    </group>
  );
}
