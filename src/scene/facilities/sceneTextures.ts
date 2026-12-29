import * as THREE from 'three';
import type { ToolColorCode, VisualBoardDef } from '../../types';
import { TOOL_COLOR_HEX } from '../../config/constants';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeat?: [number, number],
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/** Light industrial epoxy floor texture with subtle 2m tile grid */
export function getEpoxyFloorTexture(baseColor = '#E2E7EC', repeatX = 15, repeatZ = 9): THREE.CanvasTexture {
  const key = `epoxy:${baseColor}:${repeatX}:${repeatZ}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle epoxy flake speckles
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand() * 1.4 + 0.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(100,116,139,0.08)';
    ctx.fillRect(x, y, r, r);
  }

  // Subtle expansion joint grid (2×2 sub-tiles per texture repeat)
  ctx.strokeStyle = 'rgba(100,116,139,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  return finalizeTexture(key, canvas, [repeatX, repeatZ]);
}

/** Insulated cleanroom sandwich panel vertical seam texture */
export function getSandwichPanelTexture(baseColor = '#F8FAFC', repeatX = 8): THREE.CanvasTexture {
  const key = `panel:${baseColor}:${repeatX}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical insulated panel seams
  ctx.strokeStyle = 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  // Subtle horizontal lower dado shade
  ctx.fillStyle = 'rgba(148,163,184,0.14)';
  ctx.fillRect(0, 212, 256, 44);
  ctx.fillStyle = 'rgba(100,116,139,0.24)';
  ctx.fillRect(0, 210, 256, 2);

  return finalizeTexture(key, canvas, [repeatX, 1]);
}

/** Diagonal yellow/black safety hazard stripe texture (ISO 3864: #FACC15 + #0F172A) */
export function getHazardStripeTexture(repeatX = 1, repeatY = 6): THREE.CanvasTexture {
  const key = `hazard-iso:${repeatX}:${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  for (let i = -128; i < 256; i += 32) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i + 144, 128);
    ctx.lineTo(i + 128, 128);
    ctx.closePath();
  }
  ctx.fill();

  return finalizeTexture(key, canvas, [repeatX, repeatY]);
}

/** Opaque ISO 3864 Safety Green evacuation lane with crisp white borders & >>> chevrons pointing +U */
export function getEvacArrowTexture(repeatX = 4): THREE.CanvasTexture {
  const rx = Math.max(1, Math.round(repeatX));
  const key = `evac-arrow:${rx}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 128;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#00873E';
  ctx.fillRect(0, 0, W, H);

  // Crisp white outer lane borders
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, 11);
  ctx.fillRect(0, H - 11, W, 11);

  // Repeating bold white >>> chevrons pointing along +U (left -> right)
  ctx.fillStyle = '#FFFFFF';
  const offsets = [28, 110, 192];
  for (const ox of offsets) {
    ctx.beginPath();
    ctx.moveTo(ox, 24);
    ctx.lineTo(ox + 26, 24);
    ctx.lineTo(ox + 58, H / 2);
    ctx.lineTo(ox + 26, H - 24);
    ctx.lineTo(ox, H - 24);
    ctx.lineTo(ox + 32, H / 2);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(key, canvas, [rx, 1]);
}

