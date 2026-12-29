import { FIVE_S_CONFIG } from '../config/fiveS';
import { HACCP_POINTS } from '../config/haccp';
import type { DeviationEvent, SimSnapshot } from '../types';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function row(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map(escapeCsvCell).join(',');
}

function formatSimTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function buildShiftReportCsv(
  snapshot: SimSnapshot,
  deviationLog: DeviationEvent[],
  auditScores: Record<string, number>,
  demandRoti: number,
  demandBakpao: number
): string {
  const lines: string[] = [];
  const { kpi, utilities, financials, bottleneckAdvice, yamazumi, haccpLive } = snapshot;

  // 1. Shift Summary
  lines.push(row(['LAPORAN SHIFT PABRIK ROTI & BAKPAO (DIGITAL TWIN 3D)']));
  lines.push(row(['Diekspor Pada', new Date().toISOString()]));
  lines.push(row(['Waktu Simulasi', formatSimTime(snapshot.simTimeSec), `${snapshot.simTimeSec.toFixed(1)} dtk`]));
  lines.push(row(['Skenario Aktif', snapshot.scenario]));
  lines.push('');

  lines.push(row(['=== RINGKASAN KPI PRODUKSI ===']));
  lines.push(row(['Metrik', 'Lini Roti', 'Lini Bakpao', 'Total / Global']));
  lines.push(row(['Demand Dasar Shift (pcs)', demandRoti, demandBakpao, demandRoti + demandBakpao]));
  lines.push(row(['Target Efektif Shift (pcs)', kpi.roti.targetShiftPcs, kpi.bakpao.targetShiftPcs, kpi.roti.targetShiftPcs + kpi.bakpao.targetShiftPcs]));
  lines.push(row(['Output OK (pcs)', kpi.roti.outputPcs, kpi.bakpao.outputPcs, kpi.totalOutputPcs]));
  lines.push(row(['Throughput (pcs/jam)', kpi.roti.throughputPerHour, kpi.bakpao.throughputPerHour, Number((kpi.roti.throughputPerHour + kpi.bakpao.throughputPerHour).toFixed(1))]));
  lines.push(row(['Takt Time (dtk/pcs)', kpi.roti.taktSec, kpi.bakpao.taktSec, '-']));
  lines.push(row(['Rata-rata Lead Time (dtk)', kpi.roti.avgLeadTimeSec, kpi.bakpao.avgLeadTimeSec, '-']));
  lines.push(row(['Total WIP (pcs)', kpi.roti.wipTotal, kpi.bakpao.wipTotal, kpi.totalWip]));
  lines.push(row(['Reject (pcs)', kpi.roti.rejectCount, kpi.bakpao.rejectCount, kpi.totalRejects]));
  lines.push(row(['Hold CCP (pcs)', kpi.roti.holdCount, kpi.bakpao.holdCount, kpi.totalHolds]));
  lines.push(row(['OEE (%)', Number((kpi.roti.oee * 100).toFixed(1)), Number((kpi.bakpao.oee * 100).toFixed(1)), Number((kpi.globalOee * 100).toFixed(1))]));
  lines.push(row(['Utilisasi Operator (%)', '-', '-', Number((kpi.operatorUtilization * 100).toFixed(1))]));
  lines.push('');

  // 2. Utilities & Financials
  lines.push(row(['=== UTILITAS & FINANSIAL (COPQ) ===']));
  if (utilities) {
    lines.push(row(['Daya Listrik Aktif (kW)', utilities.powerKw, 'Total Energi (kWh)', utilities.powerKwh]));
    lines.push(row(['Laju Steam Boiler (kg/jam)', utilities.steamKgPerHr, 'Total Steam (kg)', utilities.steamKgTotal]));
    lines.push(row(['Konsumsi Air (L/jam)', utilities.waterLPerHr, 'Total Air (L)', utilities.waterLTotal]));
    lines.push(row(['Beban Refrigerasi (kW)', utilities.refrigerationKw, '', '']));
  }
  if (financials) {
    lines.push(row(['Nilai Penjualan OK (Rp)', financials.revenueIdr, 'Kerugian Scrap / COPQ (Rp)', financials.scrapLossIdr]));
    lines.push(row(['Nilai Produk Hold (Rp)', financials.holdValueIdr, 'Nilai Output Bersih (Rp)', financials.netOutputValueIdr]));
  }
  lines.push('');

  // 3. Yamazumi & Bottleneck Summary
  lines.push(row(['=== ANALISIS BOTTLENECK & YAMAZUMI ===']));
  if (bottleneckAdvice && bottleneckAdvice.length > 0) {
    lines.push(row(['Lini', 'Stasiun Bottleneck', 'Cycle Time (dtk)', 'Takt (dtk)', 'Severity', 'Rekomendasi']));
    for (const adv of bottleneckAdvice) {
      lines.push(row([adv.line, `${adv.stationId} - ${adv.stationName}`, adv.cycleTimeSec, adv.taktSec, adv.severity, adv.recommendation]));
    }
    lines.push('');
  }
  lines.push(row(['Stasiun', 'Nama', 'Lini', 'Base CT (dtk)', 'Effective CT (dtk)', 'Takt (dtk)', 'Operator', 'Utilisasi (%)', 'Bottleneck', 'Over Takt']));
  for (const y of yamazumi) {
    lines.push(row([
      y.stationId,
      y.name,
      y.line,
      y.cycleTimeSec,
      y.effectiveCycleSec,
      y.taktSec,
      y.operators,
      Number((y.utilization * 100).toFixed(1)),
      y.isBottleneck ? 'YA' : 'TIDAK',
      y.overTakt ? 'YA' : 'TIDAK',
    ]));
  }
  lines.push('');

  // 4. CCP / OPRP Live Status
  lines.push(row(['=== STATUS LIVE HACCP (CCP / OPRP) ===']));
  lines.push(row(['ID', 'Jenis', 'Tahap', 'Nilai Aktual', 'Satuan', 'Batas Kritis', 'Status', 'Catatan']));
  for (const pt of HACCP_POINTS) {
    const live = haccpLive[pt.id];
    lines.push(row([
      pt.id,
      pt.kind,
      pt.stage,
      live ? live.value : pt.nominalValue,
      pt.unit,
      pt.criticalLimit,
      live ? live.status.toUpperCase() : 'OK',
      live?.note ?? '',
    ]));
  }
  lines.push('');

  // 5. Deviation Log
  lines.push(row(['=== LOG DEVIASI HACCP ===']));
  lines.push(row(['ID', 'CCP', 'Stasiun', 'Judul', 'Nilai', 'Batas Kritis', 'Mulai (dtk)', 'Selesai (dtk)', 'Hold (pcs)', 'Status', 'Tindakan Korektif']));
  if (deviationLog.length === 0) {
    lines.push(row(['Tidak ada deviasi tercatat pada shift ini.']));
  } else {
    for (const dev of deviationLog) {
      lines.push(row([
        dev.id,
        dev.ccpId,
        dev.stationId,
        dev.title,
        dev.valueText,
        dev.limitText,
        dev.startedAtSec,
        dev.resolvedAtSec ?? '-',
        dev.heldCount,
        dev.active ? 'AKTIF' : 'SELESAI',
        dev.correctiveAction,
      ]));
    }
  }
  lines.push('');

  // 6. 5S Audit Score
  lines.push(row(['=== SKOR AUDIT 5S ===']));
  lines.push(row(['Area Audit', 'Kriteria Dinilai', 'Total Kriteria', 'Skor Diperoleh', 'Skor Maksimal', 'Persentase (%)']));
  let totalScore = 0;
  let totalMax = 0;
  let totalRated = 0;
  let totalCriteria = 0;
  for (const area of FIVE_S_CONFIG.auditAreas) {
    let areaScore = 0;
    let areaRated = 0;
    const areaMax = area.criteria.length * 4;
    for (const c of area.criteria) {
      if (auditScores[c.id] !== undefined) {
        areaScore += auditScores[c.id];
        areaRated += 1;
      }
    }
    totalScore += areaScore;
    totalMax += areaMax;
    totalRated += areaRated;
    totalCriteria += area.criteria.length;
    const pct = areaMax > 0 ? Number(((areaScore / areaMax) * 100).toFixed(1)) : 0;
    lines.push(row([area.name, areaRated, area.criteria.length, areaScore, areaMax, pct]));
  }
  const totalPct = totalMax > 0 ? Number(((totalScore / totalMax) * 100).toFixed(1)) : 0;
  lines.push(row(['TOTAL AUDIT 5S', totalRated, totalCriteria, totalScore, totalMax, totalPct]));

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function exportShiftReportCsv(
  snapshot: SimSnapshot,
  deviationLog: DeviationEvent[],
  auditScores: Record<string, number>,
  demandRoti: number,
  demandBakpao: number
): void {
  const csv = buildShiftReportCsv(snapshot, deviationLog, auditScores, demandRoti, demandBakpao);
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'laporan-shift-pabrik-roti-bakpao.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
