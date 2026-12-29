import * as THREE from 'three';
import { MATERIAL_PALETTE } from '../../config/constants';

/**
 * Deterministic fast hash in [0, 1) for seamless procedural PBR CanvasTextures.
 */
function hash2d(x: number, y: number, seed: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

interface PbrMapSet {
  map?: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates tileable directional brushed metal PBR maps (subtle albedo grain,
 * directional hairline bumpMap, and anisotropic-feel roughnessMap).
 */
function createBrushedMetalMaps(
  seed: number,
  repeatX = 2,
  repeatY = 2,
  contrast = 1.0,
  roughMin = 85,
  roughMax = 245
): PbrMapSet | null {
  if (typeof document === 'undefined') return null;
  const size = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (!aCtx || !bCtx || !rCtx) return null;

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  // Precompute per-row brushed streak base values (tileable horizontally)
  const rowBase = new Float32Array(size);
  const rowRough = new Float32Array(size);
  for (let y = 0; y < size; y++) {
    const n1 = hash2d(0, y, seed);
    const n2 = hash2d(1, (y + 1) % size, seed + 13);
    rowBase[y] = (n1 * 0.72 + n2 * 0.28 - 0.5) * 2;
    rowRough[y] = hash2d(2, y, seed + 29);
  }

  for (let y = 0; y < size; y++) {
    const streak = rowBase[y];
    const rStreak = rowRough[y];
    for (let x = 0; x < size; x++) {
      // Smooth low-frequency horizontal modulation (tileable via sin/cos)
      const angle = (x / size) * Math.PI * 2;
      const wave =
        Math.sin(angle * 2 + y * 0.37) * 0.35 +
        Math.cos(angle * 5 + y * 0.83) * 0.22;
      const fine = (hash2d(x, y, seed + 7) - 0.5) * 0.35;

      const heightVal = Math.max(
        0,
        Math.min(255, Math.round(128 + (streak * 62 + wave * 28 + fine * 22) * contrast))
      );
      // Stronger directional satin striations in albedo while preserving stainless tint
      const albedoVal = Math.max(
        204,
        Math.min(255, Math.round(236 + (streak * 18 + wave * 8) * contrast))
      );
      // Anisotropic roughness striations mapped into [roughMin, roughMax]
      const roughNorm = Math.max(
        0,
        Math.min(1, 0.5 + (rStreak - 0.5) * 0.92 * contrast - wave * 0.22)
      );
      const roughVal = Math.round(roughMin + roughNorm * (roughMax - roughMin));

      const idx = (y * size + x) * 4;
      aImg.data[idx] = albedoVal;
      aImg.data[idx + 1] = albedoVal;
      aImg.data[idx + 2] = albedoVal;
      aImg.data[idx + 3] = 255;

      bImg.data[idx] = heightVal;
      bImg.data[idx + 1] = heightVal;
      bImg.data[idx + 2] = heightVal;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedoCanvas, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(roughCanvas, repeatX, repeatY, false),
  };
}

/**
 * Generates fine industrial powder-coat micro-pebble PBR maps (bumpMap + roughnessMap).
 */
function createPowderCoatMaps(seed = 41, repeat = 4): PbrMapSet | null {
  if (typeof document === 'undefined') return null;
  const size = 128;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (!bCtx || !rCtx) return null;

  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  // Tileable 2-octave micro-pebble noise
  const grid = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      grid[y * size + x] = hash2d(x, y, seed);
    }
  }

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      // 3x3 box blur for smooth orange-peel / powder-coat micro-pebble
      const smooth =
        (grid[ym * size + xm] +
          grid[ym * size + x] +
          grid[ym * size + xp] +
          grid[y * size + xm] +
          grid[y * size + x] * 2 +
          grid[y * size + xp] +
          grid[yp * size + xm] +
          grid[yp * size + x] +
          grid[yp * size + xp]) /
        10;
      const grain = grid[y * size + x];
      const pebble = smooth * 0.72 + grain * 0.28;

      const bVal = Math.max(0, Math.min(255, Math.round(70 + pebble * 130)));
      const rVal = Math.max(0, Math.min(255, Math.round(175 + (1 - pebble) * 65)));

      const idx = (y * size + x) * 4;
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    bumpMap: finalizeTexture(bumpCanvas, repeat, repeat, false),
    roughnessMap: finalizeTexture(roughCanvas, repeat, repeat, false),
  };
}

