import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface PbrSurfaceMaps {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const pbrTexCache = new Map<string, THREE.CanvasTexture>();
const pbrSetCache = new Map<string, PbrTextureSet>();
const pbrSurfaceCache = new Map<string, PbrSurfaceMaps>();
const baseCanvasCache = new Map<string, HTMLCanvasElement>();

function getOrCreateCanvas(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const cached = baseCanvasCache.get(key);
  if (cached) return cached;
  const [canvas, ctx] = makeCanvas(width, height);
  draw(ctx);
  baseCanvasCache.set(key, canvas);
  return canvas;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeRng(seedStart: number) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function finalizePbrTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeat: [number, number],
  srgb: boolean
): THREE.CanvasTexture {
  const cached = pbrTexCache.get(key);
  if (cached) return cached;

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.needsUpdate = true;
  pbrTexCache.set(key, tex);
  return tex;
}

/**
 * 1. Epoxy Industrial Floor PBR
 * Crisp light epoxy sheen with micro-trowel speckle roughness variation + clean floor tile joint bump.
 */
export function getEpoxyFloorPbr(
  baseColor = '#E2E7EC',
  repeatX = 15,
  repeatZ = 9
): PbrTextureSet {
  const key = `pbr-epoxy:${baseColor}:${repeatX}:${repeatZ}`;
  const cached = pbrSetCache.get(key);
  if (cached) return cached;

  const size = 256;
  const baseKey = `epoxy:${baseColor}`;

  const cCanvas = getOrCreateCanvas(`${baseKey}:map`, size, size, (cCtx) => {
    cCtx.fillStyle = baseColor;
    cCtx.fillRect(0, 0, size, size);

    const randC = makeRng(1337);
    for (let i = 0; i < 980; i++) {
      const x = randC() * size;
      const y = randC() * size;
      const r = randC() * 1.6 + 0.5;
      cCtx.fillStyle = randC() > 0.46 ? 'rgba(255,255,255,0.3)' : 'rgba(71,85,105,0.14)';
      cCtx.fillRect(x, y, r, r);
    }
    // Sharper expansion joint tile lines
    cCtx.strokeStyle = 'rgba(71,85,105,0.34)';
    cCtx.lineWidth = 2.5;
    cCtx.strokeRect(1, 1, size - 2, size - 2);
    cCtx.beginPath();
    cCtx.moveTo(size / 2, 0);
    cCtx.lineTo(size / 2, size);
    cCtx.moveTo(0, size / 2);
    cCtx.lineTo(size, size / 2);
    cCtx.stroke();
  });

  const bCanvas = getOrCreateCanvas('epoxy:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#D4D4D4';
    bCtx.fillRect(0, 0, size, size);

    const randB = makeRng(2468);
    for (let i = 0; i < 1100; i++) {
      const x = randB() * size;
      const y = randB() * size;
      const v = Math.round(176 + randB() * 44);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(x, y, 2.2, 2.2);
    }
    bCtx.strokeStyle = '#262626';
    bCtx.lineWidth = 3.5;
    bCtx.strokeRect(1, 1, size - 2, size - 2);
    bCtx.beginPath();
    bCtx.moveTo(size / 2, 0);
    bCtx.lineTo(size / 2, size);
    bCtx.moveTo(0, size / 2);
    bCtx.lineTo(size, size / 2);
    bCtx.stroke();
  });

  const rCanvas = getOrCreateCanvas('epoxy:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#8C8C8C';
    rCtx.fillRect(0, 0, size, size);

    const randR = makeRng(4242);
    for (let i = 0; i < 64; i++) {
      const x = randR() * size;
      const y = randR() * size;
      const rad = 18 + randR() * 42;
      const v = Math.round(86 + randR() * 108);
      const grad = rCtx.createRadialGradient(x, y, 2, x, y, rad);
      grad.addColorStop(0, `rgba(${v},${v},${v},0.48)`);
      grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
      rCtx.fillStyle = grad;
      rCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 820; i++) {
      const x = randR() * size;
      const y = randR() * size;
      const v = Math.round(108 + randR() * 88);
      rCtx.fillStyle = `rgba(${v},${v},${v},0.34)`;
      rCtx.fillRect(x, y, 2, 2);
    }
    rCtx.strokeStyle = '#F2F2F2';
    rCtx.lineWidth = 3.5;
    rCtx.strokeRect(1, 1, size - 2, size - 2);
    rCtx.beginPath();
    rCtx.moveTo(size / 2, 0);
    rCtx.lineTo(size / 2, size);
    rCtx.moveTo(0, size / 2);
    rCtx.lineTo(size, size / 2);
    rCtx.stroke();
  });

  const set: PbrTextureSet = {
    map: finalizePbrTexture(`${key}:map`, cCanvas, [repeatX, repeatZ], true),
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatZ], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatZ], false),
  };
  pbrSetCache.set(key, set);
  return set;
}