/** High-contrast dark-slate pedestrian walkway with Safety Yellow edge stripes & white walking-person icon */
export function getPedestrianLaneTexture(repeatX = 4): THREE.CanvasTexture {
  const rx = Math.max(1, Math.round(repeatX));
  const key = `ped-lane:${rx}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  // Dark slate walkway fill for unmistakable contrast over every zone floor
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, W, H);

  // Bold bright Safety Yellow outer edge stripes
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, W, 24);
  ctx.fillRect(0, H - 24, W, 24);

  // Subtle crisp white inner curb hairline
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 28, W, 3);
  ctx.fillRect(0, H - 31, W, 3);

  // Dashed center guide dashes
  ctx.fillStyle = 'rgba(248,250,252,0.55)';
  ctx.fillRect(28, H / 2 - 4, 88, 8);
  ctx.fillRect(396, H / 2 - 4, 88, 8);

  // Crisp white walking-person stencil in center
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Head
  ctx.beginPath();
  ctx.arc(0, -46, 14, 0, Math.PI * 2);
  ctx.fill();
  // Torso
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(-4, 14);
  ctx.stroke();
  // Arms
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.lineTo(-2, -18);
  ctx.lineTo(24, -2);
  ctx.stroke();
  // Striding legs
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-4, 12);
  ctx.lineTo(-22, 54);
  ctx.moveTo(-4, 12);
  ctx.lineTo(18, 32);
  ctx.lineTo(26, 56);
  ctx.stroke();
  ctx.restore();

  return finalizeTexture(key, canvas, [rx, 1]);
}

/** Crisp bold zebra crosswalk texture (Safety Yellow + White bars on dark slate) */
export function getZebraCrosswalkTexture(): THREE.CanvasTexture {
  const key = 'zebra-crosswalk-iso';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, W, H);

  // Crisp Safety Yellow framing edge stripes
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 14, W, 14);

  // 4 bold alternating White / Yellow zebra bars
  const barH = 34;
  const gap = 20;
  const startY = 26;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FACC15';
    ctx.fillRect(14, startY + i * (barH + gap), W - 28, barH);
  }

  return finalizeTexture(key, canvas);
}

export type SafetyPlacardKind =
  | 'apar'
  | 'hydrant'
  | 'eyewash'
  | 'p3k'
  | 'high_voltage'
  | 'hot_surface'
  | 'noise_genset'
  | 'assembly_point'
  | 'emergency_door';

function drawWarningTriangle(ctx: CanvasRenderingContext2D, cx: number, topY: number, size: number) {
  const half = size * 0.55;
  const bottomY = topY + size;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + half, bottomY);
  ctx.lineTo(cx - half, bottomY);
  ctx.closePath();
  ctx.fillStyle = '#FACC15';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0F172A';
  ctx.stroke();
}

function drawAssemblyEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';

  // 4 inward-pointing ISO 7010 E007 corner arrows
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sy] of corners) {
    ctx.save();
    const ox = sx * radius;
    const oy = sy * radius;
    const ix = sx * (radius * 0.42);
    const iy = sy * (radius * 0.42);
    ctx.lineWidth = radius * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ix, iy);
    ctx.stroke();

    // Arrowhead pointing inward toward (0,0)
    const angle = Math.atan2(-sy, -sx);
    ctx.translate(ix, iy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(radius * 0.14, 0);
    ctx.lineTo(-radius * 0.14, -radius * 0.15);
    ctx.lineTo(-radius * 0.14, radius * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Central group of 3 people silhouettes
  const people: [number, number, number][] = [
    [-radius * 0.24, radius * 0.04, 0.85],
    [radius * 0.24, radius * 0.04, 0.85],
    [0, -radius * 0.02, 1.0],
  ];
  for (const [px, py, sc] of people) {
    ctx.beginPath();
    ctx.arc(px, py - radius * 0.16 * sc, radius * 0.095 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(
      px - radius * 0.11 * sc,
      py - radius * 0.04 * sc,
      radius * 0.22 * sc,
      radius * 0.34 * sc,
      6
    );
    ctx.fill();
  }
  ctx.restore();
}

/** Crisp ISO 7010 / Permenaker safety placard signage texture */
export function getSafetyPlacardTexture(kind: SafetyPlacardKind): THREE.CanvasTexture {
  const key = `safety-placard:${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  if (kind === 'apar') {
    const W = 256;
    const H = 256;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    // Header
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('APAR', W / 2, 46);

    // White extinguisher icon
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(96, 104, 54, 118, 16);
    ctx.fill();
    // Valve & lever
    ctx.fillRect(114, 84, 18, 22);
    ctx.fillRect(104, 78, 44, 10);
    // Nozzle hose
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(142, 92);
    ctx.quadraticCurveTo(174, 96, 174, 148);
    ctx.stroke();
    // Flame / spray cone
    ctx.beginPath();
    ctx.moveTo(174, 148);
    ctx.lineTo(194, 178);
    ctx.lineTo(156, 178);
    ctx.closePath();
    ctx.fill();

    return finalizeTexture(key, canvas);
  }

  if (kind === 'hydrant') {
    const W = 256;
    const H = 256;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 40px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HIDRAN', W / 2, 46);

    // Fire hose reel icon
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(116, 148, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(116, 148, 22, 0, Math.PI * 2);
    ctx.stroke();
    // Hose nozzle extending right
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(116, 188, 76, 12);
    ctx.beginPath();
    ctx.moveTo(190, 182);
    ctx.lineTo(216, 194);
    ctx.lineTo(190, 206);
    ctx.closePath();
    ctx.fill();

    return finalizeTexture(key, canvas);
  }

  if (kind === 'eyewash') {
    const W = 320;
    const H = 200;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Eye & shower water droplets icon
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(96, 74, 34, 20, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(96, 74, 11, 0, Math.PI * 2);
    ctx.fill();

    // Shower head + spray on right
    ctx.beginPath();
    ctx.moveTo(208, 46);
    ctx.lineTo(246, 46);
    ctx.lineTo(256, 62);
    ctx.lineTo(198, 62);
    ctx.closePath();
    ctx.fill();
    for (const dx of [-18, -6, 6, 18]) {
      ctx.beginPath();
      ctx.arc(227 + dx, 80, 4, 0, Math.PI * 2);
      ctx.arc(227 + dx * 1.25, 98, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '800 28px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EYEWASH & SHOWER', W / 2, 152, W - 36);

    return finalizeTexture(key, canvas);
  }

  if (kind === 'p3k') {
    const W = 320;
    const H = 128;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.strokeRect(6, 6, W - 12, H - 12);

    // White square + Permenaker green cross
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(22, 24, 80, 80, 8);
    ctx.fill();
    ctx.fillStyle = '#16A34A';
    ctx.fillRect(52, 36, 20, 56);
    ctx.fillRect(34, 54, 56, 20);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 34px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('KOTAK P3K', 118, 64, 184);

    return finalizeTexture(key, canvas);
  }

  if (kind === 'assembly_point') {
    const W = 512;
    const H = 512;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 16;
    ctx.strokeRect(14, 14, W - 28, H - 28);

    drawAssemblyEmblem(ctx, W / 2, 196, 134);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px Inter, system-ui, sans-serif';
    ctx.fillText('TITIK KUMPUL', W / 2, 396, W - 56);
    ctx.font = '700 32px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#DCFCE7';
    ctx.fillText('ASSEMBLY POINT', W / 2, 448, W - 56);

    return finalizeTexture(key, canvas);
  }

  if (kind === 'emergency_door') {
    const W = 384;
    const H = 160;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Door + arrow glyph on left
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(26, 30, 52, 100);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(34, 38, 36, 84);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(88, 68);
    ctx.lineTo(110, 68);
    ctx.lineTo(110, 56);
    ctx.lineTo(132, 80);
    ctx.lineTo(110, 104);
    ctx.lineTo(110, 92);
    ctx.lineTo(88, 92);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 30px Inter, system-ui, sans-serif';
    ctx.fillText('PINTU DARURAT', 144, 62, 224);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '800 24px Inter, system-ui, sans-serif';
    ctx.fillText('DORONG · PUSH', 144, 104, 224);

    return finalizeTexture(key, canvas);
  }

  // ISO 7010 yellow/black warning triangles: high_voltage, hot_surface, noise_genset
  const W = 256;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  drawWarningTriangle(ctx, W / 2, 22, 152);

  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#0F172A';

  if (kind === 'high_voltage') {
    // ISO W012 lightning bolt
    ctx.beginPath();
    ctx.moveTo(134, 66);
    ctx.lineTo(106, 114);
    ctx.lineTo(126, 114);
    ctx.lineTo(114, 156);
    ctx.lineTo(152, 102);
    ctx.lineTo(130, 102);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'hot_surface') {
    // ISO W017 hot surface bar + 3 wavy heat lines
    ctx.fillRect(88, 148, 80, 10);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const wx of [104, 128, 152]) {
      ctx.beginPath();
      ctx.moveTo(wx, 140);
      ctx.quadraticCurveTo(wx - 8, 126, wx, 112);
      ctx.quadraticCurveTo(wx + 8, 98, wx, 84);
      ctx.stroke();
    }
  } else {
    // Noise / Genset warning waves + exclamation
    ctx.fillRect(122, 74, 12, 54);
    ctx.beginPath();
    ctx.arc(128, 144, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 114, 28, -0.55, 0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 114, 28, Math.PI - 0.55, Math.PI + 0.55);
    ctx.stroke();
  }

  // Bottom black label strip
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(8, 194, W - 16, 54);
  ctx.fillStyle = '#FACC15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 20px Inter, system-ui, sans-serif';
  const labelText =
    kind === 'high_voltage'
      ? 'AWAS TEGANGAN TINGGI'
      : kind === 'hot_surface'
        ? 'AWAS PERMUKAAN PANAS'
        : 'AREA BISING / GENSET';
  ctx.fillText(labelText, W / 2, 222, W - 26);

  return finalizeTexture(key, canvas);
}

/** Opaque high-contrast K3 floor clearance pad texture */
export function getSafetyFloorPadTexture(
  kind: 'exit' | 'apar' | 'hydrant' | 'eyewash' | 'assembly'
): THREE.CanvasTexture {
  const key = `safety-pad:${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  if (kind === 'assembly') {
    const W = 512;
    const H = 384;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 18;
    ctx.strokeRect(16, 16, W - 32, H - 32);

    drawAssemblyEmblem(ctx, W / 2, 152, 92);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.fillText('TITIK KUMPUL', W / 2, 294, W - 64);
    ctx.fillStyle = '#DCFCE7';
    ctx.font = '700 24px Inter, system-ui, sans-serif';
    ctx.fillText('ASSEMBLY POINT · AREA AMAN', W / 2, 336, W - 64);
    return finalizeTexture(key, canvas);
  }

  if (kind === 'exit') {
    const W = 256;
    const H = 160;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#00873E';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', W / 2, H / 2);
    return finalizeTexture(key, canvas);
  }

  if (kind === 'eyewash') {
    const W = 256;
    const H = 256;
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.fillStyle = '#16A34A';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 16;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(108, 62, 40, 132);
    ctx.fillRect(62, 108, 132, 40);
    return finalizeTexture(key, canvas);
  }

  // APAR & Hydrant: crisp white-red hatched clearance pad with thick Safety Red border
  const W = 256;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Diagonal Safety Red hatching
  ctx.fillStyle = 'rgba(220,38,38,0.28)';
  ctx.beginPath();
  for (let i = -256; i < 512; i += 44) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 20, 0);
    ctx.lineTo(i + 276, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
  }
  ctx.fill();

  // Thick Safety Red outer border
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, W - 22, H - 22);

  // Center badge
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(46, 174, W - 92, 46);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'apar' ? 'APAR' : 'HIDRAN', W / 2, 198);

  return finalizeTexture(key, canvas);
}

export interface LabelTextureOpts {
  bg?: string;
  fg?: string;
  subFg?: string;
  border?: string;
  width?: number;
  height?: number;
  fontSize?: number;
  subFontSize?: number;
  radius?: number;
  bold?: boolean;
}

/** Crisp offline-safe 2D signage / floor decal / code badge texture */
export function getLabelTexture(
  title: string,
  subtitle?: string,
  opts: LabelTextureOpts = {}
): THREE.CanvasTexture {
  const {
    bg = 'rgba(255,255,255,0.9)',
    fg = '#0F172A',
    subFg = '#475569',
    border = '',
    width = 512,
    height = subtitle ? 160 : 112,
    fontSize = subtitle ? 44 : 46,
    subFontSize = 26,
    radius = 16,
    bold = true,
  } = opts;

  const key = `lbl:${title}|${subtitle ?? ''}|${bg}|${fg}|${subFg}|${border}|${width}|${height}|${fontSize}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(width, height);
  ctx.clearRect(0, 0, width, height);

  if (bg !== 'transparent') {
    const pad = border ? 6 : 2;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, radius);
    ctx.fill();

    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = `${bold ? '700' : '600'} ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;

  if (subtitle) {
    ctx.fillText(title, width / 2, height * 0.4, width - 36);
    ctx.fillStyle = subFg;
    ctx.font = `600 ${subFontSize}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.fillText(subtitle, width / 2, height * 0.72, width - 36);
  } else {
    ctx.fillText(title, width / 2, height / 2, width - 32);
  }

  return finalizeTexture(key, canvas);
}

/** Realistic miniature SOP/OPL/Audit/Tier Meeting board texture */
export function getVisualBoardTexture(board: VisualBoardDef): THREE.CanvasTexture {
  const key = `board:${board.id}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 320;
  const [canvas, ctx] = makeCanvas(W, H);

  const headerColorMap: Record<VisualBoardDef['kind'], string> = {
    sop: '#1D4ED8',
    opl: '#0F766E',
    audit: '#15803D',
    tier_meeting: '#334155',
    cleaning_schedule: '#0369A1',
    pm: '#B45309',
  };
  const headerColor = headerColorMap[board.kind];

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Header bar
  ctx.fillStyle = headerColor;
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(board.title, 20, 26, W - 40);
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.font = '500 15px Inter, system-ui, sans-serif';
  ctx.fillText(board.subtitle, 20, 48, W - 40);

  if (board.kind === 'tier_meeting') {
    const sqdcm = ['S', 'Q', 'D', 'C', 'M'];
    const colors = ['#16A34A', '#16A34A', '#EAB308', '#16A34A', '#2563EB'];
    sqdcm.forEach((letter, i) => {
      const bx = 22 + i * 96;
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.roundRect(bx, 84, 80, 74, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 36px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(letter, bx + 40, 124);
    });
    // Mini KPI bars
    const barHeights = [72, 86, 64, 92, 78, 88];
    barHeights.forEach((bh, i) => {
      ctx.fillStyle = i === 3 ? '#10B981' : '#3B82F6';
      ctx.fillRect(36 + i * 74, 286 - bh, 46, bh);
    });
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 286);
    ctx.lineTo(W - 24, 286);
    ctx.stroke();
  } else if (board.kind === 'audit') {
    const pillars = ['Seiri', 'Seiton', 'Seiso', 'Seiketsu', 'Shitsuke'];
    const vals = [0.85, 0.78, 0.9, 0.82, 0.74];
    pillars.forEach((p, i) => {
      const y = 94 + i * 42;
      ctx.fillStyle = '#1E293B';
      ctx.font = '600 17px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(p, 24, y + 10);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(130, y, 290, 20);
      ctx.fillStyle = vals[i] >= 0.8 ? '#10B981' : '#F59E0B';
      ctx.fillRect(130, y, 290 * vals[i], 20);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 15px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(vals[i] * 100)}%`, W - 24, y + 10);
    });
  } else if (board.kind === 'cleaning_schedule') {
    const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    days.forEach((d, c) => {
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'center';
      ctx.fillText(d, 190 + c * 50, 92);
    });
    for (let r = 0; r < 5; r++) {
      const y = 118 + r * 38;
      ctx.fillStyle = r % 2 === 0 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(16, y - 14, W - 32, 32);
      ctx.fillStyle = '#1E293B';
      ctx.textAlign = 'left';
      ctx.font = '600 14px Inter, system-ui, sans-serif';
      ctx.fillText(`Area Sanitasi ${r + 1}`, 26, y + 2);
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (r + c) % 4 === 3 ? '#F59E0B' : '#10B981';
        ctx.fillRect(178 + c * 50, y - 8, 24, 20);
      }
    }
  } else {
    // SOP / OPL / PM checklist style with mini photo/diagram card
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(20, 82, 168, 212);
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 82, 168, 212);
    ctx.fillStyle = '#1E40AF';
    ctx.beginPath();
    ctx.arc(104, 152, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OK', 104, 153);
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    ctx.fillText('VISUAL STANDAR', 104, 224);

    for (let i = 0; i < 5; i++) {
      const y = 98 + i * 40;
      ctx.fillStyle = i < 4 ? '#10B981' : '#F59E0B';
      ctx.beginPath();
      ctx.arc(224, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(244, y - 6, i % 2 === 0 ? 236 : 190, 12);
    }
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  return finalizeTexture(key, canvas);
}

/** Shadow board panel with colored border and silhouette shapes for tools */
export function getShadowBoardTexture(
  id: string,
  label: string,
  colorCode: ToolColorCode,
  tools: string[],
  useColorCode: boolean
): THREE.CanvasTexture {
  const key = `sb:${id}:${useColorCode ? colorCode : 'neutral'}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 384;
  const H = 320;
  const [canvas, ctx] = makeCanvas(W, H);

  const accent = useColorCode ? TOOL_COLOR_HEX[colorCode] : '#64748B';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = colorCode === 'white' || colorCode === 'yellow' ? '#0F172A' : '#FFFFFF';
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), W / 2, 25, W - 24);

  // Draw crisp tool silhouettes
  const count = Math.max(1, tools.length);
  const slotW = (W - 40) / count;
  tools.forEach((toolName, i) => {
    const cx = 20 + slotW * i + slotW / 2;
    ctx.fillStyle = useColorCode ? 'rgba(15,23,42,0.16)' : 'rgba(100,116,139,0.22)';
    // Handle silhouette
    ctx.fillRect(cx - 5, 76, 10, 145);
    // Head silhouette
    ctx.beginPath();
    ctx.roundRect(cx - 24, 210, 48, 30, 6);
    ctx.fill();
    // Peg dot
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx, 74, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.fillText(toolName, cx, 268, slotW - 4);
  });

  return finalizeTexture(key, canvas);
}

/** Subtle grayscale roughness map for industrial epoxy floor sheen variation */
export function getEpoxyRoughnessTexture(repeatX = 15, repeatZ = 9): THREE.CanvasTexture {
  const key = `epoxy-rough:${repeatX}:${repeatZ}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#B0B0B0';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Soft traffic/roller sheen patches
  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 34;
    const v = Math.round(145 + rand() * 60);
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
    grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Slightly rougher expansion joints
  ctx.strokeStyle = '#DCDCDC';
  ctx.lineWidth = 3;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  return finalizeTexture(key, canvas, [repeatX, repeatZ], false);
}

/** Crisp industrial asphalt surface with fine aggregate grain */
export function getAsphaltTexture(repeatX = 16, repeatZ = 12): THREE.CanvasTexture {
  const key = `asphalt:${repeatX}:${repeatZ}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#526071';
  ctx.fillRect(0, 0, size, size);

  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = rand() * 1.8 + 0.6;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? 'rgba(203,213,225,0.14)' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(x, y, s, s);
  }

  return finalizeTexture(key, canvas, [repeatX, repeatZ]);
}

/** Bold architectural factory facade sign texture */
export function getFacadeSignTexture(): THREE.CanvasTexture {
  const key = 'facade-sign-bu-rita';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 1024;
  const H = 176;
  const [canvas, ctx] = makeCanvas(W, H);

  // Deep architectural navy slate gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.5, '#1E293B');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Warm gold architectural accent bars top & bottom
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 8, W, 8);

  // Subtle side emblem accent
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(28, 36, 14, H - 72, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(W - 42, 36, 14, H - 72, 6);
  ctx.fill();

  // Main title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 48px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('PABRIK ROTI & BAKPAO — BU RITA', W / 2, 74, W - 120);

  // Clean industrial subtitle
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('GMP  ·  HACCP  ·  ONE PIECE FLOW  ·  HIGH CARE FOOD FACILITY', W / 2, 130, W - 140);

  return finalizeTexture(key, canvas);
}

/** Logistics truck box side livery texture */
export function getTruckLiveryTexture(variant: 'rm' | 'cold_chain'): THREE.CanvasTexture {
  const key = `truck-livery:${variant}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 1024;
  const H = 384;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical panel ribs
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 3;
  for (let x = 64; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  if (variant === 'cold_chain') {
    // Cold-chain cyan & navy speed stripes
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, H - 84, W, 44);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, H - 40, W, 40);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, 0, W, 18);

    // Snowflake / cold badge circle on left
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(130, 155, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#0369A1';
    ctx.font = '800 54px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❄', 130, 158);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 62px Inter, system-ui, sans-serif';
    ctx.fillText('BU RITA COLD CHAIN', 236, 134, 740);

    ctx.fillStyle = '#0284C7';
    ctx.font = '700 30px Inter, system-ui, sans-serif';
    ctx.fillText('REFRIGERATED DISPATCH  ·  ≤ 5 °C / −18 °C', 238, 206, 740);
  } else {
    // RM dry-cargo blue & amber industrial stripe
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, H - 80, W, 48);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, H - 32, W, 32);
    ctx.fillStyle = '#1E40AF';
    ctx.fillRect(0, 0, W, 16);

    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.roundRect(64, 88, 128, 128, 20);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 48px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RM', 128, 152);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 56px Inter, system-ui, sans-serif';
    ctx.fillText('LOGISTIK BAHAN BAKU', 228, 132, 740);

    ctx.fillStyle = '#475569';
    ctx.font = '700 28px Inter, system-ui, sans-serif';
    ctx.fillText('FOOD-GRADE DRY CARGO  ·  BU RITA BAKERY', 230, 202, 740);
  }

  return finalizeTexture(key, canvas);
}

