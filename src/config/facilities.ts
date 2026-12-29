import type {
  AirlockDef,
  AirPressureArrowDef,
  BaitStationDef,
  CableTrayDef,
  CrossoverBridgeDef,
  DrainDef,
  ElectricalPanelDef,
  FacilityConfig,
  FirePipeDef,
  FlowPathDef,
  HvacDiffuserDef,
  HvacDuctDef,
  HygieneFixtureDef,
  IltDef,
  RoomClimateTarget,
  SafetyItemDef,
  StorageRackDef,
  UtilityEquipmentDef,
  UtilityPipeDef,
} from '../types';
import { FLOW_COLORS } from './constants';

const DRAINS: DrainDef[] = [
  { id: 'dr-mix-r', position: [18.5, 0.01, 6.2], length: 3.0, width: 0.25, area: 'Mixing Roti' },
  { id: 'dr-mix-b', position: [18.4, 0.01, 22.8], length: 2.6, width: 0.25, area: 'Mixing Bakpao' },
  { id: 'dr-proofer-r', position: [28.7, 0.01, 10.6], length: 2.4, width: 0.25, area: 'Final Proofer' },
  { id: 'dr-steamer', position: [34.5, 0.01, 24.1], length: 3.5, width: 0.25, area: 'Steamer Grey' },
  { id: 'dr-filling-1', position: [30.4, 0.01, 34.4], length: 3.0, width: 0.25, area: 'Dapur Filling' },
  { id: 'dr-filling-2', position: [33.5, 0.01, 34.4], length: 2.2, width: 0.25, area: 'Prep Filling' },
  { id: 'dr-wash-g', position: [16.5, 0.01, 33.8], length: 2.5, width: 0.25, area: 'Wash Room Grey' },
  { id: 'dr-wash-w', position: [48.2, 0.01, 33.8], length: 2.5, width: 0.25, area: 'Wash Room White' },
  { id: 'dr-tps', position: [4.0, 0.01, 41.0], length: 3.0, width: 0.25, area: 'TPS Limbah' },
];

// ILTs positioned near entrances/doors, height ~2.2 m, NEVER above open product lines
const ILTS: IltDef[] = [
  { id: 'ilt-01', code: 'ILT-01', position: [0.3, 2.2, 6.8], rotationY: Math.PI / 2, area: 'Dock RM Kering' },
  { id: 'ilt-02', code: 'ILT-02', position: [0.3, 2.2, 19.8], rotationY: Math.PI / 2, area: 'Dock Cold RM' },
  { id: 'ilt-03', code: 'ILT-03', position: [14.25, 2.2, 1.8], rotationY: Math.PI / 2, area: 'Koridor Black/Grey' },
  { id: 'ilt-04', code: 'ILT-04', position: [19.8, 2.2, 35.75], rotationY: Math.PI, area: 'Pintu Airlock Grey' },
  { id: 'ilt-05', code: 'ILT-05', position: [40.2, 2.2, 35.75], rotationY: Math.PI, area: 'Pintu Airlock White' },
  { id: 'ilt-06', code: 'ILT-06', position: [59.7, 2.2, 9.8], rotationY: -Math.PI / 2, area: 'Dock FG Roti' },
  { id: 'ilt-07', code: 'ILT-07', position: [59.7, 2.2, 22.8], rotationY: -Math.PI / 2, area: 'Dock FG Bakpao' },
  { id: 'ilt-08', code: 'ILT-08', position: [7.6, 2.2, 43.7], rotationY: Math.PI, area: 'TPS Limbah' },
];

// Perimeter Bait Stations spaced every ~12-15m (outer + inner non-toxic monitoring traps)
const BAIT_STATIONS: BaitStationDef[] = [
  // Outer perimeter
  { id: 'bs-o1', code: 'BS-01', position: [4, 0, -0.6], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o2', code: 'BS-02', position: [18, 0, -0.6], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o3', code: 'BS-03', position: [32, 0, -0.6], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o4', code: 'BS-04', position: [46, 0, -0.6], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o5', code: 'BS-05', position: [58, 0, -0.6], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o6', code: 'BS-06', position: [60.6, 0, 8], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o7', code: 'BS-07', position: [60.6, 0, 22], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o8', code: 'BS-08', position: [60.6, 0, 36], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o9', code: 'BS-09', position: [-0.6, 0, 6], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o10', code: 'BS-10', position: [-0.6, 0, 18], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o11', code: 'BS-11', position: [-0.6, 0, 33.5], perimeter: 'outer', nonToxic: true },
  { id: 'bs-o12', code: 'BS-12', position: [-0.6, 0, 42], perimeter: 'outer', nonToxic: true },
  // Inner monitoring traps (STRICTLY non-toxic glue/mechanical inside food zones)
  { id: 'bs-i1', code: 'RT-I1', position: [0.5, 0, 2.0], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i2', code: 'RT-I2', position: [0.5, 0, 34.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i3', code: 'RT-I3', position: [14.5, 0, 34.8], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i4', code: 'RT-I4', position: [59.4, 0, 2.0], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i5', code: 'RT-I5', position: [59.4, 0, 34.5], perimeter: 'inner', nonToxic: true },
  { id: 'bs-i6', code: 'RT-I6', position: [35.4, 0, 1.0], perimeter: 'inner', nonToxic: true },
];

const SINKS_AND_AIRLOCKS: HygieneFixtureDef[] = [
  // Vestibule Black RM (X: 12.6..14.4, Z: 36.0..41.2)
  { id: 'hx-b-sink', kind: 'sink', label: 'Wastafel Vestibule RM', position: [12.95, 0, 38.6], rotationY: Math.PI / 2, zone: 'personnel' },

  // Airlock Grey (X: 19.2..24.0, Z: 36.0..41.2)
  { id: 'hx-g-sink', kind: 'sink', label: 'Wastafel Sensor Grey', position: [19.7, 0, 39.4], rotationY: Math.PI / 2, zone: 'personnel' },
  { id: 'hx-g-dryer', kind: 'hand_dryer', label: 'Hand Dryer', position: [19.7, 1.1, 38.2], rotationY: Math.PI / 2, zone: 'personnel' },
  { id: 'hx-g-boot', kind: 'bootwash', label: 'Boot Wash Grey', position: [21.6, 0, 37.8], rotationY: 0, zone: 'personnel' },
  { id: 'hx-g-turn', kind: 'turnstile', label: 'Interlock Grey', position: [21.6, 0, 36.6], rotationY: 0, zone: 'personnel' },
  { id: 'hx-g-mirror', kind: 'mirror_apd', label: 'Cermin Cek APD', position: [23.6, 1.4, 38.8], rotationY: -Math.PI / 2, zone: 'personnel' },

  // Airlock Filling (X: 24.0..28.8, Z: 36.0..41.2)
  { id: 'hx-f-sink', kind: 'sink', label: 'Wastafel Filling', position: [24.5, 0, 39.2], rotationY: Math.PI / 2, zone: 'personnel' },
  { id: 'hx-f-boot', kind: 'bootwash', label: 'Footbath Filling', position: [26.4, 0, 37.6], rotationY: 0, zone: 'personnel' },

  // Airlock White (X: 39.2..44.6, Z: 36.0..41.2)
  { id: 'hx-w-sink', kind: 'sink', label: 'Wastafel Sensor White', position: [39.7, 0, 39.6], rotationY: Math.PI / 2, zone: 'personnel' },
  { id: 'hx-w-dryer', kind: 'hand_dryer', label: 'Hand Dryer White', position: [39.7, 1.1, 38.5], rotationY: Math.PI / 2, zone: 'personnel' },
  { id: 'hx-w-boot', kind: 'bootwash', label: 'Boot Wash White', position: [41.9, 0, 38.8], rotationY: 0, zone: 'personnel' },
  { id: 'hx-w-shower', kind: 'air_shower', label: 'Air Shower High Care', position: [41.9, 0, 37.5], rotationY: 0, zone: 'personnel' },
  { id: 'hx-w-turn', kind: 'turnstile', label: 'Interlock White', position: [41.9, 0, 36.45], rotationY: 0, zone: 'personnel' },
  { id: 'hx-w-mirror', kind: 'mirror_apd', label: 'Cermin APD White', position: [44.2, 1.4, 39.0], rotationY: -Math.PI / 2, zone: 'personnel' },

  // Vestibule FG Dispatch (X: 52.0..54.4, Z: 36.0..41.2)
  { id: 'hx-fg-sink', kind: 'sink', label: 'Wastafel Vestibule FG', position: [52.45, 0, 38.6], rotationY: Math.PI / 2, zone: 'personnel' },
];