/**
 * 2. Insulated Sandwich Panel PBR
 * Vertical fluted rib bumpMap + clean hygienic satin roughnessMap + cleanroom wall map.
 */
export function getSandwichPanelPbr(baseColor = '#F8FAFC', repeatX = 8): PbrTextureSet {
  const key = `pbr-panel:${baseColor}:${repeatX}`;
  const cached = pbrSetCache.get(key);
  if (cached) return cached;

  const size = 256;

  const cCanvas = getOrCreateCanvas(`panel:${baseColor}:map`, size, size, (cCtx) => {
    cCtx.fillStyle = baseColor;
    cCtx.fillRect(0, 0, size, size);

    // Subtle vertical micro-flute shading
    for (let x = 0; x < size; x += 16) {
      cCtx.fillStyle = 'rgba(100,116,139,0.11)';
      cCtx.fillRect(x, 0, 2.5, size);
    }
    // Main insulated panel vertical joints
    cCtx.strokeStyle = 'rgba(100,116,139,0.44)';
    cCtx.lineWidth = 2.5;
    for (let x = 0; x <= size; x += 64) {
      cCtx.beginPath();
      cCtx.moveTo(x, 0);
      cCtx.lineTo(x, size);
      cCtx.stroke();
    }
    // Subtle lower hygienic dado band
    cCtx.fillStyle = 'rgba(148,163,184,0.16)';
    cCtx.fillRect(0, 212, size, 44);
    cCtx.fillStyle = 'rgba(71,85,105,0.32)';
    cCtx.fillRect(0, 210, size, 2.5);
  });

  const bCanvas = getOrCreateCanvas('panel:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#B8B8B8';
    bCtx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 16) {
      const grad = bCtx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#787878');
      grad.addColorStop(0.22, '#E4E4E4');
      grad.addColorStop(0.78, '#E4E4E4');
      grad.addColorStop(1, '#787878');
      bCtx.fillStyle = grad;
      bCtx.fillRect(x, 0, 16, size);
    }
    bCtx.fillStyle = '#282828';
    for (let x = 0; x <= size; x += 64) {
      bCtx.fillRect(Math.max(0, x - 1), 0, 3.5, size);
    }
    bCtx.fillStyle = '#525252';
    bCtx.fillRect(0, 210, size, 3.5);
  });

  const rCanvas = getOrCreateCanvas('panel:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#929292';
    rCtx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 16) {
      rCtx.fillStyle = 'rgba(255,255,255,0.1)';
      rCtx.fillRect(x + 4, 0, 8, size);
    }
    rCtx.fillStyle = '#EAEAEA';
    for (let x = 0; x <= size; x += 64) {
      rCtx.fillRect(Math.max(0, x - 1), 0, 3.5, size);
    }
  });

  const set: PbrTextureSet = {
    map: finalizePbrTexture(`${key}:map`, cCanvas, [repeatX, 1], true),
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, 1], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, 1], false),
  };
  pbrSetCache.set(key, set);
  return set;
}