/** Vertical translucent pale-blue air curtain airflow streak texture */
export function getAirCurtainStreakTexture(): THREE.CanvasTexture {
  const key = 'air-curtain-streaks';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  // Draw soft vertical airflow ribbons that tile seamlessly vertically
  const streaks = [24, 56, 92, 132, 170, 204, 236];
  streaks.forEach((x, idx) => {
    const w = idx % 2 === 0 ? 10 : 6;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(186,230,253,0.0)');
    grad.addColorStop(0.25, 'rgba(125,211,252,0.55)');
    grad.addColorStop(0.55, 'rgba(224,242,254,0.75)');
    grad.addColorStop(0.85, 'rgba(125,211,252,0.35)');
    grad.addColorStop(1, 'rgba(186,230,253,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - w / 2, 0, w, H);
  });

  return finalizeTexture(key, canvas, [2, 1]);
}

/** Crisp glowing MES/QC monitor screen texture */
export function getMonitorDashboardTexture(kind: 'qc' | 'spv'): THREE.CanvasTexture {
  const key = `monitor:${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 160;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, W, H);

  // Header bar
  ctx.fillStyle = kind === 'qc' ? '#0284C7' : '#1D4ED8';
  ctx.fillRect(0, 0, W, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'qc' ? 'QC LAB · HACCP LOG' : 'MES LIVE · OEE 87.4%', 10, 12);

  if (kind === 'qc') {
    // Trend line graph
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 118);
    ctx.lineTo(54, 96);
    ctx.lineTo(96, 102);
    ctx.lineTo(138, 72);
    ctx.lineTo(186, 78);
    ctx.lineTo(238, 56);
    ctx.stroke();

    // Status pills
    ctx.fillStyle = '#10B981';
    ctx.fillRect(16, 36, 68, 18);
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(94, 36, 68, 18);
    ctx.fillStyle = '#10B981';
    ctx.fillRect(172, 36, 68, 18);
  } else {
    // KPI bar chart + status cards
    const bars = [58, 72, 64, 84, 78, 90, 74];
    bars.forEach((bh, i) => {
      ctx.fillStyle = i % 3 === 0 ? '#10B981' : '#38BDF8';
      ctx.fillRect(20 + i * 32, 144 - bh, 20, bh);
    });
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(18, 34, 104, 16);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(132, 34, 104, 16);
  }

  return finalizeTexture(key, canvas);
}

export type AuthorityPlaqueTone = 'restricted' | 'sterile' | 'public';

/** Crisp access-authority door plaque texture for personnel corridor doors */
export function getAuthorityPlaqueTexture(
  label: string,
  tone: AuthorityPlaqueTone
): THREE.CanvasTexture {
  const key = `authority-plaque:${tone}:${label}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 128;
  const [canvas, ctx] = makeCanvas(W, H);

  const palette: Record<
    AuthorityPlaqueTone,
    { bg: string; accent: string; border: string; badgeText: string; fg: string }
  > = {
    restricted: {
      bg: '#991B1B',
      accent: '#DC2626',
      border: '#FCA5A5',
      badgeText: 'RESTRICTED',
      fg: '#FFFFFF',
    },
    sterile: {
      bg: '#0369A1',
      accent: '#059669',
      border: '#7DD3FC',
      badgeText: 'STERILE ENTRY',
      fg: '#FFFFFF',
    },
    public: {
      bg: '#334155',
      accent: '#0F766E',
      border: '#CBD5E1',
      badgeText: 'NON-PRODUKSI',
      fg: '#FFFFFF',
    },
  };

  const p = palette[tone];

  // Outer rounded badge body
  ctx.fillStyle = p.bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 16);
  ctx.fill();

  // Left color-coded authority strip
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.roundRect(10, 10, 74, H - 20, 12);
  ctx.fill();

  // Crisp outer border
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(5, 5, W - 10, H - 10, 16);
  ctx.stroke();

  // Minimalist geometric authority emblem inside left strip
  ctx.save();
  ctx.translate(47, H / 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  if (tone === 'restricted') {
    // Padlock icon
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, -10, 12, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-17, -4, 34, 26, 5);
    ctx.fill();
  } else if (tone === 'sterile') {
    // Hygiene shield + cross icon
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, -14);
    ctx.lineTo(16, 10);
    ctx.lineTo(0, 24);
    ctx.lineTo(-16, 10);
    ctx.lineTo(-20, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(-3, -10, 6, 20);
    ctx.fillRect(-10, -3, 20, 6);
  } else {
    // Public door/person emblem
    ctx.beginPath();
    ctx.arc(0, -14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-14, -1, 28, 22, 8);
    ctx.fill();
  }
  ctx.restore();

  // Top sub-tag pill text
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = p.border;
  ctx.font = '800 18px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(p.badgeText, 100, 34, W - 120);

  // Main authority label
  ctx.fillStyle = p.fg;
  ctx.font = '900 34px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(label, 100, 82, W - 118);

  return finalizeTexture(key, canvas);
}

