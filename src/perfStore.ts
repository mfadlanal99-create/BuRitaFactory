import { create } from 'zustand';

export type GraphicsQuality = 'low';
export type LightingMode = 'day' | 'dusk' | 'night';

export interface PerfStats {
  fps: number;
  calls: number;
  triangles: number;
}

export interface PerfStoreState {
  graphicsQuality: GraphicsQuality;
  lightingMode: LightingMode;
  setLightingMode: (m: LightingMode) => void;
  perfStats: PerfStats;
  setPerfStats: (stats: PerfStats) => void;
}

export const usePerfStore = create<PerfStoreState>((set) => ({
  graphicsQuality: 'low',
  lightingMode: 'dusk',
  setLightingMode: (lightingMode) => set({ lightingMode }),
  perfStats: { fps: 60, calls: 0, triangles: 0 },
  setPerfStats: (perfStats) => set({ perfStats }),
}));
