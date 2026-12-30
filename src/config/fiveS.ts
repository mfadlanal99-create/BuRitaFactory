import type {
  CleaningStationDef,
  FiveSAuditArea,
  FiveSConfig,
  FiveSViolationSeed,
  FloorTapeDef,
  LocationLabelDef,
  RedTagAreaDef,
  ShadowBoardDef,
  VisualBoardDef,
} from '../types';

const FLOOR_TAPE: FloorTapeDef[] = [
  // ================= 1. BLACK RM FORKLIFT LANES (X: 0..18, Z: 0..48) =================
  { id: 'ft-walk-black-w', color: 'yellow', kind: 'pedestrian_lane', x: 3.4, z: 22.0, width: 2.2, depth: 40.0, strokeWidth: 0.12, label: 'JALUR FORKLIFT RM BARAT' },
  { id: 'ft-walk-black-e', color: 'yellow', kind: 'pedestrian_lane', x: 16.4, z: 22.0, width: 2.0, depth: 40.0, strokeWidth: 0.12, label: 'BATAS PALET KAYU (X=18)' },
  { id: 'ft-walk-black-mid', color: 'yellow', kind: 'pedestrian_lane', x: 9.8, z: 19.5, width: 13.0, depth: 2.0, strokeWidth: 0.1 },

  // ================= 2. GREY PROCESS PEDESTRIAN CORRIDORS (NO FORKLIFTS! X: 18..52) =================
  { id: 'ft-walk-grey-central', color: 'yellow', kind: 'pedestrian_lane', x: 35.0, z: 19.2, width: 32.0, depth: 2.5, strokeWidth: 0.12, label: 'KORIDOR PEJALAN KAKI 2,5 M (TANPA FORKLIFT)' },
  { id: 'ft-walk-grey-north', color: 'yellow', kind: 'pedestrian_lane', x: 33.0, z: 2.2, width: 26.0, depth: 1.4, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-south', color: 'yellow', kind: 'pedestrian_lane', x: 35.0, z: 36.2, width: 32.0, depth: 1.5, strokeWidth: 0.1 },
  { id: 'ft-walk-grey-hl', color: 'yellow', kind: 'pedestrian_lane', x: 23.0, z: 42.0, width: 1.4, depth: 11.5, strokeWidth: 0.1 },

  // ================= 3. WHITE HIGH CARE PEDESTRIAN CORRIDORS (NO FORKLIFTS, NO BRIDGES! X: 52..70) =================
  { id: 'ft-walk-white-mid', color: 'yellow', kind: 'pedestrian_lane', x: 61.0, z: 20.5, width: 16.5, depth: 2.5, strokeWidth: 0.12, label: 'KORIDOR HIGH CARE (+15 Pa)' },
  { id: 'ft-walk-white-w', color: 'yellow', kind: 'pedestrian_lane', x: 53.6, z: 23.0, width: 1.4, depth: 34.0, strokeWidth: 0.1 },
  { id: 'ft-walk-white-e', color: 'yellow', kind: 'pedestrian_lane', x: 68.8, z: 18.0, width: 1.2, depth: 26.0, strokeWidth: 0.1 },
  { id: 'ft-walk-white-hl', color: 'yellow', kind: 'pedestrian_lane', x: 56.0, z: 42.0, width: 1.4, depth: 11.5, strokeWidth: 0.1 },

  // ================= 4. FG DISPATCH FORKLIFT & DOLLY LANES (X: 70..84) =================
  { id: 'ft-walk-fg-aisle', color: 'yellow', kind: 'pedestrian_lane', x: 82.0, z: 19.0, width: 2.0, depth: 34.0, strokeWidth: 0.12, label: 'JALUR FORKLIFT & DOLLY FG' },
  { id: 'ft-walk-fg-mid', color: 'yellow', kind: 'pedestrian_lane', x: 76.5, z: 21.5, width: 11.0, depth: 1.8, strokeWidth: 0.1 },
  { id: 'ft-walk-fg-hl', color: 'yellow', kind: 'pedestrian_lane', x: 75.0, z: 43.0, width: 1.4, depth: 9.5, strokeWidth: 0.1 },

  // Crosswalks at RM & FG forklift lanes
  { id: 'ft-xwalk-rm-1', color: 'yellow', kind: 'crosswalk', x: 3.4, z: 19.5, width: 2.2, depth: 1.5 },
  { id: 'ft-xwalk-fg-1', color: 'yellow', kind: 'crosswalk', x: 82.0, z: 21.5, width: 2.0, depth: 1.5 },

  // Storage Zone Outlines (Blue RM, Green FG, Red Quarantine, Yellow Allergen)
  { id: 'ft-rm-dry', color: 'blue', kind: 'rect_outline', x: 10.0, z: 9.5, width: 9.6, depth: 13.5, strokeWidth: 0.09, label: 'RM KERING 4-TIER FIFO' },
  { id: 'ft-fg-amb', color: 'green', kind: 'rect_outline', x: 79.0, z: 10.5, width: 5.5, depth: 11.5, strokeWidth: 0.09, label: 'LAJUR DOLLY KRAT FEFO' },
  { id: 'ft-quarantine-rm', color: 'red', kind: 'rect_outline', x: 4.5, z: 42.8, width: 5.6, depth: 6.5, strokeWidth: 0.12, label: 'KARANTINA RM' },
  { id: 'ft-allergen-rm', color: 'yellow', kind: 'rect_outline', x: 11.5, z: 42.8, width: 5.6, depth: 6.5, strokeWidth: 0.12, label: 'KANDANG ALERGEN' },
  { id: 'ft-fg-reject', color: 'red', kind: 'rect_outline', x: 72.5, z: 3.0, width: 4.0, depth: 3.4, strokeWidth: 0.1, label: 'REJECT / RETUR' },
  { id: 'ft-reject-r15', color: 'red', kind: 'rect_outline', x: 64.3, z: 17.6, width: 1.4, depth: 0.9, strokeWidth: 0.08 },
  { id: 'ft-reject-b10', color: 'red', kind: 'rect_outline', x: 65.6, z: 33.9, width: 1.4, depth: 0.9, strokeWidth: 0.08 },

  // Hazard Strips (Oven, Steamer, Kettle, Docks)
  { id: 'ft-haz-oven-w', color: 'hazard', kind: 'line', x: 44.7, z: 10.5, width: 0.35, depth: 2.8 },
  { id: 'ft-haz-oven-e', color: 'hazard', kind: 'line', x: 59.3, z: 10.5, width: 0.35, depth: 2.8 },
  { id: 'ft-haz-steam-w', color: 'hazard', kind: 'line', x: 46.7, z: 25.5, width: 0.35, depth: 2.4 },
  { id: 'ft-haz-steam-e', color: 'hazard', kind: 'line', x: 57.3, z: 25.5, width: 0.35, depth: 2.4 },
  { id: 'ft-haz-kettle', color: 'hazard', kind: 'line', x: 32.4, z: 41.6, width: 2.4, depth: 0.28 },

  // ISO 3864 Evacuation Paths (Green arrows to EXIT-01..11, max travel distance <= 45 m!)
  { id: 'ft-evac-rm-n', color: 'evacuation', kind: 'evac_path', x: 4.25, z: 10.0, width: 0.75, depth: 19.0, arrowDir: '-z' },
  { id: 'ft-evac-rm-w', color: 'evacuation', kind: 'evac_path', x: 2.2, z: 45.25, width: 3.6, depth: 0.75, arrowDir: '-x' },
  { id: 'ft-evac-mix-n', color: 'evacuation', kind: 'evac_path', x: 24.25, z: 9.8, width: 0.75, depth: 18.5, arrowDir: '-z' },
  { id: 'ft-evac-grey-n', color: 'evacuation', kind: 'evac_path', x: 42.75, z: 4.5, width: 0.75, depth: 8.5, arrowDir: '-z' },
  { id: 'ft-evac-white-n', color: 'evacuation', kind: 'evac_path', x: 62.75, z: 4.5, width: 0.75, depth: 8.5, arrowDir: '-z' },
  { id: 'ft-evac-fg-n', color: 'evacuation', kind: 'evac_path', x: 79.25, z: 4.5, width: 0.75, depth: 8.5, arrowDir: '-z' },
  { id: 'ft-evac-street-w', color: 'evacuation', kind: 'evac_path', x: 20.0, z: 58.5, width: 24.0, depth: 0.75, arrowDir: '-x' },
  { id: 'ft-evac-street-e', color: 'evacuation', kind: 'evac_path', x: 64.0, z: 58.5, width: 24.0, depth: 0.75, arrowDir: '+x' },

  // OPF Kanban WIP=1 Slots
  { id: 'ft-kb-r4-r5', color: 'white', kind: 'kanban_slot', x: 29.5, z: 10.5, width: 0.65, depth: 0.65 },
  { id: 'ft-kb-r5-r6', color: 'white', kind: 'kanban_slot', x: 31.6, z: 10.5, width: 0.65, depth: 0.65 },
  { id: 'ft-kb-r7-r8', color: 'white', kind: 'kanban_slot', x: 38.1, z: 10.5, width: 0.65, depth: 0.65 },
  { id: 'ft-kb-r14-r15', color: 'white', kind: 'kanban_slot', x: 62.8, z: 16.5, width: 0.65, depth: 0.65 },
  { id: 'ft-kb-r15-r16', color: 'white', kind: 'kanban_slot', x: 65.8, z: 16.5, width: 0.65, depth: 0.65 },
  { id: 'ft-kb-b4-b5', color: 'white', kind: 'kanban_slot', x: 31.3, z: 25.5, width: 0.65, depth: 0.65 },
  { id: 'ft-kb-b9b-b10', color: 'white', kind: 'kanban_slot', x: 63.4, z: 32.8, width: 0.65, depth: 0.65 },
];

const SHADOW_BOARDS: ShadowBoardDef[] = [
  { id: 'sb-black', label: 'Shadow Board Black RM', zone: 'black', colorCode: 'green', position: [17.7, 1.5, 16.0], rotationY: -Math.PI / 2, tools: ['Sapu Hijau', 'Pengki', 'Lap Kering', 'Tali Segel'] },
  { id: 'sb-roti', label: 'Shadow Board Lini Roti', zone: 'grey', colorCode: 'yellow', position: [30.0, 1.5, 0.3], rotationY: 0, tools: ['Sapu Kuning', 'Sikat Tepung', 'Scraper Putih', 'Pengki'] },
  { id: 'sb-bakpao', label: 'Shadow Board Lini Bakpao', zone: 'grey', colorCode: 'yellow', position: [24.6, 1.5, 41.0], rotationY: -Math.PI / 2, tools: ['Sapu Kuning', 'Wiper Lantai', 'Sikat Bowl', 'Pengki'] },
  { id: 'sb-filling', label: 'Shadow Board Filling', zone: 'filling', colorCode: 'blue', position: [38.7, 1.5, 42.5], rotationY: -Math.PI / 2, tools: ['Sikat Biru', 'Scraper Biru', 'Wiper Basah', 'Ember Biru'] },
  { id: 'sb-white-roti', label: 'Shadow Board High Care', zone: 'white', colorCode: 'white', position: [60.5, 1.5, 0.3], rotationY: 0, tools: ['Sapu Putih', 'Kuas Food-Grade', 'Scraper Putih', 'Vakum HEPA'] },
  { id: 'sb-fg', label: 'Shadow Board FG', zone: 'fg', colorCode: 'green', position: [70.3, 1.5, 10.5], rotationY: Math.PI / 2, tools: ['Sapu Hijau', 'Pengki', 'Cutter Aman'] },
];

const RED_TAG_AREAS: RedTagAreaDef[] = [
  {
    id: 'rt-black',
    label: 'RED TAG · BLACK RM',
    zone: 'black',
    position: [15.0, 0, 44.0],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-01', item: 'Palet kayu retak (2 pcs)', reason: 'Dilarang melewati garis X=18', date: '2026-12-26', pic: 'Gudang RM' },
    ],
  },
  {
    id: 'rt-grey',
    label: 'RED TAG · GREY',
    zone: 'grey',
    position: [36.0, 0, 2.5],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-02', item: 'Loyang penyok (4 pcs)', reason: 'Sulit disanitasi', date: '2026-12-27', pic: 'Prod Roti' },
    ],
  },
  {
    id: 'rt-white',
    label: 'RED TAG · WHITE',
    zone: 'white',
    position: [66.5, 0, 2.5],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-03', item: 'Suction cup silikon aus', reason: 'Menunggu penggantian PM', date: '2026-12-28', pic: 'Maintenance' },
    ],
  },
  {
    id: 'rt-fg',
    label: 'RED TAG · FG',
    zone: 'fg',
    position: [72.5, 0, 3.0],
    size: [2.2, 1.8],
    items: [
      { tagCode: 'RT-04', item: 'Krat plastik retak (3 pcs)', reason: 'Dipisahkan sebelum cuci krat', date: '2026-12-29', pic: 'Gudang FG' },
    ],
  },
];