/** Galvanized perforated ladder/cable tray bed texture with bright orange-amber (#F97316) edge rail guides */
export function getCableTrayTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const rx = Math.max(1, Math.round(repeatX));
  const ry = Math.max(1, Math.round(repeatY));
  const key = `cable-tray:${rx}:${ry}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 128;
  const [canvas, ctx] = makeCanvas(W, H);

  // Galvanized steel base
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#94A3B8');
  grad.addColorStop(0.5, '#CBD5E1');
  grad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle brushed metal longitudinal streaks
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let y = 14; y < H - 14; y += 8) {
    ctx.fillRect(0, y, W, 1.5);
  }

  // Ladder cross rungs
  for (let x = 0; x < W; x += 64) {
    ctx.fillStyle = 'rgba(71,85,105,0.45)';
    ctx.fillRect(x, 12, 8, H - 24);
    ctx.fillStyle = 'rgba(241,245,249,0.5)';
    ctx.fillRect(x + 8, 12, 2, H - 24);
  }

  // Crisp perforated oblong slots
  ctx.fillStyle = '#334155';
  for (let x = 22; x < W; x += 64) {
    for (const sy of [28, 56, 84]) {
      ctx.beginPath();
      ctx.roundRect(x, sy, 28, 16, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(241,245,249,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Bright orange-amber (#F97316) edge rail guides
  ctx.fillStyle = '#F97316';
  ctx.fillRect(0, 0, W, 12);
  ctx.fillRect(0, H - 12, W, 12);
  ctx.fillStyle = '#FDBA74';
  ctx.fillRect(0, 12, W, 2);
  ctx.fillRect(0, H - 14, W, 2);

  return finalizeTexture(key, canvas, [rx, ry]);
}

/** Clean steel electrical panel front graphic (LVMDP / SDP / LCP) with hazard lightning triangle, rotary isolator symbol, pilot LEDs & rating plate */
export function getElectricalPanelTexture(
  code: string,
  ratingAmp: string,
  kind: 'lvmdp' | 'sdp' | 'lcp'
): THREE.CanvasTexture {
  const key = `elec-panel:${kind}:${code}:${ratingAmp}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const isWide = kind === 'lvmdp';
  const W = isWide ? 512 : 256;
  const H = isWide ? 384 : 384;
  const [canvas, ctx] = makeCanvas(W, H);

  // Powder-coated industrial slate steel body
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // Recessed inner door panel(s)
  const bays = isWide ? 3 : 1;
  const bayW = (W - 36) / bays;
  for (let i = 0; i < bays; i++) {
    const bx = 18 + i * bayW;
    ctx.fillStyle = kind === 'lcp' ? '#E2E8F0' : '#DCE3EA';
    ctx.fillRect(bx + 3, 20, bayW - 6, H - 40);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 3, 20, bayW - 6, H - 40);
    // Door latch bar
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bx + bayW - 18, H * 0.46, 6, 44);
    // Left hinge ticks
    ctx.fillStyle = '#475569';
    ctx.fillRect(bx + 4, 62, 6, 18);
    ctx.fillRect(bx + 4, H - 80, 6, 18);
  }

  // Top riveted black/silver nameplate with code + ratingAmp
  const plateW = Math.min(W - 48, isWide ? 310 : 204);
  const plateX = (W - plateW) / 2;
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(plateX, 32, plateW, 56, 8);
  ctx.fill();
  ctx.strokeStyle = '#F97316';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText(code, W / 2, 52, plateW - 16);
  ctx.fillStyle = '#FDBA74';
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  ctx.fillText(`${kind.toUpperCase()}  ·  ${ratingAmp}`, W / 2, 74, plateW - 16);

  // Pilot LED bezel graphics (Red / Green / Amber)
  const ledY = 114;
  const ledCols = ['#EF4444', '#10B981', '#F59E0B'];
  const ledLabels = ['R', 'S', 'T'];
  ledCols.forEach((col, idx) => {
    const lx = W / 2 + (idx - 1) * 38;
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(lx, ledY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx, ledY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.font = '700 10px Inter, system-ui, sans-serif';
    ctx.fillText(ledLabels[idx], lx, ledY + 19);
  });

  // For LVMDP: digital power meter readout panel on center bay
  if (isWide) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(W / 2 - 58, 146, 116, 46);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 58, 146, 116, 46);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 13px monospace';
    ctx.fillText('400V  50.0Hz', W / 2, 162);
    ctx.fillStyle = '#34D399';
    ctx.fillText('COS φ 0.96', W / 2, 180);
  } else if (kind === 'lcp') {
    // Mini HMI display on LCP
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 56, 146, 112, 54, 6);
    ctx.fill();
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(W / 2 - 50, 152, 100, 12);
    ctx.fillStyle = '#34D399';
    ctx.fillRect(W / 2 - 48, 170, 44, 22);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(W / 2 + 4, 170, 44, 22);
  }

  // ISO 7010 yellow/black lightning hazard triangle
  const triCx = isWide ? 102 : W / 2;
  const triTop = isWide ? 156 : 218;
  const triSize = isWide ? 76 : 68;
  drawWarningTriangle(ctx, triCx, triTop, triSize);
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(triCx + 5, triTop + 20);
  ctx.lineTo(triCx - 10, triTop + 44);
  ctx.lineTo(triCx + 1, triTop + 44);
  ctx.lineTo(triCx - 5, triTop + 64);
  ctx.lineTo(triCx + 13, triTop + 37);
  ctx.lineTo(triCx + 1, triTop + 37);
  ctx.closePath();
  ctx.fill();

  // Rotary isolator switch backing symbol
  const isoCx = isWide ? W - 102 : W / 2;
  const isoCy = isWide ? 248 : 318;
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.roundRect(isoCx - 30, isoCy - 30, 60, 60, 8);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(isoCx, isoCy, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(isoCx - 4, isoCy - 18, 8, 36);

  // Subtle ventilation louver slats at bottom
  ctx.fillStyle = '#64748B';
  for (let v = 0; v < 4; v++) {
    const vy = H - 56 + v * 7;
    if (isWide) {
      ctx.fillRect(48, vy, 82, 3);
      ctx.fillRect(W - 130, vy, 82, 3);
    }
  }

  return finalizeTexture(key, canvas);
}