/**
 * Generates procedural industrial diamond-tread plate PBR maps for machine steps & platforms.
 */
function createDiamondPlateMaps(repeat = 4): PbrMapSet | null {
  if (typeof document === 'undefined') return null;
  const size = 128;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (!aCtx || !bCtx || !rCtx) return null;

  // Base metallic plate (deeper recess for stronger diamond-tread contrast)
  aCtx.fillStyle = '#8590A2';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#E0E0E0';
  rCtx.fillRect(0, 0, size, size);

  const drawDiamond = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    angle: number,
    fill: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.quadraticCurveTo(0, -4.5, 11, 0);
    ctx.quadraticCurveTo(0, 4.5, -11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const step = 32;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * step + step / 2;
      const cy = row * step + step / 2;
      const angle = (row + col) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
      // Raised brighter diamond lug (smoother roughness on worn peak)
      drawDiamond(aCtx, cx, cy, angle, '#DCE4EE');
      drawDiamond(bCtx, cx, cy, angle, '#FAFAFA');
      drawDiamond(rCtx, cx, cy, angle, '#525252');
    }
  }

  return {
    map: finalizeTexture(albedoCanvas, repeat, repeat, true),
    bumpMap: finalizeTexture(bumpCanvas, repeat, repeat, false),
    roughnessMap: finalizeTexture(roughCanvas, repeat, repeat, false),
  };
}

interface BeltTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates a subtle procedural food-grade PU conveyor belt PBR texture set
 * (albedo + ribbed bumpMap + roughnessMap) pointing along +X (direction of flow).
 */
function createConveyorBeltTextures(
  baseHex: string,
  ribHex: string,
  edgeHex: string,
  repeatX = 4
): BeltTextureSet | null {
  if (typeof document === 'undefined') return null;
  const size = 128;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (!ctx || !bCtx || !rCtx) return null;

  // Base belt surface (deeper bump valley so ribs pop crisply under grazing light)
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#B0B0B0';
  rCtx.fillRect(0, 0, size, size);

  // Subtle side edge guide bands
  ctx.fillStyle = edgeHex;
  ctx.fillRect(0, 0, size, 8);
  ctx.fillRect(0, size - 8, size, 8);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, 8);
  bCtx.fillRect(0, size - 8, size, 8);

  // Crisp repeating chevrons & transverse ribs pointing toward +X
  const drawChevrons = (
    c: CanvasRenderingContext2D,
    stroke: string,
    lineWidth: number
  ) => {
    c.strokeStyle = stroke;
    c.lineWidth = lineWidth;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let x = -size; x <= size * 2; x += 32) {
      c.beginPath();
      c.moveTo(x - 10, 14);
      c.lineTo(x + 8, size / 2);
      c.lineTo(x - 10, size - 14);
      c.stroke();
    }
  };

  drawChevrons(ctx, ribHex, 4.5);
  drawChevrons(bCtx, '#FFFFFF', 5.5);
  drawChevrons(rCtx, '#F0F0F0', 4.5);

  // Crisp transverse seam rib for clear scroll perception
  ctx.fillStyle = ribHex;
  ctx.globalAlpha = 0.6;
  ctx.fillRect(0, 0, 3.5, size);
  ctx.fillRect(64, 0, 2.5, size);
  ctx.globalAlpha = 1.0;

  bCtx.fillStyle = '#E6E6E6';
  bCtx.fillRect(0, 0, 3.5, size);
  bCtx.fillRect(64, 0, 2.5, size);

  return {
    map: finalizeTexture(albedoCanvas, repeatX, 1, true),
    bumpMap: finalizeTexture(bumpCanvas, repeatX, 1, false),
    roughnessMap: finalizeTexture(roughCanvas, repeatX, 1, false),
  };
}

/**
 * Generates a woven metallic wire-mesh belt PBR texture set for Tunnel Oven & Tunnel Steamer.
 */