const LOCATION_LABELS: LocationLabelDef[] = [
  { id: 'loc-rma1', code: 'RM-A-01 (9m)', area: 'Dry RM', position: [10.0, 3.6, 4.5] },
  { id: 'loc-rma2', code: 'RM-A-02 (9m)', area: 'Dry RM', position: [10.0, 3.6, 9.5] },
  { id: 'loc-rma3', code: 'RM-A-03 (9m)', area: 'Dry RM', position: [10.0, 3.6, 14.5] },
  { id: 'loc-rmc1', code: 'RM-CHILLER', area: 'Cold RM', position: [14.2, 3.0, 26.0] },
  { id: 'loc-pkgw', code: 'PKG-HIGHCARE', area: 'Kemasan', position: [56.8, 3.0, 41.2] },
  { id: 'loc-fgf1', code: 'FG-FRZ-01', area: 'FG Freezer', position: [77.8, 3.4, 28.0] },
];

const CLEANING_STATIONS: CleaningStationDef[] = [
  { id: 'cs-grey', label: 'Cuci Loyang & Alat Grey', zone: 'grey', colorCode: 'yellow', position: [21.5, 0, 45.0], rotationY: 0, equipment: ['Sink 2 Bak', 'Rak Loyang', 'Sanitizer'] },
  { id: 'cs-filling', label: 'Stasiun Cleaning Filling', zone: 'filling', colorCode: 'blue', position: [37.5, 0, 46.2], rotationY: Math.PI, equipment: ['Sink Filling', 'Sikat Biru', 'Klorin 100ppm'] },
  { id: 'cs-white', label: 'Wash Room White', zone: 'white', colorCode: 'white', position: [66.0, 0, 45.0], rotationY: 0, equipment: ['Sink High Care', 'Alkohol 70%', 'Vakum HEPA'] },
];

