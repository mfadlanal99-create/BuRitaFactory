import type { FloorTapeColor, StationState, ToolColorCode, UtilityType } from '../types';

export const FACTORY_DIMENSIONS = {
  lengthX: 60, // West -> East (meters)
  hallDepthZ: 36, // Production hall North -> South (meters)
  personnelDepthZ: 8, // Personnel strip Z: 36..44
  totalDepthZ: 44, // Building footprint
  ceilingHeight: 3.5, // Clear floor-to-ceiling height (all horizontal MEP concealed above Y=3.5m)
  hallHeight: 6.0,
  personnelHeight: 4.0,
  killStepX: 36,
  wallThickness: 0.25,
} as const;

export const SHIFT_DEFAULTS = {
  availableSec: 25200, // 7 jam bersih/shift
  shiftsPerDay: 2,
  rotiDemandPerShift: 12000, // pcs
  bakpaoDemandPerShift: 6000, // pcs
  rotiTaktSec: 25200 / 12000, // 2.1 s/pcs
  bakpaoTaktSec: 25200 / 6000, // 4.2 s/pcs
  rotiWeightGram: 400, // roti tawar loyang 400 g (manis 60 g)
  bakpaoWeightGram: 70, // bakpao isi 70 g
} as const;

export const ECONOMICS_DEFAULTS = {
  unitPriceRotiIdr: 14500, // Harga jual rata-rata roti tawar/manis (Rp/pcs)
  unitPriceBakpaoIdr: 8500, // Harga jual rata-rata bakpao isi (Rp/pcs)
  unitCogsRotiIdr: 8200, // HPP / biaya scrap roti (Rp/pcs)
  unitCogsBakpaoIdr: 4800, // HPP / biaya scrap bakpao (Rp/pcs)
  electricityTariffIdrPerKwh: 1700, // Tarif listrik industri (Rp/kWh)
} as const;

export const DEMAND_LIMITS = {
  rotiMin: 6000,
  rotiMax: 18000,
  rotiStep: 1000,
  bakpaoMin: 3000,
  bakpaoMax: 10000,
  bakpaoStep: 500,
} as const;

export const LOGISTICS_PHYSICS = {
  rotiPcsPerCarton: 12,
  bakpaoPcsPerCarton: 24,
  cartonsPerPallet: 25,
  rmKgPerPallet: 500,
  rmPalletsPerTruck: 12,
  fgPalletsPerTruck: 10,
  processLossFactor: 1.03,
  rotiPiecePitchM: 0.42,
  bakpaoPiecePitchM: 0.36,
  campusSpeedLimitMps: 4.17, // 15 km/h
  forkliftSpeedMps: 1.4,
} as const;

export const MATERIAL_PALETTE = {
  stainlessSteel: '#C9CED6',
  stainlessDark: '#9CA3AF',
  controlPanel: '#374151',
  conveyorBelt: '#F3F4F6',
  conveyorFrame: '#B8C0CA',
  wallSandwich: '#F8FAFC',
  wallCoving: '#CBD5E1',
  floorEpoxy: '#E2E7EC',
  floorPersonnel: '#E8EDF2',
  floorUtility: '#CBD5E1',
  floorWaste: '#D6CFCB',
  floorExterior: '#DCE2E8',
  roofPanel: '#EEF2F6',
  safetyRed: '#DC2626',
  safetyAmber: '#F59E0B',
  safetyGreen: '#10B981',
  safetyBlue: '#2563EB',
  killStepRed: '#B91C1C',
  ovenGlow: '#F97316',
  doughRaw: '#F3DFC1',
  breadBaked: '#C6823F',
  breadCrust: '#A36226',
  breadPack: '#60A5FA',
  bakpaoRaw: '#FAF6F0',
  bakpaoSteamed: '#FFFFFF',
  bakpaoPack: '#34D399',
  carton: '#C8A165',
  filling: '#92400E',
} as const;

export const ZONE_COLORS = {
  black: '#6B7280',
  grey: '#F59E0B',
  white: '#10B981',
  fg: '#3B82F6',
  personnel: '#94A3B8',
  utilities: '#64748B',
  waste: '#7C2D12',
  filling: '#D97706',
} as const;

export const STATE_COLORS: Record<StationState, string> = {
  running: '#10B981',
  idle: '#64748B',
  starved: '#3B82F6',
  blocked: '#F59E0B',
  down: '#EF4444',
  cleaning: '#06B6D4',
  ccp_hold: '#DC2626',
};

export const STATE_LABELS_ID: Record<StationState, string> = {
  running: 'Berjalan',
  idle: 'Siaga',
  starved: 'Menunggu Input',
  blocked: 'Tertahan Hilir',
  down: 'Gangguan / Down',
  cleaning: 'Sanitasi',
  ccp_hold: 'HOLD CCP',
};

export const TOOL_COLOR_HEX: Record<ToolColorCode, string> = {
  white: '#F8FAFC',
  blue: '#2563EB',
  yellow: '#EAB308',
  red: '#DC2626',
  green: '#16A34A',
};

export const TOOL_COLOR_LABELS_ID: Record<ToolColorCode, string> = {
  white: 'Putih — Kontak Produk',
  blue: 'Biru — Dapur Filling / Daging',
  yellow: 'Kuning — Zona Grey',
  red: 'Merah — Limbah / Toilet',
  green: 'Hijau — Area Luar / Umum',
};

export const FLOOR_TAPE_HEX: Record<FloorTapeColor, string> = {
  yellow: '#FACC15',
  white: '#FFFFFF',
  blue: '#2563EB',
  green: '#16A34A',
  red: '#DC2626',
  hazard: '#FACC15',
  evacuation: '#00873E',
};

export const UTILITY_PIPE_HEX: Record<UtilityType, string> = {
  steam: '#EF4444',
  water: '#3B82F6',
  air: '#FACC15',
  refrigeration: '#34D399',
};

export const MEP_COLORS = {
  cableTray: '#F97316',
  firePipe: '#DC2626',
  hvacSupply: '#38BDF8',
  hvacReturn: '#94A3B8',
  hvacExhaust: '#64748B',
  sdpPanel: '#475569',
} as const;

export const FLOW_COLORS = {
  material: '#2563EB',
  cooked: '#10B981',
  personnel: '#7C3AED',
  waste: '#7C2D12',
} as const;

export const HACCP_DISCLAIMER =
  'Catatan: Batas kritis di atas adalah nilai default edukatif (umum digunakan di industri bakery). ' +
  'Pabrik wajib memvalidasi batas kritis melalui studi validasi proses dan penetapan resmi oleh Tim HACCP pabrik.';