const EYEWASHES: HygieneFixtureDef[] = [
  { id: 'ew-01', kind: 'eyewash', label: 'Eyewash Washroom Grey', position: [18.4, 0, 31.2], rotationY: -Math.PI / 2, zone: 'grey' },
  { id: 'ew-02', kind: 'eyewash', label: 'Eyewash Washroom White', position: [50.8, 0, 31.2], rotationY: -Math.PI / 2, zone: 'white' },
  { id: 'ew-03', kind: 'eyewash', label: 'Eyewash WTP / Util', position: [34.0, 0, 45.6], rotationY: 0, zone: 'utilities' },
  { id: 'ew-qc', kind: 'eyewash', label: 'Eyewash QC Lab', position: [29.5, 0, 36.7], rotationY: Math.PI / 2, zone: 'personnel' },
];

// APAR Placement audited per Permenaker 04/1980: flush against solid walls (<=0.35m), <=15m coverage, 0 doorway/evac/walkway/rack overlaps
const FIRE_EXTINGUISHERS: SafetyItemDef[] = [
  { id: 'apar-01', code: 'APAR-01 (ABC 6kg)', kind: 'apar', position: [13.7, 0, 2.2], rotationY: -Math.PI / 2, area: 'Gudang RM Utara (Black)' },
  { id: 'apar-02', code: 'APAR-02 (ABC 6kg)', kind: 'apar', position: [13.7, 0, 31.8], rotationY: -Math.PI / 2, area: 'Gudang RM Selatan (Black)' },
  { id: 'apar-03', code: 'APAR-03 (ABC 6kg)', kind: 'apar', position: [35.65, 0, 12.2], rotationY: -Math.PI / 2, area: 'Lini Roti / Tunnel Oven R10' },
  { id: 'apar-04', code: 'APAR-04 (ABC 6kg)', kind: 'apar', position: [35.65, 0, 26.8], rotationY: -Math.PI / 2, area: 'Lini Bakpao / Tunnel Steamer B7' },
  { id: 'apar-05', code: 'APAR-05 (Class K / Foam)', kind: 'apar', position: [30.4, 0, 35.68], rotationY: Math.PI, area: 'Dapur Filling (Kettle F2)' },
  { id: 'apar-06', code: 'APAR-06 (ABC 6kg)', kind: 'apar', position: [51.7, 0, 18.8], rotationY: -Math.PI / 2, area: 'High Care (Slicer / HFFS)' },
  { id: 'apar-07', code: 'APAR-07 (ABC 6kg)', kind: 'apar', position: [52.3, 0, 16.5], rotationY: Math.PI / 2, area: 'Gudang FG & Dispatch' },
  { id: 'apar-08', code: 'APAR-08 (ABC 9kg)', kind: 'apar', position: [17.5, 0, 44.32], rotationY: 0, area: 'Utilitas — Boiler' },
  { id: 'apar-09', code: 'APAR-09 (CO2 5kg)', kind: 'apar', position: [46.7, 0, 44.32], rotationY: 0, area: 'Utilitas — Genset & MDP' },
  { id: 'apar-10', code: 'APAR-10 (CO2 5kg)', kind: 'apar', position: [29.1, 0, 40.3], rotationY: Math.PI / 2, area: 'QC Lab & Mikro' },
  { id: 'apar-11', code: 'APAR-11 (ABC 6kg)', kind: 'apar', position: [52.0, 0, 41.5], rotationY: 0, area: 'Koridor Personel / Kantin' },
  { id: 'apar-12', code: 'APAR-12 (ABC 6kg)', kind: 'apar', position: [14.4, 0, 41.5], rotationY: 0, area: 'Koridor Personel Barat / Loker' },
  { id: 'apar-13', code: 'APAR-13 (ABC 6kg)', kind: 'apar', position: [20.6, 0, 0.32], rotationY: 0, area: 'Lini Roti Barat (Mixing/Make-Up)' },
];

const HYDRANTS: SafetyItemDef[] = [
  { id: 'hyd-01', code: 'HYD-01', kind: 'hydrant', position: [0.4, 0, 16.0], rotationY: Math.PI / 2, area: 'Barat' },
  { id: 'hyd-02', code: 'HYD-02', kind: 'hydrant', position: [59.5, 0, 19.0], rotationY: -Math.PI / 2, area: 'Timur' },
  { id: 'hyd-03', code: 'HYD-03', kind: 'hydrant', position: [25.0, 0, 45.4], rotationY: Math.PI, area: 'Selatan Utilitas' },
];

const EMERGENCY_DOORS: SafetyItemDef[] = [
  { id: 'ed-01', code: 'EXIT-01', kind: 'emergency_door', position: [2.1, 0, 0.25], rotationY: 0, area: 'Utara Barat (Black RM)' },
  { id: 'ed-02', code: 'EXIT-02', kind: 'emergency_door', position: [15.7, 0, 0.25], rotationY: 0, area: 'Utara Tengah (Grey Produksi)' },
  { id: 'ed-03', code: 'EXIT-03', kind: 'emergency_door', position: [41.2, 0, 0.25], rotationY: 0, area: 'Utara (White High Care)' },
  { id: 'ed-04', code: 'EXIT-04', kind: 'emergency_door', position: [55.0, 0, 0.25], rotationY: 0, area: 'Utara Timur (FG)' },
  { id: 'ed-05', code: 'EXIT-05', kind: 'emergency_door', position: [0.25, 0, 29.2], rotationY: Math.PI / 2, area: 'Barat Selatan (Black RM)' },
  { id: 'ed-06', code: 'EXIT-06', kind: 'emergency_door', position: [59.75, 0, 32.5], rotationY: -Math.PI / 2, area: 'Timur Selatan (FG)' },
  { id: 'ed-07', code: 'EXIT-07', kind: 'emergency_door', position: [54.9, 0, 43.75], rotationY: Math.PI, area: 'Selatan Timur (Kantin)' },
  { id: 'ed-08', code: 'EXIT-08', kind: 'emergency_door', position: [12.0, 0, 43.75], rotationY: Math.PI, area: 'Selatan Barat (Karyawan)' },
  { id: 'ed-09', code: 'EXIT-09', kind: 'emergency_door', position: [26.4, 0, 43.75], rotationY: Math.PI, area: 'Selatan Tengah (Koridor / Filling)' },
  { id: 'ed-10', code: 'EXIT-10', kind: 'emergency_door', position: [33.5, 0, 0.25], rotationY: 0, area: 'Utara Grey Timur (Oven / Steamer)' },
  { id: 'ed-11', code: 'EXIT-11', kind: 'emergency_door', position: [45.6, 0, 43.75], rotationY: Math.PI, area: 'Selatan Timur (Koridor / White)' },
];

const FIRST_AID_KITS: SafetyItemDef[] = [
  { id: 'p3k-01', code: 'P3K-01', kind: 'p3k', position: [23.2, 1.5, 36.25], rotationY: 0, area: 'Airlock Grey' },
  { id: 'p3k-02', code: 'P3K-02', kind: 'p3k', position: [29.0, 1.5, 38.6], rotationY: Math.PI / 2, area: 'QC Lab' },
  { id: 'p3k-03', code: 'P3K-03', kind: 'p3k', position: [43.8, 1.5, 36.25], rotationY: 0, area: 'Airlock White' },
  { id: 'p3k-sup', code: 'P3K-04', kind: 'p3k', position: [44.8, 1.5, 36.8], rotationY: Math.PI / 2, area: 'Ruang Supervisor' },
];