const SOP_BOARDS: VisualBoardDef[] = [
  { id: 'sop-roti-mix', title: 'SOP DUAL MIXER 160 KG', subtitle: 'Silo 2×30 t · Takt 2,1 s', kind: 'sop', zone: 'grey', position: [21.5, 1.8, 0.3], rotationY: 0 },
  { id: 'sop-roti-opf', title: 'STANDAR OPF LINI ROTI', subtitle: 'WIP = 1 · Oven 15 m CCP-1', kind: 'opl', zone: 'grey', position: [36.0, 1.8, 0.3], rotationY: 0 },
  { id: 'sop-filling', title: 'OPL CCP-2a & 2b FILLING', subtitle: 'Masak ≥ 75 °C · Blast Chill ≤ 2 jam', kind: 'opl', zone: 'filling', position: [32.0, 1.8, 47.6], rotationY: Math.PI },
  { id: 'sop-white', title: 'SOP HIGH CARE & CCP-3', subtitle: 'HEPA +15 Pa · Metal Detector', kind: 'sop', zone: 'white', position: [65.0, 1.8, 0.3], rotationY: 0 },
];

const AUDIT_BOARDS: VisualBoardDef[] = [
  { id: 'audit-5s-main', title: 'PAPAN AUDIT 5S INTERNASIONAL', subtitle: 'Target Skor ≥ 85% · BRCGS / FSSC 22000', kind: 'audit', zone: 'personnel', position: [35.0, 1.8, 51.3], rotationY: 0 },
  { id: 'tier-meeting', title: 'TIER MEETING & KPI BOARD', subtitle: 'SQDCM · OEE · Andon', kind: 'tier_meeting', zone: 'personnel', position: [49.0, 1.8, 51.3], rotationY: 0 },
];