/** Brushed galvanized rectangular HVAC duct seam ribs + crisp directional airflow band */
export function getHvacDuctTexture(
  kind: 'supply' | 'return' | 'exhaust',
  repeatX = 1
): THREE.CanvasTexture {
  const rx = Math.max(1, Math.round(repeatX));
  const key = `hvac-duct:${kind}:${rx}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 128;
  const [canvas, ctx] = makeCanvas(W, H);

  const palettes: Record<
    'supply' | 'return' | 'exhaust',
    { baseTop: string; baseMid: string; stripe: string; chevron: string }
  > = {
    supply: {
      baseTop: '#CBD5E1',
      baseMid: '#E2E8F0',
      stripe: '#38BDF8',
      chevron: '#E0F2FE',
    },
    return: {
      baseTop: '#94A3B8',
      baseMid: '#CBD5E1',
      stripe: '#64748B',
      chevron: '#E2E8F0',
    },
    exhaust: {
      baseTop: '#64748B',
      baseMid: '#94A3B8',
      stripe: '#334155',
      chevron: '#F8FAFC',
    },
  };
  const p = palettes[kind];

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, p.baseTop);
  grad.addColorStop(0.45, p.baseMid);
  grad.addColorStop(1, p.baseTop);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle cross-brake diagonal crease lines typical of galvanized HVAC ducts
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 128, H);
    ctx.moveTo(x + 128, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Vertical flanged sheet-metal seam ribs
  for (let x = 0; x <= W; x += 64) {
    ctx.fillStyle = 'rgba(30,41,59,0.28)';
    ctx.fillRect(x, 0, 4, H);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 4, 0, 2, H);
    // Corner rivet dots
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.beginPath();
    ctx.arc(x + 10, 12, 2.2, 0, Math.PI * 2);
    ctx.arc(x + 10, H - 12, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center directional airflow band
  const bandH = 26;
  const bandY = (H - bandH) / 2;
  ctx.fillStyle = p.stripe;
  ctx.fillRect(0, bandY, W, bandH);

  // Directional chevrons inside airflow band
  ctx.fillStyle = p.chevron;
  for (const cx of [32, 96, 160, 224]) {
    ctx.beginPath();
    ctx.moveTo(cx - 10, bandY + 5);
    ctx.lineTo(cx, bandY + 5);
    ctx.lineTo(cx + 12, H / 2);
    ctx.lineTo(cx, bandY + bandH - 5);
    ctx.lineTo(cx - 10, bandY + bandH - 5);
    ctx.lineTo(cx + 2, H / 2);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(key, canvas, [rx, 1]);
}

/** Sleek dark-slate frosted readout pill for room climate sensors */
export function getClimateBadgeTexture(
  roomName: string,
  tempStr: string,
  rhStr: string,
  pressureStr: string,
  ahuCode: string
): THREE.CanvasTexture {
  const key = `climate-badge:${roomName}|${tempStr}|${rhStr}|${pressureStr}|${ahuCode}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 136;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  const isCold = ahuCode.toUpperCase().includes('CHL');
  const accent = isCold ? '#60A5FA' : '#38BDF8';

  // Sleek dark-slate frosted pill background
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  ctx.beginPath();
  ctx.roundRect(6, 6, W - 12, H - 12, 24);
  ctx.fill();

  // Crisp subtle top specular edge & border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Left indicator dot
  ctx.fillStyle = isCold ? '#3B82F6' : '#10B981';
  ctx.beginPath();
  ctx.arc(34, 42, 8, 0, Math.PI * 2);
  ctx.fill();

  // Room title (top left)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 24px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(roomName.toUpperCase(), 52, 42, W - 196);

  // AHU tag pill (top right)
  const tagW = 128;
  ctx.fillStyle = isCold ? 'rgba(59,130,246,0.28)' : 'rgba(56,189,248,0.22)';
  ctx.beginPath();
  ctx.roundRect(W - tagW - 22, 24, tagW, 34, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E0F2FE';
  ctx.font = '700 17px Inter, system-ui, sans-serif';
  ctx.fillText(ahuCode, W - tagW / 2 - 22, 42, tagW - 12);

  // Subtle horizontal divider
  ctx.fillStyle = 'rgba(148,163,184,0.25)';
  ctx.fillRect(24, 68, W - 48, 2);

  // Bottom climate readout line
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(`${tempStr}   ·   ${rhStr}   ·   ${pressureStr}`, W / 2, 100, W - 40);

  return finalizeTexture(key, canvas);
}

/** Crisp industrial unit nameplate for AHU penthouse units */
export function getAhuLabelTexture(code: string, subtitle: string): THREE.CanvasTexture {
  const key = `ahu-lbl:${code}|${subtitle}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 128;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  const upper = `${code} ${subtitle}`.toUpperCase();
  const accent = upper.includes('HEPA') || upper.includes('WHITE')
    ? '#10B981'
    : upper.includes('WH') || upper.includes('DEHUM')
      ? '#3B82F6'
      : '#F59E0B';

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(6, 6, W - 12, H - 12, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Left color stripe
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(14, 14, 18, H - 28, 8);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 36px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(code, 48, 46, W - 70);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 48, 88, W - 70);

  return finalizeTexture(key, canvas);
}


/** Blue-grated steel tire-wash / disinfection pit texture for Food Defense truck gate */
export function getTireWashGrateTexture(): THREE.CanvasTexture {
  const key = 'tire-wash-grate';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  // Recessed cyan-blue disinfectant water sump
  const waterGrad = ctx.createLinearGradient(0, 0, W, H);
  waterGrad.addColorStop(0, '#0C4A6E');
  waterGrad.addColorStop(0.5, '#0284C7');
  waterGrad.addColorStop(1, '#075985');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle caustic water ripples
  ctx.strokeStyle = 'rgba(186,230,253,0.28)';
  ctx.lineWidth = 4;
  for (let y = 48; y < H; y += 72) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y - 16, W * 0.7, y + 16, W, y);
    ctx.stroke();
  }

  // Heavy-duty galvanized steel grating bars (longitudinal + cross)
  ctx.fillStyle = '#334155';
  for (let x = 0; x < W; x += 32) {
    ctx.fillRect(x, 0, 8, H);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(x + 1, 0, 3, H);
    ctx.fillStyle = '#334155';
  }
  for (let y = 0; y < H; y += 64) {
    ctx.fillRect(0, y, W, 10);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, y + 1, W, 3);
    ctx.fillStyle = '#334155';
  }

  // Bright cyan perimeter frame accent
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  return finalizeTexture(key, canvas);
}

/** Crisp digital LED matrix weight readout texture for the 60-ton weighbridge */
export function getWeighbridgeLedTexture(weightText = '24.850 KG'): THREE.CanvasTexture {
  const key = `weighbridge-led:${weightText}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 224;
  const [canvas, ctx] = makeCanvas(W, H);

  // Dark anodized cabinet backing
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Top header band
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(14, 14, W - 28, 52);
  ctx.fillStyle = '#FACC15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 26px Inter, system-ui, sans-serif';
  ctx.fillText('TIMBANGAN TRUK · MAKS 60 TON', W / 2, 40, W - 44);

  // Recessed black LED screen well
  ctx.fillStyle = '#020617';
  ctx.fillRect(24, 78, W - 48, 106);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 78, W - 48, 106);

  // Subtle LED dot grid hint
  ctx.fillStyle = 'rgba(34,197,94,0.08)';
  for (let x = 36; x < W - 36; x += 10) {
    for (let y = 88; y < 176; y += 10) {
      ctx.fillRect(x, y, 4, 4);
    }
  }

  // Crisp glowing LED digits
  ctx.fillStyle = '#4ADE80';
  ctx.font = '900 72px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(weightText, W / 2, 134, W - 64);

  // Bottom status bar
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText('STABIL · FOOD DEFENSE CHECKPOINT', W / 2, 200, W - 44);

  return finalizeTexture(key, canvas);
}