/**
 * 3. Asphalt Yard PBR
 * Realistic dark-slate aggregate grain map + gravel bumpMap + roughnessMap.
 */
export function getAsphaltYardPbr(repeatX = 18, repeatZ = 14): PbrTextureSet {
  const key = `pbr-asphalt:${repeatX}:${repeatZ}`;
  const cached = pbrSetCache.get(key);
  if (cached) return cached;

  const size = 256;

  const cCanvas = getOrCreateCanvas('asphalt:map', size, size, (cCtx) => {
    cCtx.fillStyle = '#334155';
    cCtx.fillRect(0, 0, size, size);

    const rand = makeRng(9001);
    // Subtle aggregate tonal patches
    for (let i = 0; i < 36; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 18 + rand() * 36;
      const grad = cCtx.createRadialGradient(x, y, 2, x, y, rad);
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(71,85,105,0.34)' : 'rgba(15,23,42,0.28)');
      grad.addColorStop(1, 'rgba(51,65,85,0)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 3200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = rand() * 2.3 + 0.6;
      const pick = rand();
      if (pick > 0.72) {
        cCtx.fillStyle = 'rgba(148,163,184,0.26)';
      } else if (pick > 0.34) {
        cCtx.fillStyle = 'rgba(15,23,42,0.38)';
      } else {
        cCtx.fillStyle = 'rgba(71,85,105,0.32)';
      }
      cCtx.fillRect(x, y, s, s);
    }
  });

  const bCanvas = getOrCreateCanvas('asphalt:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#7A7A7A';
    bCtx.fillRect(0, 0, size, size);

    const randB = makeRng(9002);
    for (let i = 0; i < 4000; i++) {
      const x = randB() * size;
      const y = randB() * size;
      const s = randB() * 2.5 + 0.7;
      const v = Math.round(36 + randB() * 196);
      bCtx.fillStyle = `rgb(${v},${v},${v})`;
      bCtx.fillRect(x, y, s, s);
    }
  });

  const rCanvas = getOrCreateCanvas('asphalt:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#D4D4D4';
    rCtx.fillRect(0, 0, size, size);

    const randR = makeRng(9003);
    for (let i = 0; i < 2400; i++) {
      const x = randR() * size;
      const y = randR() * size;
      const s = randR() * 2.4 + 0.8;
      const isSpeckle = randR() > 0.82;
      const v = isSpeckle ? Math.round(92 + randR() * 58) : Math.round(182 + randR() * 68);
      rCtx.fillStyle = `rgb(${v},${v},${v})`;
      rCtx.fillRect(x, y, s, s);
    }
  });

  const set: PbrTextureSet = {
    map: finalizePbrTexture(`${key}:map`, cCanvas, [repeatX, repeatZ], true),
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatZ], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatZ], false),
  };
  pbrSetCache.set(key, set);
  return set;
}

/**
 * 4A. Corrugated Cardboard PBR (bumpMap + roughnessMap so instanceColor tints cleanly)
 */