// 100% strictly 90° orthogonal Above-Ceiling MEP Utility Pipe Rack (ceiling = 5.80m)
// Elevations: Water WTP/RO Y=4.85m, Refrigeration Y=4.95m, Compressed Air Y=5.02m, Steam Y=5.10m
// Source origins match K3-segregated South Utility Compound bays (Z=45.6..50.6).
const UTILITY_PIPES: UtilityPipeDef[] = [
  // 1. STEAM (Red #DC2626) at Y = 5.10 m — from BOIL-01 (X=16.2, Z=48.2)
  {
    id: 'pipe-steam-main',
    utility: 'steam',
    label: 'Steam Boiler Header (2,2 bar) → Tunnel Steamer B7',
    radius: 0.11,
    points: [
      [16.2, 1.6, 48.2],
      [16.2, 5.1, 48.2],
      [16.2, 5.1, 35.4],
      [35.2, 5.1, 35.4],
      [35.2, 5.1, 23.0],
      [35.2, 1.8, 23.0],
    ],
  },
  {
    id: 'pipe-steam-kettle',
    utility: 'steam',
    label: 'Steam Drop → Kettle Filling F2',
    radius: 0.085,
    points: [
      [30.4, 5.1, 35.4],
      [30.4, 5.1, 32.8],
      [30.4, 1.5, 32.8],
    ],
  },

  // 2. COMPRESSED AIR (Yellow #EAB308) at Y = 5.02 m — from CMP-01 (X=22.6, Z=48.2), Main Spine Z=18.6
  {
    id: 'pipe-air-main',
    utility: 'air',
    label: 'Udara Tekan Main Spine (6 bar) → Metal Detector B10',
    radius: 0.085,
    points: [
      [22.6, 1.6, 48.2],
      [22.6, 5.02, 48.2],
      [22.6, 5.02, 18.6],
      [48.2, 5.02, 18.6],
      [48.2, 5.02, 26.6],
      [48.2, 1.5, 26.6],
    ],
  },
  {
    id: 'pipe-air-west',
    utility: 'air',
    label: 'Udara Tekan Cabang Barat → R4/R5/R7 Roti',
    radius: 0.07,
    points: [
      [22.6, 5.02, 18.6],
      [19.2, 5.02, 18.6],
      [19.2, 5.02, 8.8],
      [19.2, 1.5, 8.8],
    ],
  },
  {
    id: 'pipe-air-b4',
    utility: 'air',
    label: 'Udara Tekan Drop → Encruster B4',
    radius: 0.065,
    points: [
      [24.8, 5.02, 18.6],
      [24.8, 5.02, 23.0],
      [24.8, 1.6, 23.0],
    ],
  },
  {
    id: 'pipe-air-r14',
    utility: 'air',
    label: 'Udara Tekan Drop → HFFS R14',
    radius: 0.065,
    points: [
      [42.8, 5.02, 18.6],
      [42.8, 5.02, 14.0],
      [42.8, 1.8, 14.0],
    ],
  },
  {
    id: 'pipe-air-r15',
    utility: 'air',
    label: 'Udara Tekan Drop → Metal Detector R15',
    radius: 0.065,
    points: [
      [46.3, 5.02, 18.6],
      [46.3, 5.02, 14.0],
      [46.3, 1.5, 14.0],
    ],
  },
  {
    id: 'pipe-air-b9b',
    utility: 'air',
    label: 'Udara Tekan Drop → HFFS Bakpao B9b',
    radius: 0.065,
    points: [
      [44.4, 5.02, 18.6],
      [44.4, 5.02, 26.6],
      [44.4, 1.7, 26.6],
    ],
  },

  // 3. REFRIGERATION (Cyan-Green #10B981) at Y = 4.95 m — from CHL-01 (X=30.1, Z=48.2), South Header Z=35.0
  {
    id: 'pipe-refrig-main',
    utility: 'refrigeration',
    label: 'Refrigerasi / Glycol Header → FG Cold Storage',
    radius: 0.1,
    points: [
      [30.1, 1.6, 48.2],
      [30.1, 4.95, 48.2],
      [30.1, 4.95, 35.0],
      [55.0, 4.95, 35.0],
      [55.0, 4.95, 24.0],
      [55.0, 2.2, 24.0],
    ],
  },
  {
    id: 'pipe-refrig-cold-rm',
    utility: 'refrigeration',
    label: 'Refrigerasi Cabang Barat → Cold Storage RM',
    radius: 0.085,
    points: [
      [30.1, 4.95, 35.0],
      [8.8, 4.95, 35.0],
      [8.8, 4.95, 20.0],
      [8.8, 2.2, 20.0],
    ],
  },
  {
    id: 'pipe-refrig-f3',
    utility: 'refrigeration',
    label: 'Refrigerasi Drop → Blast Chiller F3',
    radius: 0.075,
    points: [
      [27.2, 4.95, 35.0],
      [27.2, 4.95, 32.8],
      [27.2, 2.2, 32.8],
    ],
  },
  {
    id: 'pipe-refrig-b9a',
    utility: 'refrigeration',
    label: 'Refrigerasi Drop → Blast Freezer Spiral B9a',
    radius: 0.085,
    points: [
      [46.5, 4.95, 35.0],
      [46.5, 4.95, 20.2],
      [48.4, 4.95, 20.2],
      [48.4, 2.4, 20.2],
    ],
  },

  // 4. WATER WTP / RO (Blue #2563EB) at Y = 4.85 m — from TANK-RO (X=39.6, Z=48.4), South Header Z=35.6
  {
    id: 'pipe-water-main',
    utility: 'water',
    label: 'Air WTP / RO Header Barat → Airlocks, QC Lab & Wash Grey',
    radius: 0.09,
    points: [
      [39.6, 1.6, 48.4],
      [39.6, 4.85, 48.4],
      [39.6, 4.85, 35.6],
      [16.5, 4.85, 35.6],
      [16.5, 4.85, 33.4],
      [16.5, 1.4, 33.4],
    ],
  },
  {
    id: 'pipe-water-mixers',
    utility: 'water',
    label: 'Air WTP / RO Cabang Utara → Mixer B2 & Mixer R2',
    radius: 0.075,
    points: [
      [18.4, 4.85, 35.6],
      [18.4, 4.85, 5.2],
      [18.4, 1.8, 5.2],
    ],
  },
  {
    id: 'pipe-water-b2-drop',
    utility: 'water',
    label: 'Air WTP / RO Drop → Mixer Bakpao B2',
    radius: 0.065,
    points: [
      [18.4, 4.85, 21.8],
      [18.4, 1.6, 21.8],
    ],
  },
  {
    id: 'pipe-water-east',
    utility: 'water',
    label: 'Air WTP / RO Cabang Timur → Airlock White & Wash White',
    radius: 0.08,
    points: [
      [39.6, 4.85, 35.6],
      [48.0, 4.85, 35.6],
      [48.0, 4.85, 33.4],
      [48.0, 1.4, 33.4],
    ],
  },
];

const AIRLOCKS: AirlockDef[] = [
  {
    id: 'al-grey',
    name: 'Airlock Zona Grey',
    targetZone: 'grey',
    bounds: { id: 'al-grey-b', minX: 19.2, maxX: 24.0, minZ: 36.0, maxZ: 41.2 },
    entryPos: [21.6, 0, 41.2],
    exitPos: [21.6, 0, 36.0],
    hasAirShower: false,
    hasBootWash: true,
    hasInterlock: true,
  },
  {
    id: 'al-filling',
    name: 'Airlock Dapur Filling',
    targetZone: 'filling',
    bounds: { id: 'al-fill-b', minX: 24.0, maxX: 28.8, minZ: 36.0, maxZ: 41.2 },
    entryPos: [26.4, 0, 41.2],
    exitPos: [26.4, 0, 36.0],
    hasAirShower: false,
    hasBootWash: true,
    hasInterlock: true,
  },
  {
    id: 'al-white',
    name: 'Airlock High Care (White)',
    targetZone: 'white',
    bounds: { id: 'al-white-b', minX: 39.2, maxX: 44.6, minZ: 36.0, maxZ: 41.2 },
    entryPos: [41.9, 0, 41.2],
    exitPos: [41.9, 0, 36.0],
    hasAirShower: true,
    hasBootWash: true,
    hasInterlock: true,
  },
];

/**
 * Flow paths yang diverifikasi 0 persilangan silang:
 * - Material mentah (biru): X ∈ [1, 33.5]
 * - Produk matang (hijau): X ∈ [40.4, 59]
 * - Limbah (coklat): SW corner (X <= 5, Z >= 33.5) + jalur luar utara/barat
 * - Personel (ungu): Grey & White terpisah, White tidak pernah melintasi Grey
 */