function createMeshBeltTextures(): BeltTextureSet | null {
  if (typeof document === 'undefined') return null;
  const size = 128;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (!ctx || !bCtx || !rCtx) return null;

  ctx.fillStyle = '#434A56';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#E8E8E8';
  rCtx.fillRect(0, 0, size, size);

  // Longitudinal & transverse woven stainless wires
  for (let x = 0; x < size; x += 16) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();

    bCtx.strokeStyle = '#E8E8E8';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();

    rCtx.strokeStyle = '#5C5C5C';
    rCtx.lineWidth = 3;
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x, size);
    rCtx.stroke();
  }

  for (let y = 0; y < size; y += 16) {
    ctx.strokeStyle = '#757E8C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    bCtx.strokeStyle = '#B8B8B8';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();

    rCtx.strokeStyle = '#7A7A7A';
    rCtx.lineWidth = 2;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }

  return {
    map: finalizeTexture(albedoCanvas, 6, 2, true),
    bumpMap: finalizeTexture(bumpCanvas, 6, 2, false),
    roughnessMap: finalizeTexture(roughCanvas, 6, 2, false),
  };
}

// Cached procedural PBR texture sets (module-scoped singletons, 0 external CDN fetches)
// Stainless roughnessMap spans 0.33..0.96 -> paired with roughness: 0.48 yields 0.16..0.46 satin striations
const PBR_STAINLESS = createBrushedMetalMaps(11, 2, 2, 1.25, 85, 245);
const PBR_COPPER = createBrushedMetalMaps(23, 3, 3, 1.15, 165, 250);
const PBR_POWDER_COAT = createPowderCoatMaps(41, 4);
const PBR_DIAMOND_PLATE = createDiamondPlateMaps(3);

const BELT_WHITE_SET = createConveyorBeltTextures('#F1F5F9', '#B6C2D1', '#CBD5E1', 4);
const BELT_BLUE_SET = createConveyorBeltTextures('#2563EB', '#93C5FD', '#1D4ED8', 3);
const BELT_MESH_SET = createMeshBeltTextures();

export const TEX_CONVEYOR_BELT = BELT_WHITE_SET?.map ?? null;
export const TEX_BLUE_BELT = BELT_BLUE_SET?.map ?? null;
export const TEX_MESH_BELT = BELT_MESH_SET?.map ?? null;

/**
 * Scrolls albedo, bumpMap, and roughnessMap together on all animated belt textures.
 */
export function scrollConveyorTextures(step: number): void {
  if (BELT_WHITE_SET) {
    const next = (BELT_WHITE_SET.map.offset.x - step) % 1;
    BELT_WHITE_SET.map.offset.x = next;
    BELT_WHITE_SET.bumpMap.offset.x = next;
    BELT_WHITE_SET.roughnessMap.offset.x = next;
  }
  if (BELT_BLUE_SET) {
    const next = (BELT_BLUE_SET.map.offset.x - step * 0.9) % 1;
    BELT_BLUE_SET.map.offset.x = next;
    BELT_BLUE_SET.bumpMap.offset.x = next;
    BELT_BLUE_SET.roughnessMap.offset.x = next;
  }
  if (BELT_MESH_SET) {
    const next = (BELT_MESH_SET.map.offset.x - step * 0.45) % 1;
    BELT_MESH_SET.map.offset.x = next;
    BELT_MESH_SET.bumpMap.offset.x = next;
    BELT_MESH_SET.roughnessMap.offset.x = next;
  }
}

/**
 * Shared singleton PBR materials for procedural bakery machines.
 * Module-scoped so draw calls stay batched and materials are never recreated per render.
 */
export const MAT_STAINLESS = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.stainlessSteel,
  map: PBR_STAINLESS?.map ?? null,
  bumpMap: PBR_STAINLESS?.bumpMap ?? null,
  roughnessMap: PBR_STAINLESS?.roughnessMap ?? null,
  bumpScale: 0.022,
  metalness: 0.92,
  roughness: 0.48,
  envMapIntensity: 1.5,
});

export const MAT_STAINLESS_BRIGHT = new THREE.MeshStandardMaterial({
  color: '#E5EAF0',
  map: PBR_STAINLESS?.map ?? null,
  bumpMap: PBR_STAINLESS?.bumpMap ?? null,
  roughnessMap: PBR_STAINLESS?.roughnessMap ?? null,
  bumpScale: 0.015,
  metalness: 0.94,
  roughness: 0.34,
  envMapIntensity: 1.6,
});

