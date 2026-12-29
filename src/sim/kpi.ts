import { ECONOMICS_DEFAULTS, SHIFT_DEFAULTS } from '../config/constants';
import { BAKPAO_STATION_ORDER, ROTI_STATION_ORDER } from '../config/routes';
import { STATION_BY_ID, STATIONS } from '../config/stations';
import type {
  BottleneckAdvice,
  FinancialSnapshot,
  KpiSnapshot,
  LineKpi,
  MachineType,
  SimScenario,
  Station,
  StationRuntime,
  UtilityTelemetry,
  YamazumiEntry,
} from '../types';

function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return val < 0 ? 0 : val > 1 ? 1 : val;
}

export function getLineTargetShiftPcs(
  line: 'roti' | 'bakpao',
  scenario: SimScenario,
  demandOverride?: number
): number {
  const defaultDemand =
    line === 'roti' ? SHIFT_DEFAULTS.rotiDemandPerShift : SHIFT_DEFAULTS.bakpaoDemandPerShift;
  const base =
    demandOverride !== undefined && Number.isFinite(demandOverride) && demandOverride > 0
      ? demandOverride
      : defaultDemand;
  return scenario === 'demand_plus_20' ? Math.round(base * 1.2) : Math.round(base);
}

export function getLineTaktSec(
  line: 'roti' | 'bakpao',
  scenario: SimScenario,
  demandOverride?: number
): number {
  const effectiveDemand = Math.max(1, getLineTargetShiftPcs(line, scenario, demandOverride));
  return SHIFT_DEFAULTS.availableSec / effectiveDemand;
}

/**
 * Returns base single-piece equivalent cycle time in seconds for a station
 * (for batch stations, batchTimeSec / batchSize).
 */
export function getBaseStationCycleSec(station: Station): number {
  if (station.kind === 'batch') {
    const size = Math.max(1, station.batchSize ?? 1);
    const time = station.batchTimeSec ?? 60;
    return time / size;
  }
  return Math.max(0.5, station.cycleTimeSec ?? 2.0);
}

/**
 * Computes effective single-piece cycle time accounting for operator overrides
 * and cycle time overrides.
 */
export function getEffectiveStationCycleSec(
  station: Station,
  operatorOverrides: Record<string, number>,
  cycleTimeOverrides: Record<string, number>
): { effectiveCycleSec: number; activeOperators: number } {
  const rawBase =
    cycleTimeOverrides[station.id] !== undefined
      ? Math.max(0.5, cycleTimeOverrides[station.id])
      : getBaseStationCycleSec(station);

  const activeOperators =
    operatorOverrides[station.id] !== undefined
      ? Math.max(0, Math.round(operatorOverrides[station.id]))
      : station.operators;

  let factor = 1.0;
  if (station.operators > 0 && activeOperators !== station.operators) {
    if (activeOperators === 0) {
      factor = 3.0; // severely impaired manual station with 0 operators
    } else if (activeOperators > station.operators) {
      // Diminishing speed improvement when adding extra hands
      factor = Math.max(0.55, Math.pow(station.operators / activeOperators, 0.45));
    } else {
      // Noticeable slowdown when understaffed
      factor = Math.min(2.8, Math.pow(station.operators / activeOperators, 0.85));
    }
  }

  return {
    effectiveCycleSec: Number(Math.max(0.4, rawBase * factor).toFixed(3)),
    activeOperators,
  };
}