const FLOW_PATHS: FlowPathDef[] = [
  {
    id: 'fp-mat-roti',
    type: 'material',
    subType: 'raw_rm',
    label: 'Alur RM Roti (Mentah)',
    color: FLOW_COLORS.material,
    points: [
      [1.0, 0.35, 15.2],
      [11.8, 0.35, 15.2],
      [11.8, 0.35, 5.2],
      [18.5, 0.35, 5.2],
      [21.1, 0.35, 5.2],
      [21.1, 0.35, 7.0],
      [16.2, 0.35, 7.0],
      [16.2, 0.35, 8.8],
      [30.5, 0.35, 8.8],
    ],
  },
  {
    id: 'fp-mat-bakpao',
    type: 'material',
    subType: 'raw_rm',
    label: 'Alur RM Bakpao (Mentah)',
    color: FLOW_COLORS.material,
    points: [
      [1.0, 0.35, 22.8],
      [13.5, 0.35, 22.8],
      [15.8, 0.35, 21.8],
      [21.2, 0.35, 21.8],
      [24.8, 0.35, 23.0],
      [31.2, 0.35, 23.0],
    ],
  },
  {
    id: 'fp-mat-filling',
    type: 'material',
    subType: 'filling_rm',
    label: 'Alur Bahan Filling',
    color: FLOW_COLORS.material,
    points: [
      [12.0, 0.35, 28.2],
      [20.4, 0.35, 28.2],
      [23.2, 0.35, 32.4],
      [25.0, 0.35, 32.4],
      [25.0, 0.35, 34.7],
      [33.5, 0.35, 34.7],
      [33.5, 0.35, 33.4],
    ],
  },
  {
    id: 'fp-cook-roti',
    type: 'cooked',
    subType: 'cooked_roti',
    label: 'Alur Produk Matang Roti',
    color: FLOW_COLORS.cooked,
    points: [
      [41.5, 0.38, 8.8],
      [49.9, 0.38, 8.8],
      [49.9, 0.38, 11.7],
      [40.4, 0.38, 11.7],
      [40.4, 0.38, 14.0],
      [59.0, 0.38, 14.0],
    ],
  },
  {
    id: 'fp-cook-bakpao',
    type: 'cooked',
    subType: 'cooked_bakpao',
    label: 'Alur Produk Matang Bakpao',
    color: FLOW_COLORS.cooked,
    points: [
      [40.8, 0.38, 23.0],
      [45.6, 0.38, 23.0],
      [45.6, 0.38, 20.2],
      [48.4, 0.38, 20.2],
      [48.4, 0.38, 24.4],
      [42.2, 0.38, 24.4],
      [42.2, 0.38, 26.6],
      [59.0, 0.38, 26.6],
    ],
  },
  {
    id: 'fp-pers-black',
    type: 'personnel',
    label: 'Alur Personel Black RM (via Loker & Vestibule)',
    color: '#6366F1',
    points: [
      [11.2, 0.25, 44.8],
      [11.2, 0.25, 41.8],
      [10.5, 0.25, 41.8],
      [10.5, 0.25, 40.2],
      [10.5, 0.25, 41.8],
      [13.5, 0.25, 41.8],
      [13.5, 0.25, 35.8],
      [13.5, 0.25, 33.5],
    ],
  },
  {
    id: 'fp-pers-grey',
    type: 'personnel',
    subType: 'grey_staff',
    label: 'Alur Personel Grey (via Loker & Koridor)',
    color: FLOW_COLORS.personnel,
    points: [
      [11.5, 0.25, 44.8],
      [11.5, 0.25, 42.1],
      [10.3, 0.25, 42.1],
      [10.3, 0.25, 40.2],
      [10.3, 0.25, 42.1],
      [21.6, 0.25, 42.1],
      [21.6, 0.25, 35.8],
      [21.6, 0.25, 31.2],
    ],
  },
  {
    id: 'fp-pers-filling',
    type: 'personnel',
    subType: 'filling_staff',
    label: 'Alur Personel Filling (via Loker & Koridor)',
    color: FLOW_COLORS.personnel,
    points: [
      [11.8, 0.25, 44.8],
      [11.8, 0.25, 42.4],
      [10.1, 0.25, 42.4],
      [10.1, 0.25, 40.2],
      [10.1, 0.25, 42.4],
      [26.4, 0.25, 42.4],
      [26.4, 0.25, 34.4],
    ],
  },
  {
    id: 'fp-pers-white',
    type: 'personnel',
    subType: 'white_staff',
    label: 'Alur Personel White (Terpisah via Koridor)',
    color: '#A855F7',
    points: [
      [12.4, 0.25, 44.8],
      [12.4, 0.25, 42.9],
      [41.9, 0.25, 42.9],
      [41.9, 0.25, 35.8],
      [41.9, 0.25, 28.0],
    ],
  },
  {
    id: 'fp-pers-fg',
    type: 'personnel',
    label: 'Alur Personel FG (via Vestibule FG)',
    color: '#8B5CF6',
    points: [
      [12.8, 0.25, 44.8],
      [12.8, 0.25, 43.4],
      [53.2, 0.25, 43.4],
      [53.2, 0.25, 35.8],
      [53.2, 0.25, 34.5],
    ],
  },
  {
    id: 'fp-waste-inner',
    type: 'waste',
    subType: 'waste_inner',
    label: 'Alur Limbah RM/Karantina ke TPS',
    color: FLOW_COLORS.waste,
    points: [
      [5.0, 0.3, 33.5],
      [5.0, 0.3, 36.2],
      [4.2, 0.3, 41.2],
      [4.2, 0.3, 47.4],
    ],
  },
  {
    id: 'fp-waste-outer',
    type: 'waste',
    subType: 'waste_outer',
    label: 'Jalur Limbah Luar (White/Grey → TPS)',
    color: FLOW_COLORS.waste,
    points: [
      [48.6, 0.3, -0.3],
      [48.6, 0.3, -1.2],
      [28.6, 0.3, -1.2],
      [-11.5, 0.3, -1.2],
      [-11.5, 0.3, 46.0],
      [4.2, 0.3, 46.0],
      [4.2, 0.3, 44.0],
    ],
  },
];

// Cascading positive pressure: White (+15 Pa) -> Grey (+10 Pa) -> Black (+5 Pa) -> Outside (0 Pa)
const AIR_PRESSURE_ARROWS: AirPressureArrowDef[] = [
  { id: 'ap-w-g-1', fromZone: 'White', toZone: 'Grey', fromPa: 15, toPa: 10, position: [36.0, 3.8, 15.0], direction: [-1, 0, 0] },
  { id: 'ap-w-g-2', fromZone: 'White', toZone: 'Grey', fromPa: 15, toPa: 10, position: [36.0, 3.8, 28.0], direction: [-1, 0, 0] },
  { id: 'ap-w-fg-1', fromZone: 'White', toZone: 'FG', fromPa: 15, toPa: 8, position: [52.0, 3.6, 14.0], direction: [1, 0, 0] },
  { id: 'ap-w-fg-2', fromZone: 'White', toZone: 'FG', fromPa: 15, toPa: 8, position: [52.0, 3.6, 26.6], direction: [1, 0, 0] },
  { id: 'ap-g-b-1', fromZone: 'Grey', toZone: 'Black', fromPa: 10, toPa: 5, position: [14.0, 3.6, 5.4], direction: [-1, 0, 0] },
  { id: 'ap-g-b-2', fromZone: 'Grey', toZone: 'Black', fromPa: 10, toPa: 5, position: [14.0, 3.6, 21.8], direction: [-1, 0, 0] },
  { id: 'ap-b-out-1', fromZone: 'Black', toZone: 'Luar', fromPa: 5, toPa: 0, position: [0.0, 3.8, 11.0], direction: [-1, 0, 0] },
  { id: 'ap-w-al', fromZone: 'White', toZone: 'Airlock', fromPa: 15, toPa: 5, position: [41.9, 3.2, 36.0], direction: [0, 0, 1] },
  { id: 'ap-g-al', fromZone: 'Grey', toZone: 'Airlock', fromPa: 10, toPa: 5, position: [21.6, 3.2, 36.0], direction: [0, 0, 1] },
];