/** Campus flagpole banner texture: Merah Putih, K3, and Corporate Bu Rita */
export function getFlagTexture(kind: 'indonesia' | 'k3' | 'corporate'): THREE.CanvasTexture {
  const key = `campus-flag:${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 384;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  if (kind === 'indonesia') {
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 0, W, H / 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, H / 2, W, H / 2);
    ctx.strokeStyle = 'rgba(15,23,42,0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);
    return finalizeTexture(key, canvas);
  }

  if (kind === 'k3') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);

    // Simplified Indonesian K3 green gear ring + cross
    const cx = W / 2;
    const cy = H / 2 - 8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#15803D';
    for (let i = 0; i < 11; i++) {
      const ang = (i / 11) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillRect(-10, -78, 20, 22);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15803D';
    ctx.fillRect(-12, -32, 24, 64);
    ctx.fillRect(-32, -12, 64, 24);
    ctx.restore();

    ctx.fillStyle = '#15803D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 26px Inter, system-ui, sans-serif';
    ctx.fillText('UTAMAKAN KESELAMATAN', W / 2, H - 30, W - 40);
    return finalizeTexture(key, canvas);
  }

  // Corporate Bu Rita (Royal Blue + Gold accent & stylized emblem)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(0.55, '#1D4ED8');
  bg.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(W / 2, 102, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 42px Inter, system-ui, sans-serif';
  ctx.fillText('BR', W / 2, 104);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px Inter, system-ui, sans-serif';
  ctx.fillText('BU RITA BAKERY', W / 2, 184, W - 36);
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText('FSSC 22000 · HALAL CERTIFIED', W / 2, 214, W - 36);
  return finalizeTexture(key, canvas);
}

/** Transparent white asphalt road directional arrow (+U) with optional label */
export function getRoadArrowTexture(label?: string): THREE.CanvasTexture {
  const key = `road-arrow:${label ?? 'plain'}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 256;
  const H = 128;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(248,250,252,0.9)';
  // Shaft + head pointing right (+U)
  ctx.fillRect(24, 48, 128, 32);
  ctx.beginPath();
  ctx.moveTo(146, 18);
  ctx.lineTo(234, 64);
  ctx.lineTo(146, 110);
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 20px Inter, system-ui, sans-serif';
    ctx.fillText(label, 96, 65, 118);
  }

  return finalizeTexture(key, canvas);
}

/** Classic red-ring industrial speed limit placard (e.g. 15 KM/JAM) */
export function getSpeedLimitSignTexture(limit = 15): THREE.CanvasTexture {
  const key = `speed-limit:${limit}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 94px Inter, system-ui, sans-serif';
  ctx.fillText(String(limit), S / 2, S / 2 - 6);
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText('KM/JAM', S / 2, S / 2 + 54);

  return finalizeTexture(key, canvas);
}
