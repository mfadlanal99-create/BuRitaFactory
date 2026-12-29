import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { MATERIAL_PALETTE } from '../../config/constants';
import { STATION_BY_ID } from '../../config/stations';
import { playAndonAlarm, setAudioEnabled } from '../../sim/audio';
import { BakerySimEngine, FIXED_DT, setActiveSimEngine } from '../../sim/engine';
import { useBakeryStore } from '../../store';
import type { ProductVisualType, Vec3 } from '../../types';

const VISUAL_TYPES: ProductVisualType[] = [
  'dough_ball',
  'dough_pan',
  'bread_baked',
  'bread_sliced',
  'bread_pack',
  'bakpao_raw',
  'bakpao_steamed',
  'bakpao_pack',
  'carton',
  'filling_batch',
];

const MAX_INSTANCES_PER_TYPE = 320;
const MAX_DEFECT_RINGS = 160;
const SNAPSHOT_INTERVAL_SEC = 0.25; // ~4 Hz UI updates
const MAX_STEPS_PER_FRAME = 220;

interface CrustPbrMaps {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates procedural baked-crust or soft-steamed-dough PBR bumpMap + roughnessMap
 * via CanvasTexture (0 external fetches).
 */
function createProductSurfaceMaps(kind: 'crust' | 'dough'): CrustPbrMaps | null {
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
  const seed = kind === 'crust' ? 53 : 97;

  const hash = (x: number, y: number, s: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Multi-scale organic bread crust blisters / soft steamed bun pores
      const c1 = hash(Math.floor(x / 4), Math.floor(y / 4), seed);
      const c2 = hash(Math.floor(x / 2), Math.floor(y / 2), seed + 17);
      const c3 = hash(x, y, seed + 31);
      const organic = kind === 'crust' ? c1 * 0.55 + c2 * 0.3 + c3 * 0.15 : c1 * 0.4 + c2 * 0.35 + c3 * 0.25;

      const bVal =
        kind === 'crust'
          ? Math.max(0, Math.min(255, Math.round(35 + organic * 205)))
          : Math.max(0, Math.min(255, Math.round(95 + organic * 105)));
      const rVal =
        kind === 'crust'
          ? Math.max(0, Math.min(255, Math.round(175 + (1 - organic) * 80)))
          : Math.max(0, Math.min(255, Math.round(195 + (1 - organic) * 50)));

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

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.needsUpdate = true;

  return { bumpMap, roughnessMap };
}

const COLOR_BY_TYPE: Record<ProductVisualType, string> = {
  dough_ball: MATERIAL_PALETTE.doughRaw,
  dough_pan: '#D4A574',
  bread_baked: MATERIAL_PALETTE.breadBaked,
  bread_sliced: '#D6944E',
  bread_pack: MATERIAL_PALETTE.breadPack,
  bakpao_raw: MATERIAL_PALETTE.bakpaoRaw,
  bakpao_steamed: MATERIAL_PALETTE.bakpaoSteamed,
  bakpao_pack: MATERIAL_PALETTE.bakpaoPack,
  carton: MATERIAL_PALETTE.carton,
  filling_batch: MATERIAL_PALETTE.filling,
};

const HOLD_COLOR_HEX = '#FACC15';
const REJECT_COLOR_HEX = '#EF4444';

function buildGeometry(type: ProductVisualType): THREE.BufferGeometry {
  switch (type) {
    case 'dough_ball': {
      const g = new THREE.SphereGeometry(0.11, 10, 8);
      g.scale(1.05, 0.72, 1.05);
      return g;
    }
    case 'dough_pan':
      return new THREE.BoxGeometry(0.25, 0.13, 0.15);
    case 'bread_baked':
      return new THREE.BoxGeometry(0.26, 0.16, 0.15);
    case 'bread_sliced':
      return new THREE.BoxGeometry(0.27, 0.16, 0.15);
    case 'bread_pack':
      return new THREE.BoxGeometry(0.3, 0.17, 0.17);
    case 'bakpao_raw': {
      const g = new THREE.SphereGeometry(0.095, 10, 8);
      g.scale(1.0, 0.78, 1.0);
      return g;
    }
    case 'bakpao_steamed': {
      const g = new THREE.SphereGeometry(0.105, 10, 8);
      g.scale(1.02, 0.84, 1.02);
      return g;
    }
    case 'bakpao_pack':
      return new THREE.BoxGeometry(0.25, 0.12, 0.21);
    case 'carton':
      return new THREE.BoxGeometry(0.38, 0.25, 0.29);
    case 'filling_batch':
      return new THREE.CylinderGeometry(0.16, 0.13, 0.14, 12);
  }
}

export function InstancedProducts() {
  const showProducts = useBakeryStore((s) => s.layers.products);
  const running = useBakeryStore((s) => s.running);
  const speed = useBakeryStore((s) => s.speed);
  const scenario = useBakeryStore((s) => s.scenario);
  const demandRoti = useBakeryStore((s) => s.demandRoti);
  const demandBakpao = useBakeryStore((s) => s.demandBakpao);
  const soundEnabled = useBakeryStore((s) => s.soundEnabled);
  const resetCounter = useBakeryStore((s) => s.resetCounter);
  const operatorOverrides = useBakeryStore((s) => s.operatorOverrides);
  const cycleTimeOverrides = useBakeryStore((s) => s.cycleTimeOverrides);
  const pendingDeviationTrigger = useBakeryStore((s) => s.pendingDeviationTrigger);
  const activeDeviations = useBakeryStore((s) => s.activeDeviations);
  const selectedPieceId = useBakeryStore((s) => s.selectedPieceId);
  const tracedPieceHistory = useBakeryStore((s) => s.tracedPieceHistory);

  const setSimSnapshot = useBakeryStore((s) => s.setSimSnapshot);
  const clearPendingDeviation = useBakeryStore((s) => s.clearPendingDeviation);
  const setDeviationsState = useBakeryStore((s) => s.setDeviationsState);
  const selectPieceForTrace = useBakeryStore((s) => s.selectPieceForTrace);

  // Persistent engine instance (initialized inside useEffect to avoid render-phase ref access)
  const engineRef = useRef<BakerySimEngine | null>(null);

  const accSimRef = useRef(0);
  const snapshotTimerRef = useRef(0);
  const prevResetRef = useRef(resetCounter);
  const prevDeviationCountRef = useRef(0);

  // Zero-allocation scratch objects for useFrame
  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      color: new THREE.Color(),
      holdColor: new THREE.Color(HOLD_COLOR_HEX),
      rejectColor: new THREE.Color(REJECT_COLOR_HEX),
      holdRingColor: new THREE.Color('#FACC15').multiplyScalar(2.2),
      rejectRingBase: new THREE.Color('#FF2A2A'),
      rejectRingColor: new THREE.Color(),
      ovenRawColor: new THREE.Color('#F3E5AB'),
      ovenBakedColor: new THREE.Color('#BC6F2C'),
      steamerRawColor: new THREE.Color('#EFE7D6'),
      steamerCookedColor: new THREE.Color('#FAF8F5'),
      typeColors: Object.fromEntries(
        VISUAL_TYPES.map((t) => [t, new THREE.Color(COLOR_BY_TYPE[t])])
      ) as Record<ProductVisualType, THREE.Color>,
    }),
    []
  );

  // Reusable per-type mesh refs and ID lookup tables (for click-to-trace)
  const meshRefs = useRef<Record<ProductVisualType, THREE.InstancedMesh | null>>(
    Object.fromEntries(VISUAL_TYPES.map((t) => [t, null])) as Record<
      ProductVisualType,
      THREE.InstancedMesh | null
    >
  );
  const countsRef = useRef<Record<ProductVisualType, number>>(
    Object.fromEntries(VISUAL_TYPES.map((t) => [t, 0])) as Record<ProductVisualType, number>
  );
  const pieceIdsRef = useRef<Record<ProductVisualType, string[]>>(
    Object.fromEntries(VISUAL_TYPES.map((t) => [t, [] as string[]])) as Record<
      ProductVisualType,
      string[]
    >
  );
  const defectRingRef = useRef<THREE.InstancedMesh | null>(null);

  // Shared geometries, procedural crust/dough PBR maps & materials (disposed on unmount)
  const assets = useMemo(() => {
    const geometries = {} as Record<ProductVisualType, THREE.BufferGeometry>;
    const materials = {} as Record<ProductVisualType, THREE.MeshStandardMaterial>;
    const crustMaps = createProductSurfaceMaps('crust');
    const doughMaps = createProductSurfaceMaps('dough');

    for (const type of VISUAL_TYPES) {
      geometries[type] = buildGeometry(type);
      const isBakedBread = type === 'bread_baked' || type === 'bread_sliced';
      const isSoftDough =
        type === 'bakpao_raw' || type === 'bakpao_steamed' || type === 'dough_ball';
      const surfaceMaps = isBakedBread ? crustMaps : isSoftDough ? doughMaps : null;

      // Keep material color white so instanceColor controls exact product & status color
      materials[type] = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        bumpMap: surfaceMaps?.bumpMap ?? null,
        roughnessMap: surfaceMaps?.roughnessMap ?? null,
        bumpScale: isBakedBread ? 0.028 : isSoftDough ? 0.008 : 0,
        roughness:
          type === 'bread_pack' || type === 'bakpao_pack'
            ? 0.3
            : isBakedBread
              ? 0.42
              : isSoftDough
                ? 0.82
                : 0.65,
        metalness: type === 'dough_pan' ? 0.28 : 0.04,
        envMapIntensity: isBakedBread ? 1.15 : type === 'bread_pack' || type === 'bakpao_pack' ? 1.2 : 1.0,
      });
    }

    const defectRingGeo = new THREE.RingGeometry(0.16, 0.23, 18);
    defectRingGeo.rotateX(-Math.PI / 2);
    const defectRingMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
      depthWrite: false,
    });

    return { geometries, materials, crustMaps, doughMaps, defectRingGeo, defectRingMat };
  }, []);

  useEffect(() => {
    const engine = new BakerySimEngine(20260401, true);
    const state = useBakeryStore.getState();
    engine.setScenario(state.scenario);
    engine.setDemandOverrides(state.demandRoti, state.demandBakpao);
    engine.setOverrides(state.operatorOverrides, state.cycleTimeOverrides);
    engine.setRunning(state.running);
    engineRef.current = engine;
    setActiveSimEngine(engine);
    setSimSnapshot(engine.getSnapshot());
    return () => {
      for (const type of VISUAL_TYPES) {
        assets.geometries[type].dispose();
        assets.materials[type].dispose();
      }
      assets.crustMaps?.bumpMap.dispose();
      assets.crustMaps?.roughnessMap.dispose();
      assets.doughMaps?.bumpMap.dispose();
      assets.doughMaps?.roughnessMap.dispose();
      assets.defectRingGeo.dispose();
      assets.defectRingMat.dispose();
      engineRef.current = null;
      setActiveSimEngine(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync procedural audio engine with soundEnabled toggle
  useEffect(() => {
    setAudioEnabled(soundEnabled);
    return () => {
      setAudioEnabled(false);
    };
  }, [soundEnabled]);

  // Sync running flag
  useEffect(() => {
    engineRef.current?.setRunning(running);
  }, [running]);

  // Sync scenario
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setScenario(scenario);
    setSimSnapshot(engine.getSnapshot());
  }, [scenario, setSimSnapshot]);

  // Sync dynamic demand overrides
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setDemandOverrides(demandRoti, demandBakpao);
    setSimSnapshot(engine.getSnapshot());
  }, [demandRoti, demandBakpao, setSimSnapshot]);

  // Sync overrides
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setOverrides(operatorOverrides, cycleTimeOverrides);
    setSimSnapshot(engine.getSnapshot());
  }, [operatorOverrides, cycleTimeOverrides, setSimSnapshot]);

  // Sync manual reset
  useEffect(() => {
    if (resetCounter === prevResetRef.current) return;
    prevResetRef.current = resetCounter;
    const engine = engineRef.current;
    if (!engine) return;
    accSimRef.current = 0;
    snapshotTimerRef.current = 0;
    prevDeviationCountRef.current = 0;
    engine.reset(true);
    engine.setScenario(scenario);
    engine.setDemandOverrides(demandRoti, demandBakpao);
    engine.setOverrides(operatorOverrides, cycleTimeOverrides);
    engine.setRunning(running);
    setSimSnapshot(engine.getSnapshot());
  }, [resetCounter, scenario, demandRoti, demandBakpao, operatorOverrides, cycleTimeOverrides, running, setSimSnapshot]);

  // Handle deviation trigger requests from UI
  useEffect(() => {
    if (!pendingDeviationTrigger) return;
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerDeviation(pendingDeviationTrigger.type);
    clearPendingDeviation();
    const { active, log } = engine.getDeviations();
    if (active.length > prevDeviationCountRef.current) {
      playAndonAlarm();
    }
    prevDeviationCountRef.current = active.length;
    setDeviationsState(active, log);
    setSimSnapshot(engine.getSnapshot());
  }, [pendingDeviationTrigger, clearPendingDeviation, setDeviationsState, setSimSnapshot]);

  // Propagate deviation resolutions made in UI back into the engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const activeIds = new Set(activeDeviations.map((d) => d.id));
    engine.syncExternalActiveDeviations(activeIds);
    const synced = engine.getDeviations();
    prevDeviationCountRef.current = synced.active.length;
    setSimSnapshot(engine.getSnapshot());
  }, [activeDeviations, setSimSnapshot]);

  // Build glowing trace path coordinates when a piece is selected for Trace
  const tracePoints = useMemo<Vec3[]>(() => {
    if (!selectedPieceId || tracedPieceHistory.length === 0) return [];
    const pts: Vec3[] = [];
    for (const ev of tracedPieceHistory) {
      const st = STATION_BY_ID[ev.stationId];
      if (!st) continue;
      pts.push([st.position[0], 1.75, st.position[2]]);
    }
    return pts;
  }, [selectedPieceId, tracedPieceHistory]);

  const handleInstanceClick = (type: ProductVisualType, e: ThreeEvent<MouseEvent>) => {
    if (e.instanceId === undefined) return;
    e.stopPropagation();
    const pieceId = pieceIdsRef.current[type][e.instanceId];
    if (!pieceId || !engineRef.current) return;
    const piece = engineRef.current.getPieceTrace(pieceId);
    if (piece) {
      selectPieceForTrace(piece.id, [...piece.history]);
    }
  };

  useFrame(({ clock }, rawDelta) => {
    const engine = engineRef.current;
    if (!engine) return;
    const clampedDelta = Math.min(rawDelta, 0.05);

    if (running) {
      accSimRef.current += clampedDelta * speed;
      let steps = 0;
      while (accSimRef.current >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
        engine.step(FIXED_DT);
        accSimRef.current -= FIXED_DT;
        steps++;
      }
      if (steps >= MAX_STEPS_PER_FRAME) {
        accSimRef.current = 0;
      }
    }

    // Update instanced meshes (zero allocations)
    if (showProducts) {
      for (let i = 0; i < VISUAL_TYPES.length; i++) {
        countsRef.current[VISUAL_TYPES[i]] = 0;
      }

      const pieces = engine.getActivePieces();
      const {
        dummy,
        color,
        holdColor,
        rejectColor,
        holdRingColor,
        rejectRingBase,
        rejectRingColor,
        ovenRawColor,
        ovenBakedColor,
        steamerRawColor,
        steamerCookedColor,
        typeColors,
      } = scratch;

      const tClock = clock.getElapsedTime();
      const rejectPulse = 1.75 + (Math.sin(tClock * 9.5) * 0.5 + 0.5) * 0.85;
      rejectRingColor.copy(rejectRingBase).multiplyScalar(rejectPulse);
      const ringPulseScale = 1.0 + Math.sin(tClock * 7.5) * 0.12;
      const ringMesh = defectRingRef.current;
      let ringCount = 0;

      for (let i = 0; i < pieces.length; i++) {
        const piece = pieces[i];
        const vType = piece.visualType;
        const idx = countsRef.current[vType];
        if (idx >= MAX_INSTANCES_PER_TYPE) continue;

        const mesh = meshRefs.current[vType];
        if (!mesh) continue;

        const isSelected = selectedPieceId !== null && piece.id === selectedPieceId;
        const t = piece.progress < 0 ? 0 : piece.progress > 1 ? 1 : piece.progress;
        let s = isSelected ? 1.55 : 1.0;

        // Progressive puffing for bakpao traveling through Tunnel Steamer B7 (0.88 -> 1.08)
        if (piece.stationId === 'B7') {
          s *= 0.88 + 0.2 * t;
        }

        dummy.position.set(piece.position[0], piece.position[1], piece.position[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);

        if (piece.status === 'rejected') {
          mesh.setColorAt(idx, rejectColor);
          if (ringMesh && ringCount < MAX_DEFECT_RINGS) {
            dummy.position.set(piece.position[0], piece.position[1] + 0.04, piece.position[2]);
            dummy.scale.setScalar(ringPulseScale);
            dummy.updateMatrix();
            ringMesh.setMatrixAt(ringCount, dummy.matrix);
            ringMesh.setColorAt(ringCount, rejectRingColor);
            ringCount++;
          }
        } else if (piece.status === 'hold') {
          mesh.setColorAt(idx, holdColor);
          if (ringMesh && ringCount < MAX_DEFECT_RINGS) {
            dummy.position.set(piece.position[0], piece.position[1] + 0.04, piece.position[2]);
            dummy.scale.setScalar(1.0);
            dummy.updateMatrix();
            ringMesh.setMatrixAt(ringCount, dummy.matrix);
            ringMesh.setColorAt(ringCount, holdRingColor);
            ringCount++;
          }
        } else if (piece.stationId === 'R10') {
          // Smooth golden-brown crust browning inside Tunnel Oven R10
          color.lerpColors(ovenRawColor, ovenBakedColor, t);
          mesh.setColorAt(idx, color);
        } else if (piece.stationId === 'B7') {
          // Smooth brightening to snowy fluffy white inside Tunnel Steamer B7
          color.lerpColors(steamerRawColor, steamerCookedColor, t);
          mesh.setColorAt(idx, color);
        } else {
          mesh.setColorAt(idx, typeColors[vType]);
        }

        pieceIdsRef.current[vType][idx] = piece.id;
        countsRef.current[vType] = idx + 1;
      }

      for (let i = 0; i < VISUAL_TYPES.length; i++) {
        const type = VISUAL_TYPES[i];
        const mesh = meshRefs.current[type];
        if (!mesh) continue;
        const activeCount = countsRef.current[type];
        mesh.count = activeCount;
        if (activeCount > 0) {
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) {
            mesh.instanceColor.needsUpdate = true;
          }
        }
      }

      if (ringMesh) {
        ringMesh.count = ringCount;
        if (ringCount > 0) {
          ringMesh.instanceMatrix.needsUpdate = true;
          if (ringMesh.instanceColor) {
            ringMesh.instanceColor.needsUpdate = true;
          }
        }
      }
    }

    // Throttled snapshot push to Zustand store (~4 Hz)
    snapshotTimerRef.current += clampedDelta;
    if (snapshotTimerRef.current >= SNAPSHOT_INTERVAL_SEC) {
      snapshotTimerRef.current = 0;
      const devState = engine.getDeviations();
      if (devState.active.length !== prevDeviationCountRef.current) {
        if (devState.active.length > prevDeviationCountRef.current) {
          playAndonAlarm();
        }
        prevDeviationCountRef.current = devState.active.length;
        setDeviationsState(devState.active, devState.log);
      }
      setSimSnapshot(engine.getSnapshot());
    }
  });

  return (
    <group name="instanced-products-layer">
      <group visible={showProducts}>
        {VISUAL_TYPES.map((type) => (
          <instancedMesh
            key={type}
            ref={(el) => {
              meshRefs.current[type] = el;
              if (el) {
                el.count = countsRef.current[type];
              }
            }}
            args={[assets.geometries[type], assets.materials[type], MAX_INSTANCES_PER_TYPE]}
            castShadow={false}
            receiveShadow={false}
            frustumCulled={false}
            onClick={(e) => handleInstanceClick(type, e)}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          />
        ))}
        {/* HDR glowing highlight rings around HOLD (yellow) & REJECTED (red) batches */}
        <instancedMesh
          ref={(el) => {
            defectRingRef.current = el;
            if (el) el.count = 0;
          }}
          args={[assets.defectRingGeo, assets.defectRingMat, MAX_DEFECT_RINGS]}
          castShadow={false}
          receiveShadow={false}
          frustumCulled={false}
        />
      </group>

      {tracePoints.length >= 2 && (
        <group name="piece-trace-overlay">
          <Line
            points={tracePoints}
            color="#2563EB"
            lineWidth={3.2}
            transparent
            opacity={0.95}
          />
          {tracePoints.map((pt, i) => (
            <mesh key={i} position={pt} castShadow={false} receiveShadow={false}>
              <sphereGeometry args={[i === 0 || i === tracePoints.length - 1 ? 0.24 : 0.12, 12, 10]} />
              <meshStandardMaterial
                color={i === 0 ? '#10B981' : i === tracePoints.length - 1 ? '#F59E0B' : '#2563EB'}
                emissive={i === 0 ? '#10B981' : i === tracePoints.length - 1 ? '#F59E0B' : '#3B82F6'}
                emissiveIntensity={0.8}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