// K3-Segregated South Utility Compound (Z=45.6..50.6, strictly clear of EXIT-08 X=12.0, EXIT-09 X=26.4, EXIT-11 X=45.6, Evac Spine Z=51.8)
// Plus Above-Ceiling AHU Penthouse Platforms (Y=5.25m, Z=37.5) & Isolated TPS Limbah Bins.
const EQUIPMENT_UNITS: UtilityEquipmentDef[] = [
  // Bay 1 — Boiler & Steam (X=13.8..19.4, Z=45.6..50.6)
  { id: 'ut-boiler', code: 'BOIL-01', name: 'Steam Boiler 1.5 T/h', kind: 'boiler', bay: 'boiler', subtitle: '2,2 bar · Food-Grade Steam', position: [16.2, 0, 48.2], size: [3.0, 2.4, 2.4], color: '#475569', label: 'BOIL-01 · 1.5T/h' },
  { id: 'ut-fuel', code: 'FUEL-01', name: 'Tangki Solar/Gas Bunded', kind: 'fuel_tank', bay: 'boiler', subtitle: 'Double-Wall Bund 2.500 L', position: [18.6, 0, 48.4], size: [1.3, 1.8, 1.8], color: '#B45309', label: 'FUEL-01 · BUND' },

  // Bay 2A — Compressed Air (X=20.4..24.8, Z=45.6..50.6)
  { id: 'ut-comp', code: 'CMP-01', name: 'Oil-Free Screw Compressor + Dryer', kind: 'compressor', bay: 'air_chiller', subtitle: '6 bar + Air Receiver', position: [22.6, 0, 48.2], size: [3.2, 2.0, 1.9], color: '#2563EB', label: 'CMP-01 · 6 bar' },

  // Bay 2B — Chiller Plant (X=28.0..32.2, Z=45.6..50.6)
  { id: 'ut-chiller', code: 'CHL-01', name: 'Water Chiller 120 kW + Glycol Buffer', kind: 'chiller', bay: 'air_chiller', subtitle: 'Glycol −5 °C / Process 2 °C', position: [30.1, 0, 48.2], size: [3.6, 2.4, 2.2], color: '#059669', label: 'CHL-01 · 120 kW' },

  // Bay 3 — WTP / RO & Tank Farm + Rumah Pompa Hidran (X=33.0..43.8, Z=45.6..50.6)
  { id: 'ut-tank-raw', code: 'TANK-RAW', name: 'Raw Water Tank 30 m³', kind: 'water_tank_raw', bay: 'water_fire', subtitle: 'Cadangan Air Baku PDAM', position: [34.4, 0, 48.4], size: [1.9, 1.9, 3.2], color: '#0369A1', label: 'RAW 30 m³' },
  { id: 'ut-wtp', code: 'WTP-01', name: 'WTP / RO Skid & UV Sterilizer', kind: 'wtp', bay: 'water_fire', subtitle: 'Food-Grade RO + UV', position: [37.0, 0, 48.2], size: [2.6, 2.2, 2.0], color: '#0284C7', label: 'WTP / RO + UV' },
  { id: 'ut-tank-ro', code: 'TANK-RO', name: 'Stainless RO Tank 20 m³', kind: 'water_tank_ro', bay: 'water_fire', subtitle: 'SUS 304 Food-Grade', position: [39.6, 0, 48.4], size: [1.8, 1.8, 3.0], color: '#CBD5E1', label: 'RO 20 m³' },
  { id: 'ut-tank-fire', code: 'TANK-FIRE', name: 'Fire Reserve Tank 50 m³', kind: 'water_tank_fire', bay: 'water_fire', subtitle: 'NFPA Hydrant Reserve', position: [41.8, 0, 48.6], size: [2.0, 2.0, 3.4], color: '#DC2626', label: 'FIRE 50 m³' },
  { id: 'ut-fpump', code: 'FPUMP-01', name: 'Rumah Pompa Hidran (E/D/J)', kind: 'fire_pump', bay: 'water_fire', subtitle: 'Electric + Diesel + Jockey', position: [43.5, 0, 47.0], size: [1.2, 1.6, 2.1], color: '#B91C1C', label: 'FIRE PUMP' },

  // Bay 4 — Gardu Listrik Terpisah & Berpagar (X=47.4..58.6, Z=45.6..50.6) — terpisah oleh EXIT-11 (X=45.6)
  { id: 'ut-trf', code: 'TRF-01', name: 'Gardu Trafo PLN 630 kVA', kind: 'transformer', bay: 'electrical', subtitle: '20 kV / 400 V Oil-Cooled', position: [48.8, 0, 48.4], size: [2.4, 2.2, 2.5], color: '#475569', label: 'TRAFO 630 kVA' },
  { id: 'ut-panel', code: 'MDP-01', name: 'Panel LVMDP Utama', kind: 'panel', bay: 'electrical', subtitle: '1000A Main Switchgear', position: [51.8, 0, 47.6], size: [2.8, 2.2, 1.2], color: '#334155', label: 'LVMDP 1000A' },
  { id: 'ut-genset', code: 'GEN-01', name: 'Silent Genset 500 kVA', kind: 'genset', bay: 'electrical', subtitle: 'Acoustic Hood + AMF/ATS', position: [56.0, 0, 48.2], size: [4.4, 2.2, 2.4], color: '#D97706', label: 'GENSET 500 kVA' },

  // Above-Ceiling AHU Plant Units (Steel Penthouse Platforms at Y=5.25m, Z=37.5)
  { id: 'ut-ahu-01', code: 'AHU-GREY', name: 'AHU-01 Medium Care (+10 Pa)', kind: 'ahu', bay: 'hvac', subtitle: '22–24 °C · RH 55–60% · F8', position: [22.0, 5.25, 37.5], size: [3.4, 1.8, 1.6], color: '#F59E0B', label: 'AHU-GREY +10Pa' },
  { id: 'ut-ahu-02', code: 'AHU-FILL', name: 'AHU-02 Dapur Filling (+8 Pa)', kind: 'ahu', bay: 'hvac', subtitle: '20–22 °C · RH 50–55% · F8', position: [31.0, 5.25, 37.5], size: [3.2, 1.8, 1.6], color: '#D97706', label: 'AHU-FILL +8Pa' },
  { id: 'ut-ahu-03', code: 'AHU-WHITE', name: 'AHU-03 High Care HEPA H13 (+15 Pa)', kind: 'ahu', bay: 'hvac', subtitle: '18–20 °C · RH 50–55% · HEPA H13', position: [44.0, 5.25, 37.5], size: [4.0, 2.0, 1.8], color: '#10B981', label: 'AHU-WHITE +15Pa' },
  { id: 'ut-ahu-04', code: 'AHU-WH', name: 'AHU-04 RM/FG Dehumidifier & Personnel AC', kind: 'ahu', bay: 'hvac', subtitle: 'Dry Warehouse & QC Lab', position: [10.5, 5.25, 37.5], size: [3.2, 1.8, 1.6], color: '#3B82F6', label: 'AHU-WH · DEHUM' },

  // Segregated waste bins inside TPS SW corner
  { id: 'tps-org', code: 'TPS-ORG', name: 'Bak Limbah Organik', kind: 'tps_bin', position: [1.8, 0, 39.2], size: [1.3, 1.1, 1.1], color: '#16A34A', label: 'ORGANIK' },
  { id: 'tps-anorg', code: 'TPS-ANR', name: 'Bak Limbah Anorganik', kind: 'tps_bin', position: [1.8, 0, 40.9], size: [1.3, 1.1, 1.1], color: '#EAB308', label: 'ANORGANIK' },
  { id: 'tps-b3', code: 'TPS-B3', name: 'Bak Limbah B3 Terkunci', kind: 'tps_bin', position: [1.8, 0, 42.6], size: [1.3, 1.1, 1.1], color: '#DC2626', label: 'LIMBAH B3' },
];

const STORAGE_RACKS: StorageRackDef[] = [
  { id: 'rk-rm-1', code: 'RM-A-01', kind: 'dry_rm', position: [6.8, 0, 5.2], size: [3.2, 1.2, 3.6], levels: 3, bays: 3, palletFillRatio: 0.85 },
  { id: 'rk-rm-2', code: 'RM-A-02', kind: 'dry_rm', position: [6.8, 0, 8.8], size: [3.2, 1.2, 3.6], levels: 3, bays: 3, palletFillRatio: 0.78 },
  { id: 'rk-rm-3', code: 'RM-A-03', kind: 'dry_rm', position: [6.8, 0, 12.2], size: [3.2, 1.2, 3.6], levels: 3, bays: 3, palletFillRatio: 0.9 },
  { id: 'rk-rm-cold', code: 'RM-C-01', kind: 'cold_rm', position: [8.8, 0, 20.0], size: [6.5, 1.4, 3.2], levels: 2, bays: 4, palletFillRatio: 0.8, tempLabel: '≤ 5 °C / −18 °C' },
  { id: 'rk-rm-pkg', code: 'RM-P-01', kind: 'packaging', position: [8.8, 0, 27.5], size: [6.5, 1.2, 3.2], levels: 3, bays: 4, palletFillRatio: 0.72 },
  { id: 'rk-rm-q', code: 'RM-Q-01', kind: 'quarantine', position: [6.2, 0, 33.0], size: [3.2, 1.2, 1.8], levels: 2, bays: 2, palletFillRatio: 0.45 },
  { id: 'rk-fg-1', code: 'FG-A-01', kind: 'fg_ambient', position: [55.2, 0, 5.5], size: [3.2, 1.2, 3.6], levels: 3, bays: 3, palletFillRatio: 0.75 },
  { id: 'rk-fg-2', code: 'FG-A-02', kind: 'fg_ambient', position: [55.2, 0, 9.2], size: [3.2, 1.2, 3.6], levels: 3, bays: 3, palletFillRatio: 0.68 },
  { id: 'rk-fg-f', code: 'FG-F-01', kind: 'fg_freezer', position: [55.2, 0, 22.8], size: [3.8, 1.4, 3.2], levels: 2, bays: 3, palletFillRatio: 0.7, tempLabel: '≤ −18 °C' },
];

