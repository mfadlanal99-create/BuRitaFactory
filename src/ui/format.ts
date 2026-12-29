import type { StationState, ZoneId } from '../types';

export function formatSimClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatNumberId(value: number, maxDecimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: maxDecimals,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) return 'Rp 0';
  const abs = Math.round(Math.abs(value));
  const formatted = abs.toLocaleString('id-ID');
  return value < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatPercent(ratio: number, decimals = 1): string {
  if (!Number.isFinite(ratio)) return '0%';
  return `${(ratio * 100).toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatDurationSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0 dtk';
  if (sec < 60) return `${sec.toFixed(1).replace('.', ',')} dtk`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m < 60) return s > 0 ? `${m} mnt ${s} dtk` : `${m} mnt`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm > 0 ? `${h} jam ${rm} mnt` : `${h} jam`;
}

export const ZONE_BADGE_LABELS: Record<ZoneId, string> = {
  black: 'Black · Low Care',
  grey: 'Grey · Medium Care',
  white: 'White · High Care',
  fg: 'FG · Clean Storage',
  personnel: 'Personel',
  utilities: 'Utilitas',
  waste: 'TPS Limbah',
  filling: 'Dapur Filling',
};

export function getStateBadgeClass(state: StationState): string {
  switch (state) {
    case 'running':
      return 'badge-ok';
    case 'blocked':
    case 'cleaning':
      return 'badge-warn';
    case 'down':
    case 'ccp_hold':
      return 'badge-danger';
    case 'starved':
      return 'badge-info';
    case 'idle':
    default:
      return 'badge-neutral';
  }
}