export function computeYamazumi(
  stations: Record<string, StationRuntime>,
  scenario: SimScenario,
  operatorOverrides: Record<string, number>,
  cycleTimeOverrides: Record<string, number>,
  demandRoti?: number,
  demandBakpao?: number
): {
  entries: YamazumiEntry[];
  rotiBottleneckId: string | null;
  bakpaoBottleneckId: string | null;
} {
  const entries: YamazumiEntry[] = [];

  const processLine = (
    line: 'roti' | 'bakpao',
    order: string[],
    demandOverride?: number
  ): string | null => {
    const taktSec = getLineTaktSec(line, scenario, demandOverride);
    let maxCycle = -1;
    let bottleneckId: string | null = null;

    for (const stationId of order) {
      const station = STATION_BY_ID[stationId];
      if (!station) continue;
      const runtime = stations[stationId];
      const baseCycle = getBaseStationCycleSec(station);
      const { effectiveCycleSec, activeOperators } = getEffectiveStationCycleSec(
        station,
        operatorOverrides,
        cycleTimeOverrides
      );
      if (effectiveCycleSec > maxCycle) {
        maxCycle = effectiveCycleSec;
        bottleneckId = stationId;
      }

      entries.push({
        stationId,
        name: station.name,
        line,
        cycleTimeSec: Number(baseCycle.toFixed(2)),
        taktSec: Number(taktSec.toFixed(2)),
        effectiveCycleSec: Number(effectiveCycleSec.toFixed(2)),
        operators: activeOperators,
        utilization: runtime ? Number(clamp01(runtime.utilization).toFixed(3)) : 0,
        isBottleneck: false,
        overTakt: effectiveCycleSec > taktSec + 0.001,
        kind: station.kind,
      });
    }

    if (bottleneckId) {
      for (const entry of entries) {
        if (entry.stationId === bottleneckId) {
          entry.isBottleneck = true;
        }
      }
    }
    return bottleneckId;
  };

  const rotiBottleneckId = processLine('roti', ROTI_STATION_ORDER, demandRoti);
  const bakpaoBottleneckId = processLine('bakpao', BAKPAO_STATION_ORDER, demandBakpao);

  return { entries, rotiBottleneckId, bakpaoBottleneckId };
}

export function computeLineKpi(
  line: 'roti' | 'bakpao',
  order: string[],
  stations: Record<string, StationRuntime>,
  outputPcs: number,
  wipTotal: number,
  avgLeadTimeSec: number,
  rejectCount: number,
  holdCount: number,
  simTimeSec: number,
  scenario: SimScenario,
  bottleneckStationId: string | null,
  demandOverride?: number
): LineKpi {
  const taktSec = getLineTaktSec(line, scenario, demandOverride);
  const targetShiftPcs = getLineTargetShiftPcs(line, scenario, demandOverride);
  const elapsed = Math.max(1, simTimeSec);

  const throughputPerHour =
    simTimeSec >= 1 ? (outputPcs / elapsed) * 3600 : 0;
  const idealRatePerHour = 3600 / taktSec;

  // Aggregate line availability from worst/mean downtime ratio across stations in line
  let sumAvail = 0;
  let minAvail = 1;
  let count = 0;
  for (const id of order) {
    const rt = stations[id];
    if (!rt) continue;
    const avail = clamp01(1 - rt.downTimeSec / elapsed);
    sumAvail += avail;
    if (avail < minAvail) minAvail = avail;
    count++;
  }
  const meanAvail = count > 0 ? sumAvail / count : 1;
  const availability = clamp01(meanAvail * 0.45 + minAvail * 0.55);

  // Performance relative to target rate during available uptime
  const availableRunHours = Math.max(1 / 3600, (elapsed * Math.max(0.05, availability)) / 3600);
  const observedRateDuringUptime = simTimeSec >= 5 ? outputPcs / availableRunHours : idealRatePerHour * 0.92;
  const performance = clamp01(
    simTimeSec < 5 ? 0.92 : observedRateDuringUptime / Math.max(1, idealRatePerHour)
  );

  // Quality based on good outputs vs total produced (good + rejects + holds)
  const totalEvaluated = outputPcs + rejectCount + holdCount;
  const quality = totalEvaluated > 0 ? clamp01(outputPcs / totalEvaluated) : 1;

  const oee = clamp01(availability * performance * quality);

  return {
    line,
    targetShiftPcs,
    outputPcs,
    throughputPerHour: Number(throughputPerHour.toFixed(1)),
    avgLeadTimeSec: Number((Number.isFinite(avgLeadTimeSec) ? avgLeadTimeSec : 0).toFixed(1)),
    wipTotal,
    rejectCount,
    holdCount,
    taktSec: Number(taktSec.toFixed(2)),
    availability: Number(availability.toFixed(3)),
    performance: Number(performance.toFixed(3)),
    quality: Number(quality.toFixed(3)),
    oee: Number(oee.toFixed(3)),
    bottleneckStationId,
  };
}