export function getCorrugatedCardboardPbr(repeatX = 1, repeatY = 1): PbrSurfaceMaps {
  const key = `pbr-cardboard:${repeatX}:${repeatY}`;
  const cached = pbrSurfaceCache.get(key);
  if (cached) return cached;

  const size = 256;
  const bCanvas = getOrCreateCanvas('cardboard:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#9E9E9E';
    bCtx.fillRect(0, 0, size, size);

    // High-contrast corrugated flute ribs
    for (let x = 0; x < size; x += 8) {
      bCtx.fillStyle = '#D2D2D2';
      bCtx.fillRect(x, 0, 4, size);
      bCtx.fillStyle = '#6E6E6E';
      bCtx.fillRect(x + 4, 0, 4, size);
    }
    // Cardboard fiber speckle
    const randB = makeRng(5511);
    for (let i = 0; i < 1400; i++) {
      const x = randB() * size;
      const y = randB() * size;
      const v = Math.round(92 + randB() * 110);
      bCtx.fillStyle = `rgba(${v},${v},${v},0.52)`;
      bCtx.fillRect(x, y, 2.8, 1.3);
    }
    // Horizontal box tape seam across middle
    bCtx.fillStyle = '#E0E0E0';
    bCtx.fillRect(0, size / 2 - 8, size, 16);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, size / 2 - 9, size, 2.5);
    bCtx.fillRect(0, size / 2 + 8, size, 2.5);
  });

  const rCanvas = getOrCreateCanvas('cardboard:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#DEDEDE';
    rCtx.fillRect(0, 0, size, size);
    const randR = makeRng(5512);
    for (let i = 0; i < 980; i++) {
      const x = randR() * size;
      const y = randR() * size;
      const v = Math.round(188 + randR() * 60);
      rCtx.fillStyle = `rgba(${v},${v},${v},0.46)`;
      rCtx.fillRect(x, y, 3, 1.5);
    }
    rCtx.fillStyle = '#6C6C6C';
    rCtx.fillRect(0, size / 2 - 8, size, 16);
  });

  const maps: PbrSurfaceMaps = {
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSurfaceCache.set(key, maps);
  return maps;
}

/**
 * 4B. Wood / Ribbed Industrial Pallet PBR (bumpMap + roughnessMap for instanced pallets)
 */
export function getWoodPalletPbr(repeatX = 1, repeatY = 1): PbrSurfaceMaps {
  const key = `pbr-pallet:${repeatX}:${repeatY}`;
  const cached = pbrSurfaceCache.get(key);
  if (cached) return cached;

  const size = 256;
  const slatCount = 5;
  const slatH = size / slatCount;

  const bCanvas = getOrCreateCanvas('pallet:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#A8A8A8';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < slatCount; i++) {
      const y0 = i * slatH;
      bCtx.fillStyle = '#222222';
      bCtx.fillRect(0, y0, size, 6);
    }
    const rand = makeRng(6123);
    for (let i = 0; i < 560; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 20 + rand() * 54;
      const v = Math.round(108 + rand() * 116);
      bCtx.fillStyle = `rgba(${v},${v},${v},0.55)`;
      bCtx.fillRect(x, y, len, 1.8);
    }
  });

  const rCanvas = getOrCreateCanvas('pallet:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#C4C4C4';
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < slatCount; i++) {
      rCtx.fillStyle = '#EBEBEB';
      rCtx.fillRect(0, i * slatH, size, 5);
    }
    const randR = makeRng(6124);
    for (let i = 0; i < 360; i++) {
      const x = randR() * size;
      const y = randR() * size;
      const len = 16 + randR() * 44;
      const v = Math.round(160 + randR() * 65);
      rCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      rCtx.fillRect(x, y, len, 2);
    }
  });

  const maps: PbrSurfaceMaps = {
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSurfaceCache.set(key, maps);
  return maps;
}

/**
 * 5. Diamond Treadplate Steel PBR
 * Raised alternating 45°/-45° diamond treads for dock levelers & utility steel pads.
 */