const AUDIT_AREAS: FiveSAuditArea[] = [
  {
    id: 'area-black',
    name: 'Gudang RM 9 m & Silo (Black)',
    zone: 'black',
    cameraPreset: 'gudang',
    cameraPosition: [-12, 16, 30],
    cameraTarget: [9.0, 1.2, 18],
    criteria: [
      { id: 'bl-1', pillar: 'Seiri', text: 'Palet kayu berhenti di garis X=18; barang hold di kandang karantina.' },
      { id: 'bl-2', pillar: 'Seiton', text: 'Rak 4 tingkat FIFO/FEFO & kandang alergen kuning rapi.' },
      { id: 'bl-3', pillar: 'Seiso', text: 'Area silo tepung & lantai epoxy bebas debu/hama.' },
      { id: 'bl-4', pillar: 'Seiketsu', text: 'APAR, pintu darurat, dan bait station tidak terhalang.' },
      { id: 'bl-5', pillar: 'Shitsuke', text: 'Log suhu Chiller/Freezer RM terisi setiap shift.' },
    ],
  },
  {
    id: 'area-roti',
    name: 'Lini Roti & Dual Mixer (Grey)',
    zone: 'grey',
    cameraPreset: 'roti',
    cameraPosition: [36, 15, 28],
    cameraTarget: [36, 1.2, 10.5],
    criteria: [
      { id: 'rt-1', pillar: 'Seiri', text: 'Tidak ada loyang penyok/alat tak terpakai di lantai produksi.' },
      { id: 'rt-2', pillar: 'Seiton', text: 'Alat kebersihan kuning terpasang lengkap di shadow board.' },
      { id: 'rt-3', pillar: 'Seiso', text: 'Dual Mixer 160 kg & overhead pan-return bersih bebas kerak.' },
      { id: 'rt-4', pillar: 'Seiketsu', text: 'Koridor pejalan kaki 2,5 m bebas troli/forklift.' },
      { id: 'rt-5', pillar: 'Shitsuke', text: 'Operator memakai seragam kode hijau Grey + hairnet.' },
    ],
  },
  {
    id: 'area-bakpao',
    name: 'Lini Bakpao & Dapur Filling',
    zone: 'filling',
    cameraPreset: 'bakpao',
    cameraPosition: [34, 14, 44],
    cameraTarget: [34, 1.2, 32],
    criteria: [
      { id: 'bp-1', pillar: 'Seiri', text: 'Wadah filling hanya lewat Pass-Box F4.' },
      { id: 'bp-2', pillar: 'Seiton', text: 'Alat biru dapur filling terpisah dari alat kuning Grey.' },
      { id: 'bp-3', pillar: 'Seiso', text: 'Slot drain dapur filling bersih bebas sisa minyak.' },
      { id: 'bp-4', pillar: 'Seiketsu', text: 'Pintu dapur filling tertutup & CCP-2a/2b aktif.' },
      { id: 'bp-5', pillar: 'Shitsuke', text: 'Personel seragam oranye tidak menyeberang ke lini utama.' },
    ],
  },
  {
    id: 'area-white',
    name: 'High Care +15 Pa (White)',
    zone: 'white',
    cameraPreset: 'highcare',
    cameraPosition: [62, 16, 32],
    cameraTarget: [61, 1.5, 18],
    criteria: [
      { id: 'wh-1', pillar: 'Seiri', text: 'Reject bin metal detector terkunci & dikosongkan rutin.' },
      { id: 'wh-2', pillar: 'Seiton', text: 'Kemasan masuk lewat Airlock Buka-Dus UV (tanpa karton luar).' },
      { id: 'wh-3', pillar: 'Seiso', text: 'Plafon walk-on 6,5 m & Spiral Cooler bersih bebas remah.' },
      { id: 'wh-4', pillar: 'Seiketsu', text: 'Suhu Ruang Packing Bakpao ≤ 15 °C & HEPA +15 Pa OK.' },
      { id: 'wh-5', pillar: 'Shitsuke', text: 'Uji test-piece CCP-3 dilakukan tepat waktu tiap 1 jam.' },
    ],
  },
  {
    id: 'area-fg',
    name: 'FG Dispatch, Cuci Krat & Amenity',
    zone: 'fg',
    cameraPreset: 'gudang',
    cameraPosition: [94, 22, 42],
    cameraTarget: [77, 1.5, 24],
    criteria: [
      { id: 'fg-1', pillar: 'Seiri', text: 'Krat kotor hanya masuk lewat Pintu #5 menuju ruang cuci krat.' },
      { id: 'fg-2', pillar: 'Seiton', text: 'Dolly krat ambient & palet Freezer −20 °C sesuai FEFO.' },
      { id: 'fg-3', pillar: 'Seiso', text: 'Anteroom +5 °C & Freezer FG bebas es/genangan.' },
      { id: 'fg-4', pillar: 'Seiketsu', text: 'Sistem 2 koridor & 5 hygiene lock beroperasi dengan interlock.' },
      { id: 'fg-5', pillar: 'Shitsuke', text: 'Papan audit 5S & Tier Meeting di Lobby ter-update.' },
    ],
  },
];

