import { create } from 'zustand';
import { DEMAND_LIMITS, SHIFT_DEFAULTS } from './config/constants';
import type {
  ActiveModal,
  CameraPresetId,
  DeviationEvent,
  DeviationType,
  GmpCheckResult,
  HaccpId,
  LayerVisibility,
  SimScenario,
  SimSnapshot,
  SimSpeed,
  TraceEvent,
} from './types';

const AUDIT_STORAGE_KEY = 'bakery-twin-5s-audit-v1';

function loadAuditScores(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, number>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function saveAuditScores(scores: Record<string, number>) {
  try {
    window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // ignore storage errors
  }
}

export const DEFAULT_LAYERS: LayerVisibility = {
  zones: true,
  materialFlow: false,
  cookedFlow: false,
  personnelFlow: false,
  wasteFlow: false,
  airPressure: false,
  pestControl: true,
  utilities: true,
  hvacDucts: true,
  electricalTray: true,
  firePiping: true,
  colorCode: true,
  floorTape: true,
  fiveS: true,
  haccpBadges: true,
  labels: true,
  workers: true,
  products: true,
};

export interface PendingDeviationTrigger {
  type: DeviationType;
  nonce: number;
}

export interface BakeryStoreState {
  // Visibility & Camera
  layers: LayerVisibility;
  cutaway: boolean;
  amenityFloorView: 'full' | 'floor2' | 'floor1';
  activeCameraPreset: CameraPresetId;
  cameraTransitionNonce: number;
  customCameraTarget: { position: [number, number, number]; target: [number, number, number] } | null;
  walkMode: boolean;
  dropToWalkMode: boolean;
  walkSpawnPreset: 'produksi' | 'lantai2' | 'plaza' | 'gerbang' | 'hvac' | 'musholah';
  customWalkSpawn: [number, number, number] | null;
  walkSpawnNonce: number;
  showcaseMode: boolean;

  // Selection & Tracing
  selectedStationId: string | null;
  hoveredStationId: string | null;
  selectedHaccpId: HaccpId | null;
  selectedPieceId: string | null;
  tracedPieceHistory: TraceEvent[];
  stationSearchQuery: string;

  // Simulation controls
  running: boolean;
  speed: SimSpeed;
  scenario: SimScenario;
  demandRoti: number;
  demandBakpao: number;
  simTimeSec: number;
  resetCounter: number;
  operatorOverrides: Record<string, number>;
  cycleTimeOverrides: Record<string, number>;
  simSnapshot: SimSnapshot | null;

  // Audio
  soundEnabled: boolean;

  // Deviations & GMP check
  activeDeviations: DeviationEvent[];
  deviationLog: DeviationEvent[];
  pendingDeviationTrigger: PendingDeviationTrigger | null;
  gmpCheckResult: GmpCheckResult | null;

  // UI panels / modals
  activeModal: ActiveModal;
  tourStopIndex: number;
  layerPanelOpen: boolean;

  // 5S Audit & Violation Game
  auditScores: Record<string, number>;
  violationGameActive: boolean;
  foundViolationIds: string[];

  // Actions
  toggleLayer: (key: keyof LayerVisibility) => void;
  setLayer: (key: keyof LayerVisibility, value: boolean) => void;
  setAllLayers: (partial: Partial<LayerVisibility>) => void;
  setCutaway: (value: boolean) => void;
  toggleCutaway: () => void;
  setAmenityFloorView: (view: 'full' | 'floor2' | 'floor1') => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  flyToCamera: (position: [number, number, number], target: [number, number, number]) => void;
  setWalkMode: (active: boolean) => void;
  setDropToWalkMode: (active: boolean) => void;
  dropWalkAt: (x: number, z: number) => void;
  teleportWalk: (preset: 'produksi' | 'lantai2' | 'plaza' | 'gerbang' | 'hvac' | 'musholah') => void;
  setShowcaseMode: (v: boolean) => void;
  toggleShowcaseMode: () => void;

  selectStation: (id: string | null) => void;
  setHoveredStation: (id: string | null) => void;
  selectHaccp: (id: HaccpId | null) => void;
  selectPieceForTrace: (pieceId: string | null, history?: TraceEvent[]) => void;
  setStationSearchQuery: (q: string) => void;

  setRunning: (running: boolean) => void;
  toggleRunning: () => void;
  setSpeed: (speed: SimSpeed) => void;
  setScenario: (scenario: SimScenario) => void;
  setDemandRoti: (n: number) => void;
  setDemandBakpao: (n: number) => void;
  triggerReset: () => void;
  setOperatorOverride: (stationId: string, count: number) => void;
  setCycleTimeOverride: (stationId: string, sec: number) => void;
  clearOverrides: () => void;
  setSimSnapshot: (snapshot: SimSnapshot) => void;

  setSoundEnabled: (v: boolean) => void;
  toggleSoundEnabled: () => void;

  requestDeviation: (type: DeviationType) => void;
  clearPendingDeviation: () => void;
  setDeviationsState: (active: DeviationEvent[], log: DeviationEvent[]) => void;
  resolveDeviation: (id: string) => void;
  setGmpCheckResult: (result: GmpCheckResult | null) => void;

  setActiveModal: (modal: ActiveModal) => void;
  setTourStopIndex: (index: number) => void;
  setLayerPanelOpen: (open: boolean) => void;

  setAuditScore: (criterionId: string, score: number) => void;
  resetAuditScores: () => void;
  setViolationGameActive: (active: boolean) => void;
  markViolationFound: (id: string) => void;
  resetViolationGame: () => void;
}

export const useBakeryStore = create<BakeryStoreState>((set) => ({
  layers: { ...DEFAULT_LAYERS },
  cutaway: true, // start cutaway ON so factory interior is immediately visible
  amenityFloorView: 'full',
  activeCameraPreset: 'overview',
  cameraTransitionNonce: 0,
  customCameraTarget: null,
  walkMode: false,
  dropToWalkMode: false,
  walkSpawnPreset: 'produksi',
  customWalkSpawn: null,
  walkSpawnNonce: 0,
  showcaseMode: false,

  selectedStationId: null,
  hoveredStationId: null,
  selectedHaccpId: null,
  selectedPieceId: null,
  tracedPieceHistory: [],
  stationSearchQuery: '',

  running: true,
  speed: 1,
  scenario: 'normal',
  demandRoti: SHIFT_DEFAULTS.rotiDemandPerShift,
  demandBakpao: SHIFT_DEFAULTS.bakpaoDemandPerShift,
  simTimeSec: 0,
  resetCounter: 0,
  operatorOverrides: {},
  cycleTimeOverrides: {},
  simSnapshot: null,

  soundEnabled: false,

  activeDeviations: [],
  deviationLog: [],
  pendingDeviationTrigger: null,
  gmpCheckResult: null,

  activeModal: 'none',
  tourStopIndex: 0,
  layerPanelOpen: true,

  auditScores: typeof window !== 'undefined' ? loadAuditScores() : {},
  violationGameActive: false,
  foundViolationIds: [],

  toggleLayer: (key) =>
    set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
  setLayer: (key, value) =>
    set((s) => ({ layers: { ...s.layers, [key]: value } })),
  setAllLayers: (partial) =>
    set((s) => ({ layers: { ...s.layers, ...partial } })),

  setCutaway: (value) => set({ cutaway: value }),
  toggleCutaway: () => set((s) => ({ cutaway: !s.cutaway })),
  setAmenityFloorView: (amenityFloorView) => set({ amenityFloorView }),

  setCameraPreset: (preset) =>
    set((s) => ({
      activeCameraPreset: preset,
      customCameraTarget: null,
      walkMode: false,
      showcaseMode: false,
      cameraTransitionNonce: s.cameraTransitionNonce + 1,
    })),

  flyToCamera: (position, target) =>
    set((s) => ({
      customCameraTarget: { position, target },
      walkMode: false,
      showcaseMode: false,
      cameraTransitionNonce: s.cameraTransitionNonce + 1,
    })),

  setWalkMode: (active) =>
    set((s) => ({
      walkMode: active,
      dropToWalkMode: false,
      ...(active
        ? {
            showcaseMode: false,
            cutaway: false,
            layers: {
              ...s.layers,
              utilities: false,
              hvacDucts: false,
              electricalTray: false,
              firePiping: false,
            },
          }
        : {}),
    })),

  setDropToWalkMode: (active) =>
    set({
      dropToWalkMode: active,
      ...(active ? { walkMode: false, showcaseMode: false } : {}),
    }),

  dropWalkAt: (x, z) =>
    set((s) => ({
      walkMode: true,
      dropToWalkMode: false,
      showcaseMode: false,
      cutaway: false,
      customWalkSpawn: [x, 1.65, z],
      walkSpawnNonce: s.walkSpawnNonce + 1,
      layers: {
        ...s.layers,
        utilities: false,
        hvacDucts: false,
        electricalTray: false,
        firePiping: false,
      },
    })),

  teleportWalk: (preset) =>
    set((s) => ({
      walkMode: true,
      dropToWalkMode: false,
      showcaseMode: false,
      cutaway: false,
      customWalkSpawn: null,
      walkSpawnPreset: preset,
      walkSpawnNonce: s.walkSpawnNonce + 1,
    })),

  setShowcaseMode: (v) =>
    set({
      showcaseMode: v,
      ...(v ? { walkMode: false } : {}),
    }),

  toggleShowcaseMode: () =>
    set((s) => {
      const next = !s.showcaseMode;
      return {
        showcaseMode: next,
        ...(next ? { walkMode: false } : {}),
      };
    }),

  selectStation: (id) =>
    set({ selectedStationId: id, ...(id ? { selectedHaccpId: null } : {}) }),
  setHoveredStation: (id) => set({ hoveredStationId: id }),
  selectHaccp: (id) =>
    set({ selectedHaccpId: id, ...(id ? { selectedStationId: null } : {}) }),
  selectPieceForTrace: (pieceId, history = []) =>
    set({
      selectedPieceId: pieceId,
      tracedPieceHistory: history,
      ...(pieceId ? { activeModal: 'trace' as ActiveModal } : {}),
    }),
  setStationSearchQuery: (q) => set({ stationSearchQuery: q }),

  setRunning: (running) => set({ running }),
  toggleRunning: () => set((s) => ({ running: !s.running })),
  setSpeed: (speed) => set({ speed }),
  setScenario: (scenario) => set({ scenario }),
  setDemandRoti: (n) =>
    set({
      demandRoti: Math.max(
        DEMAND_LIMITS.rotiMin,
        Math.min(DEMAND_LIMITS.rotiMax, Math.round(n))
      ),
    }),
  setDemandBakpao: (n) =>
    set({
      demandBakpao: Math.max(
        DEMAND_LIMITS.bakpaoMin,
        Math.min(DEMAND_LIMITS.bakpaoMax, Math.round(n))
      ),
    }),
  // Preserves demandRoti & demandBakpao so custom demand scenarios can be re-run cleanly from t=0
  triggerReset: () =>
    set((s) => ({
      resetCounter: s.resetCounter + 1,
      simTimeSec: 0,
      activeDeviations: [],
      deviationLog: [],
      selectedPieceId: null,
      tracedPieceHistory: [],
      pendingDeviationTrigger: null,
    })),

  setOperatorOverride: (stationId, count) =>
    set((s) => ({
      operatorOverrides: { ...s.operatorOverrides, [stationId]: Math.max(0, Math.round(count)) },
    })),
  setCycleTimeOverride: (stationId, sec) =>
    set((s) => ({
      cycleTimeOverrides: { ...s.cycleTimeOverrides, [stationId]: Math.max(0.5, sec) },
    })),
  clearOverrides: () => set({ operatorOverrides: {}, cycleTimeOverrides: {} }),

  setSimSnapshot: (snapshot) => set({ simSnapshot: snapshot, simTimeSec: snapshot.simTimeSec }),

  setSoundEnabled: (v) => set({ soundEnabled: v }),
  toggleSoundEnabled: () => set((s) => ({ soundEnabled: !s.soundEnabled })),

  requestDeviation: (type) =>
    set({ pendingDeviationTrigger: { type, nonce: Date.now() } }),
  clearPendingDeviation: () => set({ pendingDeviationTrigger: null }),
  setDeviationsState: (active, log) =>
    set({ activeDeviations: active, deviationLog: log }),
  resolveDeviation: (id) =>
    set((s) => {
      const active = s.activeDeviations.filter((d) => d.id !== id);
      const log = s.deviationLog.map((d) =>
        d.id === id ? { ...d, active: false, resolvedAtSec: s.simTimeSec } : d
      );
      return { activeDeviations: active, deviationLog: log };
    }),
  setGmpCheckResult: (result) => set({ gmpCheckResult: result }),

  setActiveModal: (modal) =>
    set({
      activeModal: modal,
      ...(modal === 'violationGame' ? { violationGameActive: true } : {}),
    }),
  setTourStopIndex: (index) => set({ tourStopIndex: index }),
  setLayerPanelOpen: (open) => set({ layerPanelOpen: open }),

  setAuditScore: (criterionId, score) =>
    set((s) => {
      const clamped = Math.max(0, Math.min(4, Math.round(score)));
      const next = { ...s.auditScores, [criterionId]: clamped };
      saveAuditScores(next);
      return { auditScores: next };
    }),
  resetAuditScores: () => {
    saveAuditScores({});
    set({ auditScores: {} });
  },

  setViolationGameActive: (active) => set({ violationGameActive: active }),
  markViolationFound: (id) =>
    set((s) =>
      s.foundViolationIds.includes(id)
        ? s
        : { foundViolationIds: [...s.foundViolationIds, id] }
    ),
  resetViolationGame: () => set({ foundViolationIds: [] }),
}));