export const MAT_STAINLESS_DARK = new THREE.MeshStandardMaterial({
  color: '#64748B',
  map: PBR_STAINLESS?.map ?? null,
  bumpMap: PBR_STAINLESS?.bumpMap ?? null,
  roughnessMap: PBR_STAINLESS?.roughnessMap ?? null,
  bumpScale: 0.022,
  metalness: 0.9,
  roughness: 0.52,
  envMapIntensity: 1.4,
});

export const MAT_ENAMEL_GREY = new THREE.MeshStandardMaterial({
  color: '#475569',
  bumpMap: PBR_POWDER_COAT?.bumpMap ?? null,
  roughnessMap: PBR_POWDER_COAT?.roughnessMap ?? null,
  bumpScale: 0.018,
  metalness: 0.35,
  roughness: 0.42,
  envMapIntensity: 1.15,
});

export const MAT_DIAMOND_PLATE = new THREE.MeshStandardMaterial({
  color: '#B8C2CE',
  map: PBR_DIAMOND_PLATE?.map ?? null,
  bumpMap: PBR_DIAMOND_PLATE?.bumpMap ?? null,
  roughnessMap: PBR_DIAMOND_PLATE?.roughnessMap ?? null,
  bumpScale: 0.038,
  metalness: 0.88,
  roughness: 0.36,
  envMapIntensity: 1.4,
});

export const MAT_FRAME = new THREE.MeshStandardMaterial({
  color: '#334155',
  bumpMap: PBR_POWDER_COAT?.bumpMap ?? null,
  roughnessMap: PBR_POWDER_COAT?.roughnessMap ?? null,
  bumpScale: 0.016,
  metalness: 0.45,
  roughness: 0.42,
  envMapIntensity: 1.15,
});

export const MAT_CONVEYOR_BELT = new THREE.MeshStandardMaterial({
  color: BELT_WHITE_SET ? '#FFFFFF' : MATERIAL_PALETTE.conveyorBelt,
  map: BELT_WHITE_SET?.map ?? null,
  bumpMap: BELT_WHITE_SET?.bumpMap ?? null,
  roughnessMap: BELT_WHITE_SET?.roughnessMap ?? null,
  bumpScale: 0.024,
  metalness: 0.05,
  roughness: 0.54,
});
MAT_CONVEYOR_BELT.userData.preserveUv = true;

export const MAT_BLUE_BELT = new THREE.MeshStandardMaterial({
  color: BELT_BLUE_SET ? '#FFFFFF' : '#3B82F6',
  map: BELT_BLUE_SET?.map ?? null,
  bumpMap: BELT_BLUE_SET?.bumpMap ?? null,
  roughnessMap: BELT_BLUE_SET?.roughnessMap ?? null,
  bumpScale: 0.024,
  metalness: 0.06,
  roughness: 0.48,
});
MAT_BLUE_BELT.userData.preserveUv = true;

export const MAT_MESH_BELT = new THREE.MeshStandardMaterial({
  color: BELT_MESH_SET ? '#FFFFFF' : '#5B626E',
  map: BELT_MESH_SET?.map ?? null,
  bumpMap: BELT_MESH_SET?.bumpMap ?? null,
  roughnessMap: BELT_MESH_SET?.roughnessMap ?? null,
  bumpScale: 0.024,
  metalness: 0.88,
  roughness: 0.38,
  envMapIntensity: 1.35,
});
MAT_MESH_BELT.userData.preserveUv = true;

export const MAT_OVEN_MESH = MAT_MESH_BELT;

export const MAT_CONTROL_PANEL = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.controlPanel,
  bumpMap: PBR_POWDER_COAT?.bumpMap ?? null,
  roughnessMap: PBR_POWDER_COAT?.roughnessMap ?? null,
  bumpScale: 0.014,
  metalness: 0.38,
  roughness: 0.44,
  envMapIntensity: 1.15,
});

export const MAT_RUBBER = new THREE.MeshStandardMaterial({
  color: '#1F2937',
  metalness: 0.05,
  roughness: 0.88,
});