// Wall-mounted Sub-Distribution Panels (SDP) per hygiene zone + Machine Local Control Panels (LCP)
const ELECTRICAL_PANELS: ElectricalPanelDef[] = [
  { id: 'ep-lvmdp', code: 'MDP-01', name: 'Panel LVMDP Utama', kind: 'lvmdp', position: [51.8, 1.1, 47.6], rotationY: 0, zone: 'utilities', ratingAmp: '1000A' },
  // Zone SDPs flush to interior partition walls
  { id: 'ep-sdp-rm', code: 'SDP-RM', name: 'Panel Distribusi Gudang RM', kind: 'sdp', position: [13.75, 1.45, 14.2], rotationY: -Math.PI / 2, zone: 'black', ratingAmp: '250A' },
  { id: 'ep-sdp-grey', code: 'SDP-GREY', name: 'Panel Distribusi Produksi Grey', kind: 'sdp', position: [14.25, 1.45, 14.2], rotationY: Math.PI / 2, zone: 'grey', ratingAmp: '400A' },
  { id: 'ep-sdp-fill', code: 'SDP-FILL', name: 'Panel Distribusi Dapur Filling', kind: 'sdp', position: [24.25, 1.45, 34.5], rotationY: Math.PI / 2, zone: 'filling', ratingAmp: '200A' },
  { id: 'ep-sdp-white', code: 'SDP-WHITE', name: 'Panel Distribusi High Care White', kind: 'sdp', position: [36.3, 1.45, 16.5], rotationY: Math.PI / 2, zone: 'white', ratingAmp: '400A' },
  { id: 'ep-sdp-fg', code: 'SDP-FG', name: 'Panel Distribusi Gudang FG', kind: 'sdp', position: [52.25, 1.45, 10.5], rotationY: Math.PI / 2, zone: 'fg', ratingAmp: '250A' },
  { id: 'ep-sdp-pers', code: 'SDP-PERS', name: 'Panel Distribusi Personel & QC Lab', kind: 'sdp', position: [44.85, 1.45, 39.8], rotationY: Math.PI / 2, zone: 'personnel', ratingAmp: '160A' },
  // Machine Local Control Panels (LCP)
  { id: 'ep-lcp-mixer', code: 'LCP-MIXER', name: 'LCP Spiral Mixer R2', kind: 'lcp', position: [18.5, 1.35, 3.3], rotationY: 0, zone: 'grey', ratingAmp: '100A' },
  { id: 'ep-lcp-oven', code: 'LCP-OVEN', name: 'LCP Tunnel Oven R10', kind: 'lcp', position: [32.8, 1.35, 7.2], rotationY: 0, zone: 'grey', ratingAmp: '250A' },
  { id: 'ep-lcp-steamer', code: 'LCP-STEAMER', name: 'LCP Tunnel Steamer B7', kind: 'lcp', position: [33.2, 1.35, 21.4], rotationY: 0, zone: 'grey', ratingAmp: '160A' },
  { id: 'ep-lcp-pack-r', code: 'LCP-PACK-R', name: 'LCP HFFS Roti R14', kind: 'lcp', position: [42.8, 1.35, 12.6], rotationY: 0, zone: 'white', ratingAmp: '63A' },
  { id: 'ep-lcp-pack-b', code: 'LCP-PACK-B', name: 'LCP HFFS Bakpao B9b', kind: 'lcp', position: [44.4, 1.35, 28.0], rotationY: Math.PI, zone: 'white', ratingAmp: '63A' },
  { id: 'ep-lcp-freezer', code: 'LCP-FREEZER', name: 'LCP Blast Freezer B9a', kind: 'lcp', position: [49.8, 1.35, 17.6], rotationY: Math.PI, zone: 'white', ratingAmp: '200A' },
];

// 100% strictly 90° orthogonal Above-Ceiling Electrical Cable Trays at Y = 4.65 m
const CABLE_TRAYS: CableTrayDef[] = [
  {
    id: 'ct-main-feeder',
    label: 'Feeder Utama LVMDP-01 → Spine Z=35.8 & Z=18.0',
    width: 0.5,
    points: [
      [51.8, 2.2, 47.6],
      [51.8, 4.65, 47.6],
      [51.8, 4.65, 35.8],
      [51.8, 4.65, 18.0],
    ],
  },
  {
    id: 'ct-spine-ew',
    label: 'Main Cable Tray Spine E–W (Z=18.0)',
    width: 0.45,
    points: [
      [51.8, 4.65, 18.0],
      [13.75, 4.65, 18.0],
    ],
  },
  {
    id: 'ct-spine-south',
    label: 'South Distribution Cable Tray Spine (Z=35.8)',
    width: 0.35,
    points: [
      [51.8, 4.65, 35.8],
      [24.25, 4.65, 35.8],
    ],
  },
  {
    id: 'ct-sdp-rm',
    label: 'Branch Tray → SDP-RM',
    width: 0.25,
    points: [
      [13.75, 4.65, 18.0],
      [13.75, 4.65, 14.2],
      [13.75, 2.0, 14.2],
    ],
  },
  {
    id: 'ct-sdp-grey',
    label: 'Branch Tray → SDP-GREY',
    width: 0.25,
    points: [
      [14.25, 4.65, 18.0],
      [14.25, 4.65, 14.2],
      [14.25, 2.0, 14.2],
    ],
  },
  {
    id: 'ct-sdp-fill',
    label: 'Branch Tray → SDP-FILL',
    width: 0.22,
    points: [
      [24.25, 4.65, 35.8],
      [24.25, 4.65, 34.5],
      [24.25, 2.0, 34.5],
    ],
  },
  {
    id: 'ct-sdp-white',
    label: 'Branch Tray → SDP-WHITE',
    width: 0.25,
    points: [
      [36.3, 4.65, 18.0],
      [36.3, 4.65, 16.5],
      [36.3, 2.0, 16.5],
    ],
  },
  {
    id: 'ct-sdp-fg',
    label: 'Branch Tray → SDP-FG',
    width: 0.25,
    points: [
      [51.8, 4.65, 18.0],
      [52.25, 4.65, 18.0],
      [52.25, 4.65, 10.5],
      [52.25, 2.0, 10.5],
    ],
  },
  {
    id: 'ct-sdp-pers',
    label: 'Branch Tray → SDP-PERS',
    width: 0.22,
    points: [
      [44.85, 4.65, 35.8],
      [44.85, 4.65, 39.8],
      [44.85, 2.0, 39.8],
    ],
  },
  {
    id: 'ct-lcp-mixer',
    label: 'Conduit Drop → LCP-MIXER (R2)',
    width: 0.16,
    points: [
      [18.5, 4.65, 18.0],
      [18.5, 4.65, 3.3],
      [18.5, 1.9, 3.3],
    ],
  },
  {
    id: 'ct-lcp-oven',
    label: 'Conduit Drop → LCP-OVEN (R10)',
    width: 0.18,
    points: [
      [32.8, 4.65, 18.0],
      [32.8, 4.65, 7.2],
      [32.8, 1.9, 7.2],
    ],
  },
  {
    id: 'ct-lcp-steamer',
    label: 'Conduit Drop → LCP-STEAMER (B7)',
    width: 0.16,
    points: [
      [33.2, 4.65, 18.0],
      [33.2, 4.65, 21.4],
      [33.2, 1.9, 21.4],
    ],
  },
  {
    id: 'ct-lcp-pack-r',
    label: 'Conduit Drop → LCP-PACK-R (R14)',
    width: 0.15,
    points: [
      [42.8, 4.65, 18.0],
      [42.8, 4.65, 12.6],
      [42.8, 1.9, 12.6],
    ],
  },
  {
    id: 'ct-lcp-pack-b',
    label: 'Conduit Drop → LCP-PACK-B (B9b)',
    width: 0.15,
    points: [
      [44.4, 4.65, 18.0],
      [44.4, 4.65, 28.0],
      [44.4, 1.9, 28.0],
    ],
  },
  {
    id: 'ct-lcp-freezer',
    label: 'Conduit Drop → LCP-FREEZER (B9a)',
    width: 0.18,
    points: [
      [49.8, 4.65, 18.0],
      [49.8, 4.65, 17.6],
      [49.8, 1.9, 17.6],
    ],
  },
];

