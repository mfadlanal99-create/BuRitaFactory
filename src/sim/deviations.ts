import type { DeviationEvent, DeviationType, HaccpId } from '../types';

export interface DeviationMeta {
  type: DeviationType;
  ccpId: HaccpId;
  defaultStationId: string;
  title: string;
  limitText: string;
  correctiveAction: string;
  alarmMessage: string;
}

export const DEVIATION_META: Record<DeviationType, DeviationMeta> = {
  oven_temp_drop: {
    type: 'oven_temp_drop',
    ccpId: 'CCP-1',
    defaultStationId: 'R10',
    title: 'Penurunan Suhu Inti Tunnel Oven',
    limitText: 'Suhu inti roti ≥ 92 °C',
    correctiveAction:
      'Jidoka STOP R10, tahan (HOLD) semua roti sejak pemeriksaan OK terakhir, evaluasi burner & kecepatan belt, panggang ulang atau musnahkan.',
    alarmMessage: 'ALARM CCP-1: Suhu inti Tunnel Oven R10 turun di bawah 92 °C!',
  },
  steam_pressure_drop: {
    type: 'steam_pressure_drop',
    ccpId: 'CCP-1b',
    defaultStationId: 'B7',
    title: 'Penurunan Tekanan Steam / Suhu Kukus',
    limitText: 'Suhu inti bakpao ≥ 85 °C & steam ≥ 1,2 bar',
    correctiveAction:
      'Jidoka STOP B7, tahan (HOLD) seluruh bakpao sejak uji OK terakhir, periksa boiler/steam trap, kukus ulang atau musnahkan.',
    alarmMessage: 'ALARM CCP-1b: Tekanan steam / suhu inti Steamer B7 < 85 °C!',
  },
  metal_contamination: {
    type: 'metal_contamination',
    ccpId: 'CCP-3',
    defaultStationId: 'R15',
    title: 'Deteksi Kontaminan Logam (CCP-3)',
    limitText: 'Fe ≤ 1,5 mm / Non-Fe ≤ 2,0 mm / SUS ≤ 2,5 mm',
    correctiveAction:
      'Jidoka STOP lini, buang unit terkontaminasi ke reject bin merah terkunci, HOLD produk sejak verifikasi OK terakhir, inspeksi sumber logam.',
    alarmMessage: 'ALARM CCP-3: Serpihan logam terdeteksi pada Metal Detector!',
  },
  filling_cooling_fail: {
    type: 'filling_cooling_fail',
    ccpId: 'CCP-2b',
    defaultStationId: 'F3',
    title: 'Gagal Pendinginan Cepat Filling (Blast Chiller)',
    limitText: '60→21 °C ≤ 2,0 jam; 21→5 °C ≤ 4,0 jam',
    correctiveAction:
      'Jidoka STOP F3, tahan (HOLD) & musnahkan batch filling terdampak (risiko spora B. cereus / C. perfringens), cek unit chiller.',
    alarmMessage: 'ALARM CCP-2b: Pendinginan Blast Chiller F3 melewati batas kritis!',
  },
};

export function createDeviationEvent(
  id: string,
  type: DeviationType,
  stationId: string,
  valueText: string,
  startedAtSec: number,
  affectedPieceIds: string[]
): DeviationEvent {
  const meta = DEVIATION_META[type];
  return {
    id,
    type,
    ccpId: meta.ccpId,
    stationId,
    title: meta.title,
    valueText,
    limitText: meta.limitText,
    startedAtSec,
    affectedPieceIds,
    heldCount: affectedPieceIds.length,
    correctiveAction: meta.correctiveAction,
    active: true,
    andonTriggered: true,
  };
}