const VIOLATION_SEEDS: FiveSViolationSeed[] = [
  { id: 'viol-01', title: 'Alat kebersihan di luar Shadow Board', pillar: 'Seiton', zone: 'grey', position: [31.5, 0.3, 2.2], severity: 'minor', standardRef: '5S — Seiton', explanation: 'Sapu kuning tergeletak di lantai di luar shadow board.', visualType: 'tool_out_of_board' },
  { id: 'viol-02', title: 'Palet kayu melewati garis batas X=18', pillar: 'Seiton', zone: 'black', position: [16.8, 0.25, 14.0], severity: 'major', standardRef: 'BRCGS — Batas Palet Kayu', explanation: 'Palet kayu wajib berhenti di zona Black sebelum garis X=18 m.', visualType: 'pallet_outside_tape' },
  { id: 'viol-03', title: 'Pintu Hygiene Lock White terganjal terbuka', pillar: 'GMP', zone: 'white', position: [56.0, 1.0, 47.4], severity: 'critical', standardRef: 'GMP — Tekanan Positif (+15 Pa)', explanation: 'Pintu HL-White terbuka menjatuhkan gradien tekanan positif High Care.', visualType: 'airlock_door_open' },
  { id: 'viol-04', title: 'Operator tanpa hairnet di zona Grey', pillar: 'GMP', zone: 'grey', position: [34.5, 1.65, 27.2], severity: 'critical', standardRef: 'GMP — Higiene Personel', explanation: 'Rambut adalah bahaya fisik; hairnet wajib dipakai 100% di produksi.', visualType: 'worker_no_hairnet' },
  { id: 'viol-05', title: 'ILT terpasang tepat di atas jalur produk terbuka', pillar: 'GMP', zone: 'white', position: [60.6, 2.8, 10.5], severity: 'critical', standardRef: 'ISO/TS 22002-1 — Pest Control', explanation: 'ILT dilarang berada di atas produk terbuka pasca kill-step.', visualType: 'ilt_over_product' },
  { id: 'viol-06', title: 'Wadah filling tanpa label alergen & lot', pillar: 'Seiri', zone: 'filling', position: [34.0, 0.7, 41.5], severity: 'major', standardRef: 'OPRP-3 — Kontrol Alergen', explanation: 'Wadah bahan isi wajib berlabel identitas, tanggal buka & alergen.', visualType: 'unlabeled_container' },
  { id: 'viol-07', title: 'APAR terhalang troli kosong', pillar: 'Seiketsu', zone: 'fg', position: [71.2, 0.6, 19.5], severity: 'major', standardRef: 'K3 — Permenaker 04/1980', explanation: 'APAR harus bebas hambatan radius minimal 1 m setiap saat.', visualType: 'blocked_apar' },
  { id: 'viol-08', title: 'Tumpahan tepung di ruang mixing', pillar: 'Seiso', zone: 'grey', position: [22.8, 0.06, 14.8], severity: 'minor', standardRef: '5S — Seiso', explanation: 'Tumpahan tepung menimbulkan bahaya slip dan menarik hama.', visualType: 'spill_on_floor' },
];

export const FIVE_S_CONFIG: FiveSConfig = {
  floorTape: FLOOR_TAPE,
  shadowBoards: SHADOW_BOARDS,
  redTagAreas: RED_TAG_AREAS,
  locationLabels: LOCATION_LABELS,
  cleaningStations: CLEANING_STATIONS,
  sopBoards: SOP_BOARDS,
  auditBoards: AUDIT_BOARDS,
  auditAreas: AUDIT_AREAS,
  violationSeeds: VIOLATION_SEEDS,
};
