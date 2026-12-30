import type {
  BoxBounds2D,
  CameraPreset,
  RoomLabelDef,
  TourStop,
  WallSegmentDef,
  ZoneDef,
} from '../types';
import { ZONE_COLORS } from './constants';
import { MASTERPLAN } from './masterplan';

const H_WH = MASTERPLAN.building.heights.warehouseClear; // 9.0 m
const H_PROC = MASTERPLAN.building.heights.processRoof; // 8.8 m
const H_GREY = MASTERPLAN.building.heights.greyClear; // 6.0 m
const H_WHITE = MASTERPLAN.building.heights.whiteClear; // 6.5 m
const H_AMEN_1 = MASTERPLAN.building.heights.amenityFloor1Clear; // 3.2 m
const T = MASTERPLAN.building.wallThickness; // 0.28 m

const B = MASTERPLAN.bands;
const R = MASTERPLAN.rooms;
const AM = MASTERPLAN.amenity;
const RF = MASTERPLAN.rearFacilities;

export const ZONES: ZoneDef[] = [
  {
    id: 'black',
    name: 'Zona Black (Gudang RM · Low Care)',
    shortName: 'Black · Gudang RM',
    careLevel: 'Low Care (+5 Pa · H 9 m)',
    color: ZONE_COLORS.black,
    pressurePa: 5,
    x: B.black.x0,
    z: 0,
    width: B.black.width,
    depth: MASTERPLAN.building.hallDepthZ,
    description:
      'Dock RM ×3, gudang RM kering rak 4 tingkat (9 m), silo tepung 2×30 t, chiller/freezer RM, karantina, kandang alergen, dan batas palet kayu.',
  },
  {
    id: 'grey',
    name: 'Zona Grey (Timbang, Mixing & Make-Up)',
    shortName: 'Grey · Medium Care',
    careLevel: 'Medium Care (+10 Pa · H 6 m)',
    color: ZONE_COLORS.grey,
    pressurePa: 10,
    x: B.greyFull.x0,
    z: 0,
    width: B.greyFull.width,
    depth: MASTERPLAN.building.hallDepthZ,
    description:
      'Ruang timbang pusat + bilik alergen, 2× spiral mixer roti 160 kg + sifter silo, make-up roti & bakpao, proofer, ruang cuci loyang, dan masuk kill-step.',
  },
  {
    id: 'filling',
    name: 'Dapur Filling (Tertutup)',
    shortName: 'Dapur Filling',
    careLevel: 'Medium Care Terpisah (+10 Pa)',
    color: ZONE_COLORS.filling,
    pressurePa: 10,
    x: R.fillingKitchen.x,
    z: R.fillingKitchen.z,
    width: R.fillingKitchen.width,
    depth: R.fillingKitchen.depth,
    description:
      'Ruang masak & pendinginan cepat filling tertutup dengan akses bahan langsung dari Chiller RM dan pass-box F4 ke lini bakpao.',
  },
  {
    id: 'white',
    name: 'Zona White (High Care · HEPA H13/H14)',
    shortName: 'White · High Care',
    careLevel: 'High Care (+15 Pa · H 6,5 m)',
    color: ZONE_COLORS.white,
    pressurePa: 15,
    x: B.white.x0,
    z: 0,
    width: B.white.width,
    depth: MASTERPLAN.building.hallDepthZ,
    description:
      'Pasca kill-step: depanning, spiral cooler (Ø4,5 m), slicer, HFFS, metal detector, checkweigher, blast freezer bakpao, ruang packing ≤15 °C, gudang kemasan + airlock buka-dus UV.',
  },
  {
    id: 'fg',
    name: 'Gudang Produk Jadi (FG) & Dispatch',
    shortName: 'FG · Dispatch',
    careLevel: 'Clean Storage (+8 Pa · H 9 m)',
    color: ZONE_COLORS.fg,
    pressurePa: 8,
    x: B.fg.x0,
    z: 0,
    width: B.fg.width,
    depth: MASTERPLAN.building.hallDepthZ,
    description:
      'FG ambient lajur krat/dolly per rute, freezer FG −20 °C + anteroom +5 °C, ruang cuci krat kembali (pintu ke-5 terpisah), dan Dock FG ×4.',
  },
  {
    id: 'personnel',
    name: 'Blok Amenity 2 Lantai & Higiene',
    shortName: 'Amenity 2 Lt · Lab',
    careLevel: '2 Koridor · Non-Produksi',
    color: ZONE_COLORS.personnel,
    pressurePa: null,
    x: 0,
    z: AM.zNorth,
    width: MASTERPLAN.building.lengthX,
    depth: MASTERPLAN.building.amenityDepthZ,
    description:
      'Lt.1 sistem 2 koridor (pakaian luar ↔ berseragam), loker pria/wanita, klinik & laktasi, laundry seragam, lobby tamu, QC lab, 5 hygiene lock. Lt.2 kantor, training, SCADA, kantin 48 kursi, galeri pengunjung.',
  },
  {
    id: 'waste',
    name: 'Yard TPS, TPS B3 & Gudang Kimia',
    shortName: 'TPS & B3 (Belakang)',
    careLevel: 'Area Servis Belakang',
    color: ZONE_COLORS.waste,
    pressurePa: null,
    x: RF.wasteYard.x,
    z: RF.wasteYard.z,
    width: RF.wasteYard.width,
    depth: RF.wasteYard.depth,
    description:
      'Yard limbah terpusat di sisi utara: TPS terpilah, TPS B3 ber-bund (Permen LHK 6/2021), dan gudang kimia sanitasi terpisah dari RM.',
  },
  {
    id: 'utilities',
    name: 'Gedung Utilitas & Teknik Terpadu',
    shortName: 'Utilitas Terpadu',
    careLevel: 'Tahan Api 2 Jam (Utara)',
    color: ZONE_COLORS.utilities,
    pressurePa: null,
    x: RF.utilityBuilding.x,
    z: RF.utilityBuilding.z,
    width: RF.utilityBuilding.width,
    depth: RF.utilityBuilding.depth,
    description:
      'Boiler, kompresor, trafo HV, LVMDP, genset, office maintenance & workshop dalam ruang terpisah tahan api 2 jam; terhubung via pipe rack ke gedung produksi.',
  },
];