export const MAT_POLYCARBONATE = new THREE.MeshStandardMaterial({
  color: '#DBEAFE',
  metalness: 0.18,
  roughness: 0.12,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export const MAT_PROOFER_GLASS = new THREE.MeshStandardMaterial({
  color: '#E0F2FE',
  metalness: 0.18,
  roughness: 0.12,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export const MAT_INSULATED_WHITE = new THREE.MeshStandardMaterial({
  color: '#F1F5F9',
  bumpMap: PBR_POWDER_COAT?.bumpMap ?? null,
  roughnessMap: PBR_POWDER_COAT?.roughnessMap ?? null,
  bumpScale: 0.003,
  metalness: 0.15,
  roughness: 0.48,
});

export const MAT_INSULATED_BLUE = new THREE.MeshStandardMaterial({
  color: '#E2E8F0',
  bumpMap: PBR_POWDER_COAT?.bumpMap ?? null,
  roughnessMap: PBR_POWDER_COAT?.roughnessMap ?? null,
  bumpScale: 0.003,
  metalness: 0.22,
  roughness: 0.4,
});

export const MAT_OVEN_INTERIOR = new THREE.MeshStandardMaterial({
  color: '#3F2722',
  metalness: 0.3,
  roughness: 0.7,
});

export const MAT_OVEN_GLOW = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.ovenGlow,
  emissive: '#FF5A1F',
  emissiveIntensity: 2.9,
  roughness: 0.28,
  metalness: 0.08,
  toneMapped: false,
});

export const MAT_STEAM_PIPE = new THREE.MeshStandardMaterial({
  color: '#D1D5DB',
  bumpMap: PBR_STAINLESS?.bumpMap ?? null,
  roughnessMap: PBR_STAINLESS?.roughnessMap ?? null,
  bumpScale: 0.016,
  metalness: 0.9,
  roughness: 0.42,
  envMapIntensity: 1.45,
});

export const MAT_COPPER = new THREE.MeshStandardMaterial({
  color: '#C87D4B',
  map: PBR_COPPER?.map ?? null,
  bumpMap: PBR_COPPER?.bumpMap ?? null,
  roughnessMap: PBR_COPPER?.roughnessMap ?? null,
  bumpScale: 0.02,
  metalness: 0.94,
  roughness: 0.26,
  envMapIntensity: 1.6,
});

export const MAT_BRASS = new THREE.MeshStandardMaterial({
  color: '#D4A843',
  bumpMap: PBR_COPPER?.bumpMap ?? null,
  roughnessMap: PBR_COPPER?.roughnessMap ?? null,
  bumpScale: 0.016,
  metalness: 0.92,
  roughness: 0.26,
  envMapIntensity: 1.5,
});

export const MAT_SAFETY_RED = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.safetyRed,
  metalness: 0.15,
  roughness: 0.38,
});

export const MAT_SAFETY_YELLOW = new THREE.MeshStandardMaterial({
  color: '#FACC15',
  metalness: 0.1,
  roughness: 0.42,
});

export const MAT_SAFETY_BLUE = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.safetyBlue,
  metalness: 0.12,
  roughness: 0.42,
});

export const MAT_SAFETY_GREEN = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.safetyGreen,
  metalness: 0.12,
  roughness: 0.42,
});

export const MAT_KILL_STEP_RED = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.killStepRed,
  bumpMap: PBR_POWDER_COAT?.bumpMap ?? null,
  roughnessMap: PBR_POWDER_COAT?.roughnessMap ?? null,
  bumpScale: 0.004,
  metalness: 0.25,
  roughness: 0.42,
});

export const MAT_DOUGH = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.doughRaw,
  metalness: 0.0,
  roughness: 0.88,
});

export const MAT_BREAD_BAKED = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.breadBaked,
  metalness: 0.0,
  roughness: 0.82,
});

export const MAT_BAKPAO = new THREE.MeshStandardMaterial({
  color: '#FAF8F5',
  metalness: 0.0,
  roughness: 0.85,
});

export const MAT_FILLING = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.filling,
  metalness: 0.05,
  roughness: 0.65,
});

export const MAT_CARTON = new THREE.MeshStandardMaterial({
  color: MATERIAL_PALETTE.carton,
  metalness: 0.0,
  roughness: 0.85,
});

