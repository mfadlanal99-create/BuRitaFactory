import { LOGISTICS_PHYSICS, SHIFT_DEFAULTS } from '../config/constants';
import { BAKPAO_STATION_ORDER, FILLING_STATION_ORDER, ROTI_STATION_ORDER, ROUTE_SEGMENTS } from '../config/routes';
import { HACCP_POINTS } from '../config/haccp';
import { STATION_BY_ID, STATIONS } from '../config/stations';
import type {
  DeviationEvent,
  DeviationType,
  HaccpId,
  HaccpStatus,
  LogisticsSnapshot,
  Piece,
  ProductVisualType,
  RouteSegmentDef,
  SimHistoryPoint,
  SimScenario,
  SimSnapshot,
  Station,
  StationRuntime,
  StationState,
  Vec3,
} from '../types';
import { createDeviationEvent, DEVIATION_META } from './deviations';
import {
  evalFgTruckState,
  evalRmTruckState,
  FG_TRUCK_CYCLE_SEC,
  getVisualTruckTime,
  resetVisualTruckTime,
  RM_TRUCK_CYCLE_SEC,
} from './logistics';
import {
  buildUtilityTelemetry,
  computeBottleneckAdvice,
  computeFinancialSnapshot,
  computeInstantUtilities,
  computeKpiSnapshot,
  computeLineKpi,
  computeYamazumi,
  getEffectiveStationCycleSec,
  getLineTaktSec,
} from './kpi';
import { mulberry32, sampleNormal, type RngFn } from './rng';

export const FIXED_DT = 0.1; // seconds of simulation time per fixed step
const MAX_ACTIVE_PIECES = 1200;
const MAX_FINISHED_PIECES = 200;
const MAX_HISTORY_POINTS = 61; // 60-minute rolling window (1 sample/min)
const HISTORY_SERIES_INTERVAL_SEC = 30; // 30s sim-time rolling telemetry interval
const MAX_SIM_HISTORY_POINTS = 60;
const METAL_DETECTOR_RANDOM_REJECT_PROB = 0.004;
const STATION_EXIT_PROGRESS = 0.76;

interface CompiledSegment {
  def: RouteSegmentDef;
  cumLengths: number[];
  totalLength: number;
}

interface InternalStation {
  def: Station;
  line: 'roti' | 'bakpao' | 'filling';
  nextStationId: string | null;
  prevStationId: string | null;
  runtime: StationRuntime;
  activePieces: Piece[];
  inBuffer: Piece[];
  outBuffer: Piece[];
  releaseTimer: number;
  downTimer: number;
  ccpHoldTimer: number;
  effectiveCycleSec: number;
  activeOperators: number;
}

interface HaccpLiveEntry {
  value: number;
  unit: string;
  status: HaccpStatus;
  history: { timeMin: number; value: number }[];
  note?: string;
}

let activeSimEngine: BakerySimEngine | null = null;

export function getActiveSimEngine(): BakerySimEngine | null {
  return activeSimEngine;
}

export function setActiveSimEngine(engine: BakerySimEngine | null): void {
  activeSimEngine = engine;
}

function compileSegment(def: RouteSegmentDef): CompiledSegment {
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 0; i < def.waypoints.length - 1; i++) {
    const a = def.waypoints[i];
    const b = def.waypoints[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    total += Math.sqrt(dx * dx + dy * dy + dz * dz);
    cumLengths.push(total);
  }
  return { def, cumLengths, totalLength: Math.max(0.001, total) };
}

function sampleSegmentInto(seg: CompiledSegment, t: number, out: Vec3): void {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  const targetDist = clamped * seg.totalLength;
  const wps = seg.def.waypoints;
  const lens = seg.cumLengths;
  for (let i = 0; i < wps.length - 1; i++) {
    if (targetDist <= lens[i + 1] || i === wps.length - 2) {
      const span = Math.max(1e-6, lens[i + 1] - lens[i]);
      const localT = (targetDist - lens[i]) / span;
      const a = wps[i];
      const b = wps[i + 1];
      out[0] = a[0] + (b[0] - a[0]) * localT;
      out[1] = a[1] + (b[1] - a[1]) * localT;
      out[2] = a[2] + (b[2] - a[2]) * localT;
      return;
    }
  }
  const last = wps[wps.length - 1];
  out[0] = last[0];
  out[1] = last[1];
  out[2] = last[2];
}

function getVisualYOffset(visualType: ProductVisualType): number {
  switch (visualType) {
    case 'carton':
      return 0.14;
    case 'bread_pack':
    case 'bread_sliced':
    case 'bread_baked':
    case 'dough_pan':
      return 0.1;
    case 'filling_batch':
      return 0.09;
    default:
      return 0.08;
  }
}

export class BakerySimEngine {
  private rng: RngFn;
  private seed: number;
  private simTimeSec = 0;
  private running = true;
  private scenario: SimScenario = 'normal';
  private demandRoti: number = SHIFT_DEFAULTS.rotiDemandPerShift;
  private demandBakpao: number = SHIFT_DEFAULTS.bakpaoDemandPerShift;
  private operatorOverrides: Record<string, number> = {};
  private cycleTimeOverrides: Record<string, number> = {};

  private powerKwh = 0;
  private steamKgTotal = 0;
  private waterLTotal = 0;
  private historySeries: SimHistoryPoint[] = [];
  private lastSeriesSampleSec = 0;
  private lastRejectPulseSec: Record<string, number> = {};

  private stationMap: Map<string, InternalStation> = new Map();
  private runtimeRecord: Record<string, StationRuntime> = {};
  private segmentsByFrom: Map<string, CompiledSegment> = new Map();
  private segmentsByTo: Map<string, CompiledSegment> = new Map();

  private activePieces: Piece[] = [];
  private finishedPieces: Piece[] = []; // ring buffer capped at MAX_FINISHED_PIECES
  private pieceCounter = 1;
  private deviationCounter = 1;
  private lotRoti = 'LOT-RT-01';
  private lotBakpao = 'LOT-BP-01';
  private lotFilling = 'LOT-FL-01';

  private rotiOutputCount = 0;
  private bakpaoOutputCount = 0;
  private rotiLeadTimeSum = 0;
  private rotiLeadTimeSamples = 0;
  private bakpaoLeadTimeSum = 0;
  private bakpaoLeadTimeSamples = 0;

  private activeDeviations: DeviationEvent[] = [];
  private deviationLog: DeviationEvent[] = [];
  private autoDeviationFiredForScenario = false;
  private scenarioEnteredAtSec = 0;

  private haccpLive: Record<HaccpId, HaccpLiveEntry>;
  private lastHaccpSampleMin = 0;
  private haccpNoiseTimer = 0;