export const ROOM_LABELS: RoomLabelDef[] = [
  // Black RM (X: 0..18)
  { id: 'lbl-dock-rm', label: 'DOCK RM ×3', sublabel: 'Kering · Cold · Cadangan', position: [3.2, 0.08, 22.0], zone: 'black' },
  { id: 'lbl-dry-rm', label: 'GUDANG RM KERING', sublabel: 'Rak 4 Tingkat (9 m) · FIFO/FEFO', position: [10.0, 0.08, 10.0], zone: 'black' },
  { id: 'lbl-cold-rm', label: 'CHILLER RM', sublabel: '2–4 °C', position: [14.0, 0.08, 26.0], zone: 'black' },
  { id: 'lbl-frz-rm', label: 'FREEZER RM', sublabel: '≤ −18 °C', position: [14.0, 0.08, 33.5], zone: 'black' },
  { id: 'lbl-quarantine', label: 'KARANTINA RM', sublabel: 'Hold / Reject', position: [4.5, 0.08, 42.8], zone: 'black' },
  { id: 'lbl-allergen', label: 'KANDANG ALERGEN', sublabel: 'Telur · Susu · Kacang', position: [11.5, 0.08, 42.8], zone: 'black' },

  // Grey (X: 18..52)
  { id: 'lbl-mixing', label: 'TIMBANG & MIXING ×2', sublabel: 'Sifter Silo · Ekstraksi Debu', position: [22.0, 0.08, 3.0], zone: 'grey' },
  { id: 'lbl-roti-line', label: 'LINI ROTI (OPF · +10 Pa)', sublabel: 'Takt 2,1 s/pcs · 12.000 pcs/shift', position: [36.0, 0.08, 3.8], zone: 'grey' },
  { id: 'lbl-bakpao-line', label: 'LINI BAKPAO (OPF)', sublabel: 'Takt 4,2 s/pcs · 6.000 pcs/shift', position: [34.0, 0.08, 30.8], zone: 'grey' },
  { id: 'lbl-wash-grey', label: 'CUCI LOYANG', sublabel: 'Alat Kuning · Oles Loyang', position: [21.5, 0.08, 43.0], zone: 'grey' },
  { id: 'lbl-filling', label: 'DAPUR FILLING', sublabel: 'Ruang Tertutup (+10 Pa)', position: [32.0, 0.08, 43.0], zone: 'filling' },
  { id: 'lbl-waste-grey', label: 'R. LIMBAH GREY', sublabel: 'Tekanan Negatif · Pintu Utara', position: [49.0, 0.08, 2.2], zone: 'grey' },

  // White High Care (X: 52..70)
  { id: 'lbl-highcare', label: 'HIGH CARE (+15 Pa · HEPA)', sublabel: 'Pasca Kill-Step · H 6,5 m', position: [64.0, 0.08, 3.2], zone: 'white' },
  { id: 'lbl-waste-white', label: 'R. LIMBAH WHITE', sublabel: 'Tekanan Negatif · Pintu Utara', position: [55.0, 0.08, 2.2], zone: 'white' },
  { id: 'lbl-pack-bakpao', label: 'R. PACKING BAKPAO', sublabel: 'Suhu Terkendali ≤ 15 °C', position: [63.0, 0.08, 30.5], zone: 'white' },
  { id: 'lbl-pkg-store', label: 'GUDANG KEMASAN', sublabel: 'Airlock Buka-Dus UV', position: [56.8, 0.08, 43.0], zone: 'white' },
  { id: 'lbl-wash-white', label: 'WASH ROOM WHITE', sublabel: 'Alat Putih · High Care', position: [66.0, 0.08, 43.0], zone: 'white' },

  // FG & Dispatch (X: 70..84)
  { id: 'lbl-fg-amb', label: 'FG AMBIENT & DOLLY', sublabel: 'Lajur Krat per Rute · Dock ×2', position: [77.5, 0.08, 10.5], zone: 'fg' },
  { id: 'lbl-fg-cold', label: 'FREEZER FG −20 °C', sublabel: '+ Anteroom +5 °C · Dock ×2', position: [79.0, 0.08, 31.5], zone: 'fg' },
  { id: 'lbl-crate-wash', label: 'CUCI KRAT KEMBALI', sublabel: 'Pintu Krat Kotor Terpisah', position: [77.0, 0.08, 43.0], zone: 'fg' },

  // Amenity Block Floor 1 (Z: 48..60)
  { id: 'lbl-loker-pria', label: 'LOKER PRIA & TOILET', sublabel: 'Pakaian Luar → Seragam', position: [10.0, 0.08, 54.0], zone: 'personnel' },
  { id: 'lbl-klinik', label: 'KLINIK P3K', sublabel: 'Ruang Medis & Pertolongan Pertama', position: [24.0, 0.08, 54.0], zone: 'personnel' },
  { id: 'lbl-laundry', label: 'GALERI PIAGAM & SERTIFIKAT', sublabel: 'FSSC 22000 · Halal · BPOM · Akses Produksi', position: [31.0, 0.08, 54.0], zone: 'personnel' },
  { id: 'lbl-lobby', label: 'LOBBY & RESEPSIONIS', sublabel: 'Lt.2: Kantor · Training · Kantin · Galeri', position: [42.0, 0.08, 55.5], zone: 'personnel' },
  { id: 'lbl-loker-wanita', label: 'LOKER WANITA & TOILET', sublabel: 'Pakaian Luar → Seragam', position: [59.0, 0.08, 54.0], zone: 'personnel' },
  { id: 'lbl-qc-lab', label: 'QC LAB & MIKRO', sublabel: 'Restricted · Pass-Box Sampel', position: [76.0, 0.08, 54.0], zone: 'personnel' },
  { id: 'lbl-hl-black', label: 'HL-BLACK', sublabel: 'Akses RM', position: [9.0, 0.08, 49.5], zone: 'personnel' },
  { id: 'lbl-hl-grey', label: 'HL-GREY', sublabel: 'Cuci Tangan + Boot', position: [23.0, 0.08, 49.5], zone: 'personnel' },
  { id: 'lbl-hl-fill', label: 'HL-FILLING', sublabel: 'Steril Filling', position: [33.0, 0.08, 49.5], zone: 'personnel' },
  { id: 'lbl-hl-white', label: 'HL-WHITE', sublabel: 'Ganti Ke-2 + Air Shower', position: [56.0, 0.08, 49.5], zone: 'personnel' },
  { id: 'lbl-hl-fg', label: 'HL-FG', sublabel: 'Akses Dispatch', position: [75.0, 0.08, 49.5], zone: 'personnel' },
];

