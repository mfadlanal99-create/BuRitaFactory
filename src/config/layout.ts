import type {
  BoxBounds2D,
  CameraPreset,
  RoomLabelDef,
  TourStop,
  WallSegmentDef,
  ZoneDef,
} from '../types';
import { FACTORY_DIMENSIONS, ZONE_COLORS } from './constants';

const H = FACTORY_DIMENSIONS.hallHeight;
const HP = FACTORY_DIMENSIONS.personnelHeight;
const T = FACTORY_DIMENSIONS.wallThickness;

export const ZONES: ZoneDef[] = [
  {
    id: 'black',
    name: 'Zona Black (Low Care)',
    shortName: 'Black · Low Care',
    careLevel: 'Low Care (+5 Pa)',
    color: ZONE_COLORS.black,
    pressurePa: 5,
    x: 0,
    z: 0,
    width: 14,
    depth: 36,
    description:
      'Dock penerimaan, gudang bahan baku kering (FIFO/FEFO), cold storage RM, gudang kemasan, dan area karantina RM.',
  },
  {
    id: 'grey',
    name: 'Zona Grey (Medium Care)',
    shortName: 'Grey · Medium Care',
    careLevel: 'Medium Care (+10 Pa)',
    color: ZONE_COLORS.grey,
    pressurePa: 10,
    x: 14,
    z: 0,
    width: 22,
    depth: 36,
    description:
      'Pre-weighing, mixing, pembagian & pembentukan adonan, proofer, serta masuk oven/steamer.',
  },
  {
    id: 'filling',
    name: 'Dapur Filling (Tertutup)',
    shortName: 'Dapur Filling',
    careLevel: 'Medium Care Terpisah (+10 Pa)',
    color: ZONE_COLORS.filling,
    pressurePa: 10,
    x: 24,
    z: 29.5,
    width: 12,
    depth: 6.5,
    description:
      'Ruang masak dan pendinginan cepat filling ayam/kacang/coklat dengan akses bahan sendiri dan pass-box F4.',
  },
  {
    id: 'white',
    name: 'Zona White (High Care)',
    shortName: 'White · High Care',
    careLevel: 'High Care (+15 Pa)',
    color: ZONE_COLORS.white,
    pressurePa: 15,
    x: 36,
    z: 0,
    width: 16,
    depth: 36,
    description:
      'Area pasca kill-step: depanning, spiral cooler, slicing, cooling HEPA, blast freezer, HFFS packing, metal detector, checkweigher.',
  },
  {
    id: 'fg',
    name: 'Gudang Produk Jadi (FG) & Dispatch',
    shortName: 'FG · Dispatch',
    careLevel: 'Clean Storage (+8 Pa)',
    color: ZONE_COLORS.fg,
    pressurePa: 8,
    x: 52,
    z: 0,
    width: 8,
    depth: 36,
    description:
      'Kartonisasi, gudang FG ambient, chiller/freezer FG (≤ 5 °C / ≤ −18 °C), dan dock muat distribusi.',
  },
  {
    id: 'personnel',
    name: 'Fasilitas Personel & Higiene',
    shortName: 'Personel & Lab',
    careLevel: 'Non-Produksi',
    color: ZONE_COLORS.personnel,
    pressurePa: null,
    x: 8,
    z: 36,
    width: 52,
    depth: 8,
    description:
      'Koridor personel umum (Z=41,2–44,0 m) dengan akses terpisah ke loker, toilet, airlock grey/filling/white, QC lab, ruang supervisor, dan kantin.',
  },
  {
    id: 'waste',
    name: 'TPS Limbah Terpilah (SW)',
    shortName: 'TPS Limbah',
    careLevel: 'Area Kotor / Pintu Sendiri',
    color: ZONE_COLORS.waste,
    pressurePa: null,
    x: 0,
    z: 36,
    width: 8,
    depth: 8,
    description:
      'Pemilahan limbah organik, anorganik, dan B3 dengan pintu keluar selatan terpisah — tidak melewati zona produksi.',
  },
  {
    id: 'utilities',
    name: 'Area Utilitas (Luar Gedung)',
    shortName: 'Utilitas',
    careLevel: 'Non-Produksi',
    color: ZONE_COLORS.utilities,
    pressurePa: null,
    x: 13.8,
    z: -15.8,
    width: 44.8,
    depth: 5,
    description:
      'Halaman utilitas BELAKANG (utara): boiler, kompresor + air dryer, chiller, WTP (sand-carbon-RO-UV), tangki air & hidran, gardu trafo, LVMDP, genset — terhubung ke gedung via jembatan pipa di atas jalan servis/akses damkar. WWTP di barat laut (downwind).',
  },
];