export function computeKpiSnapshot(
  roti: LineKpi,
  bakpao: LineKpi,
  stations: Record<string, StationRuntime>
): KpiSnapshot {
  let totalWeightedUtil = 0;
  let totalOps = 0;

  for (const id of Object.keys(stations)) {
    const rt = stations[id];
    const ops = rt.activeOperatorCount;
    if (ops > 0) {
      totalWeightedUtil += clamp01(rt.utilization) * ops;
      totalOps += ops;
    }
  }

  const operatorUtilization = totalOps > 0 ? clamp01(totalWeightedUtil / totalOps) : 0;
  const globalOee = clamp01((roti.oee * 2 + bakpao.oee) / 3);
  const bottleneckStationId =
    roti.oee <= bakpao.oee ? roti.bottleneckStationId : bakpao.bottleneckStationId;

  return {
    roti,
    bakpao,
    totalOutputPcs: roti.outputPcs + bakpao.outputPcs,
    totalWip: roti.wipTotal + bakpao.wipTotal,
    totalRejects: roti.rejectCount + bakpao.rejectCount,
    totalHolds: roti.holdCount + bakpao.holdCount,
    operatorUtilization: Number(operatorUtilization.toFixed(3)),
    globalOee: Number(globalOee.toFixed(3)),
    bottleneckStationId,
  };
}

const MACHINE_KW_RATED: Partial<Record<MachineType, number>> = {
  tunnel_oven: 62,
  spiral_mixer: 18,
  blast_freezer: 42,
  blast_chiller: 24,
  final_proofer: 12,
  bakpao_proofer: 11,
  tunnel_steamer: 14,
  jacketed_kettle: 8,
  spiral_cooler: 11,
  cooling_conveyor: 6,
  hffs: 7.5,
  slicer: 5.5,
  encruster: 6.5,
  dough_sheeter: 5.0,
  divider: 5.5,
  rounder: 4.5,
  moulder: 5.0,
  inter_proofer: 4.0,
  depanner: 4.5,
  metal_detector: 2.0,
  checkweigher: 1.8,
};

function stateLoadFactor(state: StationRuntime['state'] | undefined): number {
  if (!state) return 0.25;
  if (state === 'running') return 1.0;
  if (state === 'down' || state === 'ccp_hold') return 0.08;
  if (state === 'cleaning') return 0.35;
  return 0.32; // idle / starved / blocked
}

export interface InstantUtilityRates {
  powerKw: number;
  steamKgPerHr: number;
  waterLPerHr: number;
  refrigerationKw: number;
}

export function computeInstantUtilities(
  stations: Record<string, StationRuntime>
): InstantUtilityRates {
  // Base HVAC/AHU positive-pressure, lighting, compressed air, controls
  let nonRefPowerKw = 38.0;
  // Cold rooms (RM cold room + FG freezer storage + chiller plant) base load
  let refrigerationKw = 32.0;
  // Boiler standby header losses
  let steamKgPerHr = 18.0;
  // Sanitation, handwash, general plant water baseline
  let waterLPerHr = 85.0;

  for (const def of STATIONS) {
    const rt = stations[def.id];
    const factor = stateLoadFactor(rt?.state);
    const ratedKw = MACHINE_KW_RATED[def.machineType] ?? 2.2;

    if (def.machineType === 'blast_freezer' || def.machineType === 'blast_chiller') {
      refrigerationKw += ratedKw * factor;
    } else {
      nonRefPowerKw += ratedKw * factor;
    }

    if (def.machineType === 'tunnel_steamer') {
      steamKgPerHr += 165 * factor;
    } else if (def.machineType === 'jacketed_kettle') {
      steamKgPerHr += 68 * factor;
      waterLPerHr += 45 * factor;
    } else if (def.machineType === 'final_proofer' || def.machineType === 'bakpao_proofer') {
      steamKgPerHr += 22 * factor;
    } else if (def.machineType === 'spiral_mixer') {
      waterLPerHr += (def.line === 'roti' ? 110 : 65) * factor;
    }
  }

  // Boiler feedwater makeup proportional to steam generation
  waterLPerHr += steamKgPerHr * 1.05;
  const powerKw = nonRefPowerKw + refrigerationKw;

  return {
    powerKw: Number(powerKw.toFixed(1)),
    steamKgPerHr: Number(steamKgPerHr.toFixed(1)),
    waterLPerHr: Number(waterLPerHr.toFixed(1)),
    refrigerationKw: Number(refrigerationKw.toFixed(1)),
  };
}