export const MAT_PALLET_BLUE = new THREE.MeshStandardMaterial({
  color: '#1D4ED8',
  metalness: 0.08,
  roughness: 0.55,
});

export const MAT_FILM_ROLL = new THREE.MeshStandardMaterial({
  color: '#E0F2FE',
  metalness: 0.12,
  roughness: 0.22,
  transparent: true,
  opacity: 0.78,
});

export const MAT_UV_GLOW = new THREE.MeshStandardMaterial({
  color: '#7DD3FC',
  emissive: '#38BDF8',
  emissiveIntensity: 2.2,
  roughness: 0.2,
  toneMapped: false,
});

export const MAT_STEAM_PUFF = new THREE.MeshBasicMaterial({
  color: '#F8FAFC',
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
});

export const MAT_MOISTURE = new THREE.MeshBasicMaterial({
  color: '#E0F2FE',
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
});

export const MAT_CANVAS_POCKET = new THREE.MeshStandardMaterial({
  color: '#E7DFD1',
  metalness: 0.0,
  roughness: 0.9,
  side: THREE.DoubleSide,
});

export const MAT_FROST = new THREE.MeshStandardMaterial({
  color: '#CFFAFE',
  metalness: 0.05,
  roughness: 0.32,
  transparent: true,
  opacity: 0.45,
});

export const MAT_HEATING_ELEMENT = new THREE.MeshStandardMaterial({
  color: '#FF5A1F',
  emissive: '#FF5A1F',
  emissiveIntensity: 2.9,
  roughness: 0.28,
  toneMapped: false,
});

export const MAT_COOL_LED = new THREE.MeshStandardMaterial({
  color: '#7DD3FC',
  emissive: '#38BDF8',
  emissiveIntensity: 1.75,
  roughness: 0.2,
  toneMapped: false,
});

export const MAT_BLACK_PLASTIC = new THREE.MeshStandardMaterial({
  color: '#1E293B',
  metalness: 0.2,
  roughness: 0.5,
});

export const MAT_PAN_METAL = new THREE.MeshStandardMaterial({
  color: '#64748B',
  bumpMap: PBR_STAINLESS?.bumpMap ?? null,
  roughnessMap: PBR_STAINLESS?.roughnessMap ?? null,
  bumpScale: 0.014,
  metalness: 0.88,
  roughness: 0.5,
  envMapIntensity: 1.35,
});

export const MAT_OVEN_WINDOW_GLOW = new THREE.MeshStandardMaterial({
  color: '#FF9F43',
  emissive: '#FF8C24',
  emissiveIntensity: 1.95,
  roughness: 0.18,
  metalness: 0.06,
  transparent: true,
  opacity: 0.9,
  toneMapped: false,
});

export const MAT_STEAMER_WINDOW_GLOW = new THREE.MeshStandardMaterial({
  color: '#E0F2FE',
  emissive: '#E0F2FE',
  emissiveIntensity: 1.4,
  roughness: 0.18,
  metalness: 0.06,
  transparent: true,
  opacity: 0.86,
  toneMapped: false,
});

export const MAT_FROST_MIST = new THREE.MeshBasicMaterial({
  color: '#7DD3FC',
  transparent: true,
  opacity: 0.14,
  depthWrite: false,
});

export const MAT_PRESSURE_DIAL = new THREE.MeshStandardMaterial({
  color: '#F8FAFC',
  roughness: 0.3,
  metalness: 0.05,
});

export const MAT_SEAL_HEAT = new THREE.MeshStandardMaterial({
  color: '#EA580C',
  emissive: '#FF5A1F',
  emissiveIntensity: 1.35,
  roughness: 0.32,
  metalness: 0.45,
  toneMapped: false,
});

// Shared primitive geometries to minimize GPU buffers
export const GEO_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
export const GEO_UNIT_PLANE = new THREE.PlaneGeometry(1, 1);
export const GEO_UNIT_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
export const GEO_UNIT_CYL_LOW = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
export const GEO_UNIT_SPHERE = new THREE.SphereGeometry(0.5, 12, 10);
export const GEO_FOOT = new THREE.CylinderGeometry(0.045, 0.055, 0.06, 8);
export const GEO_CASTER = new THREE.CylinderGeometry(0.06, 0.06, 0.035, 10);