  constructor(seed = 20260401, warmStart = true) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.haccpLive = this.createInitialHaccpLive();
    this.compileSegments();
    this.buildStations();
    if (warmStart) {
      this.warmStartToSteadyState();
    }
    this.refreshYamazumiAndBottlenecks();
    this.seedInitialHistoryPoint();
    setActiveSimEngine(this);
  }

  private createInitialHaccpLive(): Record<HaccpId, HaccpLiveEntry> {
    const out = {} as Record<HaccpId, HaccpLiveEntry>;
    for (const pt of HACCP_POINTS) {
      out[pt.id] = {
        value: pt.nominalValue,
        unit: pt.unit,
        status: 'ok',
        history: [{ timeMin: 0, value: pt.nominalValue }],
      };
    }
    return out;
  }

  private compileSegments(): void {
    this.segmentsByFrom.clear();
    this.segmentsByTo.clear();
    for (const seg of ROUTE_SEGMENTS) {
      const compiled = compileSegment(seg);
      // Primary mainline segment overrides F4->B4? Keep B3->B4 as segmentsByTo['B4']
      if (!this.segmentsByFrom.has(seg.fromStationId)) {
        this.segmentsByFrom.set(seg.fromStationId, compiled);
      }
      if (seg.line !== 'filling' || seg.toStationId !== 'B4') {
        this.segmentsByTo.set(seg.toStationId, compiled);
      }
    }
  }

  private buildStations(): void {
    this.stationMap.clear();
    this.runtimeRecord = {};

    const registerOrder = (line: 'roti' | 'bakpao' | 'filling', order: string[]) => {
      for (let i = 0; i < order.length; i++) {
        const id = order[i];
        const def = STATION_BY_ID[id];
        if (!def) continue;

        const nextStationId = i < order.length - 1 ? order[i + 1] : null;
        const prevStationId = i > 0 ? order[i - 1] : null;
        const { effectiveCycleSec, activeOperators } = getEffectiveStationCycleSec(
          def,
          this.operatorOverrides,
          this.cycleTimeOverrides
        );

        const liveParams: Record<string, number> = {};
        if (def.params) {
          for (const key of Object.keys(def.params)) {
            liveParams[key] = def.params[key].value;
          }
        }

        const runtime: StationRuntime = {
          id: def.id,
          state: 'idle',
          progress: 0,
          inBufferCount: 0,
          outBufferCount: 0,
          processedCount: 0,
          rejectCount: 0,
          holdCount: 0,
          utilization: 0,
          availability: 1,
          performance: 0.92,
          quality: 1,
          oee: 0.92,
          effectiveCycleSec,
          activeOperatorCount: activeOperators,
          isBottleneck: false,
          cleanStatus: def.isCleanByDefault === false ? 'needs_cleaning' : 'clean',
          liveParams,
          downTimeSec: 0,
          runTimeSec: 0,
          blockedTimeSec: 0,
          starvedTimeSec: 0,
        };

        this.stationMap.set(id, {
          def,
          line,
          nextStationId,
          prevStationId,
          runtime,
          activePieces: [],
          inBuffer: [],
          outBuffer: [],
          releaseTimer: 0,
          downTimer: 0,
          ccpHoldTimer: 0,
          effectiveCycleSec,
          activeOperators,
        });
        this.runtimeRecord[id] = runtime;
      }
    };

    registerOrder('roti', ROTI_STATION_ORDER);
    registerOrder('bakpao', BAKPAO_STATION_ORDER);
    registerOrder('filling', FILLING_STATION_ORDER);
  }

  private getLotForLine(line: 'roti' | 'bakpao' | 'filling'): string {
    const batchIdx = Math.floor(this.simTimeSec / 1800) + 1;
    const suffix = String(batchIdx).padStart(2, '0');
    if (line === 'roti') {
      this.lotRoti = `LOT-RT-${suffix}`;
      return this.lotRoti;
    }
    if (line === 'bakpao') {
      this.lotBakpao = `LOT-BP-${suffix}`;
      return this.lotBakpao;
    }
    this.lotFilling = `LOT-FL-${suffix}`;
    return this.lotFilling;
  }

  private createPiece(
    line: 'roti' | 'bakpao' | 'filling',
    stationId: string,
    stage: number,
    visualType: ProductVisualType,
    enteredAt: number,
    progress = 0
  ): Piece {
    const prefix = line === 'roti' ? 'RT' : line === 'bakpao' ? 'BP' : 'FL';
    const sku =
      line === 'roti'
        ? 'ROTI-TAWAR-400G'
        : line === 'bakpao'
          ? 'BAKPAO-AYAM-70G'
          : 'FILLING-AYAM-BATCH';
    const id = `${prefix}-${String(this.pieceCounter++).padStart(5, '0')}`;
    const def = STATION_BY_ID[stationId];
    const pos: Vec3 = def ? [def.position[0], 0.98, def.position[2]] : [0, 0.98, 0];

    const piece: Piece = {
      id,
      sku,
      lot: this.getLotForLine(line),
      line,
      stage,
      stationId,
      enteredAt,
      progress,
      visualType,
      position: pos,
      history: [
        {
          stationId,
          stationName: def?.name ?? stationId,
          inSec: enteredAt,
          outSec: enteredAt,
          ccpId: def?.ccpId ?? def?.oprpId,
          status: 'ok',
        },
      ],
      status: 'ok',
    };
    this.activePieces.push(piece);
    return piece;
  }

  private removeActivePiece(pieceId: string): void {
    const idx = this.activePieces.findIndex((p) => p.id === pieceId);
    if (idx !== -1) {
      this.activePieces.splice(idx, 1);
    }
  }

  /**
   * Seeds realistic pieces across all lines at t = 0 and runs a silent steady-state
   * burn-in (without breakdowns or counting toward shift KPIs) so WIP, lead time,
   * throughput, and OEE start healthy immediately on load.
   */
  private warmStartToSteadyState(): void {
    const seedOrder = (line: 'roti' | 'bakpao' | 'filling', order: string[]) => {
      for (let i = 0; i < order.length; i++) {
        const st = this.stationMap.get(order[i]);
        if (!st) continue;
        const visual: ProductVisualType =
          st.def.productIn ?? (line === 'roti' ? 'dough_ball' : line === 'bakpao' ? 'bakpao_raw' : 'filling_batch');

        if (st.def.kind === 'continuous_dwell') {
          const cap = Math.max(4, st.def.capacityPcs ?? 16);
          const seedCount = Math.max(3, cap - 1);
          for (let k = 0; k < seedCount; k++) {
            const prog = 0.04 + (k / Math.max(1, seedCount - 1)) * 0.88;
            const piece = this.createPiece(
              line,
              st.def.id,
              i,
              prog >= 0.5 && st.def.productOut ? st.def.productOut : visual,
              -(order.length - i + (seedCount - k) * 0.6) * st.effectiveCycleSec * 1.4,
              prog
            );
            this.populateWarmHistory(piece, order, i);
            this.updatePiecePosition(piece, st);
            st.activePieces.push(piece);
          }
          st.activePieces.sort((a, b) => b.progress - a.progress);
          st.runtime.state = 'running';
        } else {
          const prog = 0.12 + ((i * 0.19) % 0.6);
          const piece = this.createPiece(
            line,
            st.def.id,
            i,
            visual,
            -(order.length - i) * st.effectiveCycleSec * 2.0,
            prog
          );
          this.populateWarmHistory(piece, order, i);
          this.updatePiecePosition(piece, st);
          st.activePieces.push(piece);
          st.runtime.state = 'running';
        }
      }
    };

    seedOrder('roti', ROTI_STATION_ORDER);
    seedOrder('bakpao', BAKPAO_STATION_ORDER);
    seedOrder('filling', FILLING_STATION_ORDER);

    // Run 60s silent burn-in with breakdowns suppressed to reach true OPF steady state
    const burnInTicks = Math.round(60 / FIXED_DT);
    for (let t = 0; t < burnInTicks; t++) {
      this.simTimeSec += FIXED_DT;
      this.stepLine('roti', ROTI_STATION_ORDER, FIXED_DT, true);
      this.stepLine('bakpao', BAKPAO_STATION_ORDER, FIXED_DT, true);
      this.stepLine('filling', FILLING_STATION_ORDER, FIXED_DT, true);
    }

    // Re-zero shift clock & KPIs while keeping live steady-state WIP & recent FG pieces
    const offsetSec = this.simTimeSec;
    this.simTimeSec = 0;
    this.rotiOutputCount = 0;
    this.bakpaoOutputCount = 0;
    this.rotiLeadTimeSum = 0;
    this.rotiLeadTimeSamples = 0;
    this.bakpaoLeadTimeSum = 0;
    this.bakpaoLeadTimeSamples = 0;
    this.lastHaccpSampleMin = 0;
    this.haccpNoiseTimer = 0;
    this.powerKwh = 0;
    this.steamKgTotal = 0;
    this.waterLTotal = 0;
    this.lastSeriesSampleSec = 0;
    this.historySeries = [];
    this.lastRejectPulseSec = {};

    for (const p of this.activePieces) {
      p.enteredAt -= offsetSec;
      for (const ev of p.history) {
        ev.inSec = Number((ev.inSec - offsetSec).toFixed(1));
        ev.outSec = Number((ev.outSec - offsetSec).toFixed(1));
      }
    }
    for (const p of this.finishedPieces) {
      p.enteredAt -= offsetSec;
      for (const ev of p.history) {
        ev.inSec = Number((ev.inSec - offsetSec).toFixed(1));
        ev.outSec = Number((ev.outSec - offsetSec).toFixed(1));
      }
    }
    for (const st of this.stationMap.values()) {
      st.downTimer = 0;
      st.runtime.processedCount = 0;
      st.runtime.rejectCount = 0;
      st.runtime.holdCount = 0;
      st.runtime.downTimeSec = 0;
      st.runtime.runTimeSec = 0;
      st.runtime.blockedTimeSec = 0;
      st.runtime.starvedTimeSec = 0;
      st.runtime.utilization = 0.88;
      st.runtime.availability = 1;
      st.runtime.performance = 0.94;
      st.runtime.quality = 1;
      st.runtime.oee = 0.94;
    }
  }

  private populateWarmHistory(piece: Piece, order: string[], currentIndex: number): void {
    const history = [];
    const baseTime = -Math.max(10, currentIndex * 6);
    for (let j = 0; j < currentIndex; j++) {
      const sid = order[j];
      const def = STATION_BY_ID[sid];
      if (!def) continue;
      const inSec = Number((baseTime + j * 4.5).toFixed(1));
      const outSec = Number((inSec + 3.2).toFixed(1));
      const ccpId = def.ccpId ?? def.oprpId;
      history.push({
        stationId: sid,
        stationName: def.name,
        inSec,
        outSec,
        ccpId,
        ccpReading: ccpId ? this.formatCcpReading(ccpId) : undefined,
        status: 'ok' as const,
      });
    }
    const currDef = STATION_BY_ID[order[currentIndex]];
    history.push({
      stationId: order[currentIndex],
      stationName: currDef?.name ?? order[currentIndex],
      inSec: Number((baseTime + currentIndex * 4.5).toFixed(1)),
      outSec: Number((baseTime + currentIndex * 4.5).toFixed(1)),
      ccpId: currDef?.ccpId ?? currDef?.oprpId,
      status: 'ok' as const,
    });
    piece.history = history;
  }

  private formatCcpReading(ccpId: HaccpId): string {
    const live = this.haccpLive[ccpId];
    if (!live) return '-';
    return `${live.value.toFixed(1)} ${live.unit}`;
  }

  public reset(warmStart = true): void {
    resetVisualTruckTime();
    this.rng = mulberry32(this.seed);
    this.simTimeSec = 0;
    this.activePieces = [];
    this.finishedPieces = [];
    this.pieceCounter = 1;
    this.deviationCounter = 1;
    this.rotiOutputCount = 0;
    this.bakpaoOutputCount = 0;
    this.rotiLeadTimeSum = 0;
    this.rotiLeadTimeSamples = 0;
    this.bakpaoLeadTimeSum = 0;
    this.bakpaoLeadTimeSamples = 0;
    this.activeDeviations = [];
    this.deviationLog = [];
    this.autoDeviationFiredForScenario = false;
    this.scenarioEnteredAtSec = 0;
    this.lastHaccpSampleMin = 0;
    this.haccpNoiseTimer = 0;
    this.powerKwh = 0;
    this.steamKgTotal = 0;
    this.waterLTotal = 0;
    this.lastSeriesSampleSec = 0;
    this.historySeries = [];
    this.lastRejectPulseSec = {};
    this.haccpLive = this.createInitialHaccpLive();
    this.buildStations();
    if (warmStart) {
      this.warmStartToSteadyState();
    }
    this.refreshYamazumiAndBottlenecks();
    this.seedInitialHistoryPoint();
  }

  public setRunning(running: boolean): void {
    this.running = running;
  }

  public setDemandOverrides(demandRoti: number, demandBakpao: number): void {
    const nextRoti = Number.isFinite(demandRoti) && demandRoti > 0 ? Math.round(demandRoti) : SHIFT_DEFAULTS.rotiDemandPerShift;
    const nextBakpao = Number.isFinite(demandBakpao) && demandBakpao > 0 ? Math.round(demandBakpao) : SHIFT_DEFAULTS.bakpaoDemandPerShift;
    if (this.demandRoti !== nextRoti || this.demandBakpao !== nextBakpao) {
      this.demandRoti = nextRoti;
      this.demandBakpao = nextBakpao;
      this.refreshYamazumiAndBottlenecks();
    }
  }

  public setScenario(scenario: SimScenario): void {
    if (this.scenario !== scenario) {
      this.scenario = scenario;
      this.scenarioEnteredAtSec = this.simTimeSec;
      this.autoDeviationFiredForScenario = false;
      this.refreshYamazumiAndBottlenecks();
    }
  }

  public setOverrides(
    operatorOverrides: Record<string, number>,
    cycleTimeOverrides: Record<string, number>
  ): void {
    this.operatorOverrides = operatorOverrides;
    this.cycleTimeOverrides = cycleTimeOverrides;
    for (const st of this.stationMap.values()) {
      const { effectiveCycleSec, activeOperators } = getEffectiveStationCycleSec(
        st.def,
        operatorOverrides,
        cycleTimeOverrides
      );
      st.effectiveCycleSec = effectiveCycleSec;
      st.activeOperators = activeOperators;
      st.runtime.effectiveCycleSec = effectiveCycleSec;
      st.runtime.activeOperatorCount = activeOperators;
    }
    this.refreshYamazumiAndBottlenecks();
  }

  public getActivePieces(): readonly Piece[] {
    return this.activePieces;
  }

  public getRecentFgPieces(limit = 20): Piece[] {
    const start = Math.max(0, this.finishedPieces.length - limit);
    const recent = this.finishedPieces.slice(start).reverse();
    return recent;
  }

  public getPieceTrace(pieceId: string): Piece | null {
    const finished = this.finishedPieces.find((p) => p.id === pieceId);
    if (finished) return finished;
    const active = this.activePieces.find((p) => p.id === pieceId);
    return active ?? null;
  }

  public getDeviations(): { active: DeviationEvent[]; log: DeviationEvent[] } {
    return {
      active: this.activeDeviations.map((d) => ({ ...d, affectedPieceIds: [...d.affectedPieceIds] })),
      log: this.deviationLog.map((d) => ({ ...d, affectedPieceIds: [...d.affectedPieceIds] })),
    };
  }

  /**
   * Synchronizes resolutions made externally in the Zustand store back into the sim engine.
   */
  public syncExternalActiveDeviations(activeIds: Set<string>): void {
    const toResolve = this.activeDeviations.filter((d) => !activeIds.has(d.id));
    for (const dev of toResolve) {
      this.resolveDeviation(dev.id);
    }
  }

  public resolveDeviation(deviationId: string): boolean {
    const idx = this.activeDeviations.findIndex((d) => d.id === deviationId);
    if (idx === -1) return false;
    const dev = this.activeDeviations[idx];
    this.activeDeviations.splice(idx, 1);

    const logEntry = this.deviationLog.find((d) => d.id === deviationId);
    if (logEntry) {
      logEntry.active = false;
      logEntry.resolvedAtSec = Number(this.simTimeSec.toFixed(1));
    }

    const st = this.stationMap.get(dev.stationId);
    if (st) {
      st.ccpHoldTimer = 0;
      if (st.runtime.state === 'ccp_hold') {
        st.runtime.state = 'idle';
        st.runtime.alarmMessage = undefined;
      }
      // Restore default live parameter values for that station
      if (st.def.params) {
        for (const key of Object.keys(st.def.params)) {
          st.runtime.liveParams[key] = st.def.params[key].value;
        }
      }
    }

    // Check if another active deviation shares this CCP before resetting HACCP live status
    const stillActiveForCcp = this.activeDeviations.some((d) => d.ccpId === dev.ccpId);
    if (!stillActiveForCcp) {
      const pt = HACCP_POINTS.find((h) => h.id === dev.ccpId);
      if (pt) {
        this.haccpLive[dev.ccpId].value = pt.nominalValue;
        this.haccpLive[dev.ccpId].status = 'ok';
        this.haccpLive[dev.ccpId].note = undefined;
      }
    }

    return true;
  }

  public triggerDeviation(type: DeviationType): DeviationEvent {
    const meta = DEVIATION_META[type];
    let stationId = meta.defaultStationId;

    // Alternate metal detector between R15 and B10 if R15 already has an active metal deviation
    if (type === 'metal_contamination') {
      const r15Active = this.activeDeviations.some((d) => d.stationId === 'R15' && d.active);
      if (r15Active) stationId = 'B10';
    }

    const affectedIds: string[] = [];
    let valueText = '';

    const st = this.stationMap.get(stationId);

    if (type === 'oven_temp_drop') {
      const tempVal = Number(sampleNormal(this.rng, 83.2, 0.8, 79.5, 86.0).toFixed(1));
      valueText = `Suhu inti ${tempVal} °C`;
      this.haccpLive['CCP-1'].value = tempVal;
      this.haccpLive['CCP-1'].status = 'deviation';
      this.haccpLive['CCP-1'].note = valueText;
      if (st) {
        st.runtime.liveParams.suhuInti = tempVal;
        st.runtime.liveParams.suhuZona = 178;
      }
      this.markPiecesSinceStation('roti', ROTI_STATION_ORDER, 'R10', 'hold', affectedIds, 18);
    } else if (type === 'steam_pressure_drop') {
      const tempVal = Number(sampleNormal(this.rng, 74.5, 1.0, 70.0, 79.0).toFixed(1));
      const steamBar = Number(sampleNormal(this.rng, 0.72, 0.08, 0.5, 0.95).toFixed(2));
      valueText = `Suhu inti ${tempVal} °C, steam ${steamBar} bar`;
      this.haccpLive['CCP-1b'].value = tempVal;
      this.haccpLive['CCP-1b'].status = 'deviation';
      this.haccpLive['CCP-1b'].note = valueText;
      if (st) {
        st.runtime.liveParams.suhuInti = tempVal;
        st.runtime.liveParams.tekananSteam = steamBar;
      }
      this.markPiecesSinceStation('bakpao', BAKPAO_STATION_ORDER, 'B7', 'hold', affectedIds, 16);
    } else if (type === 'metal_contamination') {
      const feMm = Number(sampleNormal(this.rng, 2.8, 0.35, 2.1, 3.8).toFixed(2));
      valueText = `Logam Fe ${feMm} mm terdeteksi di ${stationId}`;
      this.haccpLive['CCP-3'].value = feMm;
      this.haccpLive['CCP-3'].status = 'deviation';
      this.haccpLive['CCP-3'].note = valueText;

      const line = stationId === 'R15' ? 'roti' : 'bakpao';
      const order = line === 'roti' ? ROTI_STATION_ORDER : BAKPAO_STATION_ORDER;
      // Reject the piece currently at the detector and hold nearby recent pieces
      if (st) {
        const suspect = st.activePieces[0] ?? st.outBuffer[0];
        if (suspect) {
          suspect.status = 'rejected';
          const lastEv = suspect.history[suspect.history.length - 1];
          if (lastEv) lastEv.status = 'rejected';
          affectedIds.push(suspect.id);
          st.runtime.rejectCount += 1;
        } else {
          st.runtime.rejectCount += 1;
        }
        this.lastRejectPulseSec[stationId] = Number(this.simTimeSec.toFixed(2));
      }
      this.markPiecesSinceStation(line, order, stationId, 'hold', affectedIds, 8);
    } else if (type === 'filling_cooling_fail') {
      const endTemp = Number(sampleNormal(this.rng, 23.4, 0.9, 21.5, 27.0).toFixed(1));
      const durHr = Number(sampleNormal(this.rng, 2.45, 0.12, 2.15, 2.9).toFixed(2));
      valueText = `Suhu ${endTemp} °C setelah ${durHr} jam`;
      this.haccpLive['CCP-2b'].value = endTemp;
      this.haccpLive['CCP-2b'].status = 'deviation';
      this.haccpLive['CCP-2b'].note = valueText;
      if (st) {
        st.runtime.liveParams.suhuAkhir = endTemp;
        st.runtime.liveParams.durasi60ke21 = durHr;
      }
      this.markPiecesSinceStation('filling', FILLING_STATION_ORDER, 'F3', 'hold', affectedIds, 10);
      this.markPiecesSinceStation('bakpao', BAKPAO_STATION_ORDER, 'B4', 'hold', affectedIds, 8);
    }

    if (st) {
      st.runtime.state = 'ccp_hold';
      st.runtime.alarmMessage = meta.alarmMessage;
      st.runtime.holdCount += Math.max(0, affectedIds.length);
      st.ccpHoldTimer = 999999; // held until operator resolves in DeviationsModal
    }

    const id = `DEV-${String(this.deviationCounter++).padStart(3, '0')}`;
    const event = createDeviationEvent(
      id,
      type,
      stationId,
      valueText,
      Number(this.simTimeSec.toFixed(1)),
      affectedIds
    );
    this.activeDeviations.unshift(event);
    this.deviationLog.unshift(event);
    if (this.deviationLog.length > 50) {
      this.deviationLog.length = 50;
    }

    // Record immediate point on HACCP chart
    this.pushHaccpHistorySample(event.ccpId, this.haccpLive[event.ccpId].value);
    return event;
  }

  private markPiecesSinceStation(
    line: 'roti' | 'bakpao' | 'filling',
    order: string[],
    startStationId: string,
    targetStatus: 'hold' | 'rejected',
    affectedIds: string[],
    maxCount: number
  ): void {
    const startIdx = order.indexOf(startStationId);
    if (startIdx === -1) return;
    let count = 0;

    for (let i = startIdx; i < order.length && count < maxCount; i++) {
      const st = this.stationMap.get(order[i]);
      if (!st) continue;
      const pools = [st.activePieces, st.outBuffer];
      for (const pool of pools) {
        for (const piece of pool) {
          if (piece.line !== line) continue;
          if (piece.status === 'ok') {
            piece.status = targetStatus;
            const lastEv = piece.history[piece.history.length - 1];
            if (lastEv) lastEv.status = targetStatus;
            affectedIds.push(piece.id);
            count++;
            if (count >= maxCount) return;
          }
        }
      }
    }
  }

  /**
   * Advances simulation by one fixed step dt (default FIXED_DT = 0.1 s).
   */
  public step(dt = FIXED_DT): void {
    if (!this.running || dt <= 0) return;
    this.simTimeSec += dt;

    // Auto-trigger a CCP deviation in ccp_deviation scenario so the user sees it immediately
    if (
      this.scenario === 'ccp_deviation' &&
      !this.autoDeviationFiredForScenario &&
      this.simTimeSec - this.scenarioEnteredAtSec >= 8
    ) {
      this.autoDeviationFiredForScenario = true;
      if (this.activeDeviations.length === 0) {
        this.triggerDeviation('oven_temp_drop');
      }
    }

    // Process each line from downstream to upstream (strict pull OPF order!)
    this.stepLine('roti', ROTI_STATION_ORDER, dt);
    this.stepLine('bakpao', BAKPAO_STATION_ORDER, dt);
    this.stepLine('filling', FILLING_STATION_ORDER, dt);

    // Update live HACCP noise & 60-min rolling history
    this.stepHaccpMonitoring(dt);

    // Integrate live utility telemetry (kWh, steam kg, water L)
    const rates = computeInstantUtilities(this.runtimeRecord);
    const dtHours = dt / 3600;
    this.powerKwh += rates.powerKw * dtHours;
    this.steamKgTotal += rates.steamKgPerHr * dtHours;
    this.waterLTotal += rates.waterLPerHr * dtHours;

    // Sample rolling time-series history every 30s sim-time (capped at 60 points)
    if (this.simTimeSec - this.lastSeriesSampleSec >= HISTORY_SERIES_INTERVAL_SEC) {
      this.lastSeriesSampleSec = this.simTimeSec;
      this.pushSimHistoryPoint();
    }
  }

  private stepLine(
    line: 'roti' | 'bakpao' | 'filling',
    order: string[],
    dt: number,
    suppressBreakdowns = false
  ): void {
    const demandOverride = line === 'roti' ? this.demandRoti : this.demandBakpao;
    const taktSec = getLineTaktSec(line === 'filling' ? 'bakpao' : line, this.scenario, demandOverride);

    // Random breakdown failure rate multiplier
    const failMult =
      this.scenario === 'breakdown'
        ? 18.0
        : this.scenario === 'ccp_deviation'
          ? 0.15
          : this.scenario === 'demand_plus_20'
            ? 0.08
            : 0.05;

    // 1. Transfer phase: pull from upstream outBuffer into downstream station (back-to-front)
    for (let i = order.length - 1; i >= 0; i--) {
      const st = this.stationMap.get(order[i]);
      if (!st) continue;

      // Update down/ccp_hold timers
      if (st.runtime.state === 'ccp_hold') {
        st.runtime.downTimeSec += dt;
        continue;
      }

      if (st.downTimer > 0) {
        st.downTimer -= dt;
        st.runtime.downTimeSec += dt;
        if (st.downTimer <= 0) {
          st.downTimer = 0;
          st.runtime.state = 'idle';
          st.runtime.alarmMessage = undefined;
        }
        continue;
      }

      // Seeded stochastic breakdown check (skip packaging end-tables with huge MTBF)
      const mtbfMin = st.def.mtbfMin ?? 600;
      const failProb = suppressBreakdowns ? 0 : (dt / (mtbfMin * 60)) * failMult;
      if (this.rng() < failProb && st.runtime.state === 'running') {
        const mttrBase = st.def.mttrMin ?? 10;
        const scaledMttrSec =
          this.scenario === 'breakdown'
            ? sampleNormal(this.rng, 45, 18, 18, 90)
            : sampleNormal(this.rng, Math.min(mttrBase * 3, 45), 10, 12, 65);
        st.downTimer = scaledMttrSec;
        st.runtime.state = 'down';
        st.runtime.alarmMessage = `Gangguan mekanis (${st.def.assetCode}) — perbaikan ${Math.round(scaledMttrSec)} dtk`;
        st.runtime.downTimeSec += dt;
        continue;
      }

      // Finish line output removal from last station's outBuffer
      if (!st.nextStationId && st.outBuffer.length > 0) {
        const finished = st.outBuffer.shift()!;
        this.completePiece(line, finished);
      }

      // Try to push our outBuffer piece into downstream station
      if (st.nextStationId && st.outBuffer.length > 0) {
        const downstream = this.stationMap.get(st.nextStationId);
        if (downstream && this.canAcceptPiece(downstream)) {
          const piece = st.outBuffer.shift()!;
          this.enterStation(downstream, piece, order.indexOf(downstream.def.id));
        }
      }
    }

    // 2. Process & release phase
    for (let i = order.length - 1; i >= 0; i--) {
      const st = this.stationMap.get(order[i]);
      if (!st) continue;

      if (st.runtime.state === 'ccp_hold' || st.downTimer > 0) {
        this.syncStationRuntimeCounts(st);
        continue;
      }

      if (st.releaseTimer > 0) {
        st.releaseTimer -= dt;
      }

      // Source station spawns fresh raw pieces on exact shift takt pull cadence
      if (i === 0 && this.canAcceptPiece(st) && st.releaseTimer <= 0 && this.activePieces.length < MAX_ACTIVE_PIECES) {
        const releaseGap =
          line === 'filling'
            ? Math.max(st.effectiveCycleSec, 3.6)
            : Math.max(st.effectiveCycleSec, taktSec);
        const visual: ProductVisualType = st.def.productIn ?? (line === 'roti' ? 'dough_ball' : line === 'bakpao' ? 'bakpao_raw' : 'filling_batch');
        const piece = this.createPiece(line, st.def.id, 0, visual, this.simTimeSec, 0);
        st.activePieces.push(piece);
        this.updatePiecePosition(piece, st);
        st.releaseTimer = releaseGap;
      }

      const isBlocked = st.outBuffer.length >= st.def.wipLimitOut;

      if (st.activePieces.length === 0) {
        st.runtime.state = isBlocked ? 'blocked' : i === 0 ? 'idle' : 'starved';
        if (st.runtime.state === 'blocked') st.runtime.blockedTimeSec += dt;
        else if (st.runtime.state === 'starved') st.runtime.starvedTimeSec += dt;
        st.runtime.progress = 0;
        this.syncStationRuntimeCounts(st);
        continue;
      }

      if (st.def.kind === 'continuous_dwell') {
        const cap = Math.max(4, st.def.capacityPcs ?? 16);
        const visualTransitSec = Math.max(
          st.effectiveCycleSec * 3,
          Math.min(st.def.dwellSec ?? 60, cap * st.effectiveCycleSec)
        );
        const front = st.activePieces[0];
        let anyMoved = false;

        for (let p = 0; p < st.activePieces.length; p++) {
          const piece = st.activePieces[p];
          // Spacing limit keeps items cleanly ordered inside tunnel without piling up
          const ceiling = p === 0 ? (isBlocked ? STATION_EXIT_PROGRESS : 1.0) : Math.max(0, st.activePieces[p - 1].progress - 0.8 / cap);
          if (piece.progress < ceiling) {
            piece.progress = Math.min(ceiling, piece.progress + dt / visualTransitSec);
            anyMoved = true;
          }
          if (piece.progress >= 0.5 && st.def.productOut && piece.visualType !== st.def.productOut) {
            piece.visualType = st.def.productOut;
          }
          this.updatePiecePosition(piece, st);
        }

        if (front && front.progress >= 1.0 && !isBlocked && st.releaseTimer <= 0) {
          st.activePieces.shift();
          this.finishStationProcessing(st, front);
          st.releaseTimer = st.effectiveCycleSec;
        }

        if (isBlocked && front && front.progress >= STATION_EXIT_PROGRESS - 0.001) {
          st.runtime.state = 'blocked';
          st.runtime.blockedTimeSec += dt;
        } else if (anyMoved || st.activePieces.length > 0) {
          st.runtime.state = 'running';
          st.runtime.runTimeSec += dt;
        }
        st.runtime.progress = front ? Math.min(1, front.progress / STATION_EXIT_PROGRESS) : 0;
      } else {
        // one_piece or flow-batch station
        const piece = st.activePieces[0];
        const targetCeiling = isBlocked ? STATION_EXIT_PROGRESS : 1.0;

        if (piece.progress < targetCeiling) {
          piece.progress = Math.min(targetCeiling, piece.progress + dt / st.effectiveCycleSec);
          if (piece.progress >= 0.55 && st.def.productOut && piece.visualType !== st.def.productOut) {
            piece.visualType = st.def.productOut;
          }
          st.runtime.state = 'running';
          st.runtime.runTimeSec += dt;
        } else if (isBlocked) {
          st.runtime.state = 'blocked';
          st.runtime.blockedTimeSec += dt;
        }

        this.updatePiecePosition(piece, st);
        st.runtime.progress = Math.min(1, piece.progress / STATION_EXIT_PROGRESS);

        if (piece.progress >= 1.0 && !isBlocked) {
          st.activePieces.shift();
          this.finishStationProcessing(st, piece);
        }
      }

      // Position any waiting outBuffer piece at the conveyor end gate
      if (st.outBuffer.length > 0) {
        this.positionPieceAtSegmentEnd(st.outBuffer[0], st);
      }

      this.syncStationRuntimeCounts(st);
    }
  }

  private canAcceptPiece(st: InternalStation): boolean {
    if (st.runtime.state === 'ccp_hold' || st.downTimer > 0) return false;
    if (st.def.kind === 'continuous_dwell') {
      const cap = Math.max(4, st.def.capacityPcs ?? 16);
      if (st.activePieces.length >= cap) return false;
      const last = st.activePieces[st.activePieces.length - 1];
      return !last || last.progress >= 0.7 / cap;
    }
    return st.activePieces.length === 0;
  }

  private enterStation(st: InternalStation, piece: Piece, stageIndex: number): void {
    piece.stationId = st.def.id;
    piece.stage = stageIndex;
    piece.progress = 0;
    if (st.def.productIn) {
      piece.visualType = st.def.productIn;
    }
    const ccpId = st.def.ccpId ?? st.def.oprpId;
    piece.history.push({
      stationId: st.def.id,
      stationName: st.def.name,
      inSec: Number(this.simTimeSec.toFixed(1)),
      outSec: Number(this.simTimeSec.toFixed(1)),
      ccpId,
      status: piece.status,
    });
    if (piece.history.length > 22) {
      piece.history.shift();
    }
    st.activePieces.push(piece);
    this.updatePiecePosition(piece, st);
  }

  private finishStationProcessing(st: InternalStation, piece: Piece): void {
    if (st.def.productOut) {
      piece.visualType = st.def.productOut;
    }

    // Random tiny metal detector reject pulse (R15 / B10) to actuate 3D pneumatic reject arm
    if (
      st.def.machineType === 'metal_detector' &&
      piece.status === 'ok' &&
      this.simTimeSec > 0 &&
      this.rng() < METAL_DETECTOR_RANDOM_REJECT_PROB
    ) {
      piece.status = 'rejected';
      st.runtime.rejectCount += 1;
      this.lastRejectPulseSec[st.def.id] = Number(this.simTimeSec.toFixed(2));
    }

    const lastEv = piece.history[piece.history.length - 1];
    if (lastEv && lastEv.stationId === st.def.id) {
      lastEv.outSec = Number(this.simTimeSec.toFixed(1));
      if (lastEv.ccpId) {
        lastEv.ccpReading = this.formatCcpReading(lastEv.ccpId);
      }
      lastEv.status = piece.status;
    }
    st.runtime.processedCount += 1;
    st.outBuffer.push(piece);
    this.positionPieceAtSegmentEnd(piece, st);
  }

  private completePiece(line: 'roti' | 'bakpao' | 'filling', piece: Piece): void {
    this.removeActivePiece(piece.id);
    if (line === 'filling') {
      // Filling continuously supplies bakpao line buffer
      return;
    }

    const leadSec = Math.max(1, this.simTimeSec - piece.enteredAt);
    if (piece.status === 'ok') {
      if (line === 'roti') {
        this.rotiOutputCount += 1;
        this.rotiLeadTimeSum += leadSec;
        this.rotiLeadTimeSamples += 1;
      } else {
        this.bakpaoOutputCount += 1;
        this.bakpaoLeadTimeSum += leadSec;
        this.bakpaoLeadTimeSamples += 1;
      }
    }

    this.finishedPieces.push(piece);
    if (this.finishedPieces.length > MAX_FINISHED_PIECES) {
      this.finishedPieces.shift();
    }
  }

  private syncStationRuntimeCounts(st: InternalStation): void {
    const rt = st.runtime;
    rt.inBufferCount = st.activePieces.length;
    rt.outBufferCount = st.outBuffer.length;
    const elapsed = Math.max(0.1, this.simTimeSec);
    rt.utilization = Math.min(1, rt.runTimeSec / elapsed);
    rt.availability = Math.max(0, Math.min(1, 1 - rt.downTimeSec / elapsed));
    const idealTime = rt.processedCount * st.effectiveCycleSec;
    rt.performance =
      this.simTimeSec < 5
        ? 0.92
        : Math.max(0, Math.min(1, idealTime / Math.max(1, rt.runTimeSec + rt.blockedTimeSec + rt.starvedTimeSec)));
    const total = rt.processedCount + rt.rejectCount + rt.holdCount;
    rt.quality = total > 0 ? Math.max(0, Math.min(1, (rt.processedCount) / total)) : 1;
    rt.oee = Number((rt.availability * rt.performance * rt.quality).toFixed(3));
  }

  private positionPieceAtSegmentEnd(piece: Piece, fromStation: InternalStation): void {
    const seg = this.segmentsByFrom.get(fromStation.def.id);
    if (seg) {
      sampleSegmentInto(seg, 1, piece.position);
      piece.position[1] += getVisualYOffset(piece.visualType);
    } else {
      piece.position[0] = fromStation.def.position[0] + fromStation.def.size[0] * 0.45;
      piece.position[1] = 0.9 + getVisualYOffset(piece.visualType);
      piece.position[2] = fromStation.def.position[2];
    }
  }

  private updatePiecePosition(piece: Piece, st: InternalStation): void {
    const yOff = getVisualYOffset(piece.visualType);
    const outSeg = this.segmentsByFrom.get(st.def.id);

    if (piece.progress <= STATION_EXIT_PROGRESS || !outSeg) {
      const localT = Math.min(1, piece.progress / STATION_EXIT_PROGRESS);
      const inSeg = this.segmentsByTo.get(st.def.id);
      const cx = st.def.position[0];
      const cz = st.def.position[2];
      const halfL = st.def.size[0] * 0.42;

      let startX = cx - halfL;
      let startZ = cz;
      let endX = cx + halfL;
      let endZ = cz;

      if (inSeg) {
        const lastWp = inSeg.def.waypoints[inSeg.def.waypoints.length - 1];
        startX = lastWp[0];
        startZ = lastWp[2];
      }
      if (outSeg) {
        const firstWp = outSeg.def.waypoints[0];
        endX = firstWp[0];
        endZ = firstWp[2];
      }

      piece.position[0] = startX + (endX - startX) * localT;
      piece.position[1] = 0.9 + yOff;
      piece.position[2] = startZ + (endZ - startZ) * localT;
    } else {
      const segT = (piece.progress - STATION_EXIT_PROGRESS) / (1 - STATION_EXIT_PROGRESS);
      sampleSegmentInto(outSeg, segT, piece.position);
      piece.position[1] += yOff;
    }
  }

  private stepHaccpMonitoring(dt: number): void {
    this.haccpNoiseTimer += dt;
    if (this.haccpNoiseTimer >= 2.0) {
      this.haccpNoiseTimer = 0;
      for (const pt of HACCP_POINTS) {
        const entry = this.haccpLive[pt.id];
        const devActive = this.activeDeviations.some((d) => d.ccpId === pt.id);
        if (devActive) continue;

        let noiseScale = 0.35;
        if (pt.id === 'CCP-3') noiseScale = 0.03;
        else if (pt.id === 'OPRP-3') noiseScale = 2.0;
        else if (pt.id === 'CCP-2b') noiseScale = 0.18;

        const nextVal = sampleNormal(
          this.rng,
          pt.nominalValue,
          noiseScale,
          pt.limitMin !== undefined ? pt.limitMin + 0.15 : undefined,
          pt.limitMax !== undefined ? pt.limitMax - 0.05 : undefined
        );
        entry.value = Number(nextVal.toFixed(2));
        entry.status = 'ok';

        // Gently mirror live CCP reading onto primary station params
        const primaryStation = this.stationMap.get(pt.stationIds[0]);
        if (primaryStation) {
          if (pt.id === 'CCP-1' || pt.id === 'CCP-1b' || pt.id === 'CCP-2a' || pt.id === 'OPRP-2') {
            primaryStation.runtime.liveParams.suhuInti = entry.value;
          } else if (pt.id === 'CCP-2b') {
            primaryStation.runtime.liveParams.suhuAkhir = entry.value;
          } else if (pt.id === 'OPRP-1') {
            primaryStation.runtime.liveParams.suhu = entry.value;
          }
        }
      }
    }

    const currentMin = Math.floor(this.simTimeSec / 60);
    if (currentMin > this.lastHaccpSampleMin) {
      this.lastHaccpSampleMin = currentMin;
      for (const pt of HACCP_POINTS) {
        this.pushHaccpHistorySample(pt.id, this.haccpLive[pt.id].value);
      }
    }
  }

  private pushHaccpHistorySample(id: HaccpId, value: number): void {
    const entry = this.haccpLive[id];
    if (!entry) return;
    const timeMin = Number((this.simTimeSec / 60).toFixed(1));
    entry.history.push({ timeMin, value: Number(value.toFixed(2)) });
    if (entry.history.length > MAX_HISTORY_POINTS) {
      entry.history.shift();
    }
  }

  private refreshYamazumiAndBottlenecks(): void {
    const { rotiBottleneckId, bakpaoBottleneckId } = computeYamazumi(
      this.runtimeRecord,
      this.scenario,
      this.operatorOverrides,
      this.cycleTimeOverrides,
      this.demandRoti,
      this.demandBakpao
    );
    for (const st of this.stationMap.values()) {
      st.runtime.isBottleneck =
        st.def.id === rotiBottleneckId || st.def.id === bakpaoBottleneckId;
    }
  }

  private buildCurrentKpis() {
    const { entries: yamazumi, rotiBottleneckId, bakpaoBottleneckId } = computeYamazumi(
      this.runtimeRecord,
      this.scenario,
      this.operatorOverrides,
      this.cycleTimeOverrides,
      this.demandRoti,
      this.demandBakpao
    );

    const rotiCounts = this.countLineWipAndQuality('roti', ROTI_STATION_ORDER);
    const bakpaoCounts = this.countLineWipAndQuality('bakpao', BAKPAO_STATION_ORDER);

    const rotiAvgLead =
      this.rotiLeadTimeSamples > 0 ? this.rotiLeadTimeSum / this.rotiLeadTimeSamples : 185;
    const bakpaoAvgLead =
      this.bakpaoLeadTimeSamples > 0 ? this.bakpaoLeadTimeSum / this.bakpaoLeadTimeSamples : 240;

    const rotiKpi = computeLineKpi(
      'roti',
      ROTI_STATION_ORDER,
      this.runtimeRecord,
      this.rotiOutputCount,
      rotiCounts.wip,
      rotiAvgLead,
      rotiCounts.rejects,
      rotiCounts.holds,
      this.simTimeSec,
      this.scenario,
      rotiBottleneckId,
      this.demandRoti
    );
    const bakpaoKpi = computeLineKpi(
      'bakpao',
      BAKPAO_STATION_ORDER,
      this.runtimeRecord,
      this.bakpaoOutputCount,
      bakpaoCounts.wip,
      bakpaoAvgLead,
      bakpaoCounts.rejects,
      bakpaoCounts.holds,
      this.simTimeSec,
      this.scenario,
      bakpaoBottleneckId,
      this.demandBakpao
    );

    const kpi = computeKpiSnapshot(rotiKpi, bakpaoKpi, this.runtimeRecord);
    return { yamazumi, rotiKpi, bakpaoKpi, kpi };
  }

  private seedInitialHistoryPoint(): void {
    const { kpi } = this.buildCurrentKpis();
    const rotiNominalHr = Number(((3600 / Math.max(0.5, kpi.roti.taktSec)) * 0.92).toFixed(1));
    const bakpaoNominalHr = Number(((3600 / Math.max(0.5, kpi.bakpao.taktSec)) * 0.92).toFixed(1));
    this.historySeries = [
      {
        timeSec: 0,
        rotiThroughputHr: rotiNominalHr,
        bakpaoThroughputHr: bakpaoNominalHr,
        totalWip: kpi.totalWip,
        globalOee: kpi.globalOee,
      },
    ];
    this.lastSeriesSampleSec = 0;
  }

  private pushSimHistoryPoint(): void {
    const { kpi } = this.buildCurrentKpis();
    this.historySeries.push({
      timeSec: Number(this.simTimeSec.toFixed(1)),
      rotiThroughputHr: kpi.roti.throughputPerHour,
      bakpaoThroughputHr: kpi.bakpao.throughputPerHour,
      totalWip: kpi.totalWip,
      globalOee: kpi.globalOee,
    });
    if (this.historySeries.length > MAX_SIM_HISTORY_POINTS) {
      this.historySeries.shift();
    }
  }

  private countLineWipAndQuality(line: 'roti' | 'bakpao', order: string[]): {
    wip: number;
    rejects: number;
    holds: number;
  } {
    let wip = 0;
    let rejects = 0;
    let holds = 0;
    for (const id of order) {
      const st = this.stationMap.get(id);
      if (!st) continue;
      wip += st.activePieces.length + st.outBuffer.length;
      rejects += st.runtime.rejectCount;
      holds += st.runtime.holdCount;
    }
    // Include active line holds
    void line;
    return { wip, rejects, holds };
  }

  private computeLogisticsSnapshot(): LogisticsSnapshot {
    const rotiTakt = getLineTaktSec('roti', this.scenario, this.demandRoti);
    const bakpaoTakt = getLineTaktSec('bakpao', this.scenario, this.demandBakpao);
    const rmConsumedKg = Number(
      (
        (this.rotiOutputCount * (SHIFT_DEFAULTS.rotiWeightGram / 1000) +
          this.bakpaoOutputCount * (SHIFT_DEFAULTS.bakpaoWeightGram / 1000)) *
        LOGISTICS_PHYSICS.processLossFactor
      ).toFixed(1)
    );
    const rmPalletsUsed = Number((rmConsumedKg / LOGISTICS_PHYSICS.rmKgPerPallet).toFixed(2));
    const fgCartonsRoti = Math.floor(this.rotiOutputCount / LOGISTICS_PHYSICS.rotiPcsPerCarton);
    const fgCartonsBakpao = Math.floor(
      this.bakpaoOutputCount / LOGISTICS_PHYSICS.bakpaoPcsPerCarton
    );
    const fgPalletsRoti = Number((fgCartonsRoti / LOGISTICS_PHYSICS.cartonsPerPallet).toFixed(2));
    const fgPalletsBakpao = Number(
      (fgCartonsBakpao / LOGISTICS_PHYSICS.cartonsPerPallet).toFixed(2)
    );
    const rotiBeltSpeedMps = Number(
      (LOGISTICS_PHYSICS.rotiPiecePitchM / Math.max(0.4, rotiTakt)).toFixed(3)
    );
    const bakpaoBeltSpeedMps = Number(
      (LOGISTICS_PHYSICS.bakpaoPiecePitchM / Math.max(0.4, bakpaoTakt)).toFixed(3)
    );
    const truckTime = getVisualTruckTime();
    const rmState = evalRmTruckState(truckTime);
    const fgState = evalFgTruckState(truckTime);
    const rmTrucksReceived = Math.max(
      1,
      Math.floor((this.simTimeSec + 164) / RM_TRUCK_CYCLE_SEC)
    );
    const fgTrucksDispatched = Math.max(
      0,
      Math.floor((this.simTimeSec + 55) / FG_TRUCK_CYCLE_SEC)
    );

    return {
      rmConsumedKg,
      rmPalletsUsed,
      fgCartonsRoti,
      fgCartonsBakpao,
      fgPalletsRoti,
      fgPalletsBakpao,
      rotiBeltSpeedMps,
      bakpaoBeltSpeedMps,
      rmTrucksReceived,
      fgTrucksDispatched,
      rmTruckPhase: rmState.phaseLabel,
      fgTruckPhase: fgState.phaseLabel,
    };
  }

  /**
   * Builds a safe snapshot for React UI (called throttled at ~6 Hz from InstancedProducts).
   */
  public getSnapshot(): SimSnapshot {
    const { yamazumi, rotiKpi, bakpaoKpi, kpi } = this.buildCurrentKpis();
    const rates = computeInstantUtilities(this.runtimeRecord);
    const utilities = buildUtilityTelemetry(rates, this.powerKwh, this.steamKgTotal, this.waterLTotal);
    const financials = computeFinancialSnapshot(rotiKpi, bakpaoKpi);
    const bottleneckAdvice = computeBottleneckAdvice(yamazumi);
    const logistics = this.computeLogisticsSnapshot();

    // Clone station runtime map cleanly for Zustand shallow subscribers
    const stationsSnapshot: Record<string, StationRuntime> = {};
    for (const st of STATIONS) {
      const rt = this.runtimeRecord[st.id];
      if (!rt) continue;
      stationsSnapshot[st.id] = {
        ...rt,
        liveParams: { ...rt.liveParams },
      };
    }

    const haccpSnapshot = {} as SimSnapshot['haccpLive'];
    for (const pt of HACCP_POINTS) {
      const entry = this.haccpLive[pt.id];
      haccpSnapshot[pt.id] = {
        value: entry.value,
        unit: entry.unit,
        status: entry.status,
        note: entry.note,
        history: [...entry.history],
      };
    }

    const andonActive = this.activeDeviations.length > 0;
    const andonMessage = andonActive
      ? DEVIATION_META[this.activeDeviations[0].type].alarmMessage
      : '';

    return {
      simTimeSec: this.simTimeSec,
      scenario: this.scenario,
      running: this.running,
      stations: stationsSnapshot,
      pieces: [], // InstancedProducts reads directly from getActivePieces() to avoid GC churn
      finishedPieces: this.finishedPieces.slice(-30).reverse(),
      kpi,
      yamazumi,
      haccpLive: haccpSnapshot,
      andonActive,
      andonMessage,
      lastUpdatedAt: Date.now(),
      utilities,
      financials,
      historySeries: this.historySeries.map((pt) => ({ ...pt })),
      bottleneckAdvice,
      logistics,
      lastRejectPulseSec: { ...this.lastRejectPulseSec },
    };
  }

  public getStationState(stationId: string): StationState | null {
    return this.runtimeRecord[stationId]?.state ?? null;
  }
}