export function buildUtilityTelemetry(
  rates: InstantUtilityRates,
  powerKwh: number,
  steamKgTotal: number,
  waterLTotal: number
): UtilityTelemetry {
  return {
    powerKw: rates.powerKw,
    powerKwh: Number(Math.max(0, powerKwh).toFixed(2)),
    steamKgPerHr: rates.steamKgPerHr,
    steamKgTotal: Number(Math.max(0, steamKgTotal).toFixed(1)),
    waterLPerHr: rates.waterLPerHr,
    waterLTotal: Number(Math.max(0, waterLTotal).toFixed(1)),
    refrigerationKw: rates.refrigerationKw,
  };
}

export function computeFinancialSnapshot(
  roti: LineKpi,
  bakpao: LineKpi
): FinancialSnapshot {
  const revenueIdr =
    roti.outputPcs * ECONOMICS_DEFAULTS.unitPriceRotiIdr +
    bakpao.outputPcs * ECONOMICS_DEFAULTS.unitPriceBakpaoIdr;
  const scrapLossIdr =
    roti.rejectCount * ECONOMICS_DEFAULTS.unitCogsRotiIdr +
    bakpao.rejectCount * ECONOMICS_DEFAULTS.unitCogsBakpaoIdr;
  const holdValueIdr =
    roti.holdCount * ECONOMICS_DEFAULTS.unitPriceRotiIdr +
    bakpao.holdCount * ECONOMICS_DEFAULTS.unitPriceBakpaoIdr;
  const netOutputValueIdr = revenueIdr - scrapLossIdr;

  return {
    revenueIdr: Math.round(revenueIdr),
    scrapLossIdr: Math.round(scrapLossIdr),
    holdValueIdr: Math.round(holdValueIdr),
    netOutputValueIdr: Math.round(netOutputValueIdr),
    unitPriceRotiIdr: ECONOMICS_DEFAULTS.unitPriceRotiIdr,
    unitPriceBakpaoIdr: ECONOMICS_DEFAULTS.unitPriceBakpaoIdr,
  };
}

export function computeBottleneckAdvice(yamazumi: YamazumiEntry[]): BottleneckAdvice[] {
  const advice: BottleneckAdvice[] = [];
  const lines: Array<'roti' | 'bakpao'> = ['roti', 'bakpao'];

  for (const line of lines) {
    let highest: YamazumiEntry | null = null;
    for (const entry of yamazumi) {
      if (entry.line !== line) continue;
      if (!highest || entry.effectiveCycleSec > highest.effectiveCycleSec) {
        highest = entry;
      }
    }
    if (!highest) continue;

    const ct = highest.effectiveCycleSec;
    const takt = highest.taktSec;
    const lineLabel = line === 'roti' ? 'Roti' : 'Bakpao';

    let severity: BottleneckAdvice['severity'] = 'ok';
    let recommendation: string;

    if (ct > takt + 0.001) {
      severity = 'critical';
      recommendation = `Stasiun ${highest.name} (${ct.toFixed(1)} dtk) melampaui takt (${takt.toFixed(1)} dtk). Tambah 1 operator atau turunkan cycle time di panel Detail Mesin.`;
    } else if (ct > takt * 0.92) {
      severity = 'warning';
      recommendation = `Stasiun ${highest.name} (${ct.toFixed(1)} dtk) mendekati batas takt (${takt.toFixed(1)} dtk, margin <8%). Pantau antrean WIP dan siapkan operator cadangan.`;
    } else {
      severity = 'ok';
      recommendation = `Lini ${lineLabel} seimbang di bawah takt. Stasiun tertinggi ${highest.name} (${ct.toFixed(1)} dtk vs takt ${takt.toFixed(1)} dtk) memiliki kapasitas aman.`;
    }

    advice.push({
      line,
      stationId: highest.stationId,
      stationName: highest.name,
      cycleTimeSec: Number(ct.toFixed(2)),
      taktSec: Number(takt.toFixed(2)),
      severity,
      recommendation,
    });
  }

  return advice;
}