export const WALLS: WallSegmentDef[] = [
  // ================= EXTERIOR PRODUCTION HALL PERIMETER (84 x 48 m) =================
  // North exterior wall (Z = 0, X = 0..84) — Emergency exits spaced <= 22 m + 2 exterior waste doors
  {
    id: 'wall-north-wh-w',
    x1: 0,
    z1: 0,
    x2: 18,
    z2: 0,
    height: H_WH,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-exit-n1', offset: 3.5, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara RM (EXIT-01)' },
    ],
  },
  {
    id: 'wall-north-proc',
    x1: 18,
    z1: 0,
    x2: 70,
    z2: 0,
    height: H_PROC,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-exit-n2', offset: 5.5, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara Mixing (EXIT-02)' },
      { id: 'op-exit-n3', offset: 24.0, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara Grey (EXIT-03)' },
      { id: 'op-waste-grey-n', offset: 30.2, width: 1.4, height: 2.3, doorType: 'swing_self_close', label: 'Pintu Limbah Grey ke Yard TPS' },
      { id: 'op-waste-white-n', offset: 36.2, width: 1.4, height: 2.3, doorType: 'swing_self_close', label: 'Pintu Limbah White ke Yard TPS' },
      { id: 'op-exit-n4', offset: 44.0, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara White (EXIT-04)' },
    ],
  },
  {
    id: 'wall-north-wh-e',
    x1: 70,
    z1: 0,
    x2: 84,
    z2: 0,
    height: H_WH,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-exit-n5', offset: 8.5, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Utara FG (EXIT-05)' },
    ],
  },

  // West exterior wall (X = 0, Z = 0..48) — 3 RM Docks + West Emergency Exit
  {
    id: 'wall-west',
    x1: 0,
    z1: 0,
    x2: 0,
    z2: 48,
    height: H_WH,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-dock-rm1', offset: 8.4, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock RM-1 (Kering)', hasAirCurtain: true },
      { id: 'op-dock-rm2', offset: 22.4, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock RM-2 (Cold RM)', hasAirCurtain: true },
      { id: 'op-dock-rm3', offset: 34.4, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock RM-3 (Cadangan)', hasAirCurtain: true },
      { id: 'op-exit-w1', offset: 44.5, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Barat (EXIT-06)' },
    ],
  },

  // East exterior wall (X = 84, Z = 0..48) — 4 FG Docks + Dirty Crate Door #5 + East Emergency Exit
  {
    id: 'wall-east',
    x1: 84,
    z1: 0,
    x2: 84,
    z2: 48,
    height: H_WH,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-exit-e1', offset: 1.5, width: 1.5, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Timur (EXIT-07)' },
      { id: 'op-dock-fg1', offset: 5.9, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock FG-1 (Ambient)', hasAirCurtain: true },
      { id: 'op-dock-fg2', offset: 13.9, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock FG-2 (Ambient)', hasAirCurtain: true },
      { id: 'op-dock-fg3', offset: 25.9, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock FG-3 (Frozen Reefer)', hasAirCurtain: true },
      { id: 'op-dock-fg4', offset: 32.9, width: 3.2, height: 3.4, doorType: 'dock', label: 'Dock FG-4 (Frozen Reefer)', hasAirCurtain: true },
      { id: 'op-dock-crate', offset: 42.2, width: 2.6, height: 2.8, doorType: 'dock', label: 'Pintu #5 Krat Kotor Kembali', hasAirCurtain: true },
    ],
  },

  // ================= HYGIENE ZONE SEPARATION WALLS =================
  // Black / Grey separation wall (X = 18, Z = 0..48) — Wooden pallets stop here!
  {
    id: 'wall-black-grey',
    x1: 18,
    z1: 0,
    x2: 18,
    z2: 48,
    height: H_GREY,
    thickness: 0.24,
    kind: 'partition',
    openings: [
      { id: 'op-rm-to-weigh', offset: 3.8, width: 2.2, height: 2.6, doorType: 'rapid_roll', label: 'Transfer RM ke Ruang Timbang' },
      { id: 'op-rm-to-bakpao', offset: 24.4, width: 2.0, height: 2.6, doorType: 'rapid_roll', label: 'Transfer RM ke Lini Bakpao' },
      { id: 'op-rm-to-wash', offset: 41.5, width: 1.6, height: 2.3, doorType: 'swing_self_close', label: 'Akses Bahan Filling / Cuci' },
    ],
  },

  // Mixing dust-extraction glass partition (X = 26, Z = 0..36)
  {
    id: 'wall-mixing-sep',
    x1: 26,
    z1: 0,
    x2: 26,
    z2: 36,
    height: H_GREY,
    thickness: 0.18,
    kind: 'glass_partition',
    openings: [
      { id: 'op-mix-roti-out', offset: 9.2, width: 2.6, height: 2.6, doorType: 'rapid_roll', label: 'Transfer Adonan Roti' },
      { id: 'op-mix-corridor', offset: 18.0, width: 2.5, height: 2.4, doorType: 'open', label: 'Koridor Pejalan Kaki' },
      { id: 'op-mix-bakpao-out', offset: 24.4, width: 2.2, height: 2.5, doorType: 'rapid_roll', label: 'Transfer Adonan Bakpao' },
    ],
  },

  // KILL-STEP BARRIER WALL (X = 52, Z = 0..48) — ZERO personnel doors! Only Tunnel Oven & Tunnel Steamer
  {
    id: 'wall-kill-step',
    x1: 52,
    z1: 0,
    x2: 52,
    z2: 48,
    height: H_WHITE,
    thickness: 0.34,
    kind: 'kill_step',
    openings: [
      { id: 'op-oven-pass', offset: 9.0, width: 3.0, height: 2.4, doorType: 'pass_through', label: 'Tunnel Oven Pass-Through (CCP-1)' },
      { id: 'op-steamer-pass', offset: 24.3, width: 2.4, height: 2.3, doorType: 'pass_through', label: 'Tunnel Steamer Pass-Through (CCP-1b)' },
    ],
  },

  // White / FG Dispatch separation wall (X = 70, Z = 0..48) — Conveyor ports only
  {
    id: 'wall-white-fg',
    x1: 70,
    z1: 0,
    x2: 70,
    z2: 48,
    height: H_WHITE,
    thickness: 0.24,
    kind: 'partition',
    openings: [
      { id: 'op-fg-roti-port', offset: 15.7, width: 1.6, height: 1.5, doorType: 'pass_through', label: 'Port Conveyor Roti ke FG' },
      { id: 'op-fg-bakpao-port', offset: 32.0, width: 1.6, height: 1.5, doorType: 'pass_through', label: 'Port Conveyor Bakpao ke FG' },
    ],
  },

  // ================= PRODUCTION HALL SOUTH WALL (Z = 48, X = 0..84) =================
  // Strictly Hygiene Lock controlled doors only + QC Sample Pass-Box
  {
    id: 'wall-hall-south',
    x1: 0,
    z1: 48,
    x2: 84,
    z2: 48,
    height: H_GREY,
    thickness: 0.26,
    kind: 'partition',
    openings: [
      { id: 'op-al-black-exit', offset: 8.2, width: 1.6, height: 2.3, doorType: 'swing_self_close', label: 'Hygiene Lock Black RM' },
      { id: 'op-al-grey-exit', offset: 22.2, width: 1.6, height: 2.3, doorType: 'swing_self_close', label: 'Hygiene Lock Grey' },
      { id: 'op-al-fill-exit', offset: 32.2, width: 1.6, height: 2.3, doorType: 'swing_self_close', label: 'Hygiene Lock Dapur Filling' },
      { id: 'op-al-white-exit', offset: 55.2, width: 1.6, height: 2.3, doorType: 'swing_self_close', label: 'Hygiene Lock White (Air Shower)' },
      { id: 'op-qc-passbox', offset: 69.0, width: 1.0, height: 1.5, doorType: 'pass_box', label: 'Pass-Box Sampel QC Lab' },
      { id: 'op-al-fg-exit', offset: 74.2, width: 1.6, height: 2.3, doorType: 'swing_self_close', label: 'Hygiene Lock FG Dispatch' },
    ],
  },

  // ================= INTERIOR SUB-ROOMS INSIDE PRODUCTION HALL =================
  // Black RM Chiller (X: 10..18, Z: 22..30) & Freezer (X: 10..18, Z: 30..37)
  { id: 'wall-cold-rm-n', x1: 10, z1: 22, x2: 18, z2: 22, height: 4.0, thickness: 0.2, kind: 'partition' },
  {
    id: 'wall-cold-rm-w',
    x1: 10,
    z1: 22,
    x2: 10,
    z2: 37,
    height: 4.0,
    thickness: 0.2,
    kind: 'partition',
    openings: [
      { id: 'op-chiller-rm', offset: 2.8, width: 1.8, height: 2.4, doorType: 'rapid_roll', label: 'Pintu Chiller RM' },
      { id: 'op-freezer-rm', offset: 10.6, width: 1.8, height: 2.4, doorType: 'rapid_roll', label: 'Pintu Freezer RM' },
    ],
  },
  { id: 'wall-cold-rm-mid', x1: 10, z1: 30, x2: 18, z2: 30, height: 4.0, thickness: 0.2, kind: 'partition' },
  { id: 'wall-cold-rm-s', x1: 10, z1: 37, x2: 18, z2: 37, height: 4.0, thickness: 0.2, kind: 'partition' },

  // Grey Waste Room (X: 46..52, Z: 0..4.5)
  {
    id: 'wall-waste-grey-s',
    x1: 46,
    z1: 4.5,
    x2: 52,
    z2: 4.5,
    height: 3.6,
    thickness: 0.18,
    kind: 'partition',
    openings: [
      { id: 'op-waste-grey-in', offset: 2.2, width: 1.4, height: 2.2, doorType: 'swing_self_close', label: 'Masuk Limbah Grey' },
    ],
  },
  { id: 'wall-waste-grey-w', x1: 46, z1: 0, x2: 46, z2: 4.5, height: 3.6, thickness: 0.18, kind: 'partition' },

  // White Waste Room (X: 52..58, Z: 0..4.5)
  {
    id: 'wall-waste-white-s',
    x1: 52,
    z1: 4.5,
    x2: 58,
    z2: 4.5,
    height: 3.6,
    thickness: 0.18,
    kind: 'partition',
    openings: [
      { id: 'op-waste-white-in', offset: 2.2, width: 1.4, height: 2.2, doorType: 'swing_self_close', label: 'Masuk Limbah White' },
    ],
  },
  { id: 'wall-waste-white-e', x1: 58, z1: 0, x2: 58, z2: 4.5, height: 3.6, thickness: 0.18, kind: 'partition' },

  // Wash Room Grey / Pan Washing (X: 18..25, Z: 38..48)
  {
    id: 'wall-wash-grey-n',
    x1: 18,
    z1: 38,
    x2: 25,
    z2: 38,
    height: 4.0,
    thickness: 0.18,
    kind: 'partition',
    openings: [
      { id: 'op-wash-grey', offset: 2.4, width: 1.8, height: 2.3, doorType: 'swing_self_close', label: 'Pintu Cuci Loyang Grey' },
    ],
  },
  {
    id: 'wall-filling-west',
    x1: 25,
    z1: 38,
    x2: 25,
    z2: 48,
    height: 4.0,
    thickness: 0.2,
    kind: 'partition',
    openings: [
      { id: 'op-fill-rm-hatch', offset: 4.2, width: 1.2, height: 1.6, doorType: 'pass_box', label: 'Hatch Bahan Filling' },
    ],
  },

  // Dapur Filling Tertutup (X: 25..39, Z: 38..48)
  {
    id: 'wall-filling-north',
    x1: 25,
    z1: 38,
    x2: 39,
    z2: 38,
    height: 4.0,
    thickness: 0.2,
    kind: 'glass_partition',
    openings: [
      { id: 'op-passbox-f4', offset: 3.9, width: 1.2, height: 1.6, doorType: 'pass_box', label: 'Pass-Box Filling F4' },
    ],
  },
  { id: 'wall-filling-east', x1: 39, z1: 38, x2: 39, z2: 48, height: 4.0, thickness: 0.2, kind: 'partition' },

  // White Chilled Bakpao Packing Room <= 15°C (X: 56..70, Z: 29.5..38)
  {
    id: 'wall-bakpao-pack-n',
    x1: 56,
    z1: 29.5,
    x2: 70,
    z2: 29.5,
    height: 4.0,
    thickness: 0.18,
    kind: 'glass_partition',
    openings: [
      { id: 'op-bakpao-pack-in', offset: 8.6, width: 1.8, height: 1.8, doorType: 'pass_through', label: 'Conveyor Blast Freezer' },
    ],
  },
  {
    id: 'wall-bakpao-pack-w',
    x1: 56,
    z1: 29.5,
    x2: 56,
    z2: 38,
    height: 4.0,
    thickness: 0.18,
    kind: 'glass_partition',
    openings: [
      { id: 'op-bakpao-pack-door', offset: 3.4, width: 1.4, height: 2.2, doorType: 'swing_self_close', label: 'Pintu Packing Bakpao' },
    ],
  },

  // White Packaging Storage (X: 52..62, Z: 38..48) + UV De-boxing Airlock
  {
    id: 'wall-pkg-store-n',
    x1: 52,
    z1: 38,
    x2: 62,
    z2: 38,
    height: 4.0,
    thickness: 0.18,
    kind: 'partition',
    openings: [
      { id: 'op-debox-uv', offset: 6.5, width: 1.8, height: 2.2, doorType: 'pass_box', label: 'Airlock Buka-Dus UV' },
    ],
  },
  { id: 'wall-pkg-wash-sep', x1: 62, z1: 38, x2: 62, z2: 48, height: 4.0, thickness: 0.18, kind: 'partition' },

  // White Wash Room (X: 62..70, Z: 38..48)
  {
    id: 'wall-wash-white-n',
    x1: 62,
    z1: 38,
    x2: 70,
    z2: 38,
    height: 4.0,
    thickness: 0.18,
    kind: 'partition',
    openings: [
      { id: 'op-wash-white', offset: 3.2, width: 1.6, height: 2.2, doorType: 'swing_self_close', label: 'Pintu Wash Room White' },
    ],
  },

  // FG Freezer -20°C + Cold Anteroom +5°C (X: 75..84, Z: 25..38)
  {
    id: 'wall-fg-cold-n',
    x1: 75,
    z1: 25,
    x2: 84,
    z2: 25,
    height: 5.0,
    thickness: 0.22,
    kind: 'partition',
    openings: [
      { id: 'op-fg-cold-in', offset: 1.8, width: 2.0, height: 2.6, doorType: 'rapid_roll', label: 'Pintu Freezer FG -20°C' },
    ],
  },
  {
    id: 'wall-fg-cold-w',
    x1: 75,
    z1: 25,
    x2: 75,
    z2: 38,
    height: 5.0,
    thickness: 0.22,
    kind: 'partition',
    openings: [
      { id: 'op-fg-bakpao-in', offset: 5.8, width: 1.8, height: 2.4, doorType: 'rapid_roll', label: 'Masuk Karton Beku' },
    ],
  },
  { id: 'wall-fg-cold-s', x1: 75, z1: 38, x2: 84, z2: 38, height: 5.0, thickness: 0.22, kind: 'partition' },

  // FG Return Crate Wash Room (X: 70..84, Z: 38..48)
  {
    id: 'wall-crate-wash-n',
    x1: 70,
    z1: 38,
    x2: 75,
    z2: 38,
    height: 4.0,
    thickness: 0.2,
    kind: 'partition',
    openings: [
      { id: 'op-clean-crate-out', offset: 1.6, width: 1.8, height: 2.2, doorType: 'rapid_roll', label: 'Keluar Krat Bersih ke FG' },
    ],
  },

  // ================= 2-STORY AMENITY BLOCK FLOOR 1 (X: 0..84, Z: 48..60) =================
  { id: 'wall-pers-west', x1: 0, z1: 48, x2: 0, z2: 60, height: H_AMEN_1, thickness: T, kind: 'exterior' },
  { id: 'wall-pers-east', x1: 84, z1: 48, x2: 84, z2: 60, height: H_AMEN_1, thickness: T, kind: 'exterior' },

  // South Main Facade Wall (Z = 60, X = 0..84) — Main Lobby Entrance + Staff Biometric Entries + Exits
  {
    id: 'wall-pers-south',
    x1: 0,
    z1: 60,
    x2: 84,
    z2: 60,
    height: H_AMEN_1,
    thickness: T,
    kind: 'exterior',
    openings: [
      { id: 'op-staff-main-w', offset: 10.8, width: 2.4, height: 2.3, doorType: 'emergency_exit', label: 'Pintu Karyawan Barat / EXIT-08' },
      { id: 'op-exit-s2', offset: 26.5, width: 1.6, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Selatan (EXIT-09)' },
      { id: 'op-lobby-main', offset: 39.8, width: 4.4, height: 2.6, doorType: 'open', label: 'Pintu Utama Lobby & Resepsionis' },
      { id: 'op-exit-s3', offset: 56.5, width: 1.6, height: 2.2, doorType: 'emergency_exit', label: 'Pintu Darurat Selatan Timur (EXIT-10)' },
      { id: 'op-staff-main-e', offset: 70.8, width: 2.4, height: 2.3, doorType: 'emergency_exit', label: 'Pintu Karyawan Timur / EXIT-11' },
    ],
  },

  // Dual-Corridor South Wall (Z = 57: separates Street-Clothes Corridor Z=57..60 from Rooms Z=51..57)
  {
    id: 'wall-pers-corridor-street',
    x1: 0,
    z1: 57,
    x2: 34,
    z2: 57,
    height: H_AMEN_1,
    thickness: 0.16,
    kind: 'partition',
    openings: [
      { id: 'op-corr-loker-m', offset: 9.2, width: 1.6, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Loker Pria' },
      { id: 'op-corr-klinik', offset: 23.2, width: 1.4, height: 2.1, doorType: 'swing_self_close', label: 'Pintu Klinik & Laktasi' },
      { id: 'op-corr-laundry', offset: 30.2, width: 1.4, height: 2.1, doorType: 'swing_self_close', label: 'Loket Laundry Seragam' },
    ],
  },
  {
    id: 'wall-pers-corridor-street-e',
    x1: 50,
    z1: 57,
    x2: 84,
    z2: 57,
    height: H_AMEN_1,
    thickness: 0.16,
    kind: 'partition',
    openings: [
      { id: 'op-corr-loker-w', offset: 8.2, width: 1.6, height: 2.1, doorType: 'swing_self_close', label: 'Masuk Loker Wanita' },
      { id: 'op-corr-qc-lab', offset: 25.0, width: 1.4, height: 2.1, doorType: 'swing_self_close', label: 'Pintu QC Lab (Restricted)' },
    ],
  },

  // Dual-Corridor North Wall (Z = 51: separates Rooms Z=51..57 from Uniformed Corridor Z=48..51)
  // Clinic back wall (X = 20..28) is 100% SOLID with NO rear door to production access!
  {
    id: 'wall-pers-corridor',
    x1: 0,
    z1: 51,
    x2: 84,
    z2: 51,
    height: H_AMEN_1,
    thickness: 0.16,
    kind: 'partition',
    openings: [
      { id: 'op-u-hl-black', offset: 8.2, width: 1.6, height: 2.2, doorType: 'open', label: 'Akses HL-Black' },
      { id: 'op-u-loker-m', offset: 14.0, width: 1.6, height: 2.2, doorType: 'open', label: 'Keluar Loker Pria (Berseragam)' },
      { id: 'op-u-laundry', offset: 30.2, width: 1.6, height: 2.2, doorType: 'open', label: 'Akses Produksi dari Galeri Sertifikat' },
      { id: 'op-u-lobby-staff', offset: 41.2, width: 1.8, height: 2.2, doorType: 'open', label: 'Akses Koridor Milestone di Belakang Resepsionis' },
      { id: 'op-u-loker-w', offset: 53.0, width: 1.6, height: 2.2, doorType: 'open', label: 'Keluar Loker Wanita (Berseragam)' },
      { id: 'op-u-hl-white', offset: 55.3, width: 1.6, height: 2.2, doorType: 'open', label: 'Akses HL-White High Care' },
      { id: 'op-u-qc', offset: 70.2, width: 1.4, height: 2.2, doorType: 'open', label: 'Akses QC Lab' },
      { id: 'op-u-hl-fg', offset: 74.2, width: 1.6, height: 2.2, doorType: 'open', label: 'Akses HL-FG Dispatch' },
    ],
  },

  // Amenity Floor 1 Room Dividers (Z = 51..57 / 60)
  { id: 'wall-pers-div1', x1: 20, z1: 51, x2: 20, z2: 57, height: H_AMEN_1, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div2', x1: 28, z1: 51, x2: 28, z2: 57, height: H_AMEN_1, thickness: 0.16, kind: 'partition' },
  { id: 'wall-pers-div3', x1: 34, z1: 51, x2: 34, z2: 60, height: H_AMEN_1, thickness: 0.18, kind: 'glass_partition' },
  { id: 'wall-pers-div4', x1: 50, z1: 51, x2: 50, z2: 60, height: H_AMEN_1, thickness: 0.18, kind: 'glass_partition' },
  { id: 'wall-pers-div5', x1: 68, z1: 51, x2: 68, z2: 57, height: H_AMEN_1, thickness: 0.16, kind: 'partition' },
];

/** Precomputed wall AABBs for walk-mode collision detection (skipping open doorways) */
function computeWallAABBs(walls: WallSegmentDef[]): BoxBounds2D[] {
  const boxes: BoxBounds2D[] = [];
  for (const w of walls) {
    const dx = w.x2 - w.x1;
    const dz = w.z2 - w.z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    const halfT = w.thickness / 2 + 0.06;

    const openings = [...(w.openings ?? [])].sort((a, b) => a.offset - b.offset);
    let cursor = 0;

    const pushSeg = (start: number, end: number, suffix: string) => {
      if (end - start < 0.15) return;
      const sx = w.x1 + ux * start;
      const sz = w.z1 + uz * start;
      const ex = w.x1 + ux * end;
      const ez = w.z1 + uz * end;
      boxes.push({
        id: `${w.id}-${suffix}`,
        minX: Math.min(sx, ex) - halfT,
        maxX: Math.max(sx, ex) + halfT,
        minZ: Math.min(sz, ez) - halfT,
        maxZ: Math.max(sz, ez) + halfT,
        height: w.height,
      });
    };

    openings.forEach((op, idx) => {
      if (op.offset > cursor) {
        pushSeg(cursor, op.offset, `seg-${idx}`);
      }
      cursor = op.offset + op.width;
    });
    if (cursor < len) {
      pushSeg(cursor, len, 'seg-end');
    }
  }
  return boxes;
}

export const WALL_AABBS: BoxBounds2D[] = computeWallAABBs(WALLS);

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    position: [44, 54, 108],
    target: [42, 0, 26],
    description: 'Tampak keseluruhan gedung produksi 84×48 m + Amenity 2 lantai 84×12 m',
  },
  {
    id: 'kawasan',
    label: 'Kawasan',
    shortLabel: 'Kawasan',
    position: [-26, 78, 128],
    target: [34, 0, 24],
    description: 'Masterplan kawasan 2,4 ha: 2 gerbang terpisah, timbang 60t, utilitas, WWTP, musholah & parkir',
  },
  {
    id: 'roti',
    label: 'Lini Roti',
    shortLabel: 'Lini Roti',
    position: [36, 17, 29],
    target: [36, 1.2, 10.5],
    description: 'Lini Roti (Takt 2,1 s): Timbang, 2× Spiral Mixer 160 kg, Make-up, Proofer, Tunnel Oven 15 m',
  },
  {
    id: 'bakpao',
    label: 'Lini Bakpao',
    shortLabel: 'Lini Bakpao',
    position: [35, 16, 42],
    target: [35, 1.2, 25.5],
    description: 'Lini Bakpao (Takt 4,2 s): Mixing, Sheeter, Encrusting, Proofer, Tunnel Steamer',
  },
  {
    id: 'filling',
    label: 'Filling',
    shortLabel: 'Filling',
    position: [32, 13, 52],
    target: [32, 1.0, 42.5],
    description: 'Dapur Filling tertutup (+10 Pa): Prep, Ketel Masak (CCP-2a), Blast Chiller (CCP-2b) & Pass-Box',
  },
  {
    id: 'highcare',
    label: 'High Care',
    shortLabel: 'High Care',
    position: [63, 19, 34],
    target: [61, 1.5, 18.0],
    description: 'Zona White (+15 Pa · H 6,5 m): Spiral Cooler, Slicer, HFFS, Metal Detector, Blast Freezer & Packing ≤15°C',
  },
  {
    id: 'gudang',
    label: 'Gudang',
    shortLabel: 'Gudang',
    position: [98, 26, 44],
    target: [77, 1.5, 22],
    description: 'Gudang FG (9 m), Freezer −20 °C, Ruang Cuci Krat Kembali & 4 Dock FG',
  },
];

export const TOUR_STOPS: TourStop[] = [
  {
    id: 'tour-01',
    index: 1,
    title: 'Gerbang Logistik, Silo Tepung & Gudang RM (9 m)',
    zone: 'black',
    cameraPosition: [-20, 22, 30],
    cameraTarget: [8, 1.5, 18],
    narration:
      'Truk bahan baku masuk gerbang logistik barat terpisah (112 m dari gerbang staf), melewati jembatan timbang 60 t, lalu bongkar di 3 Dock RM. Tepung curah disimpan di 2× Silo 30 t bebas karung; palet kayu berhenti di garis X=18 m.',
    gmpHaccpNote: 'PRP Penerimaan & Batas Palet Kayu (BRCGS Issue 9)',
  },
  {
    id: 'tour-02',
    index: 2,
    title: 'Blok Amenity 2 Lantai & Sistem 2 Koridor',
    zone: 'personnel',
    cameraPosition: [42, 18, 74],
    cameraTarget: [42, 1.5, 53],
    narration:
      'Staf masuk lewat koridor pakaian luar → loker pria/wanita → loket laundry seragam kode warna → koridor berseragam → 5 hygiene lock terpisah. Lantai 2 menampung kantor, training, SCADA, kantin 48 kursi, dan galeri pengunjung berkaca.',
    gmpHaccpNote: 'Segregasi 2 Koridor & Galeri Pengunjung Tanpa Masuk Zona Steril',
  },
  {
    id: 'tour-03',
    index: 3,
    title: 'Ruang Timbang Pusat & Dual Spiral Mixer 160 kg',
    zone: 'grey',
    stationId: 'R2',
    cameraPosition: [21.5, 10, 22],
    cameraTarget: [21.5, 1.2, 11.2],
    narration:
      'Dua Spiral Mixer 160 kg (R2 & R2b) yang disuplai pneumatik dari Silo Tepung menghilangkan bottleneck adonan 12.000 pcs/shift, dilengkapi ekstraksi debu dan bilik timbang alergen.',
    gmpHaccpNote: 'OPRP-3 Kontrol Alergen & Suplai Silo Tertutup Bebas Karung',
  },
  {
    id: 'tour-04',
    index: 4,
    title: 'Make-Up Lini Roti One Piece Flow',
    zone: 'grey',
    stationId: 'R4',
    cameraPosition: [34, 12, 23],
    cameraTarget: [34, 1.0, 10.5],
    narration:
      'Adonan mengalir kontinu tanpa menumpuk: Divider → Rounder → Intermediate Proofer → Moulder → Panning menuju Final Proofer pada takt 2,1 detik/pcs.',
    gmpHaccpNote: 'One Piece Flow WIP=1 & Koridor Pejalan Kaki 2,5 m Bebas Forklift',
  },
  {
    id: 'tour-05',
    index: 5,
    title: 'Final Proofer Roti (OPRP-1)',
    zone: 'grey',
    stationId: 'R9',
    cameraPosition: [43, 10, 21],
    cameraTarget: [43, 1.5, 10.5],
    narration:
      'Final Proofer menjaga 35–38 °C dan RH 80–85% selama 50–60 menit untuk fermentasi stabil sebelum masuk Tunnel Oven 15 m.',
    gmpHaccpNote: 'OPRP-1 Kontrol Suhu 35–38 °C & RH 80–85%',
  },
  {
    id: 'tour-06',
    index: 6,
    title: 'Kill-Step Barrier: Tunnel Oven 15 m (CCP-1)',
    zone: 'grey',
    stationId: 'R10',
    cameraPosition: [52, 13, 24],
    cameraTarget: [52, 1.5, 10.5],
    narration:
      'Tunnel Oven 15 m menembus dinding merah kill-step X=52 m (suhu inti ≥ 92 °C). Tidak ada pintu personel antar zona Grey dan White; loyang kembali melalui conveyor overhead steril.',
    gmpHaccpNote: 'CCP-1 Suhu Inti ≥ 92 °C & Dinding Pemisah Kill-Step X=52 m',
  },
  {
    id: 'tour-07',
    index: 7,
    title: 'Dapur Filling Tertutup (CCP-2a & 2b)',
    zone: 'filling',
    stationId: 'F2',
    cameraPosition: [32, 11, 51],
    cameraTarget: [32, 1.0, 42.5],
    narration:
      'Filling dimasak pada Ketel Jaket ≥ 75 °C (CCP-2a) lalu didinginkan cepat di Blast Chiller (CCP-2b) dan ditransfer lewat Pass-Box F4 ke mesin Encrusting Bakpao.',
    gmpHaccpNote: 'CCP-2a ≥ 75 °C ≥ 1 mnt & CCP-2b Pendinginan ≤ 2 Jam',
  },
  {
    id: 'tour-08',
    index: 8,
    title: 'Lini Bakpao & Tunnel Steamer (CCP-1b)',
    zone: 'grey',
    stationId: 'B7',
    cameraPosition: [45, 12, 36],
    cameraTarget: [45, 1.2, 25.5],
    narration:
      'Encrusting → Tray → Proofer → Tunnel Steamer tembus dinding kill-step X=52 m (suhu inti ≥ 85 °C) dengan pasokan uap bersih dari Gedung Utilitas Terpadu.',
    gmpHaccpNote: 'CCP-1b Suhu Inti Bakpao ≥ 85 °C & Tekanan Steam ≥ 1,2 bar',
  },
  {
    id: 'tour-09',
    index: 9,
    title: 'Zona High Care (+15 Pa · H 6,5 m): Spiral Cooler & Packing',
    zone: 'white',
    stationId: 'R12',
    cameraPosition: [63, 15, 24],
    cameraTarget: [63, 1.6, 13.0],
    narration:
      'Plafon walk-on 6,5 m menampung Spiral Cooler Ø4,5 m dan Spiral Blast Freezer. Roti didinginkan hingga < 35 °C sebelum Slicer, HFFS, Metal Detector (CCP-3), dan Checkweigher.',
    gmpHaccpNote: 'High Care +15 Pa HEPA H14 & CCP-3 Metal Detector Fe 1,5 mm',
  },
  {
    id: 'tour-10',
    index: 10,
    title: 'Packing Bakpao ≤15 °C & Airlock Kemasan UV',
    zone: 'white',
    stationId: 'B9b',
    cameraPosition: [62, 13, 44],
    cameraTarget: [62, 1.2, 33.5],
    narration:
      'Gudang kemasan berada tepat di sebelah ruang packing bakpao ≤15 °C dan masuk melalui airlock buka-dus UV — tanpa melewati zona bahan mentah.',
    gmpHaccpNote: 'Airlock Buka-Dus UV & Ruang Packing Terkendali ≤ 15 °C',
  },
  {
    id: 'tour-11',
    index: 11,
    title: 'Gudang FG (9 m), Freezer −20 °C & Cuci Krat',
    zone: 'fg',
    stationId: 'R17',
    cameraPosition: [95, 20, 34],
    cameraTarget: [78, 1.5, 24],
    narration:
      'Produk jadi mengalir lewat port conveyor ke lajur dolly ambient & Freezer −20 °C (+ anteroom +5 °C) menuju 4 Dock FG. Krat kotor kembali lewat Pintu #5 menuju ruang cuci krat terpisah.',
    gmpHaccpNote: 'OPRP-2 Rantai Dingin −20 °C & Segregasi Krat Kotor/Bersih',
  },
  {
    id: 'tour-12',
    index: 12,
    title: 'Kawasan Utilitas Terpadu, WWTP & Zona Staf Bebas Truk',
    zone: 'utilities',
    cameraPosition: [52, 46, -54],
    cameraTarget: [42, 1.5, -18],
    narration:
      'Sisi utara: WWTP tertutup (bawah angin), Yard TPS/B3/Kimia, Rumah Pompa Hidran, Gedung Utilitas Tahan Api 2 Jam, Cooling Tower (>40 m dari Boiler), WTP & Pipe Rack penuh. Sisi selatan 100% bebas truk dengan Musholah, Plaza Bendera, dan Parkir.',
    gmpHaccpNote: 'ISO/TS 22002-1 Utilitas, IPAL KLHK & 0 Persilangan Truk–Pejalan Kaki',
  },
];