// 100% strictly 90° orthogonal Above-Ceiling NFPA Fire Hydrant & Sprinkler Ring Main at Y = 4.45 m
const FIRE_PIPES: FirePipeDef[] = [
  {
    id: 'fire-riser',
    label: 'NFPA Riser FPUMP-01 → Perimeter Ring Main',
    radius: 0.09,
    points: [
      [43.5, 1.4, 47.0],
      [43.5, 4.45, 47.0],
      [43.5, 4.45, 35.2],
    ],
  },
  {
    id: 'fire-ring-perimeter',
    label: 'Perimeter Fire Ring Main (Z=2.0 / 35.2, X=2.0 / 58.0)',
    radius: 0.085,
    points: [
      [2.0, 4.45, 35.2],
      [58.0, 4.45, 35.2],
      [58.0, 4.45, 2.0],
      [2.0, 4.45, 2.0],
      [2.0, 4.45, 35.2],
    ],
  },
  {
    id: 'fire-cross-main',
    label: 'Sprinkler Cross-Main (Z=18.4)',
    radius: 0.065,
    points: [
      [2.0, 4.45, 18.4],
      [58.0, 4.45, 18.4],
    ],
  },
  {
    id: 'fire-drop-hyd-01',
    label: 'Drop → HYD-01 (Barat)',
    radius: 0.06,
    points: [
      [2.0, 4.45, 16.0],
      [0.4, 4.45, 16.0],
      [0.4, 1.1, 16.0],
    ],
  },
  {
    id: 'fire-drop-hyd-02',
    label: 'Drop → HYD-02 (Timur)',
    radius: 0.06,
    points: [
      [58.0, 4.45, 19.0],
      [59.5, 4.45, 19.0],
      [59.5, 1.1, 19.0],
    ],
  },
  {
    id: 'fire-drop-hyd-03',
    label: 'Drop → HYD-03 (Selatan Utilitas)',
    radius: 0.06,
    points: [
      [25.0, 4.45, 35.2],
      [25.0, 4.45, 45.4],
      [25.0, 1.1, 45.4],
    ],
  },
];

// 100% strictly 90° orthogonal Above-Ceiling HVAC Ducting (Supply Y=5.35m, Return Y=5.42m, Exhaust Y=5.30m)
const HVAC_DUCTS: HvacDuctDef[] = [
  // AHU-GREY (Medium Care +10 Pa)
  {
    id: 'duct-grey-sup-main',
    label: 'Supply Duct AHU-GREY → Lini Roti & Bakpao',
    kind: 'supply',
    width: 0.85,
    height: 0.45,
    points: [
      [22.0, 5.35, 37.5],
      [22.0, 5.35, 10.5],
    ],
  },
  {
    id: 'duct-grey-sup-roti',
    label: 'Supply Branch Grey Roti',
    kind: 'supply',
    width: 0.6,
    height: 0.35,
    points: [
      [18.5, 5.35, 10.5],
      [31.0, 5.35, 10.5],
    ],
  },
  {
    id: 'duct-grey-sup-bakpao',
    label: 'Supply Branch Grey Bakpao',
    kind: 'supply',
    width: 0.55,
    height: 0.32,
    points: [
      [22.0, 5.35, 23.8],
      [29.5, 5.35, 23.8],
    ],
  },
  {
    id: 'duct-grey-ret',
    label: 'Return Duct AHU-GREY',
    kind: 'return',
    width: 0.7,
    height: 0.38,
    points: [
      [21.0, 5.42, 37.5],
      [21.0, 5.42, 15.0],
      [26.0, 5.42, 15.0],
    ],
  },

  // AHU-FILL (Dapur Filling +8 Pa)
  {
    id: 'duct-fill-sup',
    label: 'Supply Duct AHU-FILL → Dapur Filling',
    kind: 'supply',
    width: 0.65,
    height: 0.35,
    points: [
      [31.0, 5.35, 37.5],
      [31.0, 5.35, 31.8],
      [33.5, 5.35, 31.8],
    ],
  },
  {
    id: 'duct-fill-ret',
    label: 'Return Duct AHU-FILL',
    kind: 'return',
    width: 0.5,
    height: 0.3,
    points: [
      [32.0, 5.42, 37.5],
      [32.0, 5.42, 33.8],
    ],
  },

  // AHU-WHITE (High Care HEPA H13 +15 Pa)
  {
    id: 'duct-white-sup-main',
    label: 'Supply Duct AHU-WHITE HEPA H13 → High Care',
    kind: 'supply',
    width: 0.95,
    height: 0.5,
    points: [
      [44.0, 5.35, 37.5],
      [44.0, 5.35, 8.8],
    ],
  },
  {
    id: 'duct-white-sup-roti',
    label: 'Supply Branch HEPA White Roti',
    kind: 'supply',
    width: 0.65,
    height: 0.35,
    points: [
      [44.0, 5.35, 8.8],
      [48.5, 5.35, 8.8],
    ],
  },
  {
    id: 'duct-white-sup-pack',
    label: 'Supply Branch HEPA Packing Roti',
    kind: 'supply',
    width: 0.6,
    height: 0.32,
    points: [
      [44.0, 5.35, 14.0],
      [48.5, 5.35, 14.0],
    ],
  },
  {
    id: 'duct-white-sup-bakpao',
    label: 'Supply Branch HEPA Packing Bakpao',
    kind: 'supply',
    width: 0.55,
    height: 0.32,
    points: [
      [44.0, 5.35, 25.0],
      [48.0, 5.35, 25.0],
    ],
  },
  {
    id: 'duct-white-ret',
    label: 'Return Duct AHU-WHITE',
    kind: 'return',
    width: 0.75,
    height: 0.4,
    points: [
      [43.0, 5.42, 37.5],
      [43.0, 5.42, 16.5],
      [49.0, 5.42, 16.5],
    ],
  },

  // AHU-WH (RM/FG Dehumidifier & Personnel/QC Lab AC)
  {
    id: 'duct-wh-sup-rm',
    label: 'Supply Duct AHU-WH → Gudang RM Kering',
    kind: 'supply',
    width: 0.7,
    height: 0.38,
    points: [
      [10.5, 5.35, 37.5],
      [10.5, 5.35, 9.0],
      [6.8, 5.35, 9.0],
    ],
  },
  {
    id: 'duct-wh-sup-fg',
    label: 'Supply Duct AHU-WH → Gudang FG Ambient',
    kind: 'supply',
    width: 0.55,
    height: 0.32,
    points: [
      [10.5, 5.35, 35.8],
      [55.2, 5.35, 35.8],
      [55.2, 5.35, 11.5],
    ],
  },
  {
    id: 'duct-wh-sup-qc',
    label: 'Supply Duct AHU-WH → Koridor & QC Lab',
    kind: 'supply',
    width: 0.5,
    height: 0.3,
    points: [
      [10.5, 5.35, 37.5],
      [10.5, 5.35, 42.4],
      [34.0, 5.35, 42.4],
      [34.0, 5.35, 38.6],
    ],
  },

  // Local Heat & Vapor Exhaust Hood Ducts (Y=5.30m)
  {
    id: 'duct-exh-kettle',
    label: 'Exhaust Hood Kettle Filling F2 → Luar Selatan',
    kind: 'exhaust',
    width: 0.45,
    height: 0.4,
    points: [
      [30.4, 2.75, 32.8],
      [30.4, 5.3, 32.8],
      [30.4, 5.3, 44.6],
    ],
  },
  {
    id: 'duct-exh-oven',
    label: 'Heat Exhaust Tunnel Oven R10 → Luar Utara',
    kind: 'exhaust',
    width: 0.55,
    height: 0.45,
    points: [
      [36.0, 3.0, 8.8],
      [36.0, 5.3, 8.8],
      [36.0, 5.3, -0.5],
    ],
  },
  {
    id: 'duct-exh-steamer',
    label: 'Steam Exhaust Tunnel Steamer B7 → Luar Utara',
    kind: 'exhaust',
    width: 0.5,
    height: 0.4,
    points: [
      [36.0, 3.0, 23.0],
      [36.0, 5.3, 23.0],
      [34.0, 5.3, 23.0],
      [34.0, 5.3, -0.5],
    ],
  },
];