export function getDiamondTreadplatePbr(repeatX = 4, repeatY = 4): PbrSurfaceMaps {
  const key = `pbr-treadplate:${repeatX}:${repeatY}`;
  const cached = pbrSurfaceCache.get(key);
  if (cached) return cached;

  const size = 256;
  const step = 32;

  const bCanvas = getOrCreateCanvas('treadplate:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#444444';
    bCtx.fillRect(0, 0, size, size);
    for (let row = 0; row < size / step; row++) {
      for (let col = 0; col < size / step; col++) {
        const cx = col * step + step / 2;
        const cy = row * step + step / 2;
        const angle = (row + col) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
        bCtx.save();
        bCtx.translate(cx, cy);
        bCtx.rotate(angle);
        bCtx.fillStyle = '#F6F6F6';
        bCtx.beginPath();
        bCtx.ellipse(0, 0, 10.5, 3.6, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();
      }
    }
  });

  const rCanvas = getOrCreateCanvas('treadplate:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#C8C8C8';
    rCtx.fillRect(0, 0, size, size);
    for (let row = 0; row < size / step; row++) {
      for (let col = 0; col < size / step; col++) {
        const cx = col * step + step / 2;
        const cy = row * step + step / 2;
        const angle = (row + col) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
        rCtx.save();
        rCtx.translate(cx, cy);
        rCtx.rotate(angle);
        rCtx.fillStyle = '#464646';
        rCtx.beginPath();
        rCtx.ellipse(0, 0, 9.8, 3.1, 0, 0, Math.PI * 2);
        rCtx.fill();
        rCtx.restore();
      }
    }
  });

  const maps: PbrSurfaceMaps = {
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSurfaceCache.set(key, maps);
  return maps;
}

/**
 * 6. Brushed Industrial Metal PBR
 * Subtle linear metallic grain for stainless tanks, airlocks, lockers, and utility units.
 */
export function getBrushedMetalPbr(repeatX = 2, repeatY = 2): PbrSurfaceMaps {
  const key = `pbr-brushed:${repeatX}:${repeatY}`;
  const cached = pbrSurfaceCache.get(key);
  if (cached) return cached;

  const size = 256;
  const bCanvas = getOrCreateCanvas('brushed:bump', size, size, (bCtx) => {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    const rand = makeRng(7741);
    for (let y = 0; y < size; y++) {
      const vB = Math.round(96 + rand() * 68);
      bCtx.fillStyle = `rgb(${vB},${vB},${vB})`;
      bCtx.fillRect(0, y, size, 1);
      // advance RNG identically to original loop
      rand();
    }
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 28 + rand() * 96;
      const v = Math.round(160 + rand() * 70);
      bCtx.fillStyle = `rgba(${v},${v},${v},0.48)`;
      bCtx.fillRect(x, y, len, 1);
    }
  });

  const rCanvas = getOrCreateCanvas('brushed:rough', size, size, (rCtx) => {
    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, 0, size, size);
    const rand = makeRng(7741);
    for (let y = 0; y < size; y++) {
      rand();
      const vR = Math.round(92 + rand() * 76);
      rCtx.fillStyle = `rgb(${vR},${vR},${vR})`;
      rCtx.fillRect(0, y, size, 1);
    }
  });

  const maps: PbrSurfaceMaps = {
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSurfaceCache.set(key, maps);
  return maps;
}

/**
 * 7. Architectural Asphalt Paving PBR
 * Fine aggregate stone grain + weathered micro-speckle for realistic campus roads & truck aprons.
 */
export function getAsphaltPbr(repeatX = 16, repeatY = 16): PbrTextureSet {
  const key = `pbr-asphalt:${repeatX}:${repeatY}`;
  const cached = pbrSetCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = getOrCreateCanvas('asphalt:map', size, size, (ctx) => {
    ctx.fillStyle = '#364152';
    ctx.fillRect(0, 0, size, size);
    const rand = makeRng(4419);
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.round(38 + rand() * 44);
      ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.52)`;
      ctx.fillRect(x, y, 1.8, 1.8);
    }
    for (let i = 0; i < 750; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.round(92 + rand() * 52);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 8},0.28)`;
      ctx.fillRect(x, y, 1.3, 1.3);
    }
  });

  const bCanvas = getOrCreateCanvas('asphalt:bump', size, size, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    const rand = makeRng(4420);
    for (let i = 0; i < 3600; i++) {
      const v = Math.round(70 + rand() * 120);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  });

  const rCanvas = getOrCreateCanvas('asphalt:rough', size, size, (ctx) => {
    ctx.fillStyle = '#DCDCDC';
    ctx.fillRect(0, 0, size, size);
    const rand = makeRng(4421);
    for (let i = 0; i < 2000; i++) {
      const v = Math.round(185 + rand() * 62);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * size, rand() * size, 3, 3);
    }
  });

  const set: PbrTextureSet = {
    map: finalizePbrTexture(`${key}:map`, cCanvas, [repeatX, repeatY], true),
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSetCache.set(key, set);
  return set;
}