export const ROOM_LABELS: RoomLabelDef[] = [
  { id: 'lbl-dock-rm', label: 'DOCK RM', sublabel: 'Penerimaan', position: [2, 0.08, 11], zone: 'black' },
  { id: 'lbl-dry-rm', label: 'GUDANG RM KERING', sublabel: 'FIFO / FEFO', position: [7.5, 0.08, 8.5], zone: 'black' },
  { id: 'lbl-cold-rm', label: 'COLD STORAGE RM', sublabel: '≤ 5 °C / −18 °C', position: [8.5, 0.08, 20], zone: 'black' },
  { id: 'lbl-pkg-rm', label: 'GUDANG KEMASAN', sublabel: 'Food-Grade', position: [8.5, 0.08, 27.5], zone: 'black' },
  { id: 'lbl-quarantine', label: 'KARANTINA RM', sublabel: 'Hold / Reject', position: [7.5, 0.08, 33], zone: 'black' },
  { id: 'lbl-roti-line', label: 'LINI ROTI (OPF)', sublabel: 'Takt 2,1 s/pcs · 12.000 pcs', position: [22.5, 0.08, 2.3], zone: 'grey' },
  { id: 'lbl-bakpao-line', label: 'LINI BAKPAO (OPF)', sublabel: 'Takt 4,2 s/pcs · 6.000 pcs', position: [23.5, 0.08, 18.2], zone: 'grey' },
  { id: 'lbl-filling', label: 'DAPUR FILLING', sublabel: 'Ruang Tertutup', position: [30.5, 0.08, 31], zone: 'filling' },
  { id: 'lbl-wash-grey', label: 'WASH ROOM GREY', sublabel: 'Alat Kuning', position: [16.7, 0.08, 33], zone: 'grey' },
  { id: 'lbl-highcare', label: 'HIGH CARE (+15 Pa)', sublabel: 'Pasca Kill-Step', position: [44, 0.08, 2.3], zone: 'white' },
  { id: 'lbl-wash-white', label: 'WASH ROOM WHITE', sublabel: 'Alat Putih', position: [48.2, 0.08, 33], zone: 'white' },
  { id: 'lbl-fg-amb', label: 'FG AMBIENT', sublabel: 'Roti Kemasan', position: [55.5, 0.08, 7], zone: 'fg' },
  { id: 'lbl-fg-cold', label: 'FREEZER / CHILLER FG', sublabel: '≤ −18 °C / ≤ 5 °C', position: [55.5, 0.08, 22], zone: 'fg' },
  { id: 'lbl-tps', label: 'TPS LIMBAH', sublabel: 'Organik · Anorganik · B3', position: [4, 0.08, 40], zone: 'waste' },
  { id: 'lbl-loker-kotor', label: 'LOKER KOTOR & GANTI', sublabel: 'Akses Koridor', position: [10.3, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-al-black', label: 'VESTIBULE RM', sublabel: 'Akses Black RM', position: [13.5, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-toilet', label: 'TOILET & WASTAFEL', sublabel: 'Alat Merah', position: [16.8, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-al-grey', label: 'AIRLOCK GREY', sublabel: 'Cuci Tangan + Bootwash', position: [21.6, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-al-filling', label: 'AIRLOCK FILLING', sublabel: 'Steril Dapur Filling', position: [26.4, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-qc-lab', label: 'QC LAB & MIKRO', sublabel: 'Restricted QC Only', position: [34.0, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-al-white', label: 'AIRLOCK WHITE', sublabel: 'Air Shower + Interlock', position: [41.9, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-spv', label: 'RUANG SUPERVISOR', sublabel: 'Restricted · 1 Pintu', position: [48.3, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-al-fg', label: 'VESTIBULE FG', sublabel: 'Akses FG · Dispatch', position: [53.2, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-canteen', label: 'KANTIN', sublabel: 'Non-Produksi', position: [57.2, 0.08, 38.6], zone: 'personnel' },
  { id: 'lbl-pers-corridor', label: 'KORIDOR PERSONEL UMUM', sublabel: 'Jalur Akses & Evakuasi (2,8 m)', position: [34.0, 0.08, 42.6], zone: 'personnel' },
];

export const WALLS: WallSegmentDef[] = [
  // Exterior North Wall (Z=0, X=0..60)
  {
    id: 'wall-north',
    x1: 0,
    z1: 0,
    x2: 60,
    z2: 0,
    height: H,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-exit-nw', offset: 1.4, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara Barat (EXIT-01)' },
      { id: 'op-exit-ng', offset: 15.0, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara Grey (EXIT-02)' },
      { id: 'op-waste-grey-n', offset: 28, width: 1.2, height: 2.2, doorType: 'swing_self_close', label: 'Pintu Limbah Grey' },
      { id: 'op-exit-ng2', offset: 32.8, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara Grey Timur (EXIT-10)' },
      { id: 'op-exit-nwh', offset: 40.5, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara White (EXIT-03)' },
      { id: 'op-waste-white-n', offset: 48, width: 1.2, height: 2.2, doorType: 'swing_self_close', label: 'Pintu Limbah White' },
      { id: 'op-exit-ne', offset: 54.3, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara Timur (EXIT-04)' },
    ],
  },
  // Exterior West Wall (X=0, Z=0..36)
  {
    id: 'wall-west',
    x1: 0,
    z1: 0,
    x2: 0,
    z2: 36,
    height: H,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-dock-rm-dry', offset: 8, width: 6, height: 3.35, doorType: 'dock', label: 'Dock RM Kering', hasAirCurtain: true },
      { id: 'op-dock-rm-cold', offset: 21, width: 4.2, height: 3.4, doorType: 'dock', label: 'Dock Cold RM', hasAirCurtain: true },
      { id: 'op-exit-ws', offset: 28.5, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Barat Selatan (EXIT-05)' },
    ],
  },
  // Exterior East Wall (X=60, Z=0..36)
  {
    id: 'wall-east',
    x1: 60,
    z1: 0,
    x2: 60,
    z2: 36,
    height: H,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-dock-fg-roti', offset: 11, width: 5.5, height: 3.35, doorType: 'dock', label: 'Dock FG Roti', hasAirCurtain: true },
      { id: 'op-dock-fg-bakpao', offset: 24, width: 4.8, height: 3.35, doorType: 'dock', label: 'Dock FG Bakpao', hasAirCurtain: true },
      { id: 'op-exit-es', offset: 31.8, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Timur Selatan (EXIT-06)' },
    ],
  },
  // Black / Grey Partition (X=14, Z=0..36)
  {
    id: 'wall-black-grey',
    x1: 14,
    z1: 0,
    x2: 14,
    z2: 36,
    height: H,
    thickness: 0.2,
    kind: 'partition',
    openings: [
      { id: 'op-bg-roti', offset: 4.2, width: 2.4, height: 2.6, doorType: 'rapid_roll', label: 'Rapid Roll RM Roti' },
      { id: 'op-bg-bakpao', offset: 20.6, width: 2.4, height: 2.6, doorType: 'rapid_roll', label: 'Rapid Roll RM Bakpao' },
      { id: 'op-bg-fill', offset: 27.6, width: 1.6, height: 2.2, doorType: 'rapid_roll', label: 'Akses Bahan Filling' },
    ],
  },
  // KILL STEP BARRIER WALL (X=36, Z=0..36) — NO personnel doors!
  {
    id: 'wall-kill-step',
    x1: 36,
    z1: 0,
    x2: 36,
    z2: 36,
    height: H,
    thickness: 0.35,
    kind: 'kill_step',
    color: '#B91C1C',
    openings: [
      { id: 'op-kill-oven', offset: 7.7, width: 2.2, height: 2.1, doorType: 'pass_through', label: 'Tunnel Oven R10' },
      { id: 'op-kill-steamer', offset: 22.0, width: 2.0, height: 2.3, doorType: 'pass_through', label: 'Tunnel Steamer B7' },
    ],
  },
  // White / FG Partition (X=52, Z=0..36)
  {
    id: 'wall-white-fg',
    x1: 52,
    z1: 0,
    x2: 52,
    z2: 36,
    height: H,
    thickness: 0.2,
    kind: 'partition',
    openings: [
      { id: 'op-wf-roti', offset: 12.9, width: 2.2, height: 2.4, doorType: 'rapid_roll', label: 'Rapid Roll FG Roti' },
      { id: 'op-wf-bakpao', offset: 25.5, width: 2.2, height: 2.4, doorType: 'rapid_roll', label: 'Rapid Roll FG Bakpao' },
    ],
  },
  // Hall South Wall (Z=36, X=0..60) — solid walls + sterile airlock exits + glass observation windows for QC Lab & Supervisor
  {
    id: 'wall-hall-south',
    x1: 0,
    z1: 36,
    x2: 31.2,
    z2: 36,
    height: H,
    thickness: T,
    kind: 'partition',
    openings: [
      { id: 'op-waste-chute', offset: 4.0, width: 1.8, height: 2.4, doorType: 'swing_self_close', label: 'Pintu Limbah ke TPS' },
      { id: 'op-al-black-exit', offset: 12.9, width: 1.2, height: 2.2, doorType: 'swing_self_close', label: 'Vestibule Black RM' },
      { id: 'op-al-grey-exit', offset: 20.8, width: 1.6, height: 2.2, doorType: 'swing_self_close', label: 'Airlock Grey' },
      { id: 'op-al-fill-exit', offset: 25.7, width: 1.4, height: 2.2, doorType: 'swing_self_close', label: 'Airlock Filling' },
    ],
  },
  // QC Lab Glass Observation Window facing Filling/Grey (X=31.2..35.6, Z=36) — ZERO door
  {
    id: 'wall-hall-south-qc-glass-g',
    x1: 31.2,
    z1: 36,
    x2: 35.6,
    z2: 36,
    height: HP,
    thickness: T,
    kind: 'glass_partition',
  },
  // Solid Kill-Step Junction Pillar at X=35.6..36.4, Z=36
  {
    id: 'wall-hall-south-kill-pillar',
    x1: 35.6,
    z1: 36,
    x2: 36.4,
    z2: 36,
    height: H,
    thickness: T,
    kind: 'partition',
  },
  // QC Lab Glass Observation Window facing White High Care (X=36.4..38.8, Z=36) — ZERO door
  {
    id: 'wall-hall-south-qc-glass-w',
    x1: 36.4,
    z1: 36,
    x2: 38.8,
    z2: 36,
    height: HP,
    thickness: T,
    kind: 'glass_partition',
  },
  // Airlock White South Wall Segment (X=38.8..45.4, Z=36)
  {
    id: 'wall-hall-south-al-white',
    x1: 38.8,
    z1: 36,
    x2: 45.4,
    z2: 36,
    height: H,
    thickness: T,
    kind: 'partition',
    openings: [
      { id: 'op-al-white-exit', offset: 2.3, width: 1.6, height: 2.2, doorType: 'swing_self_close', label: 'Airlock White' },
    ],
  },
  // Ruang Supervisor Glass Observation Window facing White/FG Hall (X=45.4..51.2, Z=36) — ZERO door
  {
    id: 'wall-hall-south-spv-glass',
    x1: 45.4,
    z1: 36,
    x2: 51.2,
    z2: 36,
    height: HP,
    thickness: T,
    kind: 'glass_partition',
  },
  // Solid Wall separating FG Hall & Vestibule FG / Kantin (X=51.2..60.0, Z=36)
  {
    id: 'wall-hall-south-east',
    x1: 51.2,
    z1: 36,
    x2: 60,
    z2: 36,
    height: H,
    thickness: T,
    kind: 'partition',
    openings: [
      { id: 'op-al-fg-exit', offset: 1.4, width: 1.2, height: 2.2, doorType: 'swing_self_close', label: 'Vestibule FG Dispatch' },
    ],
  },
  // Dapur Filling North Wall (Z=29.5, X=24..36) — glass inspection + pass-box F4
  {
    id: 'wall-filling-north',
    x1: 24,
    z1: 29.5,
    x2: 36,
    z2: 29.5,
    height: 3.4,
    thickness: 0.16,
    kind: 'glass_partition',
    openings: [
      { id: 'op-passbox-f4', offset: 0.8, width: 1.2, height: 1.6, doorType: 'pass_box', label: 'Pass-Box F4' },
    ],
  },
  // Dapur Filling West Wall (X=24, Z=29.5..36)
  {
    id: 'wall-filling-west',
    x1: 24,
    z1: 29.5,
    x2: 24,
    z2: 36,
    height: 3.4,
    thickness: 0.16,
    kind: 'glass_partition',
    openings: [
      { id: 'op-fill-rm-door', offset: 2.3, width: 1.2, height: 2.2, doorType: 'swing_self_close', label: 'Bahan Filling' },
    ],
  },
  // Wash Room Grey partition
  {
    id: 'wall-wash-grey-n',
    x1: 14,
    z1: 30,
    x2: 19.2,
    z2: 30,
    height: 3.2,
    thickness: 0.15,
    kind: 'partition',
    openings: [
      { id: 'op-wash-grey', offset: 1.8, width: 1.5, height: 2.2, doorType: 'swing_self_close', label: 'Wash Room Grey' },
    ],
  },
  {
    id: 'wall-wash-grey-e',
    x1: 19.2,
    z1: 30,
    x2: 19.2,
    z2: 36,
    height: 3.2,
    thickness: 0.15,
    kind: 'partition',
  },
  // Wash Room White partition
  {
    id: 'wall-wash-white-n',
    x1: 44.6,
    z1: 30,
    x2: 52,
    z2: 30,
    height: 3.2,
    thickness: 0.15,
    kind: 'partition',
    openings: [
      { id: 'op-wash-white', offset: 2.0, width: 1.5, height: 2.2, doorType: 'swing_self_close', label: 'Wash Room White' },
    ],
  },
  {
    id: 'wall-wash-white-w',
    x1: 44.6,
    z1: 30,
    x2: 44.6,
    z2: 36,
    height: 3.2,
    thickness: 0.15,
    kind: 'partition',
  },
  // Cold storage RM partial walls (X=4..13.8, Z=16..24)
  {
    id: 'wall-cold-rm-n',
    x1: 4,
    z1: 16,
    x2: 13.8,
    z2: 16,
    height: 3.5,
    thickness: 0.18,
    kind: 'partition',
  },
  {
    id: 'wall-cold-rm-s',
    x1: 4,
    z1: 24,
    x2: 13.8,
    z2: 24,
    height: 3.5,
    thickness: 0.18,
    kind: 'partition',
  },
  // FG Freezer / Chiller partition (X=52..57.5, Z=19..29)
  {
    id: 'wall-fg-cold-n',
    x1: 52,
    z1: 19,
    x2: 57.5,
    z2: 19,
    height: 3.5,
    thickness: 0.18,
    kind: 'partition',
    openings: [
      { id: 'op-fg-cold-in', offset: 2.2, width: 1.6, height: 2.3, doorType: 'rapid_roll', label: 'Pintu Chiller FG' },
    ],
  },
  // Personnel strip exterior walls
  {
    id: 'wall-pers-west',
    x1: 0,
    z1: 36,
    x2: 0,
    z2: 44,
    height: HP,
    thickness: T,
    kind: 'exterior',
  },
  {
    id: 'wall-pers-east',
    x1: 60,
    z1: 36,
    x2: 60,
    z2: 44,
    height: HP,
    thickness: T,
    kind: 'exterior',
  },
  {
    id: 'wall-pers-south',
    x1: 0,
    z1: 44,
    x2: 60,
    z2: 44,
    height: HP,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-tps-out', offset: 3.0, width: 2.4, height: 2.6, doorType: 'dock', label: 'Pintu Truk Limbah' },
      { id: 'op-exit-sw', offset: 11.0, width: 2.0, height: 2.3, doorType: 'emergency_exit', label: 'Pintu Masuk Karyawan / Darurat (EXIT-08)' },
      { id: 'op-exit-smid', offset: 25.7, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Selatan Tengah (EXIT-09)' },
      { id: 'op-exit-se2', offset: 44.9, width: 1.4, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Selatan Timur (EXIT-11)' },
      { id: 'op-exit-se', offset: 54.0, width: 1.8, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Kantin / Darurat (EXIT-07)' },
    ],
  },
  // TPS Limbah 100% isolated solid wall at X=8.0 (Z=36..44) — NO door to Personnel Corridor
  { id: 'wall-tps-sep', x1: 8, z1: 36, x2: 8, z2: 44, height: HP, thickness: 0.25, kind: 'partition' },
  // Common Personnel Corridor Partition Wall (Z=41.2, X=8.0..60.0) — EVERY room opens ONLY onto this corridor
  {
    id: 'wall-pers-corridor',
    x1: 8.0,
    z1: 41.2,
    x2: 60.0,
    z2: 41.2,
    height: HP,
    thickness: 0.16,
    kind: 'partition',
    openings: [
      { id: 'op-corr-loker', offset: 1.7, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Pintu Loker Kotor' },
      { id: 'op-corr-al-black', offset: 4.9, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Vestibule Black RM' },
      { id: 'op-corr-toilet', offset: 8.25, width: 1.1, height: 2.1, doorType: 'swing_self_close', label: 'Pintu Toilet' },
      { id: 'op-corr-al-grey', offset: 13.0, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Airlock Grey' },
      { id: 'op-corr-al-fill', offset: 17.8, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Airlock Filling' },
      { id: 'op-corr-qc-lab', offset: 25.4, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Pintu QC Lab (Restricted)' },
      { id: 'op-corr-al-white', offset: 33.3, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Airlock White' },
      { id: 'op-corr-spv', offset: 39.7, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Pintu Ruang Supervisor (Restricted)' },
      { id: 'op-corr-al-fg', offset: 44.6, width: 1.2, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Vestibule FG' },
      { id: 'op-corr-canteen', offset: 48.5, width: 1.4, height: 2.1, doorType: 'swing_self_close', label: 'Pintu Kantin' },
    ],
  },
  // Internal Personnel Strip dividers (Z=36.0..41.2) — 100% SOLID walls, ZERO room-to-room pass-through doors!
  { id: 'wall-pers-div0', x1: 12.6, z1: 36, x2: 12.6, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div1', x1: 14.4, z1: 36, x2: 14.4, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div2', x1: 19.2, z1: 36, x2: 19.2, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div3', x1: 24.0, z1: 36, x2: 24.0, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div4', x1: 28.8, z1: 36, x2: 28.8, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div5', x1: 39.2, z1: 36, x2: 39.2, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div6', x1: 44.6, z1: 36, x2: 44.6, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div7', x1: 52.0, z1: 36, x2: 52.0, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div8', x1: 54.4, z1: 36, x2: 54.4, z2: 41.2, height: HP, thickness: 0.16, kind: 'partition' },
];

/** Solid wall AABBs for simple Walk-mode collision (splits walls around openings) */
function computeWallAABBs(walls: WallSegmentDef[]): BoxBounds2D[] {
  const boxes: BoxBounds2D[] = [];
  for (const w of walls) {
    const isHorizontal = Math.abs(w.z2 - w.z1) < 0.01;
    const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
    const halfT = w.thickness / 2;
    const sortedOpenings = [...(w.openings ?? [])]
      .filter((o) => o.doorType !== 'pass_through' && o.doorType !== 'pass_box')
      .sort((a, b) => a.offset - b.offset);

    let cursor = 0;
    const pushSeg = (start: number, end: number, idx: number) => {
      if (end - start < 0.25) return;
      if (isHorizontal) {
        const minX = Math.min(w.x1, w.x2) + start;
        const maxX = Math.min(w.x1, w.x2) + end;
        boxes.push({
          id: `${w.id}-seg-${idx}`,
          minX,
          maxX,
          minZ: w.z1 - halfT,
          maxZ: w.z1 + halfT,
          height: w.height,
        });
      } else {
        const minZ = Math.min(w.z1, w.z2) + start;
        const maxZ = Math.min(w.z1, w.z2) + end;
        boxes.push({
          id: `${w.id}-seg-${idx}`,
          minX: w.x1 - halfT,
          maxX: w.x1 + halfT,
          minZ,
          maxZ,
          height: w.height,
        });
      }
    };

    sortedOpenings.forEach((op, idx) => {
      pushSeg(cursor, op.offset, idx);
      cursor = op.offset + op.width;
    });
    pushSeg(cursor, len, sortedOpenings.length);
  }
  return boxes;
}

export const WALL_AABBS: BoxBounds2D[] = computeWallAABBs(WALLS);

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Overview Isometrik',
    shortLabel: 'Overview',
    description: 'Pandangan menyeluruh pabrik 60 × 44 m beserta utilitas dan zona higiene.',
    position: [32, 38, 72],
    target: [30, 0, 22],
  },
  {
    id: 'kawasan',
    label: 'Kawasan',
    shortLabel: 'Kawasan',
    description: 'Tampak keseluruhan kawasan pabrik internasional (timbangan truk, parkir, gerbang)',
    position: [-40, 62, 112],
    target: [22, 0, 25],
  },
  {
    id: 'roti',
    label: 'Lini Roti (OPF)',
    shortLabel: 'Lini Roti',
    description: 'Fokus R1–R17 dari pre-weighing, mixing, divider, proofer, tunnel oven, cooler hingga HFFS.',
    position: [28, 12, 23],
    target: [31, 1.2, 9.5],
  },
  {
    id: 'bakpao',
    label: 'Lini Bakpao (OPF)',
    shortLabel: 'Lini Bakpao',
    description: 'Fokus B1–B11 dari sheeter, encrusting, proofer, tunnel steamer hingga metal detector.',
    position: [30, 12, 36],
    target: [33, 1.2, 23],
  },
  {
    id: 'filling',
    label: 'Dapur Filling',
    shortLabel: 'Filling',
    description: 'Ruang tertutup persiapan, ketel masak CCP-2a, blast chiller CCP-2b, dan pass-box F4.',
    position: [31, 9, 41],
    target: [29.8, 1.0, 32.2],
  },
  {
    id: 'highcare',
    label: 'High Care (White Zone)',
    shortLabel: 'High Care',
    description: 'Area +15 Pa pasca kill-step: depanning, spiral cooler, slicer, packing, dan CCP-3 metal detector.',
    position: [46, 14, 30],
    target: [45.5, 1.2, 15.5],
  },
  {
    id: 'gudang',
    label: 'Gudang RM & FG',
    shortLabel: 'Gudang',
    description: 'Dock penerimaan, rak FIFO/FEFO, cold storage, area karantina, serta gudang produk jadi.',
    position: [-10, 18, 28],
    target: [8, 1.2, 17],
  },
];

export const TOUR_STOPS: TourStop[] = [
  {
    id: 'tour-01',
    index: 1,
    title: '1. Penerimaan & Gudang RM (Zona Black)',
    zone: 'black',
    narration:
      'Bahan baku tepung, gula, lemak, dan kemasan diterima di dock barat yang dilengkapi air curtain dan pintu rapid roll. Penyimpanan menerapkan sistem FIFO/FEFO dengan rak berlabel alamat.',
    gmpHaccpNote:
      'PRP Supplier & Penerimaan: mencegah hama dan kontaminasi masuk. Bahan bermasalah ditempatkan di area Karantina bermarka merah.',
    cameraPosition: [-8, 11, 20],
    cameraTarget: [7, 1.0, 11],
  },
  {
    id: 'tour-02',
    index: 2,
    title: '2. Airlock Personel (Grey & White Terpisah)',
    zone: 'personnel',
    narration:
      'Karyawan masuk dari trotoar Pos Satpam ke Koridor Personel Umum → Loker Ganti, lalu masuk zona masing-masing melalui Vestibule RM, Airlock Grey, Airlock Filling, Airlock White (air shower + interlock), atau Vestibule FG secara terpisah.',
    gmpHaccpNote:
      'GMP Higiene Personel: interlock mencegah karyawan masuk sebelum mencuci tangan. Personel zona White tidak pernah melintasi zona Grey.',
    cameraPosition: [32, 12, 50],
    cameraTarget: [32, 1.0, 38],
  },
  {
    id: 'tour-03',
    index: 3,
    title: '3. Pre-Weighing & Mixing Roti (R1–R3)',
    zone: 'grey',
    stationId: 'R2',
    narration:
      'Bahan minor ditimbang sebagai kit per batch di R1, lalu diaduk pada Spiral Mixer 120 kg (R2) dengan target suhu adonan 26–28 °C menggunakan air dingin dari water chiller.',
    gmpHaccpNote:
      'OPRP-3 Kontrol Alergen: bahan susu, telur, dan kacang disimpan terpisah dan berlabel jelas; jadwal alergen ditempatkan di akhir shift.',
    cameraPosition: [18, 7.5, 13.5],
    cameraTarget: [18.5, 1.2, 5.2],
  },
  {
    id: 'tour-04',
    index: 4,
    title: '4. Divider, Rounder, Moulder & Panning (R4–R8)',
    zone: 'grey',
    stationId: 'R4',
    narration:
      'Adonan dibagi secara volumetrik (2,0 s/pcs ≤ takt 2,1 s), dibulatkan, diistirahatkan di intermediate proofer, dibentuk di moulder, lalu diletakkan ke loyang secara manual oleh 2 operator.',
    gmpHaccpNote:
      'One Piece Flow: WIP limit = 1 slot kanban di antara stasiun. Logika pull menghentikan hulu bila slot hilir penuh.',
    cameraPosition: [21, 7, 16.5],
    cameraTarget: [21, 1.2, 8.8],
  },
  {
    id: 'tour-05',
    index: 5,
    title: '5. Final Proofer Roti (R9 — OPRP-1)',
    zone: 'grey',
    stationId: 'R9',
    narration:
      'Loyang masuk ruang fermentasi akhir bersuhu 35–38 °C dan kelembapan RH 80–85% selama 50–60 menit untuk mengembangkan struktur roti secara seragam.',
    gmpHaccpNote:
      'OPRP-1: menjaga kestabilan suhu, kelembapan, dan waktu maksimum agar tidak terjadi over-proof atau pertumbuhan mikroba berlebih.',
    cameraPosition: [27.5, 7.5, 17],
    cameraTarget: [28.7, 1.5, 8.8],
  },
  {
    id: 'tour-06',
    index: 6,
    title: '6. Tunnel Oven Pass-Through (R10 — CCP-1)',
    zone: 'grey',
    stationId: 'R10',
    narration:
      'Oven terowongan sepanjang 11 m menembus dinding pembatas merah (Kill-Step Wall) di X=36 m. Roti masuk dari zona Grey dan keluar matang langsung di zona White.',
    gmpHaccpNote:
      'CCP-1 Pemanggangan: batas kritis suhu inti roti ≥ 92 °C di keluaran oven. Dinding barrier memastikan tidak ada kontaminasi silang udara/personel.',
    cameraPosition: [36, 9, 19],
    cameraTarget: [36, 1.2, 8.8],
  },
  {
    id: 'tour-07',
    index: 7,
    title: '7. Dapur Filling Tertutup (F1–F4 — CCP-2a & 2b)',
    zone: 'filling',
    stationId: 'F2',
    narration:
      'Isi ayam, kacang hijau, dan coklat diolah di ruang tertutup terpisah dengan akses bahan sendiri. Setelah dimasak di ketel berjaket (F2), isi segera didinginkan di blast chiller (F3) lalu diserahkan lewat pass-box (F4).',
    gmpHaccpNote:
      'CCP-2a (suhu inti ≥ 75 °C ≥ 1 menit) & CCP-2b (60→21 °C ≤ 2 jam, 21→5 °C ≤ 4 jam) mencegah pertumbuhan spora C. perfringens & B. cereus.',
    cameraPosition: [30.5, 8.5, 40.5],
    cameraTarget: [29.8, 1.0, 32.2],
  },
  {
    id: 'tour-08',
    index: 8,
    title: '8. Encrusting & Tunnel Steamer Bakpao (B4–B7 — CCP-1b)',
    zone: 'grey',
    stationId: 'B7',
    narration:
      'Mesin encrusting menggabungkan adonan sheeter (B3) dan filling dari pass-box F4 menjadi bakpao seragam (4,0 s/pcs ≤ takt 4,2 s). Setelah proofing, bakpao dikukus melalui tunnel steamer tembus dinding.',
    gmpHaccpNote:
      'CCP-1b Pengukusan: suhu inti bakpao ≥ 85 °C dengan suplai steam kontinu dari boiler di area utilitas.',
    cameraPosition: [33, 8.5, 31],
    cameraTarget: [34, 1.2, 23],
  },
  {
    id: 'tour-09',
    index: 9,
    title: '9. Cooling, Slicing & Packing (Zona White +15 Pa)',
    zone: 'white',
    stationId: 'R12',
    narration:
      'Di zona bertekanan tertinggi (+15 Pa), roti didinginkan di spiral cooler hingga inti < 35 °C sebelum diiris (R13) dan dikemas HFFS (R14). Bakpao melewati cooling HEPA (B8) dan opsional blast freezer spiral (B9a).',
    gmpHaccpNote:
      'Tekanan udara bertingkat (+15 Pa White > +10 Pa Grey > +5 Pa Black) mendorong udara selalu keluar dari area produk terbuka bersih.',
    cameraPosition: [46.5, 11, 20.5],
    cameraTarget: [46, 1.4, 10.8],
  },
  {
    id: 'tour-10',
    index: 10,
    title: '10. Metal Detector & Checkweigher (CCP-3)',
    zone: 'white',
    stationId: 'R15',
    narration:
      'Seluruh kemasan roti (R15) dan bakpao (B10) melewati metal detector dengan reject arm otomatis dan reject bin merah terkunci, dilanjutkan pemeriksaan berat checkweigher (R16).',
    gmpHaccpNote:
      'CCP-3 Fisik Logam: sensitivitas standar Fe 1,5 mm, Non-Fe 2,0 mm, SUS 2,5 mm. Uji test-piece tiap 1 jam dan jidoka menghentikan lini saat kontaminasi.',
    cameraPosition: [47.5, 6.5, 22],
    cameraTarget: [46.8, 1.0, 14.0],
  },
  {
    id: 'tour-11',
    index: 11,
    title: '11. Kartonisasi, Gudang FG & TPS Limbah Terpisah',
    zone: 'fg',
    stationId: 'R17',
    narration:
      'Produk yang lolos CCP-3 dikartonisasi (R17, B11) dan disimpan di FG ambient atau freezer/chiller FG (OPRP-2) sebelum dikirim lewat dock timur. Limbah keluar melalui jalur luar & TPS barat daya terpisah.',
    gmpHaccpNote:
      'OPRP-2 menjaga rantai dingin ≤ 5 °C (chiller) dan ≤ −18 °C (freezer). Zero cross-contamination terverifikasi secara geometris.',
    cameraPosition: [66, 16, 26],
    cameraTarget: [54, 1.2, 19],
  },
];