const HVAC_DIFFUSERS: HvacDiffuserDef[] = [
  // HEPA H13 Terminal Diffusers — White High Care (+15 Pa)
  { id: 'dif-w-hepa-1', kind: 'hepa', position: [44.0, 5.1, 8.8], size: [1.2, 0.6], zone: 'white' },
  { id: 'dif-w-hepa-2', kind: 'hepa', position: [48.5, 5.1, 8.8], size: [1.2, 0.6], zone: 'white' },
  { id: 'dif-w-hepa-3', kind: 'hepa', position: [44.0, 5.1, 14.0], size: [1.2, 0.6], zone: 'white' },
  { id: 'dif-w-hepa-4', kind: 'hepa', position: [48.5, 5.1, 14.0], size: [1.2, 0.6], zone: 'white' },
  { id: 'dif-w-hepa-5', kind: 'hepa', position: [44.0, 5.1, 25.0], size: [1.2, 0.6], zone: 'white' },
  { id: 'dif-w-hepa-6', kind: 'hepa', position: [48.0, 5.1, 25.0], size: [1.2, 0.6], zone: 'white' },
  // Supply Diffusers — Grey, Filling, Black RM, FG, QC Lab
  { id: 'dif-g-1', kind: 'supply', position: [18.5, 5.1, 10.5], size: [0.6, 0.6], zone: 'grey' },
  { id: 'dif-g-2', kind: 'supply', position: [25.0, 5.1, 10.5], size: [0.6, 0.6], zone: 'grey' },
  { id: 'dif-g-3', kind: 'supply', position: [31.0, 5.1, 10.5], size: [0.6, 0.6], zone: 'grey' },
  { id: 'dif-g-4', kind: 'supply', position: [22.0, 5.1, 23.8], size: [0.6, 0.6], zone: 'grey' },
  { id: 'dif-g-5', kind: 'supply', position: [29.5, 5.1, 23.8], size: [0.6, 0.6], zone: 'grey' },
  { id: 'dif-f-1', kind: 'supply', position: [31.0, 5.1, 31.8], size: [0.6, 0.6], zone: 'filling' },
  { id: 'dif-f-2', kind: 'supply', position: [33.5, 5.1, 31.8], size: [0.6, 0.6], zone: 'filling' },
  { id: 'dif-rm-1', kind: 'supply', position: [6.8, 5.1, 9.0], size: [0.6, 0.6], zone: 'black' },
  { id: 'dif-fg-1', kind: 'supply', position: [55.2, 5.1, 11.5], size: [0.6, 0.6], zone: 'fg' },
  { id: 'dif-qc-1', kind: 'supply', position: [34.0, 5.1, 38.6], size: [0.6, 0.6], zone: 'personnel' },
  // Stainless Exhaust Hoods
  { id: 'hood-f2', kind: 'exhaust_hood', position: [30.4, 2.75, 32.8], size: [1.8, 1.8], zone: 'filling' },
  { id: 'hood-r10', kind: 'exhaust_hood', position: [36.0, 2.9, 8.8], size: [2.4, 1.9], zone: 'grey' },
  { id: 'hood-b7', kind: 'exhaust_hood', position: [36.0, 2.9, 23.0], size: [2.2, 2.0], zone: 'grey' },
];

const ROOM_CLIMATE_TARGETS: RoomClimateTarget[] = [
  { id: 'rc-white', zone: 'white', roomName: 'High Care (Pasca Kill-Step)', tempMinC: 18, tempMaxC: 20, rhMinPct: 50, rhMaxPct: 55, pressurePa: 15, ahuCode: 'AHU-WHITE', filterClass: 'HEPA H13' },
  { id: 'rc-grey', zone: 'grey', roomName: 'Produksi Grey (Mixing & Make-Up)', tempMinC: 22, tempMaxC: 24, rhMinPct: 55, rhMaxPct: 60, pressurePa: 10, ahuCode: 'AHU-GREY', filterClass: 'F8 / MERV 14' },
  { id: 'rc-filling', zone: 'filling', roomName: 'Dapur Filling (Tertutup)', tempMinC: 20, tempMaxC: 22, rhMinPct: 50, rhMaxPct: 55, pressurePa: 8, ahuCode: 'AHU-FILL', filterClass: 'F8 + Exhaust Hood' },
  { id: 'rc-fg-amb', zone: 'fg', roomName: 'Gudang FG Ambient', tempMinC: 20, tempMaxC: 24, rhMinPct: 50, rhMaxPct: 60, pressurePa: 8, ahuCode: 'AHU-WH', filterClass: 'G4 + F7' },
  { id: 'rc-black-rm', zone: 'black', roomName: 'Gudang RM Kering (FIFO/FEFO)', tempMinC: 22, tempMaxC: 26, rhMinPct: 50, rhMaxPct: 60, pressurePa: 5, ahuCode: 'AHU-WH', filterClass: 'G4 + Dehumidifier' },
  { id: 'rc-qc-lab', zone: 'personnel', roomName: 'QC Lab & Mikrobiologi', tempMinC: 20, tempMaxC: 22, rhMinPct: 45, rhMaxPct: 55, pressurePa: 5, ahuCode: 'AHU-WH', filterClass: 'F7 Precision' },
  { id: 'rc-fg-cold', zone: 'fg', roomName: 'Freezer / Chiller FG (OPRP-2)', tempMinC: -20, tempMaxC: -18, rhMinPct: 80, rhMaxPct: 90, pressurePa: 0, ahuCode: 'CHL-01', filterClass: 'Cold Room Evap' },
];

// 6 Industrial Stainless Conveyor Crossover Bridges (SUS 304, anti-slip stairs, handrails, clearanceHeight 1.38m over Y=0.9m conveyors)
// Zero collisions with adjacent machines, walls, APARs, racks, or MEP pipes (all overhead pipes >= Y=4.45m).
const CROSSOVER_BRIDGES: CrossoverBridgeDef[] = [
  {
    id: 'CB-01',
    label: 'Jembatan Konveyor High Care Roti Timur (R16 → R13)',
    position: [51.08, 0, 14.0],
    rotationY: 0,
    spanLength: 2.55,
    deckWidth: 0.72,
    deckLength: 0.95,
    clearanceHeight: 1.38,
    zone: 'white',
  },
  {
    id: 'CB-02',
    label: 'Jembatan Konveyor High Care Roti Tengah (R14 → R11/R12)',
    position: [43.0, 0, 11.7],
    rotationY: 0,
    spanLength: 2.55,
    deckWidth: 0.76,
    deckLength: 0.95,
    clearanceHeight: 1.38,
    zone: 'white',
  },
  {
    id: 'CB-03',
    label: 'Jembatan Konveyor High Care Bakpao Timur (B10 → Spine White)',
    position: [51.08, 0, 26.6],
    rotationY: 0,
    spanLength: 2.55,
    deckWidth: 0.72,
    deckLength: 0.95,
    clearanceHeight: 1.38,
    zone: 'white',
  },
  {
    id: 'CB-04',
    label: 'Jembatan Konveyor High Care Bakpao Tengah (B9a ↔ B9b/B10)',
    // Shifted from X=44.6 to X=46.5 to clear B8 (maxZ=23.60) & B9b (minZ=26.10) with zero stair overlap
    position: [46.5, 0, 24.4],
    rotationY: 0,
    spanLength: 2.55,
    deckWidth: 0.76,
    deckLength: 0.95,
    clearanceHeight: 1.38,
    zone: 'white',
  },
  {
    id: 'CB-05',
    label: 'Jembatan Konveyor Lini Roti Grey (Utara ↔ Selatan)',
    // Fits cleanly inside seg-r7-r8 gap X=[24.55, 25.10] with wide-open north/south access
    position: [24.825, 0, 8.8],
    rotationY: 0,
    spanLength: 2.55,
    deckWidth: 0.52,
    deckLength: 0.95,
    clearanceHeight: 1.38,
    zone: 'grey',
  },
  {
    id: 'CB-06',
    label: 'Jembatan Konveyor Lini Bakpao Grey (Utara ↔ Selatan)',
    // Fits cleanly inside seg-b2-b3 gap X=[19.10, 20.00]
    position: [19.55, 0, 21.8],
    rotationY: 0,
    spanLength: 2.55,
    deckWidth: 0.76,
    deckLength: 0.95,
    clearanceHeight: 1.38,
    zone: 'grey',
  },
];

export const FACILITY_CONFIG: FacilityConfig = {
  drains: DRAINS,
  ilts: ILTS,
  baitStations: BAIT_STATIONS,
  sinks: SINKS_AND_AIRLOCKS,
  eyewashes: EYEWASHES,
  fireExtinguishers: FIRE_EXTINGUISHERS,
  hydrants: HYDRANTS,
  emergencyDoors: EMERGENCY_DOORS,
  firstAidKits: FIRST_AID_KITS,
  utilityPipes: UTILITY_PIPES,
  airlocks: AIRLOCKS,
  flowPaths: FLOW_PATHS,
  airPressureArrows: AIR_PRESSURE_ARROWS,
  equipmentUnits: EQUIPMENT_UNITS,
  storageRacks: STORAGE_RACKS,
  electricalPanels: ELECTRICAL_PANELS,
  cableTrays: CABLE_TRAYS,
  firePipes: FIRE_PIPES,
  hvacDucts: HVAC_DUCTS,
  hvacDiffusers: HVAC_DIFFUSERS,
  roomClimateTargets: ROOM_CLIMATE_TARGETS,
  crossoverBridges: CROSSOVER_BRIDGES,
};