/**
 * 8. Manicured Architectural Campus Lawn PBR
 * Natural mowed turf stripes + subtle organic grass blade micro-grain (Revit / Lumion landscape look).
 */
export function getLawnPbr(repeatX = 18, repeatY = 14): PbrTextureSet {
  const key = `pbr-lawn:${repeatX}:${repeatY}`;
  const cached = pbrSetCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = getOrCreateCanvas('lawn:map', size, size, (ctx) => {
    ctx.fillStyle = '#4B8B4C';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(110, 178, 92, 0.22)';
    ctx.fillRect(0, 0, size / 2, size);
    const rand = makeRng(8821);
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const g = Math.round(112 + rand() * 58);
      const r = Math.round(58 + rand() * 34);
      const b = Math.round(52 + rand() * 28);
      ctx.fillStyle = `rgba(${r},${g},${b},0.46)`;
      ctx.fillRect(x, y, 1.6, 2.8);
    }
  });

  const bCanvas = getOrCreateCanvas('lawn:bump', size, size, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    const rand = makeRng(8822);
    for (let i = 0; i < 2800; i++) {
      const v = Math.round(80 + rand() * 110);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  });

  const rCanvas = getOrCreateCanvas('lawn:rough', size, size, (ctx) => {
    ctx.fillStyle = '#EAEAEA';
    ctx.fillRect(0, 0, size, size);
  });

  const set: PbrTextureSet = {
    map: finalizePbrTexture(`${key}:map`, cCanvas, [repeatX, repeatY], true),
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSetCache.set(key, set);
  return set;
}

/**
 * 9. Architectural Concrete Paver / Sidewalk PBR
 * Crisp 60x60 cm architectural concrete joints + fine brushed stone texture.
 */
export function getConcretePaverPbr(repeatX = 12, repeatY = 4): PbrTextureSet {
  const key = `pbr-paver:${repeatX}:${repeatY}`;
  const cached = pbrSetCache.get(key);
  if (cached) return cached;

  const size = 256;
  const cCanvas = getOrCreateCanvas('paver:map', size, size, (ctx) => {
    ctx.fillStyle = '#DDE3EB';
    ctx.fillRect(0, 0, size, size);
    const rand = makeRng(9104);
    for (let i = 0; i < 1800; i++) {
      const v = Math.round(180 + rand() * 58);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
    ctx.strokeStyle = 'rgba(100,116,139,0.42)';
    ctx.lineWidth = 2;
    for (let p = 0; p < size; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  });

  const bCanvas = getOrCreateCanvas('paver:bump', size, size, (ctx) => {
    ctx.fillStyle = '#D0D0D0';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#555555';
    ctx.lineWidth = 2.5;
    for (let p = 0; p < size; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  });

  const rCanvas = getOrCreateCanvas('paver:rough', size, size, (ctx) => {
    ctx.fillStyle = '#C8C8C8';
    ctx.fillRect(0, 0, size, size);
  });

  const set: PbrTextureSet = {
    map: finalizePbrTexture(`${key}:map`, cCanvas, [repeatX, repeatY], true),
    bumpMap: finalizePbrTexture(`${key}:bump`, bCanvas, [repeatX, repeatY], false),
    roughnessMap: finalizePbrTexture(`${key}:rough`, rCanvas, [repeatX, repeatY], false),
  };
  pbrSetCache.set(key, set);
  return set;
}
